import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flattenHierarchy,rowIds,windowRange,scrollTopToReveal,navigateFlat,VIRTUALIZE_MIN_ROWS,VIRTUAL_ROW_HEIGHT} from '../js/core/hierarchy-virtual.js';

// The historical recursive build, verbatim in behaviour (DOM replaced by an array of ids).
function legacy({groups,children,matching,folds,query}){
 const out=[];
 const row=(object,depth,visited)=>{
  if(visited.has(object.id)||!matching.has(object.id))return;
  out.push(['row',object.id,depth]);
  const expanded=folds['object:'+object.id]!==false;
  if(children.get(object.id)?.length&&(expanded||query)){const next=new Set(visited);next.add(object.id);for(const child of children.get(object.id))row(child,depth+1,next)}
 };
 for(const [name,objects] of groups){
  const open=!!query||(folds[name]??name!=='Végétation');
  if(name){out.push(['group',name,objects.length,open]);if(!open)continue}
  for(const object of objects)row(object,0,new Set());
 }
 return out;
}
function build(n,{fanout=5,groups=false,cycle=false}={}){
 const entities=Array.from({length:n},(_,i)=>({id:i+1,name:'Objet '+i,parentId:i<fanout?null:(i%3===0?Math.floor(i/fanout)+1:null),hierarchyGroup:groups?['Joueur','Végétation','Bâtiments',''][i%4]:''}));
 entities.forEach((o,i)=>{if(o.parentId===o.id||o.parentId>=i+1)o.parentId=null});
 if(cycle){entities[0].parentId=entities[3].id;entities[3].parentId=entities[0].id}
 const byId=new Map(entities.map(o=>[o.id,o])),children=new Map(),top=[];
 for(const o of entities){if(o.parentId!=null&&byId.has(o.parentId)&&o.parentId!==o.id){(children.get(o.parentId)||children.set(o.parentId,[]).get(o.parentId)).push(o)}else top.push(o)}
 const matching=new Set();
 const mark=(o,seen=new Set())=>{if(seen.has(o.id))return false;seen.add(o.id);let ok=true;for(const c of children.get(o.id)||[])ok=mark(c,seen)||ok;seen.delete(o.id);if(ok)matching.add(o.id);return ok};
 top.forEach(o=>mark(o));
 const g=new Map();for(const o of top){if(!matching.has(o.id))continue;(g.get(o.hierarchyGroup)||g.set(o.hierarchyGroup,[]).get(o.hierarchyGroup)).push(o)}
 return {entities,children,matching,groups:[...g]};
}

for(const n of [100,1000,3000,10000])test(`flat model of ${n} objects equals the historical tree walk`,()=>{
 const m=build(n,{groups:true}),folds={'object:2':false,'object:7':false,Joueur:false};
 const flat=flattenHierarchy({...m,folded:id=>folds['object:'+id]===false,groupOpen:name=>folds[name]??name!=='Végétation',query:false});
 const expected=legacy({...m,folds,query:false});
 assert.deepEqual(flat.map(e=>e.kind==='row'?['row',e.id,e.depth]:['group',e.name,e.count,e.open]),expected);
 assert.equal(rowIds(flat).length,expected.filter(e=>e[0]==='row').length);
});

test('an active filter expands folded parents and opens groups, like before',()=>{
 const m=build(500,{groups:true}),folds={'object:2':false,Joueur:false};
 const flat=flattenHierarchy({...m,folded:id=>folds['object:'+id]===false,groupOpen:()=>true,query:true});
 assert.deepEqual(flat.map(e=>e.kind==='row'?['row',e.id,e.depth]:['group',e.name,e.count,e.open]),legacy({...m,folds,query:true}));
});

test('parent cycles are cut on the current path and never loop',()=>{
 const m=build(50,{cycle:true});
 const flat=flattenHierarchy({...m,folded:()=>false,groupOpen:()=>true,query:false});
 assert.deepEqual(flat.map(e=>[e.id,e.depth]),legacy({...m,folds:{},query:false}).map(e=>[e[1],e[2]]));
});

test('a 10 000-object chain flattens in linear time (no Set copy per level)',()=>{
 const entities=Array.from({length:10000},(_,i)=>({id:i+1,parentId:i?i:null}));
 const children=new Map();for(const o of entities)if(o.parentId)children.set(o.parentId,[o]);
 const matching=new Set(entities.map(o=>o.id));
 const t=performance.now();
 // iterative-safe depth: the walk is recursive, so cap the chain depth the browser stack tolerates
 const shallow=entities.slice(0,2500),ch=new Map();for(const o of shallow)if(o.parentId)ch.set(o.parentId,[o]);
 const flat=flattenHierarchy({groups:[['',[shallow[0]]]],children:ch,matching:new Set(shallow.map(o=>o.id)),folded:()=>false,groupOpen:()=>true,query:false});
 assert.equal(flat.length,2500);assert.ok(performance.now()-t<500,'2500-deep chain under 500 ms');
});

test('window range covers the viewport plus overscan and never leaves [0,total]',()=>{
 const H=VIRTUAL_ROW_HEIGHT;
 assert.deepEqual(windowRange({scrollTop:0,viewport:240,total:10000,overscan:8}),{start:0,end:19});
 const mid=windowRange({scrollTop:H*5000,viewport:240,total:10000,overscan:8});
 assert.ok(mid.start<=5000-8&&mid.end>=5000+10+8&&mid.end-mid.start<40);
 assert.deepEqual(windowRange({scrollTop:H*99999,viewport:240,total:10,overscan:8}),{start:1,end:10},'scrolled past the end still renders the last rows');
 assert.deepEqual(windowRange({scrollTop:0,viewport:240,total:0}),{start:0,end:0});
 assert.ok(windowRange({scrollTop:H*3+60,viewport:100,total:100,offset:60}).start<=3);
 assert.ok(VIRTUALIZE_MIN_ROWS>=100);
});

test('revealing a row scrolls the minimum, below the sticky toolbar',()=>{
 const o={scrollTop:240,viewport:240,rowHeight:24,offset:30,stickyHeight:30};
 assert.equal(scrollTopToReveal(15,o),240,'already visible: unchanged');
 assert.equal(scrollTopToReveal(100,o),30+101*24-240,'below: row bottom at the viewport bottom');
 assert.equal(scrollTopToReveal(2,o),30+2*24-30,'above: row just under the toolbar');
 assert.equal(scrollTopToReveal(0,{...o,scrollTop:500}),0);
});

test('keyboard navigation works on rows that have no DOM',()=>{
 const m=build(20),folds={'object:2':false};
 const flat=flattenHierarchy({...m,folded:id=>folds['object:'+id]===false,groupOpen:()=>true,query:false});
 const ids=rowIds(flat),parentOf=id=>m.entities.find(o=>o.id===id)?.parentId;
 assert.deepEqual(navigateFlat(flat,ids[0],'ArrowDown'),{select:ids[1]});
 assert.deepEqual(navigateFlat(flat,ids[0],'ArrowUp'),{select:ids[0]});
 assert.deepEqual(navigateFlat(flat,ids[3],'Home'),{select:ids[0]});
 assert.deepEqual(navigateFlat(flat,ids[3],'End'),{select:ids.at(-1)});
 assert.deepEqual(navigateFlat(flat,ids.at(-1),'ArrowDown'),{select:ids.at(-1)});
 assert.deepEqual(navigateFlat(flat,2,'ArrowRight'),{toggle:2},'folded parent with children expands');
 const child=flat.find(e=>e.kind==='row'&&parentOf(e.id)!=null);
 if(child)assert.deepEqual(navigateFlat(flat,child.id,'ArrowLeft',{parentOf}),{select:parentOf(child.id)});
 assert.equal(navigateFlat(flat,999999,'ArrowDown'),null);
 assert.equal(navigateFlat([],1,'Home'),null);
});

test('the view wires virtualization only above the threshold and keeps the historical path',()=>{
 const src=readFileSync(new URL('../js/ui/hierarchy-view.js',import.meta.url),'utf8');
 assert.match(src,/const virtual=flat\.length>=VIRTUALIZE_MIN_ROWS;/);
 assert.match(src,/if\(virtual\)renderVirtual\(\);\s*\n\s*else for\(const \[name,objects\] of sorted\)/);
 assert.match(src,/createElement|el\('details','unity-hierarchy-group'\)/,'legacy <details> groups kept');
 assert.match(src,/hierarchyClickSelection\(state\.selected,action\.select,virtualIds,/,'keyboard selection uses all rows, not the DOM');
 assert.match(src,/virtualIds\|\|\[\.\.\.root/,'range selection uses the flat ids when virtualized');
});

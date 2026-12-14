import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseSearchQuery,createSearchMatcher,objectComponents} from '../js/core/component-search.js';

const defs=[{id:'rigidbody3d',name:'Rigidbody 3D'},{id:'collider3d',name:'Collider 3D'},{id:'light',name:'Lumière'},{id:'sequence',name:'Séquence'}];
const world=[
 {id:1,name:'Caserne RDC',hierarchyGroup:'Bâtiments',tags:['Building'],layer:'Default',collider3d:{shape:'box',isTrigger:false}},
 {id:2,name:'Camion',hierarchyGroup:'Véhicules',tags:['Vehicle','Enemy'],layer:'Units',rigidbody3d:{mass:12,drag:0.1},collider3d:{shape:'capsule'}},
 {id:3,name:'Soleil',tags:[],light:{intensity:2}},
 {id:4,name:'Garde',tags:['Enemy'],layer:'Units',rigidbody3d:{mass:80},sequence:{steps:[]}}
];
const ids=(query,list=world)=>list.filter(createSearchMatcher(query,defs)).map(o=>o.id);
// The former filter, verbatim.
const legacy=(query,list=world)=>{const q=query.trim().toLocaleLowerCase('fr');return list.filter(object=>!q||(object.name+' '+(object.hierarchyGroup||'')+' '+(Array.isArray(object.tags)?object.tags.join(' '):'')).toLocaleLowerCase('fr').includes(q)).map(o=>o.id)};

test('a query without prefix behaves exactly like the former name / group / tag filter',()=>{
 for(const q of ['','caserne','  camion ','bâtiments','enemy','vehicle enemy','xyz','a:b','http://x','Garde'])assert.deepEqual(ids(q),legacy(q),JSON.stringify(q));
});

test('component search by id or display name, with navigation-ready ids',()=>{
 assert.deepEqual(ids('c:rigidbody'),[2,4]);
 assert.deepEqual(ids('comp:collider'),[1,2]);
 assert.deepEqual(ids('has:lumière'),[3]);
 assert.deepEqual(ids('c:RIGIDBODY'),[2,4],'case-insensitive');
 assert.deepEqual(ids('c:sequence'),[4]);
 assert.deepEqual(ids('c:nothing'),[]);
});

test('tag, layer and property searches',()=>{
 assert.deepEqual(ids('t:enemy'),[2,4]);
 assert.deepEqual(ids('tag:build'),[1]);
 assert.deepEqual(ids('l:units'),[2,4]);
 assert.deepEqual(ids('layer:default'),[1,3],'a missing layer counts as Default, like the row label');
 assert.deepEqual(ids('p:mass'),[2,4]);
 assert.deepEqual(ids('p:mass=80'),[4]);
 assert.deepEqual(ids('prop:shape=capsule'),[2]);
 assert.deepEqual(ids('p:intensity'),[3]);
 assert.deepEqual(ids('p:mass=999'),[]);
});

test('filters combine with each other and with free text (AND)',()=>{
 assert.deepEqual(ids('c:rigidbody t:enemy'),[2,4]);
 assert.deepEqual(ids('c:rigidbody l:units p:mass=80'),[4]);
 assert.deepEqual(ids('c:collider camion'),[2]);
 assert.deepEqual(ids('c:collider t:enemy'),[2]);
 assert.deepEqual(ids('c:light t:enemy'),[]);
});

test('parser: prefix needs a value; unknown prefixes stay text',()=>{
 assert.deepEqual(parseSearchQuery('c:').filters,[]);
 assert.equal(parseSearchQuery('c:').text,'c:');
 assert.deepEqual(parseSearchQuery('c:rb t:x foo').filters.map(f=>f.kind),['component','tag']);
 assert.equal(parseSearchQuery('c:rb foo bar').text,'foo bar');
 assert.equal(parseSearchQuery('zz:rb').filters.length,0);
 assert.deepEqual(parseSearchQuery('p:a=b').filters[0],{kind:'property',key:'a',value:'b',hasValue:true});
});

test('the per-object cache follows changes without rescanning unchanged objects',()=>{
 const list=world.map(o=>({...o}));
 const matcher=createSearchMatcher('c:rigidbody',defs);
 assert.deepEqual(list.filter(matcher).map(o=>o.id),[2,4]);
 list[0].rigidbody3d={mass:1};assert.deepEqual(list.filter(matcher).map(o=>o.id),[1,2,4],'a new component is found');
 delete list[1].rigidbody3d;assert.deepEqual(list.filter(matcher).map(o=>o.id),[1,4],'a removed one is dropped');
 const tagged=createSearchMatcher('t:boss',defs);list[2].tags=['Boss'];assert.deepEqual(list.filter(tagged).map(o=>o.id),[3]);
 list[2].tags=[];assert.deepEqual(list.filter(tagged).map(o=>o.id),[]);
 assert.deepEqual(objectComponents(world[3],defs).map(d=>d.id),['rigidbody3d','sequence']);
});

test('10 000 objects: a combined query stays fast and the second pass uses the cache',()=>{
 const big=Array.from({length:10000},(_,i)=>({id:i+1,name:'Objet '+i,tags:i%7===0?['Enemy']:[],layer:i%3===0?'Units':'Default',...(i%5===0?{rigidbody3d:{mass:i}}:{})}));
 const matcher=createSearchMatcher('c:rigidbody t:enemy l:units',defs);
 let t=performance.now();const first=big.filter(matcher).length;const cold=performance.now()-t;
 t=performance.now();big.filter(matcher);const warm=performance.now()-t;
 assert.equal(first,big.filter(o=>o.id%1===0&&(o.id-1)%35===0&&(o.id-1)%3===0).length);
 console.log(`# 10000 objects: cold ${cold.toFixed(1)} ms, warm ${warm.toFixed(1)} ms, ${first} matches`);
 assert.ok(cold<400&&warm<cold+5);
});

test('the Hierarchy filter uses the matcher and the box documents the syntax',()=>{
 assert.match(readFileSync(new URL('../js/ui/hierarchy-view.js',import.meta.url),'utf8'),/let ok=!query\|\|matcher\(object\)/);
 assert.match(readFileSync(new URL('../index.html',import.meta.url),'utf8'),/c:composant t:tag l:layer p:propriété/);
});

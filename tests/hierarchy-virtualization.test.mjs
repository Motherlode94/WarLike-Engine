import test from 'node:test';
import assert from 'node:assert/strict';
import {hierarchyRows,hierarchyWindow,parseHierarchyFolds} from '../js/core/hierarchy-rows.js';
import {hierarchyClickSelection,resetHierarchyAnchor} from '../js/core/hierarchy-selection.js';

test('corrupted and partial fold preferences never prevent old projects from opening',()=>{
 for(const raw of ['null','[]','false','7','{broken','"text"'])assert.equal(Object.keys(parseHierarchyFolds(raw)).length,0);
 const parsed=parseHierarchyFolds('{"object:1":false,"Végétation":true,"junk":null,"other":{}}');
 assert.deepEqual({...parsed},{'object:1':false,'Végétation':true});
 assert.deepEqual({...parseHierarchyFolds(JSON.stringify(parsed))},{...parsed});
 assert.equal(Object.getPrototypeOf(parsed),null);
});

test('logical hierarchy respects sibling order, groups and both kinds of folds',()=>{
 const entities=[{id:2,parentId:1,name:'Child A'},{id:1,name:'Parent'},
  {id:3,parentId:1,name:'Child B',hierarchyGroup:'Ignored on child'},
  {id:4,name:'Tree',hierarchyGroup:'Végétation'},
  {id:5,name:'Actor',hierarchyGroup:'Joueur'},{id:6,name:'Other'}];
 const before=JSON.stringify(entities);
 assert.deepEqual(hierarchyRows(entities).ids,[5,1,2,3,6]);
 const folded=hierarchyRows(entities,{folds:{'object:1':false,'Végétation':true}});
 assert.deepEqual(folded.ids,[5,4,1,6]);
 assert.deepEqual(folded.rows.filter(row=>row.kind==='group').map(row=>[row.name,row.expanded]),[['Joueur',true],['Végétation',true]]);
 assert.equal(JSON.stringify(entities),before);
});

test('filter reveals matching descendants and ancestors through folded groups and branches',()=>{
 const entities=[{id:1,name:'Root',hierarchyGroup:'Végétation'},
  {id:2,parentId:1,name:'Branch'},{id:3,parentId:2,name:'Needle',tags:['Rare']},
  {id:4,parentId:1,name:'Excluded'}];
 const folds={'object:1':false,'object:2':false,'Végétation':false};
 const result=hierarchyRows(entities,{folds,query:' rAre '});
 assert.deepEqual(result.ids,[1,2,3]);assert.equal(result.rows[0].expanded,true);
 assert.deepEqual(hierarchyRows(entities,{folds,query:'nothing'}).rows,[]);
 assert.equal(folds.Végétation,false);
});

test('ten thousand nested entities do not overflow the stack or change saved fields',()=>{
 const entities=Array.from({length:10000},(_,i)=>({id:i+1,name:'Object '+(i+1),...(i?{parentId:i}:{}),x:i,unknown:{preserve:true}}));
 const before=JSON.stringify(entities),all=hierarchyRows(entities);
 assert.equal(all.ids.length,10000);assert.equal(all.rows.at(-1).depth,9999);
 const filtered=hierarchyRows(entities,{query:'Object 10000',folds:{'object:1':false}});
 assert.equal(filtered.ids.length,10000);
 assert.deepEqual(hierarchyRows(entities,{folds:{'object:1':false}}).ids,[1]);
 assert.equal(JSON.stringify(entities),before);
});

test('legacy orphan, self-parent and cyclic references stay visible exactly once',()=>{
 const entities=[{id:1,name:'A',parentId:2},{id:2,name:'B',parentId:1},
  {id:3,name:'Orphan',parentId:99},{id:4,name:'Self',parentId:4}];
 const before=JSON.stringify(entities),result=hierarchyRows(entities);
 assert.deepEqual(result.ids,[3,4,1,2]);assert.equal(new Set(result.ids).size,4);
 assert.deepEqual(hierarchyRows(entities,{query:'B'}).ids,[1,2]);
 assert.equal(JSON.stringify(entities),before);
});

test('window stays bounded at the beginning, middle, end and after a filter shrinks it',()=>{
 assert.deepEqual(hierarchyWindow(10000,0,240,24),{start:0,end:18});
 assert.deepEqual(hierarchyWindow(10000,120000,240,24),{start:4992,end:5018});
 assert.deepEqual(hierarchyWindow(10000,239760,240,24),{start:9982,end:10000});
 assert.deepEqual(hierarchyWindow(2,120000,240,24),{start:2,end:2});
 assert.deepEqual(hierarchyWindow(0,0,240,24),{start:0,end:0});
 assert.deepEqual(hierarchyWindow(10000,4000,400,40),{start:92,end:118});
});

test('Shift spans unmounted rows and excludes children of closed groups',()=>{
 resetHierarchyAnchor();
 const entities=Array.from({length:1000},(_,i)=>({id:i+1,name:'Object '+i}));
 entities.splice(500,0,{id:1001,name:'Hidden',hierarchyGroup:'Végétation'});
 const {ids}=hierarchyRows(entities);
 const initial=hierarchyClickSelection([],2,ids);
 const selected=hierarchyClickSelection(initial,999,ids,{range:true});
 assert.equal(selected.length,998);assert.equal(selected[0],2);assert.equal(selected.at(-1),999);
 assert.ok(!selected.includes(1001));
});

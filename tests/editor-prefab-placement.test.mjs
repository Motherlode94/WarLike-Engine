import test from 'node:test';
import assert from 'node:assert/strict';
import {makePrefabHierarchy,instantiatePrefabHierarchy} from '../js/core/prefab-library.js';
import {instantiatePlacedPrefab,droppedObjectReference} from '../js/core/editor-prefab-placement.js';
import {updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';
const source=()=>[
 {id:10,name:'Root',type:'object',x:100,y:200,w:64,h:64,depth3d:64,elevation3d:2,color:'#aabbcc',unknownLegacyComponent:{keep:42}},
 {id:11,name:'Child',parentId:10,type:'object',x:140,y:250,w:32,h:32,depth3d:32,elevation3d:1,color:'#bbccdd',joint3d:{enabled:true,targetId:10}}
];
const prefab=mode=>({...makePrefabHierarchy(source()[0],source(),{mode}),id:'authored'});
test('2D prefab drop translates all authored objects and remaps internal references',()=>{
 const p=prefab('2d'),before=structuredClone(p),result=instantiatePlacedPrefab(p,100,{mode:'2d',point:{x:800,y:600}});
 assert.deepEqual(result.entities.map(o=>[o.id,o.parentId]),[[100,null],[101,100]]);
 assert.equal(result.entities[0].x,768);assert.equal(result.entities[0].y,568);
 assert.equal(result.entities[1].x-result.entities[0].x,40);assert.equal(result.entities[1].y-result.entities[0].y,50);
 assert.equal(result.entities[1].joint3d.targetId,100);assert.equal(result.nextId,102);assert.deepEqual(p,before);
});
test('3D contact considers a lower child and translates every world matrix by the same delta',()=>{
 const p=prefab('3d'),original=instantiatePrefabHierarchy(p,100,100,200),before=updateEditorEntityHierarchy3d(original.entities);
 const result=instantiatePlacedPrefab(p,100,{mode:'3d',hit:{point:[4,0,6],normal:[0,1,0]}});
 const after=updateEditorEntityHierarchy3d(result.entities),delta=after.get(100).slice(12,15).map((v,i)=>v-before.get(100)[12+i]);
 for(const object of result.entities){const a=after.get(object.id),b=before.get(object.id);for(let i=0;i<16;i++)assert(Math.abs(a[i]-b[i]-(i>=12&&i<=14?delta[i-12]:0))<1e-8)}
 assert(Math.abs(Math.min(...result.entities.map(o=>o.elevation3d)))<1e-8,'Lowest authored part rests on the plane');
 assert.equal(result.entities[1].joint3d.targetId,100);assert.deepEqual(result.entities[0].unknownLegacyComponent,{keep:42});
});
test('Repeated drops create independent instances and keep the prefab source unchanged',()=>{
 const p=prefab('2d'),before=structuredClone(p),options={mode:'2d',point:{x:100,y:100}};
 const a=instantiatePlacedPrefab(p,100,options),b=instantiatePlacedPrefab(p,a.nextId,options);
 a.entities[0].unknownLegacyComponent.keep=0;
 assert.equal(b.entities[0].unknownLegacyComponent.keep,42);assert.equal(b.entities[1].joint3d.targetId,b.rootId);assert.deepEqual(p,before);
});
test('Wrong workspace, invalid surface, broken prefab and malformed points fail before a scene edit',()=>{
 const p=prefab('2d'),before=structuredClone(p);
 for(const options of [{mode:'3d',hit:{point:[0,0,0]}},{mode:'2d',point:{x:NaN,y:2}},{mode:'2d'}])assert.throws(()=>instantiatePlacedPrefab(p,100,options));
 assert.throws(()=>instantiatePlacedPrefab({...p,invalidVariant:true},100,{mode:'2d',point:{x:0,y:0}}));assert.deepEqual(p,before);
});
test('Object references accept one existing permitted object from the current context only',()=>{
 const context='project|scene|2d',entities=[{id:1},{id:2}],payload=ids=>JSON.stringify({context,ids});
 assert.equal(droppedObjectReference(payload([2]),context,entities,[0,2]),2);
 for(const raw of [payload([1]),payload([3]),payload([1,2]),payload([]),JSON.stringify({context:'another',ids:[2]}),'2','invalid'])assert.throws(()=>droppedObjectReference(raw,context,entities,[0,2]));
});
test('Prefabs without a positionable visual bounds contract are refused without corrupting their source',()=>{
 const p={id:'legacy',mode:'2d',components:{type:'road',unknown:{keep:42}}},before=structuredClone(p);
 assert.throws(()=>instantiatePlacedPrefab(p,100,{mode:'2d',point:{x:10,y:10}}),/dimensions valides/);assert.deepEqual(p,before);
});

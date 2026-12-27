import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';

// A parent moved by something else than a script (physics, agent, JavaScript, Blueprint): the scripts that run next must
// find its children where the parent carried them, as in Unity, whatever they call before reading.
const part=(id,parentId,x,extra={})=>({id,name:'o'+id,type:'object',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId,...extra});
const reader=body=>({scriptId:'r',name:'Reader.wls',enabled:true,unityAxes:true,values:{child:2,sibling:3},source:`using UnityEngine;
public class Reader : MonoBehaviour { public GameObject child; public GameObject sibling; public float seen = -999f; public float other = -999f; public float late = -999f; public float hit = -999f; ${body} }`});
const start=body=>{
 const entities=[part(1,null,0),part(2,1,64),part(3,1,128),part(4,null,0,{warScripts:[reader(body)]})];updateEditorEntityHierarchy3d(entities);
 const runtime=new WarScriptRuntime(),ctx={entities,mode:'3d',keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),project:null,log(){}};
 const fields=()=>{const c=entities[3].warScripts[0];assert.equal(c.runtime.error||'','');return c.runtime.fields};
 runtime.update(.016,ctx);return {entities,runtime,ctx,fields};
};
const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,`${label}: ${a} instead of ${b}`);

test('Update reads a child carried by a parent moved from outside',()=>{
 const {entities,runtime,ctx,fields}=start('void Update(){ child.GetComponent<Transform>(); seen = child.transform.position.x; }');const before=fields().seen;
 entities[0].x+=640;runtime.update(.016,ctx);near(fields().seen,before+10,'child');
});
test('a script that moves one child does not leave its sibling behind the parent moved from outside',()=>{
 const {entities,runtime,ctx,fields}=start('void Update(){ child.transform.position = child.transform.position + new Vector3(1f,0f,0f); other = sibling.transform.position.x; }');const before=fields().other;
 entities[0].x+=640;runtime.update(.016,ctx);near(fields().other,before+10,'sibling');
});
test('LateUpdate reads what moved after Update',()=>{
 const {entities,runtime,ctx,fields}=start('void Update(){ seen = child.transform.position.x; } void LateUpdate(){ late = child.transform.position.x; }');runtime.late();const before=fields().late;
 runtime.update(.016,ctx);entities[0].x+=640;runtime.late();near(fields().late,before+10,'child in LateUpdate');
});
test('a physics message reads what the physics moved',()=>{
 const {entities,runtime,ctx,fields}=start('void OnTriggerEnter(Collider c){ hit = child.transform.position.x; } void Update(){ seen = child.transform.position.x; }');const before=fields().seen;
 runtime.update(.016,ctx);entities[0].x+=640;runtime.contact({kind:'trigger',stage:'enter',ownerId:4,otherId:2,otherName:'o2',dimension:'3d'});near(fields().hit,before+10,'child in OnTriggerEnter');
});
// The invariants, against the full calculation, on random scenes: 60 rounds of moves by anything, on any object.
import {syncMovedHierarchy3d} from '../js/core/transform-hierarchy.js';
test('calculating only what moved gives exactly the full calculation, and leaves the others untouched',()=>{
 let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647,pick=list=>list[Math.floor(random()*list.length)];
 const list=[];for(let i=1;i<=60;i++)list.push(part(i,i<6?null:1+Math.floor(random()*(i-1)),random()*4000,{y:random()*4000,rotation:random()*360,w:64+random()*64,elevation3d:random()*3}));
 updateEditorEntityHierarchy3d(list);const twin=structuredClone(list),pose=o=>['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d'].map(k=>o[k]??0);
 const branchOf=(root,all)=>{const ids=new Set([root.id]);let size;do{size=ids.size;for(const o of all)if(ids.has(o.parentId))ids.add(o.id)}while(ids.size>size);return ids};
 for(let round=0;round<60;round++){
  const moved=new Set(),before=new Map(list.map(o=>[o.id,pose(o)]));
  for(let k=0;k<1+round%4;k++){const i=Math.floor(random()*list.length),dx=random()*200-100,turn=random()*40;for(const o of [list[i],twin[i]]){o.x+=dx;if(round%3===0)o.rotation+=turn;if(round%5===0)o.elevation3d+=.5}for(const id of branchOf(list[i],list))moved.add(id)}
  syncMovedHierarchy3d(list);updateEditorEntityHierarchy3d(twin,{physicsOwnsDynamics:true});
  list.forEach((o,i)=>pose(o).forEach((v,k)=>assert.ok(Math.abs(v-pose(twin[i])[k])<1e-6,`round ${round}, object ${o.id}, field ${k}: ${v} instead of ${pose(twin[i])[k]}`)));
  for(const o of list)if(!moved.has(o.id))pose(o).forEach((v,k)=>assert.ok(Math.abs(v-before.get(o.id)[k])<1e-9,'object '+o.id+' was not concerned'));
 }
 assert.equal(syncMovedHierarchy3d(list),false,'a still scene costs no calculation');
});
test('a stopped script keeps its last values and no longer holds the scene of that Play',()=>{
 const {entities,runtime}=start('void Update(){ seen = 3f; }'),component=entities[3].warScripts[0];runtime.stop();
 const kept=Object.getOwnPropertyDescriptor(component.runtime,'fields');assert.ok('value' in kept,'a plain copy, not a link to the running script');assert.equal(kept.value.seen,3);
});

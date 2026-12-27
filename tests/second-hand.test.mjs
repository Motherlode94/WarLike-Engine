// Bone Socket › second hand: the other hand goes to the point given by the object that is carried, whichever it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {sampleEntityRigPose,setHeldObjects} from '../js/core/skeletal-animation.js';
import {duplicateEntitySubtrees} from '../js/core/scene-graph-v2.js';
import {savePrefabHierarchy,instantiatePrefabHierarchy} from '../js/core/prefab-library.js';
const b=readFileSync(new URL('../assets/free/warlike/military/fluvia-rifleman.glb',import.meta.url)),g=parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),rig=g.rig,node=name=>rig.nodes.findIndex(n=>n.name===name);
const soldier=(id=1)=>({id,name:'Soldat',type:'mesh3d',x:0,y:0,w:64,h:115,depth3d:30,elevation3d:0,rotation:0,parentId:null}),weapon=(id,targetId,second)=>({id,name:'Arme',type:'mesh3d',x:0,y:0,w:10,h:10,depth3d:50,elevation3d:0,rotation:0,parentId:targetId,socket3d:{enabled:true,targetId,bone:'mixamorig:RightHand',offset:[0,0,0],rotationOffset:[0,0,0],followRotation:true,...(second?{secondHand:{enabled:true,position:second}}:{})}});
const at=(pose,name)=>pose.world[node(name)].slice(12,15),aim={samples:[{clip:rig.animations.find(a=>a.name==='Aim'),time:.5,weight:1,loop:true}]},dist=(a,c)=>Math.hypot(...a.map((v,i)=>v-c[i]));
const palm=pose=>{const e=at(pose,'mixamorig:LeftForeArm'),w=at(pose,'mixamorig:LeftHand');return w.map((v,i)=>v+(v-e[i])*.36)};
test('the free hand reaches the point of the object; the holding hand and the legs do not move',()=>{
 setHeldObjects(null);const o=soldier(),bare=sampleEntityRigPose(o,g,aim,[o]),m=bare.world[node('mixamorig:RightHand')],p=palm(bare),want=[p[0]+.06,p[1]-.05,p[2]-.08],d=want.map((v,i)=>v-m[12+i]);
 const local=[0,1,2].map(k=>(m[k*4]*d[0]+m[k*4+1]*d[1]+m[k*4+2]*d[2])/(m[k*4]**2+m[k*4+1]**2+m[k*4+2]**2)),posed=sampleEntityRigPose(o,g,aim,[o,weapon(2,1,local)]);
 assert.ok(dist(palm(posed),want)<.012,'main à '+dist(palm(posed),want));for(const n of ['mixamorig:RightHand','mixamorig:LeftFoot','mixamorig:Head'])assert.ok(dist(at(posed,n),at(bare,n))<1e-6,n);
});
test('nothing changes without the option, when it is off, or when the hand is far away in the clip',()=>{
 const o=soldier(),bare=sampleEntityRigPose(o,g,aim,[o]);
 for(const w of [weapon(2,1),{...weapon(2,1,[0,0,.3]),enabled:false},weapon(2,1,[3,3,3]),weapon(2,9,[0,0,.3])])assert.deepEqual(sampleEntityRigPose(o,g,aim,[o,w]).world,bare.world);
});
test('a squad: the armed soldier is duplicated, or saved as a prefab, and each copy holds its own weapon',()=>{
 const scene=[soldier(1),weapon(2,1,[0,0,.3])],copy=duplicateEntitySubtrees(scene,[1],10).entities.slice(2);assert.equal(copy.length,2);assert.equal(copy[1].socket3d.targetId,copy[0].id);assert.equal(scene[1].socket3d.targetId,1);
 // The weapon copied alone stays in the hand of its soldier.
 assert.equal(duplicateEntitySubtrees(scene,[2],10).entities[2].socket3d.targetId,1);
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},prefab=savePrefabHierarchy(scene[0],scene,storage,{mode:'3d'}),made=instantiatePrefabHierarchy(prefab,50).entities;assert.equal(made.find(o=>o.socket3d).socket3d.targetId,made.find(o=>!o.socket3d).id);assert.deepEqual(made.find(o=>o.socket3d).socket3d.secondHand,scene[1].socket3d.secondHand);
});

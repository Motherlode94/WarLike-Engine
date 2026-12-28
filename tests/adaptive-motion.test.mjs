import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeRealisticModels3d} from '../js/assets/warlike-realistic-assets.js';
import {warlikeTacticalWeaponModels3d} from '../js/assets/warlike-tactical-weapons.js';
import {warlikeWeaponAnimationModels3d} from '../js/assets/warlike-weapon-animations.js';
import {parseGlb,getModelGeometry,importedModels3d,forgetSessionModel} from '../js/assets/real-models-3d.js';
import {stepAnimator,animatorPoseOptions,setAnimatorTrigger} from '../js/core/animator-graph.js';
import {registerAnimationLibrary} from '../js/core/animation-sets.js';
import {skeletalClips,sampleEntityRigPose} from '../js/core/skeletal-animation.js';

const bytes=m=>readFileSync(new URL('../'+m.url,import.meta.url));
function load(m){
 const b=bytes(m);
 return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
}
const soldiers=warlikeRealisticModels3d.filter(m=>m.rig?.adaptiveMotion);
const library=warlikeWeaponAnimationModels3d[0];
registerAnimationLibrary(library.id,load(library).rig);
const rifle=warlikeTacticalWeaponModels3d.find(m=>m.id==='warlike-tactical-weapon-assault-rifle');
function setup(m,armed=true){
 const o={...structuredClone(m.nativePrefab.components),id:1,grounded3d:true,hp:100};
 o.x=-o.w/2;o.y=-o.depth3d/2;
 const g=load(m),rig=g.rig,clips=skeletalClips(o,rig);
 const bone=name=>rig.nodes.findIndex(n=>n.name===name);
 const at=(p,name)=>Array.from(p.world[bone(name)].slice(12,15));
 function tick(n,parameters={}){
  for(let i=0;i<n;i++)stepAnimator(o,1/60,{mode:'3d',parameters:{armed,...parameters}});
 }
 function sample(objects=[]){
  const pose=sampleEntityRigPose(o,g,animatorPoseOptions(o._animatorFrame,clips),[o,...objects]);
  assert.ok(pose.world.every(matrix=>matrix.every(Number.isFinite)),m.name);
  return pose;
 }
 tick(25);
 return {o,bone,at,tick,sample};
}
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const velocity=(moveX,moveY)=>({speed:Math.hypot(moveX,moveY),moveX,moveY});
test('AN.07 and AN.08: the facing is independent of the stride, including action poses',()=>{
 assert.equal(soldiers.length,16);
 for(const m of soldiers){
  const {o,tick,at,sample}=setup(m);
  const step=(x,z)=>{tick(1,velocity(x,z));return sample()};
  tick(12);const left=step(-2,0),right=step(2,0);
  assert.ok(distance(at(left,'LeftFoot'),at(right,'LeftFoot'))>.05,m.name);
  assert.ok(distance(at(left,'Head'),at(right,'Head'))<.04);
  const ahead=step(0,2.2),back=step(0,-2.2);
  assert.ok(distance(at(ahead,'RightFoot'),at(back,'RightFoot'))>.06);
  for(const action of ['shoot','reload']){
   setAnimatorTrigger(o,action);
   tick(8,velocity(0,3));
   assert.equal(o._animatorFrame.stateId,action);
   const p=sample();tick(6,velocity(0,3));
   assert.equal(o._animatorFrame.stateId,action);
   assert.ok(distance(at(p,'LeftFoot'),at(sample(),'LeftFoot'))>.02);
   tick(170);
  }
 }
});
test('AN.09: prone, reciprocal crawl and recovery on every variant',()=>{
 for(const [index,m] of soldiers.entries()){
  const {o,tick,at,sample}=setup(m,index%2===0);
  tick(32,{prone:true});
  assert.equal(o._animatorFrame.stateId,'prone');
  const low=sample();
  assert.ok(at(low,'Head')[1]<.6);
  assert.ok(at(low,'Head')[2]-at(low,'LeftFoot')[2]>1);
  tick(31,{prone:true,...velocity(0,1.4)});
  const moving=sample();
  assert.ok(distance(at(low,'LeftLeg'),at(moving,'LeftLeg'))>.04,m.name);
  tick(35,{prone:false});
  assert.ok(at(sample(),'Head')[1]>1.35);
 }
});
test('RIG.04: slope normals rotate the soles, disabled terrain is ignored',()=>{
 const {o,tick,sample,bone}=setup(soldiers[0]);
 o.elevation3d=.4; tick(20);
 const field={terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',size:4,resolution:2,height:1,offsetX:0,offsetZ:0,heights:[0,.8,0,.8]}};
 const flat=sample(),slope=sample([field]);
 const i=bone('LeftFoot');
 assert.ok(Math.abs(flat.world[i][4]-slope.world[i][4])>.08);
 field.enabled=false;
 assert.deepEqual(sample([field]).world,flat.world);
});
test('RIG.03: mesh contact adjusts fingers without moving the trigger or wrist',async()=>{
 const {sample,bone}=setup(soldiers[0]);
 const gun=structuredClone(rifle.nativePrefab.components);
 gun.id=2;gun.socket3d.targetId=1;gun.model3dId='test-grip-local';
 const before=sample([gun]);
 importedModels3d.set(gun.model3dId,{...rifle,id:gun.model3dId,sessionOnly:true,file:new Blob([bytes(rifle)])});
 try{
  await getModelGeometry(gun.model3dId);
  const after=sample([gun]);
  for(const name of ['RightHand','RightHandIndex3','Socket_Weapon'])assert.deepEqual(before.world[bone(name)],after.world[bone(name)]);
  assert.ok(['Middle','Ring','Little','Thumb'].some(digit=>{
   const i=bone('RightHand'+digit+'1');
   return distance(before.nodes[i].rotation,after.nodes[i].rotation)>.001;
  }));
 }finally{forgetSessionModel(gun.model3dId)}
});

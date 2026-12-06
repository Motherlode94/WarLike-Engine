import {inspectGripReach} from '../js/core/skeletal-animation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHumanoidAvatar} from '../js/core/humanoid-avatar.js';
import {configureHumanoidFootIK,configureHumanoidHandIK,defaultAnimationRig,configureHumanoidTwoHandGrip,applyRelativeHandIK,poseFromNodes,sampleEntityRigPose,eulerQuaternion,quaternionMultiply} from '../js/core/skeletal-animation.js';
function setup(){
 const nodes=[],parents=[];
 const add=(name,parent,t)=>{const i=nodes.length;nodes.push({name,translation:t,rotation:[0,0,0,1],scale:[1,1,1],children:[]});parents.push(parent);if(parent>=0)nodes[parent].children.push(i);return i};
 const h=add('Hips',-1,[0,1,0]),s=add('Spine',h,[0,.4,0]);add('Head',s,[0,.5,0]);
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  const a=add(side+'Arm',s,[sign*.2,.2,0]),b=add(side+'ForeArm',a,[sign*.3,0,0]);add(side+'Hand',b,[sign*.25,0,0]);
  const l=add(side+'UpLeg',h,[sign*.1,0,0]),k=add(side+'Leg',l,[0,-.4,0]);add(side+'Foot',k,[0,-.4,.1]);
 }
 const rig={nodes,parents,skins:[],animations:[]},owner={id:1,animationRig:{...defaultAnimationRig(),avatar:createHumanoidAvatar(rig)}};
 return {rig,owner};
}
test('AN.11 feet and hand constraints coexist, with explicit replacement and atomic failure',()=>{
 const {rig,owner}=setup(),marker={id:2};
 configureHumanoidHandIK(owner,rig,[owner,marker],{targetId:2});
 const left=configureHumanoidFootIK(owner,rig,{side:'left',weight:.75});
 configureHumanoidFootIK(owner,rig,{side:'right'});
 assert.deepEqual([left.bone,left.mid,left.tip],['LeftUpLeg','LeftLeg','LeftFoot']);
 assert.equal(left.ground,true);assert.equal(owner.animationRig.ik.length,3);
 const before=structuredClone(owner);
 assert.throws(()=>configureHumanoidFootIK(owner,rig,{side:'left'}),/remplacement explicite/);
 assert.throws(()=>configureHumanoidFootIK(owner,rig,{side:'left',replace:true,maxStep:6}),/IK invalide/);
 assert.deepEqual(owner,before);
 configureHumanoidFootIK(owner,rig,{side:'left',replace:true,weight:.25});
 assert.equal(owner.animationRig.ik.length,3);
 assert.equal(owner.animationRig.ik.find(g=>g.tip==='LeftFoot').weight,.25);
});
test('AN.11 hand IK rejects a marker attached by socket to the same actor',()=>{
 const {rig,owner}=setup(),marker={id:2,socket3d:{enabled:true,targetId:1}};
 assert.throws(()=>configureHumanoidHandIK(owner,rig,[owner,marker],{targetId:2}),/cyclique/);
 assert.equal(owner.animationRig.ik.length,0);
});

test('AN.19 secondary hand follows a reachable primary-bone-local grip without moving primary hand',()=>{
 const {rig,owner}=setup();
 const right=rig.nodes.findIndex(n=>n.name==='RightHand'),left=rig.nodes.findIndex(n=>n.name==='LeftHand');
 const goal=configureHumanoidTwoHandGrip(owner,rig,{primary:'right',offset:[1.15,.1,.15]});
 const before=poseFromNodes(rig,structuredClone(rig.nodes)),after=applyRelativeHandIK(rig,before,[goal]);
 const point=(p,i)=>Array.from(p.world[i].slice(12,15));
 const expected=point(before,right).map((v,i)=>v+goal.target[i]);
 assert(Math.hypot(...point(after,left).map((v,i)=>v-expected[i]))<.002);
 assert.deepEqual(point(after,right),point(before,right));
 const g={rig};
 const sampled=sampleEntityRigPose(owner,g);
 assert(Math.hypot(...point(sampled,left).map((v,i)=>v-expected[i]))<.002);
 const saved=structuredClone(owner);
 assert.throws(()=>configureHumanoidTwoHandGrip(owner,rig,{primary:'left',offset:[0,0,0]}),/Une seule prise/);
 assert.deepEqual(owner,saved);
});

test('AN.21 wrist follows primary hand orientation with explicit relative rotation',()=>{
 const {rig,owner}=setup(),right=rig.nodes.findIndex(n=>n.name==='RightHand'),left=rig.nodes.findIndex(n=>n.name==='LeftHand');
 rig.nodes[right].rotation=eulerQuaternion([0,20,0]);
 const before=poseFromNodes(rig,structuredClone(rig.nodes));
 const goal=configureHumanoidTwoHandGrip(owner,rig,{offset:[1.15,.1,.15],gripRotation:[10,30,45],rotationWeight:1});
 const after=applyRelativeHandIK(rig,before,[goal]);
 const expected=quaternionMultiply(before.rotations[right],eulerQuaternion([10,30,45]));
 const dot=(a,b)=>Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0));
 assert(dot(after.rotations[left],expected)>1-1e-6);
 assert(dot(after.rotations[right],before.rotations[right])>1-1e-6);
 const positional=applyRelativeHandIK(rig,before,[{...goal,rotationWeight:0}]);
 assert.deepEqual(Array.from(after.world[left].slice(12,15)),Array.from(positional.world[left].slice(12,15)));
 assert(dot(positional.rotations[left],expected)<.999);
 const saved=structuredClone(owner);
 assert.throws(()=>configureHumanoidTwoHandGrip(owner,rig,{offset:[0,0,0],gripRotation:[0,0,0],rotationWeight:2,replace:true}),/IK invalide/);
 assert.deepEqual(owner,saved);
});

test('AN.30 diagnoses reachable and unreachable grips without editing the rig',()=>{
 const {rig,owner}=setup();
 const goal=configureHumanoidTwoHandGrip(owner,rig,{offset:[1.15,.1,.15]});
 const pose=poseFromNodes(rig,structuredClone(rig.nodes)),saved=structuredClone(owner);
 const report=inspectGripReach(rig,pose,goal);
 assert.equal(report.classification,'geometrically-reachable');
 assert.ok(Math.abs(report.maximum-.55)<1e-6);
 assert.equal(inspectGripReach(rig,pose,{...goal,target:[100,0,0]}).classification,'too-far');
 assert.deepEqual(owner,saved);
});

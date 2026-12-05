import test from 'node:test';
import assert from 'node:assert/strict';
import {createHumanoidAvatar} from '../js/core/humanoid-avatar.js';
import {configureHumanoidFootIK,configureHumanoidHandIK,defaultAnimationRig} from '../js/core/skeletal-animation.js';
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

import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {identityMatrix} from '../js/core/gltf-animation.js';
function makeRig(drop=0){
 const nodes=[],parents=[];
 const add=(name,parent,translation)=>{const i=nodes.length;nodes.push({name,translation,rotation:[0,0,0,1],scale:[1,1,1],children:[]});parents.push(parent);if(parent>=0)nodes[parent].children.push(i);return i};
 const h=add('Hips',-1,[0,1,0]),s=add('Spine',h,[0,.4,0]);add('Head',s,[0,.5,0]);
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  const a=add(side+'Arm',s,[sign*.2,.2,0]),b=add(side+'ForeArm',a,[sign*.3,-drop,0]);add(side+'Hand',b,[sign*.25,-drop*5/6,0]);
  const l=add(side+'UpLeg',h,[sign*.1,0,0]),k=add(side+'Leg',l,[0,-.4,0]);add(side+'Foot',k,[0,-.4,.1]);
 }
 return {nodes,parents,skins:[{joints:nodes.map((_,i)=>i),inverseBinds:nodes.map(identityMatrix)}],animations:[]};
}
test('AN.05 distinguishes T and A rest poses without changing the source rig',()=>{
 const rig=makeRig(),before=structuredClone(rig),result=inspectHumanoidRestPose(rig);
 assert.deepEqual(result.errors,[]);assert.equal(result.pose,'t-pose');assert.deepEqual(rig,before);
 assert.equal(inspectHumanoidRestPose(makeRig(.2)).pose,'a-pose');
});
test('AN.05 rejects invalid skin, transforms and hierarchy explicitly',()=>{
 const rig=makeRig();rig.skins=[];assert.ok(inspectHumanoidRestPose(rig).errors.length);
 const bad=makeRig();bad.nodes[0].scale[0]=0;assert.ok(inspectHumanoidRestPose(bad).errors.length);
 const cycle=makeRig();cycle.parents[0]=1;assert.ok(inspectHumanoidRestPose(cycle).errors.length);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeAnimationAsset,applyNativeAnimationDrop,duplicateNativeAnimationAsset} from '../js/core/native-animation-assets.js';
import {freshGameProject,restoreGameProject} from '../js/core/game-project.js';
const clip={name:'Idle',duration:1,loop:true,channels:[{bone:'Hip',path:'rotation',interpolation:'LINEAR',keys:[{time:0,value:[0,0,0,1]},{time:1,value:[0,0,0,1]}]}]};
const rig={nodes:[{name:'Hip'}],animations:[]};
test('MC.24 creates the first Animator state and preserves the reusable asset',()=>{
 const p=freshGameProject(),a=createNativeAnimationAsset(p,clip,'model-a'),owner={model3dId:'model-a'};
 const result=applyNativeAnimationDrop(p,owner,a.id,rig,{addState:true});
 assert.equal(owner.animatorGraph.entry,result.state.id);
 assert.equal(owner.animatorGraph.states[0].clip,result.clip.name);
 assert.equal(owner.animationRig.clips.length,1);
 result.clip.channels[0].keys[0].value[0]=.2;
 assert.deepEqual(a.clip,clip);
 const duplicate=duplicateNativeAnimationAsset(p,a.id);assert.notEqual(duplicate.id,a.id);
 assert.deepEqual(restoreGameProject(structuredClone(p)).nativeAnimationAssets,p.nativeAnimationAssets);
});
test('MC.24 invalid target leaves object unchanged',()=>{
 const p=freshGameProject(),a=createNativeAnimationAsset(p,clip,'model-a'),owner={model3dId:'model-a'};
 const before=structuredClone(owner);
 assert.throws(()=>applyNativeAnimationDrop(p,owner,a.id,{nodes:[]},{addState:true}),/Os cible/);
 assert.deepEqual(owner,before);
 assert.throws(()=>applyNativeAnimationDrop(p,{model3dId:'other'},a.id,rig,{addState:true}),/Rig source/);
});

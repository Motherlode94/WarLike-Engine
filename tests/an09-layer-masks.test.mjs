import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTransformMask,defaultTransformMask} from '../js/core/animation-mask.js';
import {sampleRigPose} from '../js/core/gltf-animation.js';
const rig=()=>({nodes:['Root','Arm','Hand','Leg'].map(name=>({name,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]})),parents:new Int32Array([-1,0,1,0]),skins:[]});
const mask={...defaultTransformMask(),defaultWeight:0,transforms:[{bone:'Arm',weight:1},{bone:'Hand',weight:.5,recursive:false}]};
test('AN.09 subtree mask respects specific overrides and excludes unrelated limbs',()=>{
 const r=rig();assert.deepEqual(resolveTransformMask(mask,r),[0,1,.5,0]);
 assert.deepEqual(resolveTransformMask({...mask,transforms:[...mask.transforms].reverse()},r),[0,1,.5,0]);
});
test('AN.09 additive and override layers preserve unmasked base motion',()=>{
 const r=rig(),clip=(name,value)=>({name,duration:1,channels:[1,2,3].map(node=>({node,path:'translation',times:[0,1],values:[0,0,0,value,0,0],components:3,interpolation:'LINEAR'}))});
 const base=clip('Base',2),layer=clip('Layer',4);
 const sample=mode=>sampleRigPose(r,base,1,{loop:false,layers:[{clip:layer,time:1,loop:false,mode,weight:.5,transformMask:mask}]}).nodes.map(n=>n.translation[0]);
 assert.deepEqual(sample('override'),[0,3,2.5,2]);
 assert.deepEqual(sample('additive'),[0,4,3,2]);
});
test('AN.09 rejects hidden cycles and invalid parents despite explicit mask rows',()=>{
 const r=rig();r.parents[0]=1;
 assert.throws(()=>resolveTransformMask(mask,r),/cyclique/);
 const bad=rig();bad.parents[1]=99;
 assert.throws(()=>resolveTransformMask(mask,bad),/Parent/);
});

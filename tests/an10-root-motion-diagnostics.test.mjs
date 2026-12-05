import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectClipRootMotion} from '../js/core/skeletal-animation.js';
const rig={nodes:[{name:'Root',translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]}],parents:[-1],skins:[]};
const clip=values=>({name:'Motion',duration:1,channels:[{node:0,path:'translation',times:[0,.5,1],values,components:3,interpolation:'LINEAR'}]});
test('AN.10 distinguishes stationary horizontal root and travelling root',()=>{
 const idle=clip([0,0,0,0,.2,0,0,0,0]),before=structuredClone(idle);
 assert.equal(inspectClipRootMotion(rig,idle,'Root').classification,'in-place-candidate');
 assert.deepEqual(idle,before);
 const walk=inspectClipRootMotion(rig,clip([0,0,0,0,0,1,0,0,2]),'Root');
 assert.equal(walk.classification,'moving-root');assert.deepEqual(walk.displacement,[0,0,2]);
 assert.ok(Math.abs(walk.horizontalDistance-2)<1e-6);
});
test('AN.10 detects round trips even with zero net displacement',()=>{
 const r=inspectClipRootMotion(rig,clip([0,0,0,1,0,0,0,0,0]),'Root');
 assert.equal(r.classification,'moving-root');assert.deepEqual(r.displacement,[0,0,0]);
 assert.ok(Math.abs(r.horizontalDistance-2)<1e-6);
 assert.throws(()=>inspectClipRootMotion(rig,clip([0,0,0,1,0,0,0,0,0]),'Missing'),/absent/);
});

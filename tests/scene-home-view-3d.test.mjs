import {test} from 'node:test';import assert from 'node:assert/strict';
import {homeView3d,EDITOR_HOME_3D,EDITOR_HOME_MAX_RADIUS_3D} from '../js/core/viewport-3d-shared.js';
const box=(x,y,z,s=1)=>({x,y,z,w:s,h:s,d:s});
const bounds=o=>o.b;
test('SCENE.HOME.01: an empty scene opens on the origin, close',()=>{
 for(const entities of [[],null,undefined,[null],[{enabled:false,b:box(50,0,50)}],[{sceneCamera3d:{},b:box(5,2,5)}],[{lightType:'directional',b:box(0,9,0)}]])
  assert.deepEqual(homeView3d(entities,bounds),{target:[0,0,0],radius:10});
 const a=homeView3d([],bounds);a.target[0]=99;assert.deepEqual(EDITOR_HOME_3D.target,[0,0,0],'the home view is never mutated');
});
test('SCENE.HOME.01: a scene with content opens framed on it, whatever is selected, never farther than the limit',()=>{
 assert.deepEqual(homeView3d([{b:box(4,0.5,-2)}],bounds),{target:[4,0.5,-2],radius:3});
 const two=homeView3d([{b:box(0,0,0,2)},{b:box(10,0,0,2)},{sceneCamera3d:{},b:box(0,0,400)}],bounds);
 assert.deepEqual(two.target,[5,0,0]);assert.equal(two.radius,12*1.8);
 assert.equal(homeView3d([{b:box(0,0,0,2000)}],bounds).radius,EDITOR_HOME_MAX_RADIUS_3D);
 // An object whose bounds cannot be measured is skipped, not allowed to send the view to NaN.
 assert.deepEqual(homeView3d([{b:box(NaN,0,0)},{b:box(1,1,1)}],bounds),{target:[1,1,1],radius:3});
 assert.deepEqual(homeView3d([{b:box(NaN,0,0)}],bounds),{target:[0,0,0],radius:10});
});

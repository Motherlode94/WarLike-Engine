import test from 'node:test';
import assert from 'node:assert/strict';
import {createEnvironmentQuery} from '../js/core/nav-mesh-agent.js';
const terrain={id:1,type:'terrain3d',enabled:true,collision3d:true,solid3d:true,x:-128,y:-128,w:256,h:256,depth3d:256,elevation3d:0,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:3,size:4,height:4,offsetX:0,offsetZ:0,heights:[0,.5,1,0,.5,1,0,.5,1],paint:Array(9).fill('grass')}};
test('environment sample returns metric height and slope',()=>{const q=createEnvironmentQuery([terrain]);const s=q.sample({x:0,z:0});assert.equal(s.height,2);assert.ok(Math.abs(s.slopeDegrees-45)<1e-8);assert.equal(s.waterLevel,null);assert.equal(s.surfaceFactor,1);});
test('unknown terrain returns null rather than fabricated altitude',()=>{const q=createEnvironmentQuery([]);assert.equal(q.sample({x:0,z:0}).height,null);assert.equal(q.sample({x:0,z:0}).slopeDegrees,null);assert.equal(q.segment({x:0,z:0},{x:1,z:0},{travelMode:'aquatic'}),false);});
test('traversal reuses slope limits without mutating scene',()=>{const before=JSON.stringify(terrain),q=createEnvironmentQuery([terrain]);assert.equal(q.segment({x:-1,z:0},{x:1,z:0},{slopeLimit:30}),false);assert.equal(q.segment({x:-1,z:0},{x:1,z:0},{slopeLimit:60}),true);assert.equal(JSON.stringify(terrain),before);assert.throws(()=>q.sample({x:NaN,z:0}));});

import test from 'node:test';
import assert from 'node:assert/strict';
import {collectPhysicsRide} from '../scripts/physics-observation.mjs';
function fixture({duplicatePolls=1,stalled=false,bottom=seconds=>seconds<3?.4:0}={}){
 let polls=0,wall=0;return {
  clock:async()=>{const frames=stalled?0:Math.floor(polls/duplicatePolls);return {frames,seconds:frames*.05}},
  wait:async ms=>{wall+=ms;polls++},now:()=>wall,
  read:async()=>({surface:2,bottom:2+bottom(Math.floor(polls/duplicatePolls)*.05)})
 };
}
test('slow rendering and duplicate wall-clock polls cannot certify an unfinished physics ride',async()=>{
 const rows=await collectPhysicsRide(fixture({duplicatePolls:8}));assert.ok(rows.length>=80);assert.ok(rows.at(-1).physicsSeconds>=4);assert.equal(new Set(rows.map(r=>r.physicsFrame)).size,rows.length);
});
test('a stalled simulation fails explicitly even when wall-clock time advances',async()=>{
 await assert.rejects(collectPhysicsRide(fixture({stalled:true}),{timeout:1000}),/timed out/);
});
test('contact and penetration checks stay strict, and being airborne cannot pass',async()=>{
 await assert.rejects(collectPhysicsRide(fixture({bottom:()=>-.06})),/penetrated/);
 await assert.rejects(collectPhysicsRide(fixture({bottom:()=>.6}),{timeout:10000}),/timed out/);
 const broken=fixture();broken.read=async()=>({surface:null,bottom:2});await assert.rejects(collectPhysicsRide(broken),/left or penetrated/);
});

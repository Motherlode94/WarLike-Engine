import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteCamera,straightSpritePixels} from '../scripts/sprite-baker/capture-math.mjs';
test('fixed world pivot maps to same image anchor at all eight orientations and top-down',()=>{
 for(const pitch of [0,35.26438968,90])for(let yaw=0;yaw<360;yaw+=45){
  const c=spriteCamera({width:320,height:240,pixelsPerMeter:64,yaw,pitch,pivot:[2,0,-1],anchor:[130,180],distance:20});
  const rel=c.pivot.map((v,i)=>v-c.eye[i]),dot=(v,w)=>v.reduce((s,n,i)=>s+n*w[i],0);
  assert.ok(Math.abs(160+dot(rel,c.right)*64-130)<1e-8);
  assert.ok(Math.abs(120-dot(rel,c.up)*64-180)<1e-8);
  assert.ok(Math.abs(dot(c.forward,c.up))<1e-8);
 }
});
test('64 and 32 px per metre keep exact world scale',()=>{for(const ppm of [32,64]){const c=spriteCamera({width:320,height:240,pixelsPerMeter:ppm,distance:20});assert.equal(c.orthographicSize,240/(2*ppm));}});
test('RGBA is flipped, unpremultiplied and zeroed when transparent',()=>{assert.deepEqual([...straightSpritePixels(new Uint8Array([0,0,0,0,128,64,0,128]),1,2)],[255,128,0,128,0,0,0,0]);});
test('2x supersampling preserves edge colour and alpha coverage',()=>{assert.deepEqual([...straightSpritePixels(new Uint8Array([255,0,0,255,0,0,0,0,0,0,0,0,0,0,0,0]),1,1,2)],[255,0,0,64]);});
test('invalid inputs rejected',()=>{assert.throws(()=>spriteCamera({width:0,height:100,distance:20}));assert.throws(()=>spriteCamera({width:100,height:100,distance:20,pitch:100}));assert.throws(()=>straightSpritePixels(new Uint8Array(3),1,1));});

import test from 'node:test';
import assert from 'node:assert/strict';
import {spriteCamera,straightSpritePixels,spriteCaptureTiles,copySpriteTile} from '../scripts/sprite-baker/capture-math.mjs';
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

test('tiled camera preserves full frame scale without changing legacy limit',()=>{
 assert.throws(()=>spriteCamera({width:8192,height:2048,distance:20}));
 const c=spriteCamera({width:8192,height:2048,distance:20,tiled:true});
 assert.equal(c.orthographicSize,16);assert.deepEqual(c.anchor,[4096,1024]);
 assert.throws(()=>spriteCamera({width:8193,height:2048,distance:20,tiled:true}));
});
test('tiles cover odd frame with correct WebGL bottom-left offsets',()=>{
 const tiles=spriteCaptureTiles(5,3,{tileSize:2});
 assert.deepEqual(tiles.map(t=>[t.x,t.y,t.width,t.height,...t.viewport]),[[0,0,2,2,0,-1,5,3],[2,0,2,2,-2,-1,5,3],[4,0,1,2,-4,-1,5,3],[0,2,2,1,0,0,5,3],[2,2,2,1,-2,0,5,3],[4,2,1,1,-4,0,5,3]]);
 const out=new Uint8ClampedArray(5*3*4);
 for(const t of tiles){const a=new Uint8ClampedArray(t.width*t.height*4);for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++)a[(y*t.width+x)*4]=(t.y+y)*5+t.x+x+1;copySpriteTile(out,5,3,t,a)}
 assert.deepEqual([...out.filter((_,i)=>i%4===0)],Array.from({length:15},(_,i)=>i+1));
});
test('supersampling keeps physical tiles within 2048 and rejects viewport overflow',()=>{
 const ts=spriteCaptureTiles(4097,2051,{supersample:2});
 assert.ok(ts.every(t=>t.width*2<=2048&&t.height*2<=2048));
 assert.equal(ts.reduce((s,t)=>s+t.width*t.height,0),4097*2051);
 assert.throws(()=>spriteCaptureTiles(8192,2048,{supersample:2,viewportLimit:[8192,8192]}));
});

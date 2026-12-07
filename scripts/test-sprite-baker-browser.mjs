import assert from 'node:assert/strict';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..');
const {server,origin}=await serve(root);let browser;
try{
 browser=await launch();const page=await browser.newPage();
 await page.goto(origin+'/index.html',{waitUntil:'load'});
 const result=await page.evaluate(async()=>{
  const {createSpriteBaker,spriteFramePng}=await import('/scripts/sprite-baker/capture.mjs');
  // A 1-metre square facing +Z with a known named material.
  const floats=new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0]);
  const normals=new Float32Array(18);for(let i=2;i<18;i+=3)normals[i]=1;
  const binary=new Uint8Array(144);binary.set(new Uint8Array(floats.buffer));binary.set(new Uint8Array(normals.buffer),72);
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},material:0}]}],materials:[{name:'Paint1',pbrMetallicRoughness:{baseColorFactor:[.4,.1,.05,1],roughnessFactor:.8,metallicFactor:.2}}],buffers:[{byteLength:144}],bufferViews:[{buffer:0,byteOffset:0,byteLength:72},{buffer:0,byteOffset:72,byteLength:72}],accessors:[{bufferView:0,componentType:5126,count:6,type:'VEC3',min:[-.5,-.5,0],max:[.5,.5,0]},{bufferView:1,componentType:5126,count:6,type:'VEC3'}]};
  const json=new TextEncoder().encode(JSON.stringify(doc)),n=(json.length+3)&~3,raw=new ArrayBuffer(28+n+binary.length),v=new DataView(raw),bytes=new Uint8Array(raw);
  v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,raw.byteLength,true);v.setUint32(12,n,true);v.setUint32(16,0x4e4f534a,true);bytes.fill(32,20,20+n);bytes.set(json,20);v.setUint32(20+n,binary.length,true);v.setUint32(24+n,0x004e4942,true);bytes.set(binary,28+n);
  const baker=createSpriteBaker(raw);
  try{
   const opts={width:128,height:128,pixelsPerMeter:64};
   const a=baker.capture(opts),b=baker.capture({...opts,materialColors:{Paint1:'#0055ff'}}),c=baker.capture({...opts,pixelsPerMeter:32});
   const count=f=>f.rgba.filter((v,i)=>i%4===3&&v===255).length;
   const png=await spriteFramePng(a);
   let wrongClip=false;try{baker.capture({...opts,clip:'absent'})}catch{wrongClip=true}
   return {a:count(a),c:count(c),corner:Array.from(a.rgba.slice(0,4)),center:Array.from(a.rgba.slice((64*128+64)*4,(64*128+64)*4+4)),recolored:Array.from(b.rgba.slice((64*128+64)*4,(64*128+64)*4+4)),png:png.type,wrongClip};
  }finally{baker.dispose()}
 });
 assert.deepEqual(result.corner,[0,0,0,0]);assert.equal(result.center[3],255);assert.notDeepEqual(result.center,result.recolored);assert.equal(result.a,4096);assert.equal(result.c,1024);assert.equal(result.png,'image/png');assert.ok(result.wrongClip);console.log('SB.01 capture browser checks passed',result);
}finally{await browser?.close();server.close()}

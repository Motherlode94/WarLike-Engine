import assert from 'node:assert/strict';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..');
const {server,origin}=await serve(root);let browser;
try{
 browser=await launch();const page=await browser.newPage();
 await page.goto(origin+'/index.html',{waitUntil:'load'});
 const result=await page.evaluate(async()=>{
  const {createSpriteBaker,createTexturedSpriteBaker,spriteFramePng}=await import('/scripts/sprite-baker/capture.mjs');
  // A 1-metre square facing +Z with a known named material.
  const floats=new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0]);
  const normals=new Float32Array(18);for(let i=2;i<18;i+=3)normals[i]=1;
  const binary=new Uint8Array(224);binary.set(new Uint8Array(floats.buffer));binary.set(new Uint8Array(normals.buffer),72);
  binary.set(new Uint8Array(new Float32Array([0,1,0,0,0,.25,0,0]).buffer),144);
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},material:0}]}],materials:[{name:'Paint1',pbrMetallicRoughness:{baseColorFactor:[.4,.1,.05,1],roughnessFactor:.8,metallicFactor:.2}}],buffers:[{byteLength:224}],bufferViews:[{buffer:0,byteOffset:0,byteLength:72},{buffer:0,byteOffset:72,byteLength:72}],accessors:[{bufferView:0,componentType:5126,count:6,type:'VEC3',min:[-.5,-.5,0],max:[.5,.5,0]},{bufferView:1,componentType:5126,count:6,type:'VEC3'}]};
  doc.bufferViews.push({buffer:0,byteOffset:144,byteLength:8},{buffer:0,byteOffset:152,byteLength:24});
  doc.accessors.push({bufferView:2,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},{bufferView:3,componentType:5126,count:2,type:'VEC3'});
  doc.animations=[{name:'Slide',samplers:[{input:2,output:3,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}];
  const encode=()=>{const json=new TextEncoder().encode(JSON.stringify(doc)),n=(json.length+3)&~3,raw=new ArrayBuffer(28+n+binary.length),v=new DataView(raw),bytes=new Uint8Array(raw);
  v.setUint32(0,0x46546c67,true);v.setUint32(4,2,true);v.setUint32(8,raw.byteLength,true);v.setUint32(12,n,true);v.setUint32(16,0x4e4f534a,true);bytes.fill(32,20,20+n);bytes.set(json,20);v.setUint32(20+n,binary.length,true);v.setUint32(24+n,0x004e4942,true);bytes.set(binary,28+n);return raw;};
  const baker=createSpriteBaker(encode());
  try{
   const opts={width:128,height:128,pixelsPerMeter:64};
   const a=baker.capture(opts),b=baker.capture({...opts,materialColors:{Paint1:'#0055ff'}}),c=baker.capture({...opts,pixelsPerMeter:32});
   const count=f=>f.rgba.filter((v,i)=>i%4===3&&v===255).length;
   const png=await spriteFramePng(a);
   const same=(a,b)=>a.rgba.every((v,i)=>Math.abs(v-b.rgba[i])<=(i%4===3?0:1));
   const tiledParity=[1,2].every(supersample=>{const o={...opts,width:129,height:131,anchor:[64.5,65.5],clip:'Slide',time:.5,supersample,materialColors:{Paint1:'#0055ff'}};return same(baker.capture(o),baker.captureTiled({...o,tileSize:37}))});
   const large=baker.captureTiled({width:2051,height:129,pixelsPerMeter:64,tileSize:1024});
   const largeCount=count(large);
   const start=baker.capture({...opts,clip:'Slide',time:0}),end=baker.capture({...opts,clip:'Slide',time:1}),loop=baker.capture({...opts,clip:'Slide',time:1,loop:true});
   const centerX=f=>{let sum=0,count=0;for(let i=3;i<f.rgba.length;i+=4)if(f.rgba[i]===255){sum+=((i-3)/4)%f.width;count++}return sum/count};
   let clipped=false;try{baker.capture({...opts,width:64,height:64,clip:'Slide',time:1})}catch(e){clipped=String(e).includes('exceeds fixed capture frame')}
   const repeat=Array.from(start.rgba).every((v,i)=>v===loop.rgba[i]);
   doc.materials[0].alphaMode='BLEND';doc.materials[0].pbrMetallicRoughness.baseColorFactor[3]=.5;
   const translucent=createSpriteBaker(encode());let glass,glassParity;try{const g=translucent.capture(opts);glass=Array.from(g.rgba.slice((64*128+64)*4,(64*128+64)*4+4));glassParity=same(g,translucent.captureTiled({...opts,tileSize:47}))}finally{translucent.dispose()}
   // Add UVs and a two-colour PNG with one partially transparent texel.
   binary.set(new Uint8Array(new Float32Array([0,1,1,1,1,0,0,1,1,0,0,0]).buffer),176);
   doc.bufferViews.push({buffer:0,byteOffset:176,byteLength:48});doc.accessors.push({bufferView:4,componentType:5126,count:6,type:'VEC2'});doc.meshes[0].primitives[0].attributes.TEXCOORD_0=4;
   const tc=document.createElement('canvas');tc.width=2;tc.height=1;const ctx=tc.getContext('2d');ctx.putImageData(new ImageData(new Uint8ClampedArray([255,0,0,255,0,0,255,64]),2,1),0,0);
   doc.images=[{uri:tc.toDataURL('image/png')}];doc.samplers=[{wrapS:33071,wrapT:33071}];doc.textures=[{source:0,sampler:0}];doc.materials[0]={name:'Paint1',alphaMode:'MASK',alphaCutoff:.5,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1},extensions:{KHR_materials_unlit:{}}};
   let syncReject=false;try{createSpriteBaker(encode())}catch{syncReject=true}
   const textured=await createTexturedSpriteBaker(encode());let maskOk,textureParity;try{const f=textured.capture(opts),left=(64*128+36)*4,right=(64*128+92)*4;maskOk=f.rgba[left]>f.rgba[left+2]&&f.rgba[left+3]===255&&f.rgba[right+3]===0&&f.rgba.every((v,i)=>i%4!==3||v===0||v===255);textureParity=same(f,textured.captureTiled({...opts,tileSize:37}));}finally{textured.dispose()}
   doc.materials[0].alphaMode='OPAQUE';const opaque=await createTexturedSpriteBaker(encode());let opaqueOk;try{const f=opaque.capture(opts),left=(64*128+36)*4,right=(64*128+92)*4;opaqueOk=f.rgba[left]>f.rgba[left+2]&&f.rgba[right+2]>f.rgba[right]&&f.rgba[right+3]===255;}finally{opaque.dispose()}
   let wrongClip=false;try{baker.capture({...opts,clip:'absent'})}catch{wrongClip=true}
   return {syncReject,maskOk,textureParity,opaqueOk,tiledParity,largeCount,glassParity,a:count(a),c:count(c),corner:Array.from(a.rgba.slice(0,4)),center:Array.from(a.rgba.slice((64*128+64)*4,(64*128+64)*4+4)),recolored:Array.from(b.rgba.slice((64*128+64)*4,(64*128+64)*4+4)),png:png.type,wrongClip,shift:centerX(end)-centerX(start),repeat,clipped,glass,clips:baker.clips};
  }finally{baker.dispose()}
 });
 assert.ok(result.syncReject,'sync factory rejects textures');assert.ok(result.maskOk,'textured alpha MASK binary coverage');assert.ok(result.textureParity,'textured tiled parity');assert.ok(result.opaqueOk,'base texture and OPAQUE alpha');assert.ok(result.tiledParity,'tiled animation / palette / 1x and 2x parity');assert.equal(result.largeCount,4096);assert.ok(result.glassParity,'tiled alpha blend parity');assert.deepEqual(result.corner,[0,0,0,0]);assert.equal(result.center[3],255);assert.notDeepEqual(result.center,result.recolored);assert.equal(result.a,4096);assert.equal(result.c,1024);assert.equal(result.png,'image/png');assert.ok(result.wrongClip);assert.equal(result.shift,16);assert.ok(result.repeat);assert.ok(result.clipped);assert.deepEqual(result.clips,[{name:'Slide',duration:1}]);assert.ok(Math.abs(result.glass[3]-128)<=1,'half-alpha material');for(let i=0;i<3;i++)assert.ok(Math.abs(result.glass[i]-result.center[i])<=3,'straight alpha RGB');console.log('SB.01 capture browser checks passed',result);
}finally{await browser?.close();server.close()}

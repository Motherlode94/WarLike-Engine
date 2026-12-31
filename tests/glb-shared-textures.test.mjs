import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb,getTextureImage} from '../js/assets/real-models-3d.js';
test('mechanical Tactical Pack parts share one embedded image and decode it once',async()=>{
 const raw=readFileSync(new URL('../assets/free/warlike/tactical-pack/military-combat-bipedal-mecha.glb',import.meta.url));
 const g=parseGlb(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 const textures=g.parts.map(p=>p.texture).filter(Boolean);assert.ok(textures.length>10);
 assert.equal(new Set(textures).size,1,'multipart model must not copy its multi-megabyte PNG per part');
 const previous=globalThis.createImageBitmap;let decoded=0;
 globalThis.createImageBitmap=async blob=>{decoded++;return {bytes:blob.size}};
 try{const images=await Promise.all(textures.map(getTextureImage));assert.equal(decoded,1);assert.equal(new Set(images).size,1)}
 finally{if(previous===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=previous}
});

// PERF P0b — GPU textures shared between models by external URL. The mock
// load stands in for decode + texImage2D; remove stands in for deleteTexture.
import {createSharedTextureCache3d} from '../js/core/viewport-3d-renderer.js';
const mockGl=()=>{
 const deleted=[];let uploads=0;
 const cache=createSharedTextureCache3d({remove:texture=>deleted.push(texture)});
 const load=bytes=>async()=>({texture:{id:++uploads},bytes});
 return {cache,deleted,load,uploads:()=>uploads};
};
const atlas={url:'assets/atlas.png',wrapS:10497,wrapT:10497};
test('two models referencing the same texture URL upload it once',async()=>{
 const gl=mockGl();
 // Both leases are taken before either load resolves, as in ensureModel.
 const a=gl.cache.acquire(atlas,gl.load(4096));
 const b=gl.cache.acquire({...atlas},gl.load(4096));
 const [ta,tb]=await Promise.all([a.promise,b.promise]);
 assert.equal(gl.uploads(),1,'one GPU upload for two models');
 assert.equal(ta,tb,'both models draw with the same texture object');
 assert.deepEqual(gl.cache.stats(),{uploads:1,shared:1,bytes:4096,entries:1},'bytes counted once, not per model');
 // Before/after on the same two-model scene: per-model uploads (the old
 // path, still available with view3d.sharedTextures=false) versus shared.
 console.log('PERF P0b two models, one atlas:',{before:{textureUploads:2,textureBytes:8192},after:{textureUploads:gl.cache.stats().uploads,textureBytes:gl.cache.stats().bytes,sharedTextures:gl.cache.stats().shared}});
 gl.cache.release(a);
 assert.equal(gl.deleted.length,0,'releasing one model keeps the texture alive for the other');
 assert.deepEqual(gl.cache.stats(),{uploads:1,shared:0,bytes:4096,entries:1});
 gl.cache.release(b);
 assert.deepEqual(gl.deleted,[ta],'releasing the last model deletes the texture exactly once');
 assert.deepEqual(gl.cache.stats(),{uploads:1,shared:0,bytes:0,entries:0});
 gl.cache.release(b);
 assert.equal(gl.deleted.length,1,'a double release deletes nothing more');
});
test('eviction while the shared texture is still loading deletes it on arrival',async()=>{
 const gl=mockGl();let finish;
 const lease=gl.cache.acquire(atlas,()=>new Promise(resolve=>{finish=()=>resolve({texture:{id:'late'},bytes:1024})}));
 await Promise.resolve(); // let the load start, still in flight
 gl.cache.release(lease);
 assert.equal(gl.cache.stats().entries,0,'evicted entry leaves the cache at once');
 finish();
 assert.equal(await lease.promise,null,'a dead model never receives the texture');
 assert.deepEqual(gl.deleted,[{id:'late'}],'the late upload is deleted, not leaked');
 assert.deepEqual(gl.cache.stats(),{uploads:1,shared:0,bytes:0,entries:0});
 // A model arriving after the eviction uploads afresh.
 const again=gl.cache.acquire(atlas,gl.load(1024));
 assert.ok(await again.promise);assert.equal(gl.cache.stats().uploads,2);
 gl.cache.release(again);assert.equal(gl.deleted.length,2);
});
test('same URL with a different wrap mode is a different GPU texture',async()=>{
 const gl=mockGl();
 const repeat=gl.cache.acquire(atlas,gl.load(64));
 const clamp=gl.cache.acquire({...atlas,wrapS:33071,wrapT:33071},gl.load(64));
 const [a,b]=await Promise.all([repeat.promise,clamp.promise]);
 assert.equal(gl.uploads(),2);assert.notEqual(a,b);
 assert.equal(gl.cache.stats().bytes,128);
 gl.cache.release(repeat);gl.cache.release(clamp);
 assert.equal(gl.deleted.length,2);
});
test('a failed shared load rejects every waiter and the next model retries',async()=>{
 const gl=mockGl();let attempts=0;
 const flaky=async()=>{if(++attempts===1)throw Error('decode failed');return {texture:{id:'ok'},bytes:32}};
 const a=gl.cache.acquire(atlas,flaky),b=gl.cache.acquire(atlas,flaky);
 await assert.rejects(a.promise,/decode failed/);
 await assert.rejects(b.promise,/decode failed/);
 assert.equal(gl.cache.stats().entries,0,'the failed entry does not poison the cache');
 gl.cache.release(a);gl.cache.release(b);
 assert.equal(gl.deleted.length,0,'nothing was uploaded, nothing is deleted');
 const retry=gl.cache.acquire(atlas,flaky);
 assert.deepEqual(await retry.promise,{id:'ok'});
 gl.cache.release(retry);assert.deepEqual(gl.deleted,[{id:'ok'}]);
});
test('renderer wires the cache with a fallback switch and unique-byte stats',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/view3d\.sharedTextures!==false/,'view3d.sharedTextures=false restores per-model uploads');
 assert.match(src,/sharedTextureCache\.acquire\(descriptor/);
 assert.match(src,/for\(const lease of entry\.textureLeases\|\|\[\]\)sharedTextureCache\.release\(lease\)/,'disposeModel releases leases instead of deleting shared textures');
 assert.match(src,/textureUploads,sharedTextures:shared\.shared/,'modelGpuStats exposes the upload and sharing counters');
});

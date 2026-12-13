import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAssetTaskQueue,parseGlb,parseGlbAsync,createGeometryCache,geometryBufferBytes} from '../js/assets/real-models-3d.js';

test('bounded FIFO asset queue releases slots after rejection',async()=>{
 const schedule=createAssetTaskQueue(2),started=[],release=[];
 const tasks=[0,1,2,3].map(i=>schedule(()=>{started.push(i);return new Promise((resolve,reject)=>{release[i]=()=>i===0?reject(Error('expected')):resolve(i)})}));
 const completion=Promise.allSettled(tasks);
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 await tick();assert.deepEqual(started,[0,1]);
 release[0]();await tick();assert.deepEqual(started,[0,1,2]);
 release[1]();await tick();assert.deepEqual(started,[0,1,2,3]);
 release[2]();release[3]();
 const result=await completion;
 assert.equal(result[0].status,'rejected');assert.deepEqual(result.slice(1).map(x=>x.value),[1,2,3]);
 assert.throws(()=>createAssetTaskQueue(0),/positive integer/);
});

test('async parser preserves geometry, textures, rig and validation',async()=>{
 const bytes=readFileSync(new URL('../assets/free/warlike/tactical-pack/military-combat-bipedal-mecha.glb',import.meta.url));
 const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 const sync=parseGlb(buffer),asyncGeometry=await parseGlbAsync(buffer);
 assert.deepEqual(asyncGeometry,sync);
 assert.equal(await parseGlbAsync(buffer,{validateOnly:true}),null);
 await assert.rejects(parseGlbAsync(new ArrayBuffer(16)),/GLB 2.0 invalide/);
 assert.equal((await parseGlbAsync(buffer)).triangleCount,sync.triangleCount);
});

test('geometry cache counts shared backing stores once and tolerates cycles',()=>{
 const buffer=new ArrayBuffer(64),geometry={vertices:new Float32Array(buffer),uv:new Uint16Array(buffer),rig:{data:new ArrayBuffer(16)}};geometry.self=geometry;
 assert.equal(geometryBufferBytes(geometry),80);
});
test('geometry cache evicts least recently used settled geometry without invalidating references',async()=>{
 const cache=createGeometryCache({maxBytes:80,maxEntries:3});
 const a={vertices:new Float32Array(10)},b={vertices:new Float32Array(10)},c={vertices:new Float32Array(10)};
 await cache.set('a',Promise.resolve(a));await cache.set('b',Promise.resolve(b));await cache.get('a');
 await cache.set('c',Promise.resolve(c));
 assert.equal(cache.has('b'),false);assert.equal(await cache.get('a'),a);assert.equal(b.vertices.byteLength,40);
 assert.equal(cache.stats().retainedBytes,80);assert.equal(cache.stats().evictions,1);
});
test('pending geometry loads remain deduplicated and oversized results are not retained',async()=>{
 const cache=createGeometryCache({maxBytes:32,maxEntries:1});let resolve;
 const pending=new Promise(r=>resolve=r);cache.set('pending',pending);
 const other=Promise.resolve({data:new ArrayBuffer(64)});await cache.set('large',other);
 assert.equal(cache.get('pending'),pending);assert.equal(cache.has('large'),false);
 resolve({data:new ArrayBuffer(16)});await pending;assert.equal(cache.stats().retainedBytes,16);
 const failed=Promise.reject(Error('decode failed'));cache.set('failed',failed);await assert.rejects(failed);assert.equal(cache.has('failed'),false);
});

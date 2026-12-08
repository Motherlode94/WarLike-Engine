import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAssetTaskQueue,parseGlb,parseGlbAsync} from '../js/assets/real-models-3d.js';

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

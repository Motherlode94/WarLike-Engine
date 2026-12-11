import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fixture,profiles,preparePoseBenchmark,runPoseBenchmark} from '../scripts/animator-pose-benchmark-core.mjs';
test('real GLB pose benchmark exercises all profiles with independent skinning buffers',async()=>{
 const b=await readFile(new URL('../'+fixture,import.meta.url)),asset=preparePoseBenchmark(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 for(const profile of profiles){
  const options={profile,count:2,frames:3,warmup:1},a=runPoseBenchmark(asset,options),b=runPoseBenchmark(asset,options);
  assert.equal(a.poseCalls,6);assert.equal(a.deformCalls,6);assert.equal(a.checksum,b.checksum);
  assert.ok(a.allocatedOutputBytes>0&&a.triangles>0&&a.skins>0);
  assert.ok(Number.isFinite(a.totalMs.p95)&&a.totalMs.p95>=0);
 }
 assert.throws(()=>runPoseBenchmark(asset,{count:251}),/count/);
});

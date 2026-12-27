import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('all 23 shipped Tactical Pack GLBs load, animate, instantiate, persist and resolve export dependencies',()=>{
 const result=spawnSync(process.execPath,[new URL('../scripts/check-tactical-pack.mjs',import.meta.url).pathname],{encoding:'utf8',timeout:120000,maxBuffer:2*1024*1024});
 assert.equal(result.status,0,result.stderr||result.stdout);
 const report=JSON.parse(result.stdout);assert.equal(report.status,'PASS');assert.equal(report.models,23);assert.equal(report.nativePrefabs,23);assert.equal(report.clips,127);
});

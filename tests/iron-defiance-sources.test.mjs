import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

test('55 Iron Defiance sources resolve to real GLBs and 6 stay review-required',()=>{
 const result=spawnSync(process.execPath,[new URL('../scripts/check-iron-defiance-sources.mjs',import.meta.url).pathname],
  {encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024});
 assert.equal(result.status,0,result.stderr||result.stdout);
 const report=JSON.parse(result.stdout);
 assert.equal(report.records,61);
 assert.equal(report.verifiedGlb,55);
 assert.deepEqual(report.reviewRequired.map(r=>r.name).sort(),
  ['crawler-zombie','heavy-military-logistics','horror-monster','mutant-brute-zombie','shotgun-breacher','walker-zombie']);
 assert.equal(report.characters.length,14);
 assert.ok(report.characters.every(c=>c.totalSlots===55));
 assert.equal(report.vehicles.length,22);
 assert.equal(report.visualCertification,false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {runScaleCase,scalingRatio,SCALE_TIERS} from '../scripts/perf-rts-scale.mjs';

test('scale tiers cover the 50/100/200/300 units Hardi asked for',()=>{
 assert.deepEqual(SCALE_TIERS,[50,100,200,300]);
});

test('small deterministic case crosses carved obstacles identically twice',()=>{
 const a=runScaleCase(20,{steps:180});
 const b=runScaleCase(20,{steps:180});
 assert.equal(a.invalid,0);
 assert.equal(a.accepted,20);
 assert.equal(a.moved,20);
 assert.ok(a.obstacles>100,'obstacle field is present, unlike the flat bench');
 assert.equal(a.checksum,b.checksum,'same layout and orders give the same final positions');
 assert.equal(a.passed,true);
});

test('scaling ratio separates linear from quadratic growth',()=>{
 const cases=[{count:100,updateMs:{p95:2}},{count:300,updateMs:{p95:6}}];
 assert.equal(scalingRatio(cases),3);
 assert.equal(scalingRatio([{count:100,updateMs:{p95:0}}]),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkAnimator,createBenchmarkGraph,scenarios} from '../scripts/bench-animator.mjs';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
test('benchmark fixtures are valid and exercise real Animator frames',()=>{
 for(const scenario of scenarios){
  const graph=createBenchmarkGraph(scenario);
  assert.deepEqual(inspectAnimatorGraph(graph),[]);
  const report=benchmarkAnimator({scenario,count:2,frames:48,warmup:2});
  assert.equal(report.steps,96);
  assert.ok(report.samples>=96);
  assert.ok(report.events>0);
  assert.ok(report.transitionFrames>0);
  assert.equal(report.layerFrames,scenario==='layers4'?384:0);
  assert.ok(Number.isFinite(report.wallMs.p95)&&report.wallMs.p95>=0);
  assert.ok(Number.isFinite(report.checksum));
 }
});
test('benchmark refuses unbounded workloads',()=>{
 for(const options of [{count:0},{count:1001},{frames:601},{warmup:121},{scenario:'unknown'}])assert.throws(()=>benchmarkAnimator({scenario:'blend1d',count:1,...options}));
});

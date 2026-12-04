import test from 'node:test';
import assert from 'node:assert/strict';
import {createRuntimeProfiler} from '../js/core/runtime-profiler.js';
import {perfCounterStats,formatPerfCounter,PERF_COUNTER_KEY} from '../js/core/perf-counter.js';

test('the counter averages the last second and reads the newest complete frame',()=>{
 let t=0;const p=createRuntimeProfiler({now:()=>t});p.start();
 for(let i=0;i<80;i++){const end=p.frame(i*20,{mode:'3d',phase:'editor'});p.draw(30);p.draw(6);if(i===79)p.draw(3);end()}
 const frames=p.recent(120);assert.equal(frames.length,80);assert.equal(p.recent(5).length,5);
 const s=perfCounterStats(frames,{cull:{objects:12,culled:5,shadowOnly:1}});
 assert.equal(Math.round(s.fps),50);assert.equal(s.frameMs,20);
 assert.equal(s.drawCalls,3);assert.equal(s.triangles,13);
 assert.equal(s.visible,7);assert.equal(s.objects,12);
 // Editor frames never enter the Play report.
 assert.equal(p.report().frames,0);
});

test('unmeasured values are shown as « — », never as zero',()=>{
 const s=perfCounterStats([{frameMs:16}]);
 assert.equal(s.triangles,null);assert.equal(s.visible,null);
 const lines=formatPerfCounter(s);
 assert.match(lines[0],/^63 FPS · 16\.0 ms$/);
 assert.equal(lines[1],'— tris · — draw calls');
 assert.equal(lines[2],'— / — objets visibles');
 assert.match(formatPerfCounter({fps:9.9,frameMs:101},{idle:true})[0],/9\.9 FPS · 101\.0 ms · repos/);
 assert.deepEqual(perfCounterStats([]),{fps:null,frameMs:null,triangles:null,drawCalls:null,visible:null,objects:null});
});

test('the preference key is an editor preference, never a project key',()=>{
 assert.ok(!/^warlike\.(hub\.project|save\.v1|prefs\.v1)/.test(PERF_COUNTER_KEY));
});

test('the frame pacer tells when the editor is quiet (the counter marks throttled images « repos »)',async()=>{
 const {createFramePacer}=await import('../js/core/frame-pacing.js');
 const pacer=createFramePacer({activeMs:1500});
 assert.equal(pacer.quiet(100),true);
 pacer.activity(1000);assert.equal(pacer.quiet(2000),false);assert.equal(pacer.quiet(2600),true);
});

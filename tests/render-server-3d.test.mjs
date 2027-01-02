import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createResourceRegistry3d,createFrameGovernor3d,screenLodLevel3d,shadowCasterWorth3d,sortDrawEntries3d,GOVERNOR_STEPS_3D} from '../js/core/render-server-3d.js';

test('shared resources are created once and disposed at the last lease',()=>{
 const disposed=[];
 const registry=createResourceRegistry3d({dispose:value=>disposed.push(value)});
 let creations=0;
 const a=registry.acquire('tex|hull.png',()=>{creations++;return 'gpu-tex'});
 const b=registry.acquire('tex|hull.png',()=>{creations++;return 'other'});
 assert.equal(a,b);assert.equal(creations,1);
 assert.equal(registry.release(a),false);assert.deepEqual(disposed,[]);
 assert.equal(registry.release(b),true);assert.deepEqual(disposed,['gpu-tex']);
 assert.equal(registry.stats().sharedHits,1);
});

test('screen LOD triggers at RTS camera distances with hysteresis',()=>{
 assert.equal(screenLodLevel3d(400),0);
 assert.equal(screenLodLevel3d(120),1);
 assert.equal(screenLodLevel3d(40),2);
 // Sitting on a threshold must not pop every frame.
 assert.equal(screenLodLevel3d(160,0),0,'inside the hysteresis band from above');
 assert.equal(screenLodLevel3d(180,1),1,'inside the hysteresis band from below');
 assert.equal(screenLodLevel3d(200,1),0);
 assert.equal(screenLodLevel3d(Number.NaN),0);
});

test('tiny casters skip shadow passes, large ones always cast',()=>{
 assert.equal(shadowCasterWorth3d(3),false);
 assert.equal(shadowCasterWorth3d(7),true);
 assert.equal(shadowCasterWorth3d(200),true);
 assert.equal(shadowCasterWorth3d(Infinity),true);
});

test('opaque draws sort by state key, stable for equal keys',()=>{
 const entries=[{sortKey:'b',id:1},{sortKey:'a',id:2},{sortKey:'b',id:3},{id:4}];
 assert.deepEqual(sortDrawEntries3d(entries).map(e=>e.id),[4,2,1,3]);
});

test('governor steps quality down under sustained slow frames and recovers',()=>{
 const governor=createFrameGovernor3d();
 let now=0;
 // 100 ms frames (10 FPS): each step needs 700 ms of sustained slowness.
 for(let i=0;i<40;i++){now+=100;governor.update(100,now)}
 assert.equal(governor.step,GOVERNOR_STEPS_3D.length-1);
 assert.equal(governor.policy.localShadows,false);
 assert.equal(governor.policy.bloom,false);
 // Fast frames again: steps come back one at a time, no oscillation.
 for(let i=0;i<200;i++){now+=8;governor.update(8,now)}
 assert.equal(governor.step,0);
 assert.equal(governor.policy.localShadows,true);
});

test('governor ignores pauses and holds quality at 60 FPS',()=>{
 const governor=createFrameGovernor3d();
 let now=0;
 for(let i=0;i<300;i++){now+=16.7;governor.update(16.7,now)}
 assert.equal(governor.step,0);
 governor.update(2000,now+2000);
 assert.equal(governor.step,0,'a tab-switch pause is not slowness');
});

test('renderer is wired to the render server policies',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/createFrameGovernor3d/,'governor imported');
 assert.match(src,/screenLodLevel3d\(skinPixels/,'catalog LOD follows screen size');
 assert.match(src,/shadowCasterWorth3d\(skinPixels\)/,'tiny casters filtered');
 assert.match(src,/sortDrawEntries3d\(opaqueDraws\)/,'opaque draws sorted by state');
 assert.match(src,/mesh\.doubleSided===false/,'backface culling only for single-sided materials');
 assert.match(src,/governorPolicy\.localShadows/,'local shadows budgeted');
 assert.match(src,/lastRenderServerStats/,'server stats exposed for measurement');
 const models=readFileSync(new URL('../js/assets/real-models-3d.js',import.meta.url),'utf8');
 assert.match(models,/doubleSided:json\.materials/,'GLB import captures doubleSided');
});

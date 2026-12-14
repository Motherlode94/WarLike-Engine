import test from 'node:test';
import assert from 'node:assert/strict';
import {GAIA_TERRAIN_SCHEMA,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {previewTerrainCut,applyTerrainCut} from '../js/core/gaia-terrain-cut.js';
const fixture=()=>({id:9,enabled:true,terrainRevision3d:1,terrainHeightfield:{schema:GAIA_TERRAIN_SCHEMA,resolution:33,size:16,height:8,offsetX:0,offsetZ:0,heights:Array(33*33).fill(.5),paint:Array(33*33).fill('grass')}});
const input={points:[{x:-3,z:0},{x:0,z:0},{x:3,z:0}],width:2,depth:1,falloff:1};
test('preview is deterministic, bounded, and reversible on existing terrain',()=>{
 const e=fixture(),t=e.terrainHeightfield,before=structuredClone(t),p=previewTerrainCut(e,input);
 assert.ok(p.changedSamples>0);assert.deepEqual(t,before);
 assert.deepEqual(p,previewTerrainCut(structuredClone(e),input));
 assert.equal(applyTerrainCut(p,[e]),p.changedSamples);assert.equal(heightfieldAt3d(t,0,0),3);
 assert.equal(heightfieldAt3d(t,0,5),4);assert.deepEqual(t.paint,before.paint);assert.equal(e.terrainRevision3d,2);
 applyTerrainCut(p,[e],{reverse:true});assert.deepEqual(t,before);assert.equal(e.terrainRevision3d,3);
});
test('refuses insufficient resolution, floor underflow and tile boundaries without changing terrain',()=>{
 const e=fixture(),before=structuredClone(e);
 assert.throws(()=>previewTerrainCut(e,{...input,width:.2}),/resolution/);
 assert.throws(()=>previewTerrainCut(e,{...input,depth:5}),/minimum/);
 assert.throws(()=>previewTerrainCut(e,{...input,points:[{x:0,z:0},{x:7,z:0}]}),/boundary/);
 assert.deepEqual(e,before);
});
test('stale or malformed plans cannot partially mutate terrain',()=>{
 const e=fixture(),p=previewTerrainCut(e,input),c=p.patches[0].changes.at(-1);
 e.terrainHeightfield.heights[c.index]+=.01;const before=structuredClone(e);
 assert.throws(()=>applyTerrainCut(p,[e]),/Stale/);assert.deepEqual(e,before);
 p.patches[0].changes[0].after=-1;
 assert.throws(()=>applyTerrainCut(p,[e]),/Invalid terrain cut samples/);assert.deepEqual(e,before);
});

test('linear trace preserves angular control segments and cuts the common junction only once',()=>{
 const e=fixture(),p=previewTerrainCut(e,{points:[{x:-4,z:0},{x:0,z:0},{x:0,z:4}],width:2,depth:1,falloff:.5,pathMode:'linear'});
 applyTerrainCut(p,[e]);
 assert.equal(heightfieldAt3d(e.terrainHeightfield,-3,0),3);
 assert.equal(heightfieldAt3d(e.terrainHeightfield,0,0),3);
 assert.equal(heightfieldAt3d(e.terrainHeightfield,0,3),3);
 assert.equal(heightfieldAt3d(e.terrainHeightfield,-3,3),4);
});
test('linear trace supports reversible entrance and exit ramps',()=>{
 const e=fixture(),before=structuredClone(e.terrainHeightfield);
 const p=previewTerrainCut(e,{points:[{x:-4,z:0},{x:4,z:0}],width:2,depth:1,falloff:1,pathMode:'linear',startRamp:2,endRamp:2});
 applyTerrainCut(p,[e]);
 for(const [x,y] of [[-4,4],[-3,3.5],[-2,3],[0,3],[2,3],[3,3.5],[4,4]])assert.equal(heightfieldAt3d(e.terrainHeightfield,x,0),y);
 applyTerrainCut(p,[e],{reverse:true});assert.deepEqual(e.terrainHeightfield,before);
});
test('linear and smooth wall profiles have different intermediate heights',()=>{
 const a=fixture(),b=fixture(),opts={points:[{x:-4,z:0},{x:4,z:0}],width:2,depth:1,falloff:2,pathMode:'linear'};
 applyTerrainCut(previewTerrainCut(a,{...opts,wallProfile:'linear'}),[a]);
 applyTerrainCut(previewTerrainCut(b,{...opts,wallProfile:'smooth'}),[b]);
 assert.equal(heightfieldAt3d(a.terrainHeightfield,0,1.5),3.25);
 assert.equal(heightfieldAt3d(b.terrainHeightfield,0,1.5),3.15625);
});
test('invalid profile or overlapping ramps fail without mutation',()=>{
 const e=fixture(),before=structuredClone(e);
 for(const opts of [{pathMode:'unknown'},{wallProfile:'unknown'},{startRamp:-1},{startRamp:4,endRamp:4}])assert.throws(()=>previewTerrainCut(e,{...input,...opts}));
 assert.deepEqual(e,before);
});

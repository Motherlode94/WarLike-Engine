import test from 'node:test';
import assert from 'node:assert/strict';
import {GAIA_TERRAIN_SCHEMA,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {previewTerrainRefinement,applyTerrainRefinement,terrainResolutionDiagnostics} from '../js/core/gaia-terrain-refinement.js';
const fixture=()=>({id:4,terrainRevision3d:5,terrainHeightfield:{schema:GAIA_TERRAIN_SCHEMA,resolution:3,size:8,height:8,offsetX:0,offsetZ:0,heights:[0,.25,.5,.5,.75,1,1,.5,0],paint:['soil','soil','grass','soil','grass','rock','rock','grass','sand']}});
test('refines existing grid without losing original samples, geometry extent or paint',()=>{
 const e=fixture(),before=structuredClone(e),plan=previewTerrainRefinement(e,2);
 assert.deepEqual(e,before);assert.equal(plan.after.resolution,5);
 for(let z=0;z<3;z++)for(let x=0;x<3;x++)assert.equal(plan.after.heights[z*2*5+x*2],plan.before.heights[z*3+x]);
 for(const x of [-4,-2,0,2,4])for(const z of [-4,-2,0,2,4])assert.ok(Math.abs(heightfieldAt3d(plan.before,x,z)-heightfieldAt3d(plan.after,x,z))<1e-8);
 applyTerrainRefinement(e,plan);assert.equal(terrainResolutionDiagnostics(e).spacing,2);assert.equal(e.terrainRevision3d,6);
 applyTerrainRefinement(e,plan,{reverse:true});assert.deepEqual(e.terrainHeightfield,before.terrainHeightfield);assert.equal(e.terrainRevision3d,7);
});
test('refuses unsupported resolution, stale previews and modified targets',()=>{
 const e=fixture();assert.throws(()=>previewTerrainRefinement(e,129),/limit/);
 const p=previewTerrainRefinement(e);e.terrainHeightfield.heights[0]=.1;const before=structuredClone(e);
 assert.throws(()=>applyTerrainRefinement(e,p),/Stale/);assert.deepEqual(e,before);
 const f=fixture(),q=previewTerrainRefinement(f);q.after.heights[0]=.8;
 assert.throws(()=>applyTerrainRefinement(f,q),/target/);assert.deepEqual(f,fixture());
});

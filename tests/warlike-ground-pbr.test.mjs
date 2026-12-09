import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOME_COLORS,GROUND_SURFACES,groundTextureSampler,groundTexturePixels,groundPbrSampler,groundPbrPixels} from '../scripts/assets/warlike-ground-textures.mjs';
test('all 96 PBR profiles have periodic bounded maps and unchanged albedo',()=>{
 for(const b of Object.keys(BIOME_COLORS))for(const s of Object.keys(GROUND_SURFACES)){
  const p=groundPbrSampler(b,s,17),a=groundTextureSampler(b,s,17);
  for(const t of [0,.125,.5,.75,1]){
   assert.deepEqual(p(0,t),p(1,t));assert.deepEqual(p(t,0),p(t,1));
   const m=p(t,t);assert.deepEqual(m.albedo,a(t,t));
   assert.ok(Object.values(m).flat().every(v=>Number.isInteger(v)&&v>=0&&v<=255));
   assert.equal(m.orm[2],0);
   assert.equal(m.height[0],m.height[1]);assert.equal(m.height[1],m.height[2]);
   const n=m.normal.map(v=>v/255*2-1);
   assert.ok(Math.abs(Math.hypot(...n)-1)<.01);assert.ok(n[2]>=0);
  }
 }
});
test('raster is deterministic and legacy albedo bytes are preserved',()=>{
 const a=groundPbrPixels('temperate','gravel',32,9);
 assert.deepEqual(a,groundPbrPixels('temperate','gravel',32,9));
 assert.deepEqual(a.albedo,groundTexturePixels('temperate','gravel',32,9));
 assert.notDeepEqual(a.height,groundPbrPixels('temperate','gravel',32,10).height);
 assert.ok(Object.values(a).every(v=>v.length===32*32*3));
 assert.throws(()=>groundPbrPixels('temperate','gravel',999));
});

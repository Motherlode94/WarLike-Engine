import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOME_COLORS,GROUND_SURFACES,groundTextureSampler,groundTexturePixels} from '../scripts/assets/warlike-ground-textures.mjs';
test('all 96 texture profiles repeat seamlessly and return RGB values',()=>{
 assert.equal(Object.keys(BIOME_COLORS).length*Object.keys(GROUND_SURFACES).length,96);
 for(const biome of Object.keys(BIOME_COLORS))for(const surface of Object.keys(GROUND_SURFACES)){
  const s=groundTextureSampler(biome,surface,7);
  for(const t of [0,.125,.5,.75,1]){
   assert.deepEqual(s(0,t),s(1,t));
   assert.deepEqual(s(t,0),s(t,1));
   assert.ok(s(t,t).every(v=>Number.isInteger(v)&&v>=0&&v<=255));
  }
 }
});
test('deterministic raster and distinct seeds',()=>{
 const a=groundTexturePixels('temperate','ground',32,1);
 assert.equal(a.length,32*32*3);
 assert.deepEqual(a,groundTexturePixels('temperate','ground',32,1));
 assert.notDeepEqual(a,groundTexturePixels('temperate','ground',32,2));
 assert.throws(()=>groundTexturePixels('unknown','ground',32));
 assert.throws(()=>groundTexturePixels('temperate','ground',99999));
});

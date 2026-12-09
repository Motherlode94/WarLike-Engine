import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainBiomePresets,terrainBiomeSettings,terrainReliefPresets,reliefSettings} from '../js/core/gaia-terrain-generator.js';
import {WORLD_2D_PRESETS,world2dSettings} from '../js/core/gaia-2d.js';

test('TERR.01 profiles resolve to supported Gaia presets in all views',()=>{
 assert.equal(Object.keys(terrainBiomePresets).length,12);
 for(const id of Object.keys(terrainBiomePresets)){
  for(const view of ['side','top','iso']){
   const b=terrainBiomeSettings(id,{view,size:200});
   assert.ok(terrainReliefPresets.includes(b.relief.preset));
   assert.ok(Object.hasOwn(WORLD_2D_PRESETS[view],b.world.preset));
   assert.equal(world2dSettings({...b.world,view}).preset,b.world.preset);
   assert.equal(reliefSettings(b.relief).height,b.relief.height);
   assert.ok(b.paint.soilSlope<=b.paint.rockSlope);
  }
 }
});
test('profiles return independent settings and bound relief height',()=>{
 for(const id of Object.keys(terrainBiomePresets)){
  for(const size of [-1,10,200,1000,1e9,NaN]){
   const b=terrainBiomeSettings(id,{size});
   assert.ok(b.relief.height>=1&&b.relief.height<=320);
  }
 }
 const b=terrainBiomeSettings('desert');b.paint.sandHeight=0;
 assert.equal(terrainBiomeSettings('desert').paint.sandHeight,320);
 assert.throws(()=>terrainBiomeSettings('unknown'),/Biome inconnu/);
 assert.throws(()=>terrainBiomeSettings('__proto__'),/Biome inconnu/);
});

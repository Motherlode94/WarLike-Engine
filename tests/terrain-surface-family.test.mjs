import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {terrainPngPixels} from './terrain-png-pixels.mjs';
import {warlikeRegistryModels3d,warlikeRegistrySprites2d} from '../js/assets/warlike-collection-index.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {tileAtlasEntity2d} from '../js/core/tile-atlas-2d.js';
import {terrainBrush2d,paintTileArea2d,connectTerrains2d} from '../js/core/tilemap-2d.js';
import {gameRuntimeFiles} from '../js/core/game-build.js';
const root=new URL('../',import.meta.url);
const families=warlikeRegistrySprites2d.filter(a=>a.tileAtlas2d?.terrains?.length).map(a=>a.family);
for(const family of new Set(families)){
 test(family+': published maps, sample GLBs, atlases, normal convention and exact border pixels',async()=>{
  const base='assets/free/warlike/'+family+'/',manifest=JSON.parse(await readFile(new URL(base+'manifest.json',root)));
  assert.equal(manifest.atlases.length,6);
  const image=async descriptor=>{const bytes=await readFile(new URL(base+descriptor.file,root));assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);return terrainPngPixels(bytes)};
  for(const material of manifest.materials){
   assert.equal(material.normalConvention,'OpenGL');assert.deepEqual(material.ormChannels,['occlusion','roughness','metallic']);
   for(const [kind,map] of Object.entries(material.maps)){
    const png=await image(map);assert.equal(png.width,material.resolution);assert.equal(png.height,material.resolution);
    for(let i=0;i<png.width;i++){assert.deepEqual(png.pixel(i,0),png.pixel(i,png.height-1));assert.deepEqual(png.pixel(0,i),png.pixel(png.width-1,i))}
    if(kind==='normal')for(let i=0;i<png.data.length;i+=3*97){const n=[0,1,2].map(j=>png.data[i+j]/255*2-1);assert(Math.abs(Math.hypot(...n)-1)<.008)}
   }
  }
  for(const atlas of manifest.atlases){const png=await image(atlas);
   for(const f of atlas.frames){assert(f.x>=2&&f.y>=2&&f.x+f.width+2<=png.width&&f.y+f.height+2<=png.height);assert.equal(f.uv.u0,f.x/png.width);
    for(let y=0;y<f.height;y++)assert.deepEqual(png.pixel(f.x-1,f.y+y),png.pixel(f.x,f.y+y));
   }
  }
 });
 test(family+': native catalogue GLBs expose real material maps; transition tools remain serializable',async()=>{
  const model=warlikeRegistryModels3d.find(a=>a.family===family),bytes=await readFile(new URL(model.url,root));
  const geometry=parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{baseUrl:'https://warlike.example/'+model.url.slice(2)});
  assert.equal(prefab3d(model.id,99).collision3d,false);assert.equal(geometry.triangleCount,2);assert.equal(geometry.materialWarnings?.length||0,0);
  const sprite=warlikeRegistrySprites2d.find(a=>a.family===family&&a.view==='top'),entity=tileAtlasEntity2d(sprite,1);
  assert(entity.tilemap2d.terrains.length>0);const kind=terrainBrush2d(entity.tilemap2d,'terrain:0');
  paintTileArea2d(entity,{col:0,row:0},{col:2,row:2},kind,'rectangle');connectTerrains2d(entity.tilemap2d);
  assert.equal(Object.keys(entity.tilemap2d.cells).length,9);assert.deepEqual(JSON.parse(JSON.stringify(entity)),entity);
  const used=sprite.tileAtlas2d.url.slice(2),unused=model.url.slice(2),maps=model.textureFiles.map(u=>u.slice(2));
  assert.deepEqual(gameRuntimeFiles([used,unused,...maps],{project:{scenes:[{entities:[entity]}]}}),[used]);
  const used3d=gameRuntimeFiles([used,unused,...maps],{project:{scenes:[{entities:[{model3dId:model.id}]}]}});
  assert(used3d.includes(unused));assert(maps.every(u=>used3d.includes(u)));assert(!used3d.includes(used));
 });
}

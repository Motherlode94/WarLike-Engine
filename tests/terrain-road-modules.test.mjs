import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {terrainPngPixels} from './terrain-png-pixels.mjs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {prefab2dEntity} from '../js/core/scene.js';
import {solidCollider2d} from '../js/core/physics-2d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {getAsset} from '../js/assets/catalog.js';
import {gameRuntimeFiles} from '../js/core/game-build.js';
const root=new URL('../',import.meta.url),base='assets/free/warlike/road-modules/';
const manifest=JSON.parse(await readFile(new URL(base+'manifest.json',root)));
const hash=b=>createHash('sha256').update(b).digest('hex');
test('TERR.07: road geometry and independent markings keep their source triangles, real textures and neutral prefabs',async()=>{
 assert.equal(manifest.models.length,36);assert.equal(manifest.sprites.length,144);
 for(const a of manifest.models){
  const b=await readFile(new URL(a.url,root));assert.equal(hash(b),a.sha256);assert.equal(b.length,a.bytes);
  const g=parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),{baseUrl:'https://warlike.example/'+a.url.slice(2)});
  assert.equal(g.triangleCount,a.triangles);for(const p of g.parts){assert(p.texture);for(let i=1;i<p.vertices.length;i+=6)assert.equal(p.vertices[i],0);}
  for(const path of a.textureFiles)assert((await readFile(new URL(path,root))).length>0);
  const entity=prefab3d(a.id,1);assert.equal(entity.collision3d,false);assert.equal(entity.solid3d,false);
  const marking=a.triangles===2;assert.equal(marking,g.parts.every(p=>p.alphaMode==='BLEND'));
 }
});
test('TERR.07: all cardinal road junctions join exact pixels at 64 and 32 px/m; isometric images use their own projection',async()=>{
 const images=new Map();
 for(const s of manifest.sprites){
  const b=await readFile(new URL(base+s.file,root));assert.equal(hash(b),s.sha256);const p=terrainPngPixels(b),a=getAsset(s.id);
  assert.equal(p.width,s.pixelsPerMetre*6*(s.view==='iso'?2:1));assert.equal(p.height,s.pixelsPerMetre*6);
  assert.equal(a.sourceWidth,p.width);assert.equal(a.sourceHeight,p.height);assert.equal(a.pixelsPerMetre,s.pixelsPerMetre);const entity=prefab2dEntity(s.id,1);assert.equal(entity.w,384*(s.view==='iso'?2:1));assert.equal(entity.h,384);assert.equal(solidCollider2d(entity),false);
  if(s.view==='iso'){assert.equal(p.pixel(0,0)[3],0);assert.equal(a.perspective,'isometric');}
  else images.set(s.id,p);
 }
 for(const family of ['asphalt-worn','laterite-track'])for(const ppm of [64,32])for(let a=0;a<16;a++)for(let b=0;b<16;b++){
  const x=images.get(`warlike-road-${family}-${a}-top-${ppm}`),y=images.get(`warlike-road-${family}-${b}-top-${ppm}`);
  if(!!(a&2)===!!(b&8))for(let i=0;i<x.height;i++)assert.deepEqual(x.pixel(x.width-1,i),y.pixel(0,i));
  if(!!(a&4)===!!(b&1))for(let i=0;i<x.width;i++)assert.deepEqual(x.pixel(i,x.height-1),y.pixel(i,0));
 }
});
test('TERR.07: export carries only selected road PNGs or the selected GLB and shared PBR inputs',()=>{
 const a=manifest.models[0],s=manifest.sprites[0],unused=manifest.models.at(-1),paths=[a.url,...a.textureFiles,unused.url,base+s.file].map(p=>p.replace(/^\.\//,''));
 const road=gameRuntimeFiles(paths,{project:{scenes:[{entities:[{model3dId:a.id}]}]}});
 assert(road.includes(a.url.slice(2)));assert(a.textureFiles.every(p=>road.includes(p.slice(2))));assert(!road.includes(unused.url.slice(2)));assert(!road.includes(base+s.file));
 const sprite=gameRuntimeFiles(paths,{project:{scenes:[{entities:[{assetId:s.id}]}]}});assert.deepEqual(sprite,[base+s.file]);
});

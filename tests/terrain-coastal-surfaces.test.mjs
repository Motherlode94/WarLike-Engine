import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {terrainPngPixels} from './terrain-png-pixels.mjs';
const root=new URL('../assets/free/warlike/coastal-surfaces/',import.meta.url),manifest=JSON.parse(await readFile(new URL('manifest.json',root)));
test('TERR.08 shoreline masks retain straight-alpha sand RGB and leave water placement independent',async()=>{
 let blended=0,transparent=0;
 for(const a of manifest.atlases){const png=terrainPngPixels(await readFile(new URL(a.file,root))),sand=a.frames.find(f=>f.profile==='wet-sand'&&f.variant===0),frames=a.frames.filter(f=>f.transition==='sand-water-mask');assert.equal(frames.length,16);
  for(const f of frames)for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
   const p=png.pixel(f.x+x,f.y+y),base=png.pixel(sand.x+x,sand.y+y);if(!base[3])continue;
   assert.deepEqual(p.slice(0,3),base.slice(0,3));if(p[3]>0&&p[3]<255)blended++;if(p[3]===0)transparent++;
  }
 }
 assert(blended>1000);assert(transparent>1000);
 assert.equal(manifest.materials.length,28);assert(!manifest.materials.some(m=>/water/.test(m.profile)));
});

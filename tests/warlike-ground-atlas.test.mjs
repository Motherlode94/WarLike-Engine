import test from 'node:test';
import assert from 'node:assert/strict';
import {BIOME_COLORS} from '../scripts/assets/warlike-ground-textures.mjs';
import {GROUND_ATLAS_VIEWS,buildGroundAtlas} from '../scripts/assets/warlike-ground-atlas.mjs';
const pixel=(a,x,y)=>Array.from(a.data.subarray((y*a.width+x)*4,(y*a.width+x)*4+4));
test('36 atlas profiles contain 1152 unique frames per resolution',()=>{
 const ids=new Set();
 for(const b of Object.keys(BIOME_COLORS))for(const v of GROUND_ATLAS_VIEWS){
  const a=buildGroundAtlas(b,v,32);
  assert.equal(a.frames.length,32);assert.equal(a.data.length,a.width*a.height*4);
  for(const f of a.frames){
   assert.ok(!ids.has(f.id));ids.add(f.id);
   assert.ok(f.x>=2&&f.y>=2&&f.x+f.width+2<=a.width&&f.y+f.height+2<=a.height);
   assert.equal(f.width,v==='iso'?64:32);assert.equal(f.height,32);
   assert.equal(pixel(a,f.x+f.width/2,f.y+f.height/2)[3],255);
   assert.equal(pixel(a,f.x,f.y)[3],v==='iso'?0:255);
   assert.deepEqual(pixel(a,f.x-1,f.y+f.height/2),pixel(a,f.x,f.y+f.height/2));
  }
 }
 assert.equal(ids.size,1152);
});
test('64 px/m atlas is deterministic; variants have distinct samples',()=>{
 const a=buildGroundAtlas('temperate','top',64),b=buildGroundAtlas('temperate','top',64);
 assert.deepEqual(a,b);
 const [f,g]=a.frames;
 assert.notDeepEqual(Array.from({length:16},(_,i)=>pixel(a,f.x+16+i,f.y+32)),Array.from({length:16},(_,i)=>pixel(a,g.x+16+i,g.y+32)));
 assert.throws(()=>buildGroundAtlas('unknown','top',64));
 assert.throws(()=>buildGroundAtlas('temperate','top',128));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedAnimatedCorners3d,compactAnimatedStream3d} from '../js/core/instancing-3d.js';

const vertex=(x,y)=>[x,y,0,0,0,1];
const part={vertices:new Float32Array([...vertex(0,0),...vertex(1,0),...vertex(1,1),...vertex(0,0),...vertex(1,1),...vertex(0,1)]),motion:{indices:[0,1,2,0,2,3]},texcoords:new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1])};
test('indexing preserves every triangle corner and animated pose',()=>{
 const indexed=indexedAnimatedCorners3d(part);
 assert.equal(indexed.corners.length,4);
 assert.deepEqual([...indexed.indices],[0,1,2,0,2,3]);
 for(const [stream,stride] of [[part.vertices,6],[part.texcoords,2]]){
  const packed=compactAnimatedStream3d(stream,indexed.corners,stride);
  const expanded=Array.from(indexed.indices).flatMap(i=>Array.from(packed.slice(i*stride,(i+1)*stride)));
  assert.deepEqual(expanded,Array.from(stream));
 }
 const pose=part.vertices.map((v,i)=>v+(part.motion.indices[Math.floor(i/6)]+1)*.25);
 const packed=compactAnimatedStream3d(pose,indexed.corners,6);
 assert.deepEqual(Array.from(indexed.indices).flatMap(i=>Array.from(packed.slice(i*6,(i+1)*6))),Array.from(pose));
});
test('UV and source vertex identity prevent unsafe merging',()=>{
 const seam={...part,texcoords:part.texcoords.slice()};
 seam.texcoords[6]=.5;
 assert.equal(indexedAnimatedCorners3d(seam).corners.length,5);
 const distinct={...part,motion:{indices:[0,1,2,4,5,3]}};
 assert.equal(indexedAnimatedCorners3d(distinct),null);
});
test('secondary material map seams remain distinct',()=>{
 const uv=part.texcoords.slice();uv[6]=.5;
 assert.equal(indexedAnimatedCorners3d({...part,materialMaps:{normal:{texcoords:uv}}}).corners.length,5);
});
test('nonanimated parts retain existing draw path',()=>{
 assert.equal(indexedAnimatedCorners3d({...part,motion:null}),null);
});

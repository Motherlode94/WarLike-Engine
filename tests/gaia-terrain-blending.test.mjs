import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainBlendWeights,terrainSplatMap,terrainNatureLook} from '../js/core/gaia-terrain-look.js';
import {initializeEditableTerrain,terrainSurfaceMesh3d} from '../js/core/gaia-terrain-sculpt.js';
test('categorical paint becomes normalized weights, including corners and implicit snow',()=>{
 const paint=['grass','soil','rock','sand','snow','grass','soil','rock','snow'];
 for(let z=0;z<3;z++)for(let x=0;x<3;x++)for(let r=0;r<=4;r++){
  const w=terrainBlendWeights(paint,3,x,z,r);
  assert.ok(w.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  assert.ok(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-12);
 }
 assert.deepEqual(terrainBlendWeights(paint,3,1,1,0),[0,0,0,0,1]);
 assert.ok(terrainBlendWeights(paint,3,1,1,1).every(v=>v>0));
 const s=terrainSplatMap(paint,3,1);
 assert.equal(s.data.length,36);
 assert.equal(s.implicit,'snow');
 for(let i=0;i<9;i++){
  const w=terrainBlendWeights(paint,3,i%3,Math.floor(i/3),1);
  assert.ok(Math.abs(1-s.data.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)-w[4])<1e-6);
 }
 assert.throws(()=>terrainSplatMap(paint,258));
});
test('opt-in blending changes only vertex colors; legacy and reopened settings stay stable',()=>{
 const o={x:0,y:0,w:1280,depth3d:1280};
 const t=initializeEditableTerrain(o,{resolution:5});
 for(let z=0;z<5;z++)for(let x=0;x<5;x++)t.paint[z*5+x]=x<2?'grass':'rock';
 const old=terrainSurfaceMesh3d(t,{seed:7}),zero=terrainSurfaceMesh3d(t,{seed:7,blendRadius:0});
 assert.deepEqual(old,zero);
 const before=JSON.stringify(t),look=terrainNatureLook({seed:7,blendRadius:2});
 const mix=terrainSurfaceMesh3d(t,look);
 assert.deepEqual(old.vertices,mix.vertices);
 assert.notDeepEqual(old.colors,mix.colors);
 assert.ok(mix.colors.every(Number.isFinite));
 assert.equal(JSON.stringify(t),before);
 assert.deepEqual(mix,terrainSurfaceMesh3d(JSON.parse(before),JSON.parse(JSON.stringify(look))));
});

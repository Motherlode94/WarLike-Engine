import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chooseCatalogLod3d,compatibleStaticLod3d,unusedModelBuffers3d} from '../js/core/instancing-3d.js';

const lods=[{level:1,distance:40,triangles:3767},{level:2,distance:110,triangles:1664}];

test('catalog LOD selection follows entry distances with hysteresis',()=>{
 assert.equal(chooseCatalogLod3d(lods,10),0);
 assert.equal(chooseCatalogLod3d(lods,39),0);
 assert.equal(chooseCatalogLod3d(lods,50),1);
 assert.equal(chooseCatalogLod3d(lods,200),2);
 assert.equal(chooseCatalogLod3d(lods,42,1),1,'stays in LOD1 just past the threshold');
 assert.equal(chooseCatalogLod3d(lods,37,1),1,'hysteresis holds LOD1 within 10%');
 assert.equal(chooseCatalogLod3d(lods,30,1),0);
 assert.equal(chooseCatalogLod3d(lods,100,2),2,'hysteresis holds LOD2 within 10%');
 assert.equal(chooseCatalogLod3d(null,500),0);
 assert.equal(chooseCatalogLod3d(lods,Number.NaN),0);
});

test('static LOD guard rejects scale jumps and heavier meshes',()=>{
 const master={triangleCount:6984,normalizedSize:[1,.5,.4],normalizationScale:8};
 assert.equal(compatibleStaticLod3d(master,{triangleCount:3767,normalizedSize:[1,.5,.4],normalizationScale:8}),true);
 assert.equal(compatibleStaticLod3d(master,{triangleCount:3767,normalizedSize:[1,.62,.4],normalizationScale:8}),false,'12% size drift would visibly jump');
 assert.equal(compatibleStaticLod3d(master,{triangleCount:9000,normalizedSize:[1,.5,.4],normalizationScale:8}),false);
 assert.equal(compatibleStaticLod3d(master,null),false);
});

test('catalog LOD buffers stay resident while their master is referenced',()=>{
 const cache=new Map([['tank',{lastUsedFrame:0}],['tank-lod1',{lastUsedFrame:0}],['tank-lod2',{lastUsedFrame:0}],['other',{lastUsedFrame:0}]]);
 const unused=unusedModelBuffers3d(cache,[{assetId:'tank'}],1000);
 assert.deepEqual(unused,['other']);
});

test('LOD wiring: synthetic registration, renderer swap, export inclusion',()=>{
 const models=readFileSync(new URL('../js/assets/real-models-3d.js',import.meta.url),'utf8');
 assert.match(models,/registerCatalogLods\(asset\)/);
 assert.match(models,/lodOf:asset\.id/,'synthetic LOD entries stay out of the library list');
 const renderer=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(renderer,/chooseCatalogLod3d\(asset\.lods,distance/);
 assert.match(renderer,/catalogLods!==false/,'per-object opt-out from the Inspector');
 assert.match(renderer,/compatibleStaticLod3d\(cached\.geometry,lower\.geometry\)/,'incompatible LOD falls back to master');
 const build=readFileSync(new URL('../js/core/game-build.js',import.meta.url),'utf8');
 assert.match(build,/for\(const lod of asset\.lods\|\|\[\]\)/,'exported games include LOD files');
});

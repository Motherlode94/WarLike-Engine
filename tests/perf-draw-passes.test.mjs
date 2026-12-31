import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntimeProfiler} from '../js/core/runtime-profiler.js';
import {mergeOpaqueParts3d} from '../js/core/instancing-3d.js';

const part=(over={})=>({vertices:new Float32Array(18).fill(1),materialName:'Hull',color:[1,1,1,1],roughness:.8,metallic:0,unlit:false,emissive:[0,0,0],materialMaps:{},normalScale:1,occlusionStrength:1,alphaMode:'OPAQUE',alphaCutoff:.5,...over});

test('profiler attributes draw calls and triangles to their pass',()=>{
 const profiler=createRuntimeProfiler({now:()=>0});
 profiler.start();
 const end=profiler.frame(16,{mode:'3d'});
 profiler.draw(300,'triangles','shadow-sun');
 profiler.draw(600,'triangles','shadow-local');
 profiler.draw(900,'triangles','main-opaque');
 profiler.draw(30,'triangles');
 end();
 const frame=profiler.recent(1)[0];
 assert.equal(frame.drawCalls,4);
 assert.equal(frame.triangles,610);
 assert.deepEqual(frame.passes['shadow-sun'],{drawCalls:1,triangles:100,points:0});
 assert.deepEqual(frame.passes['shadow-local'],{drawCalls:1,triangles:200,points:0});
 assert.deepEqual(frame.passes['main-opaque'],{drawCalls:1,triangles:300,points:0});
 assert.deepEqual(frame.passes.main,{drawCalls:1,triangles:10,points:0});
 const sum=Object.values(frame.passes).reduce((n,p)=>n+p.drawCalls,0);
 assert.equal(sum,frame.drawCalls,'pass breakdown sums to the total');
});

test('opaque primitives of one node and material merge into one part',()=>{
 const tex={url:'hull.png'};
 const parts=[
  part({texture:tex,texcoords:new Float32Array(6),motion:{nodeIndex:3,indices:new Uint32Array([0,1,2]),positions:new Float32Array(9),normals:new Float32Array(9)}}),
  part({texture:tex,texcoords:new Float32Array(6),motion:{nodeIndex:3,indices:new Uint32Array([0,2,1]),positions:new Float32Array(9),normals:new Float32Array(9)}}),
  part({texture:tex,texcoords:new Float32Array(6),motion:{nodeIndex:4,indices:new Uint32Array([0,1,2]),positions:new Float32Array(9),normals:new Float32Array(9)}}),
 ];
 const merged=mergeOpaqueParts3d(parts);
 assert.equal(merged.length,2,'same node merges, turret node stays separate');
 assert.equal(merged[0].vertices.length,36);
 assert.equal(merged[0].texcoords.length,12);
 assert.deepEqual([...merged[0].motion.indices],[0,1,2,3,5,4],'motion indices offset by merged positions');
 assert.equal(merged[0].motion.positions.length,18);
 assert.equal(merged[1].motion.nodeIndex,4);
});

test('merge never crosses material, texture, alpha mode or skinning',()=>{
 const a=part({texture:{url:'a.png'},texcoords:new Float32Array(6)});
 const cases=[
  part({materialName:'Glass',texture:a.texture,texcoords:new Float32Array(6)}),
  part({texture:{url:'b.png'},texcoords:new Float32Array(6)}),
  part({alphaMode:'MASK',texture:a.texture,texcoords:new Float32Array(6)}),
  part({alphaMode:'BLEND',texture:a.texture,texcoords:new Float32Array(6)}),
  part({texture:a.texture,texcoords:new Float32Array(6),motion:{nodeIndex:0,joints:new Uint16Array(4),indices:new Uint32Array(3),positions:new Float32Array(9),normals:null}}),
  part({color:[1,0,0,1],texture:a.texture,texcoords:new Float32Array(6)}),
 ];
 for(const other of cases)assert.equal(mergeOpaqueParts3d([a,other]).length,2);
 assert.equal(mergeOpaqueParts3d([part(),part()]).length,1,'static untextured opaque merges');
});

test('renderer labels every replay pass and filters shadow casters once',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 for(const pass of ['shadow-sun','shadow-local','main-opaque','main-transparent','camera-stack','secondary','preview'])
  assert.match(src,new RegExp("currentPass='"+pass+"'"),pass+' pass is labelled');
 assert.match(src,/view3d\.lastPassStats=/,'pass breakdown is exposed');
 assert.match(src,/const castShadow=object\?shadowCasting\(object\)!=='off'/,'Cast Shadows Off is honoured by both shadow passes');
 assert.match(src,/entry\.castShadow!==false&&entry\.inShadow!==false/,'sun pass uses the shared predicate');
 assert.match(src,/entry\.castShadow!==false&&!entry\.object\?\.lightType/,'local pass uses the shared predicate');
 assert.match(src,/rigidGlb\?entry\.boundsSphere/,'rigid GLB casters get per-face culling');
 assert.match(src,/ghostShadow:true,castShadow:true/,'ghost shadow entry is counted and cast');
 const models=readFileSync(new URL('../js/assets/real-models-3d.js',import.meta.url),'utf8');
 assert.match(models,/mergeOpaqueParts3d\(parts\)/,'GLB load merges opaque primitives');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGlb} from '../js/assets/real-models-3d.js';
import * as sampling from '../js/core/gltf-animation.js';
import {animationCertificate} from '../scripts/imported-animation-certificate.mjs';

const bytes=await readFile(new URL('../assets/free/quaternius/universal-animation-library/ual1-standard.glb',import.meta.url));
const load=()=>parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
// Reuse the exact function serialized into Chromium, with the GLB decoded from
// disk instead of fetched. No editor globals or source files are rewritten.
async function certificate(geometry,sampler=sampling){
 const previous=globalThis.__WARLIKE_IMPORT__;
 globalThis.__WARLIKE_IMPORT__=async name=>{
  if(name==='/js/assets/real-models-3d.js')return {getModelGeometry:async()=>geometry};
  if(name==='/js/core/gltf-animation.js')return sampler;
  throw Error('Unexpected import: '+name);
 };
 try{return await animationCertificate('ual-fixture');}
 finally{if(previous===undefined)delete globalThis.__WARLIKE_IMPORT__;else globalThis.__WARLIKE_IMPORT__=previous;}
}

test('all 43 real imported clips produce 129 repeatable poses without modifying their source',async()=>{
 const first=await certificate(load()),reopened=await certificate(load());
 assert.equal(first.clips.length,43);
 assert.ok(first.clips.every(c=>c.poses.length===3&&c.poses.every(h=>/^[a-f0-9]{64}$/.test(h))));
 assert.ok(first.bindError<1e-4);assert.ok(first.walkMotion>.005);
 assert.deepEqual(reopened,first);
});

test('certification rejects a broken animation channel and a model without a skin',async()=>{
 const invalid=load();invalid.rig.animations[0].channels[0].values[0]=NaN;
 await assert.rejects(certificate(invalid),/Nonfinite/);
 const staticModel=load();staticModel.rig.skins=[];
 await assert.rejects(certificate(staticModel),/no skinned animation/);
});

test('a changing clock cannot certify a frozen mesh',async()=>{
 await assert.rejects(certificate(load(),{...sampling,deformGlbParts:g=>g.parts.map(p=>p.vertices)}),/did not deform/);
});

test('certification detects sampling that overwrites imported vertex data',async()=>{
 let changed=false;
 await assert.rejects(certificate(load(),{...sampling,deformGlbParts:(g,pose)=>{
  const result=sampling.deformGlbParts(g,pose);
  if(!changed){g.parts[0].vertices[0]+=.01;changed=true;}
  return result;
 }}),/changed the imported rig or source geometry/);
});

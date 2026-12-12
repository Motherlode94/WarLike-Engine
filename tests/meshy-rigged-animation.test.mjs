import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';
import {readGlbJSON} from '../scripts/assets/audit-meshy-realistic.mjs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {filterAssetRecords} from '../js/core/asset-browser.js';

const root=new URL('../',import.meta.url);
const rigged=models.filter(a=>a.sourceVariant==='rigged');

test('Meshy animated catalogue exposes exactly the ten inspected rigged assets',()=>{
 assert.equal(rigged.length,10);
 assert.deepEqual(filterAssetRecords(models,{animated:true}).map(a=>a.id).sort(),rigged.map(a=>a.id).sort());
 for(const a of rigged)assert.deepEqual(a.animationClips,['Armature'],a.id);
});

test('Meshy rigged GLBs have real skins, joints and decodable animation channels',async()=>{
 for(const a of rigged){
  const bytes=await readFile(new URL(a.url,root));
  const doc=readGlbJSON(bytes);
  assert.equal(doc.skins.length,1,a.id);
  const joints=doc.skins[0].joints;
  assert.equal(joints.length,a.observedJointCount,a.id);
  assert.equal(new Set(joints).size,joints.length,a.id);
  const boneNames=new Set(joints.map(i=>doc.nodes[i]?.name));
  for(const name of ['Hips','Spine','Spine1','RightArm','RightForeArm','RightHand'])assert.ok(boneNames.has(name),a.id+' '+name);
  assert.deepEqual(doc.animations.map(c=>c.name),a.animationClips,a.id);
  assert.ok(doc.nodes.some(n=>n.skin===0&&Number.isInteger(n.mesh)),a.id+' bound mesh');
  const clip=doc.animations[0];
  assert.ok(clip.channels.length>0,a.id);
  for(const channel of clip.channels){
   assert.ok(joints.includes(channel.target.node),a.id+' target joint');
   assert.ok(clip.samplers[channel.sampler],a.id+' valid sampler');
  }
  const native=parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{animationSourceOnly:true});
  assert.deepEqual(native.rig.animations.map(c=>c.name),a.animationClips,a.id);
  assert.ok(native.rig.animations[0].duration>0,a.id);
  assert.ok(native.rig.animations[0].channels.length>0,a.id);
 }
});

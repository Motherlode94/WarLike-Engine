import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {warlikeMilitaryModels3d} from '../js/assets/warlike-military.js';
import {MILITARY} from '../scripts/assets/warlike-characters/military.mjs';

const meta=JSON.parse(readFileSync(new URL('../assets/free/warlike/military/metadata.json',import.meta.url),'utf8'));
const soldiers=warlikeMilitaryModels3d.filter(e=>e.category==='Characters');

test('the soldiers\' metadata.json is up to date with the GLB files',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-military-metadata.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.spritePixelsPerMetre,64);
});

test('every soldier of the catalogue is described once, under its catalogue id, with the hash of its GLB',()=>{
 assert.deepEqual(meta.models.map(m=>m.id),soldiers.map(e=>e.id));
 assert.equal(meta.counts.models,MILITARY.length);assert.equal(meta.counts.armed,MILITARY.filter(s=>s.weaponBone).length);
 for(const m of meta.models){const file=readFileSync(new URL('../'+m.glb.url.slice(2),import.meta.url)),entry=soldiers.find(e=>e.id===m.id);
  assert.equal(createHash('sha256').update(file).digest('hex'),m.glb.sha256,m.id);assert.equal(file.length,m.glb.bytes,m.id);
  assert.equal(m.glb.url,entry.url);assert.equal(m.glb.triangles,entry.triangles,m.id)}
});

test('nodes, sockets and clips match the catalogue; pivots are finite and the feet are on the ground',()=>{
 for(const m of meta.models){const entry=soldiers.find(e=>e.id===m.id),names=new Set(m.nodes.map(n=>n.name));
  assert.equal(names.size,m.nodes.length,m.id+' node names are unique');
  assert.deepEqual(m.sockets.map(s=>s.name),entry.rig.sockets,m.id);assert.deepEqual(m.clips.map(c=>c.name),entry.animationClips,m.id);
  assert.equal(m.nodes.filter(n=>n.kind==='bone'||n.kind==='face-bone'||n.kind==='prop-bone').length,entry.rig.bones,m.id);
  for(const n of m.nodes){assert.ok(n.pivot.every(Number.isFinite),m.id+' '+n.name);assert.ok(n.parent===null||names.has(n.parent),m.id+' '+n.name)}
  for(const c of m.clips)assert.ok(c.duration>0&&c.nodes>0,m.id+' '+c.name);
  assert.equal(m.bounds.min[1],0,m.id+' stands on the ground');assert.ok(m.size.height>1.5&&m.size.height<2.6,m.id+' '+m.size.height);
  assert.equal(m.weapon.held,!!entry.weapon,m.id);
  if(m.weapon.held){const hand=m.sockets.find(s=>s.name==='Socket_RightHand'),grip=m.sockets.find(s=>s.name==='Socket_Weapon');
   assert.deepEqual(grip.position,hand.position,m.id+': at rest the weapon grip is in the right hand');assert.equal(m.clips.length,25)}else assert.equal(m.clips.length,23)}
});

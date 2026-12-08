// WarLike Originals · Mercenaires et cellule armée (MRC.01): ten models, their prefabs and the isolation of the lot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {warlikeMercenaryModels3d as models,warlikeMercenaryPrefabs as prefabs} from '../js/assets/warlike-mercenaries.pending.js';
const DIR='assets/free/warlike/mercenaries',sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex'),meta=JSON.parse(readFileSync(DIR+'/metadata.json','utf8'));
const glb=f=>{const b=readFileSync(f),n=b.readUInt32LE(12);assert.equal(b.subarray(0,4).toString(),'glTF',f);return JSON.parse(b.subarray(20,20+n).toString('utf8'))};
test('the generated files are up to date',()=>{execFileSync('node',['scripts/assets/build-warlike-mercenaries.mjs','--check'],{stdio:'pipe'})});
test('ten models, five per fictional faction, real GLB files matching their hashes',()=>{assert.equal(models.length,10);assert.equal(new Set(models.map(m=>m.id)).size,10);for(const f of ['pmc','cell'])assert.equal(models.filter(m=>m.faction.id===f).length,5);
 for(const m of models){const f=m.url.slice(2);glb(f);assert.equal(sha(f),m.sha256);assert.equal(readFileSync(f).length,m.bytes);assert.ok(m.triangles<=9000);assert.equal(m.author,'WarLike Originals');assert.equal(m.license,'CC0-1.0');assert.equal(m.faction.fictional,true);assert.ok(existsSync(m.thumbnailUrl.slice(2)),m.id)}});
test('shared rig and clips; armed models carry a Weapon node and the rifle grip',()=>{for(const m of models){const j=glb(m.url.slice(2));assert.equal(j.skins.length,1);assert.ok(j.nodes.some(n=>n.name==='mixamorig:Hips'));for(const c of ['Idle','Walk','Run','Aim','Attack','Death'])assert.ok(j.animations.some(a=>a.name===c),m.id+' '+c);
  const armed=m.weapon!=='none';assert.equal(j.nodes.some(n=>n.name==='Weapon'),armed,m.id);assert.equal(m.rig.grip,armed?'rifle':'none');assert.ok(m.rig.height>1.5&&m.rig.height<2)}});
test('no clip moves the root',()=>{const j=glb(DIR+'/merc-contractor.glb'),roots=new Set(j.scenes[0].nodes);for(const a of j.animations)for(const ch of a.channels)assert.ok(!roots.has(ch.target.node)||j.nodes[ch.target.node].name==='mixamorig:Hips',a.name)});
test('one native prefab per model',()=>{assert.equal(prefabs.length,10);const ids=new Set(models.map(m=>m.id));for(const p of prefabs){assert.ok(ids.has(p.components.assetId));assert.equal(p.id,p.components.assetId+'-prefab')}});
test('metadata matches the catalogue module',()=>{assert.equal(meta.counts.models,10);for(const s of meta.models){assert.equal(s.glb.sha256,models.find(m=>m.id===s.id).sha256);assert.ok(s.sockets.length>=3,s.id)}});
test('the lot is isolated and the soldiers are untouched',()=>{for(const f of ['js/assets/real-models-3d.js','js/assets/catalog.js','js/ui/visual-asset-packs.js','js/assets/warlike-collection-index.js'])assert.ok(!readFileSync(f,'utf8').includes('warlike-mercenar'),f);assert.ok(!existsSync('js/assets/warlike-mercenaries.js'))});

// WarLike Originals · OVNI (UFO.01): six craft, four crew members, their prefabs and the isolation of the lot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {warlikeUfoModels3d,warlikeUfoPrefabs} from '../js/assets/warlike-ufo.pending.js';
const DIR='assets/free/warlike/ufo',sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex'),meta=JSON.parse(readFileSync(DIR+'/metadata.json','utf8'));
const glb=f=>{const b=readFileSync(f),n=b.readUInt32LE(12);assert.equal(b.subarray(0,4).toString(),'glTF',f);return JSON.parse(b.subarray(20,20+n).toString('utf8'))};
const ships=warlikeUfoModels3d.filter(m=>m.category==='Vehicles'),crew=warlikeUfoModels3d.filter(m=>m.category==='Characters');
test('the generated files are up to date',()=>{execFileSync('node',['scripts/assets/build-warlike-ufo.mjs','--check'],{stdio:'pipe'})});
test('ten models: six craft and four crew members, real GLB files matching their hashes',()=>{assert.equal(ships.length,6);assert.equal(crew.length,4);assert.equal(new Set(warlikeUfoModels3d.map(m=>m.id)).size,10);
 for(const m of warlikeUfoModels3d){const f=m.url.slice(2);glb(f);assert.equal(sha(f),m.sha256);assert.equal(readFileSync(f).length,m.bytes);assert.equal(m.author,'WarLike Originals');assert.equal(m.license,'CC0-1.0');assert.ok(existsSync(m.thumbnailUrl.slice(2)),m.id)}});
test('craft: three states with the same nodes, two lighter LODs, sockets and recolourable paints',()=>{for(const m of ships){const main=glb(m.url.slice(2)),names=j=>j.nodes.map(n=>n.name).sort();
  for(const k of ['damagedLight','damaged']){const f=m.states[k].url.slice(2);assert.equal(sha(f),m.states[k].sha256);if(k==='damagedLight')assert.deepEqual(names(glb(f)),names(main),m.id)}
  let last=m.triangles;for(const l of m.lods){assert.equal(sha(l.url.slice(2)),l.sha256);assert.ok(l.triangles<last,m.id+' lod'+l.level);last=l.triangles}
  assert.ok(m.sockets.length>=2,m.id);assert.ok(m.hover&&m.hover.cruiseHeight>0,m.id);const mats=main.materials.map(x=>x.name);for(const p of ['Paint1','Paint2','Paint3'])assert.ok(mats.includes(p),m.id+' '+p)}});
test('the hull never moves and looping clips close',()=>{for(const m of ships){const j=glb(m.url.slice(2)),b=readFileSync(m.url.slice(2)),bin=b.subarray(20+b.readUInt32LE(12)+8),hull=j.nodes.findIndex(n=>n.name==='Hull');
  for(const a of j.animations){if(a.name==='Idle'){for(const ch of a.channels){const acc=j.accessors[a.samplers[ch.sampler].output];assert.deepEqual(acc.min,acc.max,m.id+' Idle is static')}continue}for(const ch of a.channels)assert.notEqual(ch.target.node,hull,m.id+' '+a.name);if(a.name!=='RotorSpin'&&a.name!=='SensorScan')continue;
   for(const ch of a.channels){const acc=j.accessors[a.samplers[ch.sampler].output],v=j.bufferViews[acc.bufferView],d=new Float32Array(bin.buffer.slice(bin.byteOffset+v.byteOffset+(acc.byteOffset||0),bin.byteOffset+v.byteOffset+(acc.byteOffset||0)+acc.count*4*4));for(let k=0;k<4;k++)assert.ok(Math.abs(Math.abs(d[k])-Math.abs(d[d.length-4+k]))<1e-3,m.id+' '+a.name)}}}});
test('crew: the shared rig of the characters and its clips',()=>{for(const m of crew){const j=glb(m.url.slice(2));assert.equal(j.skins.length,1);assert.ok(j.nodes.some(n=>n.name==='mixamorig:Hips'));for(const c of ['Idle','Walk','Run','Death'])assert.ok(j.animations.some(a=>a.name===c),m.id+' '+c);assert.ok(m.rig.height>1.5&&m.rig.height<2)}});
test('one native prefab per model, pointing at it',()=>{assert.equal(warlikeUfoPrefabs.length,10);const ids=new Set(warlikeUfoModels3d.map(m=>m.id));for(const p of warlikeUfoPrefabs){assert.ok(ids.has(p.components.assetId),p.id);assert.equal(p.id,p.components.assetId+'-prefab');assert.equal(p.components.meshShape,'glb');assert.ok(p.components.w>0&&p.components.h>0&&p.components.depth3d>0)}});
test('metadata matches the catalogue module',()=>{assert.equal(meta.counts.ships,6);assert.equal(meta.counts.crew,4);for(const s of [...meta.ships,...meta.crew]){const m=warlikeUfoModels3d.find(x=>x.id===s.id);assert.equal(s.glb.sha256,m.sha256)}for(const s of meta.ships)assert.ok(s.nodes.length>2&&s.clips.length>=2,s.id)});
test('the lot is isolated: no shared registry lists it and no historical file is touched',()=>{for(const f of ['js/assets/real-models-3d.js','js/assets/catalog.js','js/ui/visual-asset-packs.js','js/assets/warlike-collection-index.js'])assert.ok(!readFileSync(f,'utf8').includes('warlike-ufo'),f);assert.ok(!existsSync('js/assets/warlike-ufo.js'))});

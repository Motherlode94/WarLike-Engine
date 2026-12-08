// WarLike Originals · Horreur (HOR.01): the ten models, their own clips, their sounds and the isolation of the lot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {HORROR} from '../scripts/assets/warlike-characters/horror.mjs';
import {HORROR_CLIPS,VOICES,TRIANGLE_BUDGET} from '../scripts/assets/build-warlike-horror.mjs';
import {warlikeHorrorModels3d,warlikeHorrorSounds} from '../js/assets/warlike-horror.pending.js';
const DIR='assets/free/warlike/horror',sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex'),meta=JSON.parse(readFileSync(DIR+'/metadata.json','utf8')),audio=JSON.parse(readFileSync(DIR+'/audio.json','utf8'));
const glb=f=>{const b=readFileSync(f),n=b.readUInt32LE(12);return JSON.parse(b.subarray(20,20+n).toString('utf8'))};
test('the generated files are up to date',()=>{execFileSync('node',['scripts/assets/build-warlike-horror.mjs','--check'],{stdio:'pipe'})});
test('ten models, unique ids, real GLB files matching their hashes',()=>{assert.equal(HORROR.length,10);assert.equal(new Set(HORROR.map(h=>h.id)).size,10);assert.equal(warlikeHorrorModels3d.length,10);
 for(const m of warlikeHorrorModels3d){const f=m.url.slice(2);assert.ok(existsSync(f),f);assert.equal(readFileSync(f).subarray(0,4).toString(),'glTF');assert.equal(sha(f),m.sha256);assert.equal(readFileSync(f).length,m.bytes);assert.ok(m.triangles<=TRIANGLE_BUDGET);assert.equal(m.author,'WarLike Originals');assert.equal(m.license,'CC0-1.0');assert.ok(existsSync(m.thumbnailUrl.slice(2)))}});
test('every model carries the shared rig, the sockets and the four clips of the lot',()=>{for(const m of meta.models){const j=glb(m.glb.url.slice(2)),names=j.animations.map(a=>a.name);for(const c of ['Stance','Prowl','Alert','Strike','Recoil','Fall'])assert.ok(names.includes(c),m.id+' '+c);for(const c of ['Idle','Walk','Attack','Death'])assert.ok(names.includes(c));
  assert.equal(j.skins.length,1);assert.ok(j.nodes.some(n=>n.name==='mixamorig:Hips'));assert.ok(m.sockets.length>=3,m.id);assert.ok(m.size.height>1.5&&m.size.height<2.3,m.id+' '+m.size.height);assert.equal(m.glb.sha256,sha(m.glb.url.slice(2)))}});
test('looping clips of the lot come back to their first pose and no clip moves the root',()=>{const j=glb(DIR+'/ghoul.glb'),b=readFileSync(DIR+'/ghoul.glb'),bin=b.subarray(20+b.readUInt32LE(12)+8);
 const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4}[a.type];return {n,data:new Float32Array(bin.buffer.slice(bin.byteOffset+v.byteOffset+(a.byteOffset||0),bin.byteOffset+v.byteOffset+(a.byteOffset||0)+a.count*n*4))}};
 for(const c of [{name:'Stance'},{name:'Prowl'},{name:'Feed'}]){const a=j.animations.find(x=>x.name===c.name);for(const ch of a.channels){const {n,data}=read(a.samplers[ch.sampler].output);for(let k=0;k<n;k++)assert.ok(Math.abs(Math.abs(data[k])-Math.abs(data[data.length-n+k]))<1e-3,c.name+' '+j.nodes[ch.target.node].name)}}
 const roots=new Set(j.scenes[0].nodes);for(const a of j.animations)for(const ch of a.channels)assert.ok(!roots.has(ch.target.node)||j.nodes[ch.target.node].name==='mixamorig:Hips',a.name)});
test('every creature has its own body language: no two share a Stance, a Prowl or a Strike',()=>{const b=f=>{const x=readFileSync(f),n=x.readUInt32LE(12);return {j:JSON.parse(x.subarray(20,20+n).toString('utf8')),bin:x.subarray(20+n+8)}};
 for(const clip of ['Stance','Prowl','Alert','Strike','Recoil','Fall']){const seen=new Map();for(const m of meta.models){const {j,bin}=b(m.glb.url.slice(2)),a=j.animations.find(x=>x.name===clip),h=createHash('sha256');
   for(const ch of a.channels){if(j.nodes[ch.target.node].name.startsWith('Face_'))continue;const acc=j.accessors[a.samplers[ch.sampler].output],v=j.bufferViews[acc.bufferView];h.update(j.nodes[ch.target.node].name);h.update(bin.subarray(v.byteOffset+(acc.byteOffset||0),v.byteOffset+(acc.byteOffset||0)+v.byteLength))}
   const k=h.digest('hex');assert.ok(!seen.has(k),clip+': '+m.id+' = '+seen.get(k));seen.set(k,m.id)}}
 for(const m of meta.models){assert.ok(m.behaviour.temperament.length>20);assert.equal(m.behaviour.events.attack,'Strike')}assert.equal(new Set(meta.models.map(m=>m.behaviour.temperament)).size,10)});
test('transitions: one-shot clips start and end on the first frame of Stance, and no bone jumps between two frames',async()=>{const {behaviour}=await import('../scripts/assets/warlike-characters/horror-behaviours.mjs'),{pose}=await import('../scripts/assets/warlike-characters/animations.mjs');
 const ang=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3])))*180/Math.PI,diff=(A,B)=>Math.max(...Object.keys(A.rotations).map(k=>ang(A.rotations[k],B.rotations[k])));
 for(const h of HORROR){const cl=behaviour(h.id).clips,st=pose(cl[0].at(0));for(const c of cl){for(let i=0;i<c.frames;i++){const a=pose(c.at(i/c.frames)),b=pose(c.at(c.loop?((i+1)/c.frames)%1:(i+1)/c.frames));assert.ok(diff(a,b)<45,h.id+' '+c.name+' frame '+i+': '+diff(a,b).toFixed(0)+'°');assert.ok(Math.hypot(...a.offset.map((v,k)=>v-b.offset[k]))<.2,h.id+' '+c.name+' offset')}
   if(!c.loop){assert.ok(diff(st,pose(c.at(0)))<.5,h.id+' '+c.name+' start');if(c.name!=='Fall')assert.ok(diff(st,pose(c.at(1)))<.5,h.id+' '+c.name+' end')}
   for(let i=0;i<=c.frames;i++)for(const q of Object.values(pose(c.at(i/c.frames)).rotations))assert.ok(q.every(Number.isFinite),h.id+' '+c.name)}}});
test('the historical zombie of the characters is untouched and distinct',()=>{assert.ok(!HORROR.some(h=>h.id==='zombie'));assert.ok(existsSync('assets/free/warlike/characters/zombie.glb'))});
test('36 sounds: real Ogg Vorbis files matching the registry',()=>{assert.equal(audio.length,36);assert.deepEqual(warlikeHorrorSounds,audio);assert.equal(new Set(audio.map(s=>s.id)).size,36);
 for(const s of audio){const f=s.url.slice(2),b=readFileSync(f);assert.equal(b.subarray(0,4).toString(),'OggS',f);assert.ok(b.includes(Buffer.from('vorbis')));assert.equal(sha(f),s.sha256);assert.equal(b.length,s.bytes);assert.ok(s.duration>.1&&s.duration<=12);assert.equal(s.license,'CC0-1.0');assert.equal(s.author,'WarLike Originals')}
 assert.equal(readdirSync(DIR+'/audio').length,36)});
test('every voice event of every model points at an existing sound',()=>{const ids=new Set(audio.map(s=>s.id));for(const [role,v] of Object.entries(VOICES))for(const e of ['idle','alert','attack','hurt','death','step']){assert.ok(v[e]?.length,role+' '+e);for(const id of v[e])assert.ok(ids.has(id),role+' '+id)}
 for(const m of warlikeHorrorModels3d)for(const list of Object.values(m.voice))for(const id of list)assert.ok(ids.has(id))});
test('the lot is isolated: no shared registry lists it',()=>{for(const f of ['js/assets/real-models-3d.js','js/assets/catalog.js','js/ui/visual-asset-packs.js'])assert.ok(!readFileSync(f,'utf8').includes('warlike-horror'),f)});
test('no gameplay in the assets',()=>{for(const m of meta.models){const j=glb(m.glb.url.slice(2));assert.ok(!j.extensionsUsed?.length,m.id);assert.ok(!JSON.stringify(j.asset.extras).match(/damage|health|speed|ai"/i))}});

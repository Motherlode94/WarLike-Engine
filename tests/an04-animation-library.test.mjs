import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {buildReusableAnimationLibrary} from '../js/core/animation-library.js';
const load=p=>{const b=readFileSync(new URL('../'+p,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)).rig};
test('AN.04 aggregates actual native clips with source identity and filtering',()=>{
 const rig=load('assets/free/quaternius/universal-animation-library/ual1-standard.glb');
 const models=[{modelId:'a',rig},{modelId:'b',rig}];
 const rows=buildReusableAnimationLibrary(models);
 assert.equal(rows.length,86);assert.equal(new Set(rows.map(r=>r.key)).size,86);
 for(const row of rows){assert.equal(row.clip,rig.animations[row.clipIndex]);assert.equal(row.retargetVerified,false)}
 const filtered=buildReusableAnimationLibrary(models,{query:'Walk',category:'Déplacement'});
 assert.ok(filtered.length>0&&filtered.length<rows.length);
 assert.ok(filtered.every(r=>r.name.toLowerCase().includes('walk')&&r.category==='Déplacement'));
 assert.throws(()=>buildReusableAnimationLibrary([models[0],models[0]]),/dupliqué/);
});
test('AN.04 preserves duplicate clip names and original array indices',()=>{
 const clip={name:'Idle',duration:1,channels:[{}]};
 const rows=buildReusableAnimationLibrary([{modelId:'local',rig:{animations:[null,clip,clip]}}]);
 assert.deepEqual(rows.map(r=>r.clipIndex),[1,2]);
 assert.notEqual(rows[0].key,rows[1].key);
 assert.equal(rows[0].skinned,false);
});

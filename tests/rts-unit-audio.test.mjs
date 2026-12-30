// Sons RTS : tir par arme, explosion, voix d'unité, polyphonie
// bornée. Clips catalogue existants, deux factions mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const src=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSUnitAudio.wls',import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9300, api=null;
const ent=(name,values={})=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;
  // Audio Source de scène : spatial/mixer réglés dans l'Inspector.
  e.audioEnabled=true;e.audioClip='shot';e.audioLoop=false;
  e.warScripts=[{name:'RTSUnitAudio.wls',source:src,values}];
  return e;
};
const run=(list,seconds=0.1,step=0.05)=>{
  const ctx={entities:list,project:{scripts:[]},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const rt=new WarScriptRuntime();
  for(let t=0;t<seconds;t+=step)rt.update(step,ctx);
  assert.deepEqual(rt.errors,[]);
  api=rt.scriptsApi();
  return rt;
};
const fields=e=>e.warScripts[0].runtime.fields;
const call=(e,m,...a)=>api.call(e.id,'RTSUnitAudio',m,a);

test('compilation sans diagnostic, paramètres Inspector',()=>{
  assert.deepEqual(compileWarScript(src).diagnostics,[]);
  for(const p of ['weaponType','shotClip','heavyShotClip',
    'explosionClip','voiceOrderClip','voiceContactClip',
    'voiceHurtClip','voicePanicClip','shotVolume','voiceVolume',
    'maxShotsPerSecond','voiceCooldown'])
    assert.match(src,new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
});

test('tir, explosion, voix : déclenchement et clips',()=>{
  const a=ent('A');
  const b=ent('B',{weaponType:'machinegun',heavyShotClip:'explosion'});
  run([a,b],0.1);
  assert.equal(call(a,'PlayShot'),true);
  assert.equal(fields(a).lastClip,'shot');
  assert.equal(call(b,'PlayShot'),true);
  assert.equal(fields(b).lastClip,'explosion','arme lourde, clip dédié');
  assert.equal(call(a,'PlayExplosion'),true);
  assert.equal(fields(a).explosionsPlayed,1);
  assert.equal(call(a,'PlayVoice','order'),true);
  assert.equal(fields(a).lastVoice,'order');
  assert.equal(fields(a).voicesPlayed,1);
});

test('polyphonie bornée : rafale et voix anti-spam',()=>{
  const a=ent('A',{minShotInterval:0.2,voiceCooldown:2});
  run([a],0.1);
  assert.equal(call(a,'PlayShot'),true);
  assert.equal(call(a,'PlayShot'),false,'intervalle minimal');
  assert.equal(call(a,'PlayVoice','contact'),true);
  assert.equal(call(a,'PlayVoice','panic'),false,'une voix à la fois');
  run([a],2.2,0.1);
  assert.equal(call(a,'PlayVoice','panic'),true,'après cooldown');
  assert.equal(fields(a).lastVoice,'panic');
  assert.ok(fields(a).suppressedCount>=2);
});

test('voix désactivées et volume nul : rien ne joue',()=>{
  const a=ent('A',{voicesEnabled:false,shotVolume:0});
  run([a],0.1);
  assert.equal(call(a,'PlayVoice','hurt'),false);
  assert.equal(call(a,'PlayShot'),false);
  assert.equal(fields(a).shotsPlayed,0);
  assert.equal(fields(a).voicesPlayed,0);
});

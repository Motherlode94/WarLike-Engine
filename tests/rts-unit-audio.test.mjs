// Sons RTS : tir par arme, explosion, voix d'unité, polyphonie
// bornée. Clips catalogue existants, deux factions mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {audioClips} from '../js/core/audio-sources.js';
import {audio} from '../js/core/audio.js';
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
    'maxShotsPerSecond','voiceCooldown','voiceMinDuration'])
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

test('porte voix : fermée jusqu’à fin de lecture malgré cooldown court',()=>{
  // Cooldown 0,2 s mais durée plancher 3 s : pas de superposition.
  const a=ent('A',{voiceCooldown:0.2,voiceMinDuration:3});
  run([a],0.1);
  assert.equal(call(a,'PlayVoice','order'),true);
  assert.equal(fields(a).voiceGateSeconds,3);
  run([a],1,0.1);
  assert.equal(call(a,'PlayVoice','contact'),false,
    'clip encore en lecture, porte fermée');
  run([a],2.2,0.1);
  assert.equal(call(a,'PlayVoice','contact'),true,'après fin de lecture');
});

test('voix importée Inspector : routée vers le buffer importé, durée connue',()=>{
  const started=[];
  const node=()=>({connect(){},disconnect(){}});
  const saved={context:audio.context,master:audio.master,
    enabled:audio.enabled,ready:audio.ready};
  audio.enabled=true;audio.ready=true;audio.master=node();
  audio.context={state:'running',currentTime:0,
    createBufferSource(){const s={buffer:null,playbackRate:{value:1},
      connect(){},disconnect(){},start(){started.push(s)}};return s},
    createGain:()=>({gain:{value:0},...node()}),
    createStereoPanner:()=>({pan:{value:0},...node()})};
  try{
    // Assignée par nom de fichier importé dans l'Inspector.
    const a=ent('A',{voiceOrderClip:'ordre.wav',
      voiceCooldown:0.2,voiceMinDuration:0.1});
    a.audioClip='imported';a.audioFileName='ordre.wav';
    audioClips.set(a.id,{buffer:{duration:4},name:'ordre.wav'});
    // Sans buffer importé : aucun repli sur un bip catalogue.
    const b=ent('B',{voiceOrderClip:'imported',
      voiceCooldown:0.2,voiceMinDuration:0.1});
    b.audioClip='imported';b.audioFileName='absent.wav';
    run([a,b],0.1);
    assert.equal(call(b,'PlayVoice','order'),true);
    assert.equal(started.length,0,'pas de buffer, rien ne joue');
    assert.equal(call(a,'PlayVoice','order'),true);
    assert.equal(started.length,1,'buffer importé joué via PlayOneShot');
    assert.equal(started[0].buffer.duration,4);
    assert.equal(fields(a).lastVoiceDuration,4,'durée connue du clip');
    assert.equal(fields(a).voiceGateSeconds,4,
      'porte = durée du clip, pas le cooldown de 0,2 s');
    run([a,b],1,0.1);
    assert.equal(call(a,'PlayVoice','order'),false,
      'voix importée encore en lecture');
    run([a,b],3.2,0.1);
    // « imported » littéral route aussi vers le même buffer.
    fields(a).voiceOrderClip='imported';
    assert.equal(call(a,'PlayVoice','order'),true);
    assert.equal(started.length,2);
  }finally{
    audioClips.clear();
    Object.assign(audio,saved);
  }
});

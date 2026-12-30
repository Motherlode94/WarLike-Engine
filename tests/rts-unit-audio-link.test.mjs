// Raccord sons <-> gameplay : RTSUnitAudioLink observe les
// champs publiés combat/ordres/moral/santé (patron AmmoLink)
// et déclenche RTSUnitAudio, sans modifier ces scripts.
// Deux factions, mêmes règles ; polyphonie bornée par
// RTSUnitAudio + plafond de demandes par frame du lien.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const linkSrc=read('../examples/gameplay/3d/rts/RTSUnitAudioLink.wls');
const audioSrc=read('../examples/gameplay/3d/rts/RTSUnitAudio.wls');
const moraleSrc=read('../examples/gameplay/3d/rts/RTSUnitMorale.wls');
const soldierSrc=read('../examples/gameplay/3d/rts/RTSSoldierAI.wls');
const identitySrc=read('../examples/gameplay/3d/rts/RTSUnitIdentity.wls');
const scene=JSON.parse(read(
  '../examples/iron-defiance/cendre-01/warlike-scene.json'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
// Doublures fidèles aux champs publiés réels (combat/santé/
// ordres embarqués scène) : seuls les champs lus par le lien.
const combatStub=`using UnityEngine;
public class RTSUnitCombat : MonoBehaviour {
 public bool hasTarget = false; public int shotsFired = 0; }`;
const healthStub=`using UnityEngine;
public class RTSUnitHealth : MonoBehaviour {
 public float totalDamageReceived = 0f; public bool dead = false; }`;
const ordersStub=`using UnityEngine;
public class RTSUnitOrders : MonoBehaviour {
 public bool selected = false; }`;
let nextId=9400;
const ent=(name,linkValues={},audioValues={},factionId=0)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;
  e.audioEnabled=true;e.audioClip='shot';e.audioLoop=false;
  e.warScripts=[
    {name:'RTSUnitAudio.wls',source:audioSrc,values:audioValues},
    {name:'RTSUnitAudioLink.wls',source:linkSrc,values:linkValues},
    {name:'RTSUnitCombat.wls',source:combatStub,values:{}},
    {name:'RTSUnitHealth.wls',source:healthStub,values:{}},
    {name:'RTSUnitOrders.wls',source:ordersStub,values:{}},
    {name:'RTSUnitMorale.wls',source:moraleSrc,values:{}},
    {name:'RTSSoldierAI.wls',source:soldierSrc,values:{}},
    {name:'RTSUnitIdentity.wls',source:identitySrc,
     values:{factionId}},
  ];
  return e;
};
const fields=(e,name)=>e.warScripts.find(
  w=>w.name===name).runtime.fields;
const link=e=>fields(e,'RTSUnitAudioLink.wls');
const audio=e=>fields(e,'RTSUnitAudio.wls');
const make=(list)=>{
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',
    globals:{},keys:new Set(),pressedKeys:new Set(),
    log(){},signal(){}};
  const rt=new WarScriptRuntime();
  const step=(seconds=0.1,dt=0.05)=>{
    for(let t=0;t<seconds;t+=dt)rt.update(dt,ctx);
    assert.deepEqual(rt.errors,[]);
  };
  step(0.1);
  // Muter l'instance vivante (runtime.fields est une copie publiée).
  step.set=(e,script,field,value)=>{
    const c=e.warScripts.find(w=>w.name===script);
    assert.equal(rt.setField(c,field,value),true,script+'.'+field);
  };
  return step;
};

test('compilation sans diagnostic, réglages Inspector',()=>{
  assert.deepEqual(compileWarScript(linkSrc).diagnostics,[]);
  for(const p of ['playShotSounds','playContactVoice',
    'playOrderVoice','playHurtVoice','playPanicVoice',
    'playDownVoice','playExplosionSounds',
    'maxShotSoundsPerFrame','hurtMinDamage','contactCooldown',
    'syncWeaponType'])
    assert.match(linkSrc,new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
});

test('tir réel -> son de tir, borné par frame et par seconde',()=>{
  const a=ent('A',{maxShotSoundsPerFrame:2},
    {minShotInterval:0,maxShotsPerSecond:3});
  const step=make([a]);
  step.set(a,'RTSUnitCombat.wls','shotsFired',10);
  step(0.05);
  assert.equal(link(a).shotSoundsRequested,2,'plafond par frame');
  assert.equal(audio(a).shotsPlayed,2);
  assert.equal(audio(a).lastClip,'shot');
  step.set(a,'RTSUnitCombat.wls','shotsFired',20);
  step(0.05);
  assert.equal(audio(a).shotsPlayed,3,'plafond par seconde audio');
  assert.ok(audio(a).suppressedCount>=1);
});

test('contact, ordre, sélection : voix sur fronts seulement',()=>{
  const a=ent('A',{contactCooldown:6},
    {voiceCooldown:0.1,voiceMinDuration:0.1});
  const step=make([a]);
  step.set(a,'RTSUnitCombat.wls','hasTarget',true);
  step(0.05);
  assert.equal(link(a).contactVoices,1);
  assert.equal(audio(a).lastVoice,'contact');
  step(0.5);
  assert.equal(link(a).contactVoices,1,'état continu, pas de spam');
  // Cible perdue puis reacquise dans le cooldown : silence.
  step.set(a,'RTSUnitCombat.wls','hasTarget',false);step(0.05);
  step.set(a,'RTSUnitCombat.wls','hasTarget',true);step(0.05);
  assert.equal(link(a).contactVoices,1,'anti-clignotement contact');
  step.set(a,'RTSSoldierAI.wls','currentOrder',1);step(0.3);
  assert.equal(link(a).orderVoices,1);
  assert.equal(audio(a).lastVoice,'order');
  step.set(a,'RTSSoldierAI.wls','currentOrder',0);step(0.3);
  assert.equal(link(a).orderVoices,1,'retour à zéro, pas de voix');
  step.set(a,'RTSUnitOrders.wls','selected',true);step(0.3);
  assert.equal(link(a).orderVoices,2,'accusé de sélection');
});

test('blessé, panique, à terre : voix santé/moral, priorité bas',()=>{
  const a=ent('A',{},{voiceCooldown:0.1,voiceMinDuration:0.1});
  const step=make([a]);
  step.set(a,'RTSUnitHealth.wls','totalDamageReceived',8);
  step(0.05);
  assert.equal(link(a).hurtVoices,1);
  assert.equal(audio(a).lastVoice,'hurt');
  step.set(a,'RTSUnitMorale.wls','morale',10);
  step(0.3);
  assert.equal(fields(a,'RTSUnitMorale.wls').panicking,true);
  assert.equal(link(a).panicVoices,1);
  assert.equal(audio(a).lastVoice,'panic');
  step.set(a,'RTSUnitHealth.wls','dead',true);
  step(0.3);
  assert.equal(link(a).downVoices,1);
  assert.equal(audio(a).lastVoice,'down');
  step(0.5);
  assert.equal(link(a).downVoices,1,'une seule fois à terre');
});

test('explosion sur capacité explosive, pas sur soin',()=>{
  const a=ent('A');
  const step=make([a]);
  step.set(a,'RTSSoldierAI.wls','specialAbilityName','heal');step.set(a,'RTSSoldierAI.wls','specialUses',1);step(0.05);
  assert.equal(link(a).explosionsRequested,0);
  step.set(a,'RTSSoldierAI.wls','specialAbilityName','grenade40');step.set(a,'RTSSoldierAI.wls','specialUses',2);step(0.05);
  assert.equal(link(a).explosionsRequested,1);
  assert.equal(audio(a).explosionsPlayed,1);
  assert.equal(audio(a).lastClip,'explosion');
});

test('arme déduite de la spécialité, deux factions mêmes règles',()=>{
  const a=ent('Joueur',{},{heavyShotClip:'explosion'},0);
  const b=ent('Ennemi',{},{heavyShotClip:'explosion'},1);
  const step=make([a,b]);
  step.set(a,'RTSSoldierAI.wls','specialty','MachineGunner');
  step.set(b,'RTSSoldierAI.wls','specialty','AntiTank');
  step.set(a,'RTSUnitCombat.wls','shotsFired',1);
  step.set(b,'RTSUnitCombat.wls','shotsFired',1);
  step(0.05);
  assert.equal(audio(a).weaponType,'machinegun');
  assert.equal(audio(b).weaponType,'antitank');
  assert.equal(audio(a).shotsPlayed,1);
  assert.equal(audio(b).shotsPlayed,1,'ennemi sonorisé pareil');
  assert.equal(audio(b).lastClip,'explosion','clip arme lourde');
});

test('catégories désactivées et absence de RTSUnitAudio : silence',()=>{
  const a=ent('A',{playShotSounds:false,playOrderVoice:false});
  const step=make([a]);
  step.set(a,'RTSUnitCombat.wls','shotsFired',3);
  step.set(a,'RTSSoldierAI.wls','currentOrder',2);
  step(0.05);
  assert.equal(link(a).shotSoundsRequested,0);
  assert.equal(link(a).orderVoices,0);
  assert.equal(audio(a).shotsPlayed,0);
  const bare=ent('SansAudio');
  bare.warScripts=bare.warScripts.filter(
    w=>w.name!=='RTSUnitAudio.wls');
  const stepBare=make([bare]);
  stepBare.set(bare,'RTSUnitCombat.wls','shotsFired',5);
  stepBare(0.05);
  assert.equal(link(bare).shotSoundsRequested,0,'pas d’audio, no-op');
});

test('compatibilité scène CENDRE_01 : scripts embarqués réels',()=>{
  // Unité réelle de la scène (combat/santé/ordres/identité
  // embarqués), on ajoute seulement audio + lien, sans
  // modifier la scène du dépôt.
  const unit=scene.workspaces['3d'].entities.find(e=>
    (e.warScripts||[]).some(w=>w.name==='RTSUnitCombat.wls'));
  assert.ok(unit,'unité combat dans CENDRE_01');
  const e=structuredClone(unit);
  e.id=nextId++;e.parentId=null;e.children=[];e.enabled=true;
  e.audioEnabled=true;e.audioClip='shot';e.audioLoop=false;
  // Attache scènes étape 2 : audio + lien déjà sur l'unité, ne pas doubler.
  for(const [name,source] of [['RTSUnitAudio.wls',audioSrc],['RTSUnitAudioLink.wls',linkSrc]])
    if(!e.warScripts.some(w=>w.name===name))e.warScripts.push({name,source,values:{}});
  const step=make([e]);
  step.set(e,'RTSUnitCombat.wls','shotsFired',fields(e,'RTSUnitCombat.wls').shotsFired+1);
  step.set(e,'RTSUnitHealth.wls','totalDamageReceived',fields(e,'RTSUnitHealth.wls').totalDamageReceived+8);
  step(0.05);
  assert.equal(link(e).shotSoundsRequested,1);
  assert.equal(audio(e).shotsPlayed,1);
  assert.equal(link(e).hurtVoices,1);
});

test('panique pendant une réplique : réessayée, pas avalée',()=>{
  const a=ent('A',{},{voiceCooldown:0.1,voiceMinDuration:1});
  const step=make([a]);
  step.set(a,'RTSSoldierAI.wls','currentOrder',1);
  step(0.05);
  assert.equal(audio(a).lastVoice,'order');
  step.set(a,'RTSUnitMorale.wls','morale',10);
  step(0.3);
  assert.equal(link(a).panicVoices,0,'porte voix encore fermée');
  step(1);
  assert.equal(link(a).panicVoices,1,'jouée dès la porte rouverte');
  assert.equal(audio(a).lastVoice,'panic');
});

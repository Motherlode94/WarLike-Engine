// Exemple Iron Defiance CENDRE_01 : 7 RD Congo (joueur) contre
// 7 Hostile Commando (ennemi), tir à vue des deux camps, visualisation
// des ordres. La scène est celle de Hardi, dérivée sans perte ; les
// scripts réutilisables vivent dans examples/gameplay/3d/rts/.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';

const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',import.meta.url),'utf8'));
const entities=scene.workspaces['3d'].entities;
const combatSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSUnitCombat.wls',import.meta.url),'utf8');
const previewSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSOrderPreview.wls',import.meta.url),'utf8');
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
const units=entities.filter(e=>(e.tags||[]).includes('RTSUnit')&&e.enabled!==false);
const factionOf=e=>scriptOf(e,'RTSUnitIdentity.wls').values.factionId??0;
const player=units.filter(e=>factionOf(e)===0);
const enemy=units.filter(e=>factionOf(e)===1);
const worldPos=e=>[e.worldMatrix3d[12],e.worldMatrix3d[14]];
const centroid=list=>list.reduce((a,e)=>[a[0]+worldPos(e)[0]/list.length,
  a[1]+worldPos(e)[1]/list.length],[0,0]);

test('CENDRE_01 exemple : effectifs 7 contre 7, nations distinctes',()=>{
  assert.equal(player.length,7,'7 unités joueur');
  assert.equal(enemy.length,7,'7 unités ennemies');
  assert.ok(player.every(e=>e.assetId.includes('drc-soldier-animated')));
  assert.ok(enemy.every(e=>e.assetId===
    'warlike-meshy-characters-factions-hostile-commando-hostile-commando-animated'));
  assert.ok(enemy.every(e=>scriptOf(e,'RTSUnitIdentity.wls').values.playerControlled===false));
});

test('chaque unité : modèle animé, contrôleur Animator, NavMeshAgent, mouvement adaptatif',()=>{
  for(const e of units){
    assert.ok(e.animatorGraph?.states?.length,e.name+' graphe Animator');
    assert.equal(e.navMeshAgent?.enabled,true,e.name+' NavMeshAgent');
    assert.equal(e.navMeshAgent.updateRotation,true,e.name+' updateRotation');
    assert.equal(e.adaptiveMotion3d,true,e.name+' adaptiveMotion3d (#945)');
  }
});

test('orientations initiales : chaque camp fait face à l’autre, sans compensation 180°',()=>{
  const pc=centroid(player),ec=centroid(enemy);
  for(const [list,target] of [[player,ec],[enemy,pc]]){
    for(const e of list){
      const m=e.worldMatrix3d,forward=[m[8],m[10]]; // avant local +Z en monde
      const to=[target[0]-m[12],target[1]-m[14]];
      const dot=forward[0]*to[0]+forward[1]*to[1];
      assert.ok(dot>0,e.name+' regarde vers le camp adverse');
    }
  }
  const gap=Math.hypot(pc[0]-ec[0],pc[1]-ec[1]);
  assert.ok(gap<=24,'camps à portée de tir initiale ('+gap.toFixed(1)+' m)');
});

test('tir à vue : RTSUnitCombat sur les 14 unités, paramètres Inspector réglés dans la scène',()=>{
  for(const e of units){
    const combat=scriptOf(e,'RTSUnitCombat.wls');
    assert.ok(combat,e.name+' a RTSUnitCombat');
    assert.equal(combat.enabled,true);
    assert.equal(combat.source,combatSource,'source embarquée = exemple du repo');
    assert.ok(combat.values.attackRange>0&&combat.values.fireInterval>0);
  }
  assert.ok(player.every(e=>scriptOf(e,'RTSUnitCombat.wls').values.chaseTarget===false),
    'joueur : tient la position, tire à vue');
  assert.ok(enemy.every(e=>scriptOf(e,'RTSUnitCombat.wls').values.chaseTarget===true),
    'ennemi : avance au contact');
});

test('visualisation des ordres : RTSOrderPreview branché, ancien clic droit désactivé',()=>{
  const hosts=entities.filter(e=>scriptOf(e,'RTSOrderPreview.wls'));
  assert.equal(hosts.length,1);
  const preview=scriptOf(hosts[0],'RTSOrderPreview.wls');
  assert.equal(preview.enabled,true);
  assert.equal(preview.source,previewSource);
  assert.ok(preview.values.formationShape&&preview.values.formationSpacing>0);
  for(const e of entities){
    const pointer=scriptOf(e,'RTSPointerOrders.wls');
    if(pointer)assert.equal(pointer.enabled,false,
      'RTSPointerOrders désactivé sur '+e.name+' (pas de double ordre)');
  }
});

test('scripts réutilisables : compilation WarScript et paramètres exposés',()=>{
  for(const [name,source,params] of [
    ['RTSUnitCombat',combatSource,['detectionRange','attackRange','attackDamage',
      'fireInterval','requireLineOfSight','chaseTarget','turnSpeed']],
    ['RTSOrderPreview',previewSource,['formationShape','formationSpacing',
      'selectionRingColor','showSelectionRings','dragOrientThreshold']]]){
    const compiled=compileWarScript(source);
    assert.deepEqual(compiled.diagnostics,[],name+' compile sans diagnostic');
    for(const param of params)
      assert.match(source,new RegExp('public\\s+\\w+\\s+'+param+'\\b'),
        name+'.'+param+' exposé à l’Inspector');
  }
  // Ligne de vue réelle par raycast, dégâts réels, aucun projectile simulé.
  assert.match(combatSource,/Physics\.RaycastAll/);
  assert.match(combatSource,/TakeDamage\(attackDamage\)/);
  assert.match(previewSource,/Navigation\.PreviewGroupDestination/);
  assert.match(previewSource,/Navigation\.ConfirmGroupDestination/);
  assert.match(previewSource,/Markers\.Rings/);
});

test('armes des deux camps : une par unité, socket sur sa propre unité',()=>{
  // Régression 2026-12-29 : les armes ennemies copiées depuis le camp
  // joueur gardaient socket3d.targetId sur les soldats RD Congo — les
  // ennemis paraissaient sans arme et les armes se superposaient côté
  // joueur. Le Bone Socket doit viser le porteur lui-même (parentId),
  // comme le prefab Tactical Weapons (Socket_Weapon, poignée calée,
  // offset/rotationOffset réglables dans l'Inspector).
  for(const e of units){
    const weapons=entities.filter(w=>w.parentId===e.id&&
      (w.assetId||'').includes('tactical-weapon'));
    assert.equal(weapons.length,1,e.name+' a exactement une arme');
    const weapon=weapons[0];
    assert.equal(weapon.socket3d?.enabled,true,weapon.name+' socket actif');
    assert.equal(weapon.socket3d.bone,'Socket_Weapon');
    assert.equal(weapon.socket3d.targetId,e.id,
      weapon.name+' attachée à '+e.name+', pas à une autre unité');
    assert.ok(Array.isArray(weapon.socket3d.offset)&&
      weapon.socket3d.offset.every(Number.isFinite),
      weapon.name+' offset Inspector fini');
    assert.equal(weapon.socket3d.secondHand?.enabled,true,
      weapon.name+' deuxième main guidée');
  }
  // Aucune arme de la scène ne vise une unité qui n'est pas son parent.
  for(const w of entities.filter(w=>w.socket3d?.targetId!=null))
    assert.equal(w.socket3d.targetId,w.parentId,
      w.name+' : socket et parent concordent');
  // Persistance : sauvegarde puis réouverture (aller-retour JSON) sans
  // perdre le réglage Inspector du Bone Socket.
  const reopened=JSON.parse(JSON.stringify(scene)).workspaces['3d'].entities;
  for(const e of units){
    const before=entities.find(w=>w.parentId===e.id&&w.socket3d);
    const after=reopened.find(w=>w.id===before.id);
    assert.deepEqual(after.socket3d,before.socket3d,
      before.name+' socket identique après sauvegarde/réouverture');
  }
});

test('scène cohérente : copies synchronisées, ids uniques, aucune donnée privée',()=>{
  assert.deepEqual(scene.entities,entities);
  assert.equal(scene.scene.objects.length,entities.length);
  assert.equal(new Set(entities.map(e=>e.id)).size,entities.length);
  assert.ok(scene.workspaces['3d'].nextId>Math.max(...entities.map(e=>e.id)));
  const raw=JSON.stringify(scene);
  assert.doesNotMatch(raw,/[\w.+-]+@[\w-]+\.[\w.]+/,'aucun e-mail');
  assert.doesNotMatch(raw,/https?:\/\//,'aucune URL');
});

import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
// Comportement réel : deux unités de la scène (une par camp) face à face.
// Sans obstacle, les deux tirent et la santé baisse ; un mur entre elles
// bloque la ligne de vue et aucun tir ne part. L'orientation du regard
// dépend de la convention #946 (fusionner #946 d'abord) : non assertée ici.
function duel(obstacle){
  const pick=name=>structuredClone(entities.find(e=>e.name===name));
  const a=pick('Soldat · RD Congo 1 · Fusilier');
  const b=pick('Ennemi · Hostile Commando 1 · Fusilier');
  const list=[a,b];
  if(obstacle)list.push({id:9999,name:'Mur',type:'mesh3d',x:-13*64,y:4.9*64,
    w:128,h:128,depth3d:128,elevation3d:2,collision3d:true,solid3d:true,rotation:0});
  const ctx={entities:list,project:{scripts:[]},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<200;i++)runtime.update(0.05,ctx);
  assert.deepEqual(runtime.errors,[]);
  const fields=(e,name)=>scriptOf(e,name).runtime.fields;
  return {a,b,fields};
}
test('tir à vue réel : les deux camps tirent, la santé baisse',()=>{
  const {a,b,fields}=duel(false);
  assert.ok(fields(a,'RTSUnitCombat.wls').shotsFired>0,'joueur tire');
  assert.ok(fields(b,'RTSUnitCombat.wls').shotsFired>0,'ennemi tire');
  assert.ok(fields(a,'RTSUnitHealth.wls').currentHealth<100);
  assert.ok(fields(b,'RTSUnitHealth.wls').currentHealth<100);
});
test('ligne de vue bloquée par un obstacle : aucun tir',()=>{
  const {a,b,fields}=duel(true);
  assert.equal(fields(a,'RTSUnitCombat.wls').shotsFired,0);
  assert.equal(fields(b,'RTSUnitCombat.wls').shotsFired,0);
  assert.equal(fields(a,'RTSUnitHealth.wls').currentHealth,100);
  assert.equal(fields(b,'RTSUnitHealth.wls').currentHealth,100);
});

const hudControllerSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSTacticalHudController.wls',import.meta.url),'utf8');
test('HUD tactique dans la scène : visible avant Play, liaisons branchées, aucun doublon',()=>{
  // Décision Hardi : le HUD vit dans CENDRE_01, éditable Inspector ;
  // les scripts ne font qu'actualiser, jamais créer au Play.
  const canvases=entities.filter(e=>e.hudPreset==='tactical-v1'&&e.uiCanvas);
  assert.equal(canvases.length,1,'un seul HUD tactique');
  const canvas=canvases[0];
  assert.equal(canvas.name,'HUD Tactique');
  const ui=entities.find(e=>e.name==='UI');
  assert.equal(canvas.parentId,ui.id,'sous UI, dans la hiérarchie de la scène');
  const children=entities.filter(e=>e.parentId===canvas.id);
  assert.deepEqual(children.map(e=>e.name).sort(),
    ['HUD Commandement','HUD Escouade','HUD Objectif']);
  const byName=name=>entities.find(e=>e.name===name);
  const bindings={};
  for(const e of entities)if(e.uiElement?.dataBinding)
    (bindings[e.uiElement.dataBinding]??=[]).push(e.name);
  assert.deepEqual(bindings.selection,['HUD Sélection']);
  assert.deepEqual(bindings.selectedHealth,['HUD Santé barre']);
  assert.deepEqual(bindings.selectedStamina,['HUD Endurance barre']);
  assert.deepEqual(bindings.alert,['HUD Alerte']);
  assert.equal(byName('HUD Sélection').uiElement.dataKey,'selectedId');
  assert.equal(byName('HUD Sélection').uiElement.dataNoneText,'Aucune sélection');
  assert.equal(byName('HUD Munitions').uiElement.dataBinding,'variable');
  assert.equal(byName('HUD Munitions').uiElement.dataKey,'ammo');
  assert.deepEqual(['Avancer','Tenir','Repli'].map(label=>
    byName('HUD Ordre '+label).uiElement.eventName),
    ['hud:order:advance','hud:order:hold','hud:order:fallback']);
  // Script d'actualisation attaché au Canvas, source = exemple du repo,
  // groupOrders réglé sur le manager existant, aucune création au Play.
  const controller=scriptOf(canvas,'RTSTacticalHudController.wls');
  assert.ok(controller,'contrôleur attaché au HUD');
  assert.equal(controller.enabled,true);
  assert.equal(controller.source,hudControllerSource);
  assert.equal(controller.values.groupOrders,
    entities.find(e=>e.name==='GroupOrderManager').id);
  assert.doesNotMatch(hudControllerSource,/CreateTactical/);
  const compiled=compileWarScript(hudControllerSource);
  assert.deepEqual(compiled.diagnostics,[],'contrôleur compile sans diagnostic');
  for(const param of ['selectionKey','ammoKey','unitTag','groupOrders','orderDistance'])
    assert.match(hudControllerSource,new RegExp('public\\s+\\w+\\s+'+param+'\\b'),
      param+' exposé à l’Inspector');
  // L'ancien HUD de la scène est conservé, pas dupliqué ni écrasé.
  assert.equal(entities.filter(e=>e.name==='HUD Canvas').length,1);
});

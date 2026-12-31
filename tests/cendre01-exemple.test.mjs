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
// Sources dédupliquées : une copie par script dans game.scripts, les attaches
// la référencent par scriptId (warScriptSource du runtime). Résoudre comme lui.
const resolvedSource=comp=>scene.workspaces['3d'].game.scripts.find(s=>s.id===comp.scriptId)?.source??comp.source;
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
  // Composition RTS (retour Hardi « trop proche ») : zone neutre entre
  // les camps, hors détection au spawn, contact après avance.
  assert.ok(gap>32&&gap<72,'zone neutre entre camps ('+gap.toFixed(1)+' m)');
  const camera=entities.find(e=>e.name==='Main Camera');
  assert.ok(camera.sceneCamera3d.strategy.zoom>=48,'caméra reculée');
  assert.ok(camera.sceneCamera3d.strategy.zoomMax>=120,'zoom arrière large');
  // Escouades dispersées, pas en paquet (captures de référence Hardi).
  for(const list of [player,enemy])
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)
      assert.ok(Math.hypot(worldPos(list[i])[0]-worldPos(list[j])[0],
        worldPos(list[i])[1]-worldPos(list[j])[1])>4,'espacement escouade');
});

test('tir à vue : RTSUnitCombat sur les 14 unités, paramètres Inspector réglés dans la scène',()=>{
  for(const e of units){
    const combat=scriptOf(e,'RTSUnitCombat.wls');
    assert.ok(combat,e.name+' a RTSUnitCombat');
    assert.equal(combat.enabled,true);
    assert.equal(resolvedSource(combat),combatSource,'source embarquée = exemple du repo');
    assert.ok(combat.values.attackRange>0&&combat.values.fireInterval>0);
  }
  // Régression 2026-12-29 : joueur chaseTarget=false se figeait au
  // premier contact pendant que l'ennemi avançait. Les deux camps
  // avancent jusqu'à la même portée préférée.
  for(const e of units){
    const v=scriptOf(e,'RTSUnitCombat.wls').values;
    assert.equal(v.chaseTarget,true,e.name+' avance au contact');
    assert.equal(v.preferredRange,14,e.name+' portée préférée 14 m');
  }
  // Références de scripts sur sa propre entité (les ennemis copiés
  // depuis le joueur pointaient sur les soldats RD Congo).
  for(const e of units)for(const sc of e.warScripts||[])
    for(const k of ['identity','health','stance','orders'])
      if(k in (sc.values||{}))assert.equal(sc.values[k],e.id,
        e.name+' '+sc.name+'.'+k+' sur sa propre entité');
});

test('visualisation des ordres : RTSOrderPreview branché, ancien clic droit désactivé',()=>{
  const hosts=entities.filter(e=>scriptOf(e,'RTSOrderPreview.wls'));
  assert.equal(hosts.length,1);
  const preview=scriptOf(hosts[0],'RTSOrderPreview.wls');
  assert.equal(preview.enabled,true);
  assert.equal(resolvedSource(preview),previewSource);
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
      'fireInterval','requireLineOfSight','chaseTarget','preferredRange','turnSpeed',
      'repositionUnderFire','repositionDistance','underFireDelay',
      'repositionCooldown','preferCover','coverTag','coverSearchRange',
      'coverStandOff','coverHoldTime','anchorRadius']],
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
import {updateNavMeshAgents,setAgentDestination} from '../js/core/nav-mesh-agent.js';
// Comportement réel : deux unités de la scène (une par camp) face à face.
// Sans obstacle, les deux tirent et la santé baisse ; un mur entre elles
// bloque la ligne de vue et aucun tir ne part. L'orientation du regard
// dépend de la convention #946 (fusionner #946 d'abord) : non assertée ici.
// Déplace aussi les matrices persistantes (unités importées) : le
// runtime reçoit un montage cohérent, pas seulement des coordonnées 2D.
function placeFixture(e,x,y){
  const dx=(x-e.x)/64,dz=(y-e.y)/64;
  for(const key of ['worldMatrix3d','matrixReference3d','localMatrix3d']){
    const m=e[key];if(m?.length===16){m[12]+=dx;m[14]+=dz;}
  }
  e.x=x;e.y=y;
}
function duel(obstacle,extra=[],steps=200,setup=null){
  const pick=name=>structuredClone(entities.find(e=>e.name===name));
  const a=pick('Soldat · RD Congo 1 · Fusilier');
  const b=pick('Ennemi · Hostile Commando 1 · Fusilier');
  // Régression de comportement : positions du scénario de référence #967,
  // indépendantes de la composition visuelle actuelle.
  placeFixture(a,-139.83495935675901,313.1247052219824);placeFixture(b,-1547.834959356759,313.1247052219824);
  const list=[a,b,...extra];
  if(obstacle)list.push({id:9999,name:'Mur',type:'mesh3d',x:-13*64,y:4.9*64,
    w:128,h:128,depth3d:128,elevation3d:2,collision3d:true,solid3d:true,rotation:0});
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  const startA=[a.x,a.y],startB=[b.x,b.y];
  let maxDispA=0,maxDispB=0,maxXA=a.x/64;
  if(setup)setup(a,b,runtime,ctx);
  for(let i=0;i<steps;i++){
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
    maxDispA=Math.max(maxDispA,Math.hypot(a.x-startA[0],a.y-startA[1])/64);
    maxDispB=Math.max(maxDispB,Math.hypot(b.x-startB[0],b.y-startB[1])/64);
    maxXA=Math.max(maxXA,a.x/64);
  }
  assert.deepEqual(runtime.errors,[]);
  const fields=(e,name)=>scriptOf(e,name).runtime.fields;
  return {a,b,fields,maxDispA,maxDispB,maxXA,list};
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

test('sous le feu : les deux camps se repositionnent et continuent de tirer',()=>{
  const {a,b,fields,maxDispA,maxDispB}=duel(false);
  assert.ok(fields(a,'RTSUnitCombat.wls').repositions>=1,'joueur se repositionne');
  assert.ok(fields(b,'RTSUnitCombat.wls').repositions>=1,'ennemi se repositionne');
  assert.ok(maxDispA>1.5,'joueur déplacé de '+maxDispA.toFixed(1)+' m');
  assert.ok(maxDispB>1.5,'ennemi déplacé de '+maxDispB.toFixed(1)+' m');
  assert.ok(fields(a,'RTSUnitCombat.wls').shotsFired>=3,'joueur tire toujours');
  assert.ok(fields(b,'RTSUnitCombat.wls').shotsFired>=3,'ennemi tire toujours');
  // Anti-jitter : cooldown + ancrage bornent nombre et amplitude.
  assert.ok(fields(a,'RTSUnitCombat.wls').repositions<=5);
  assert.ok(fields(b,'RTSUnitCombat.wls').repositions<=5);
  assert.ok(maxDispA<12&&maxDispB<12,'pas de dérive infinie');
});

test('décors de couvert dans la scène : équilibrés, colliders, spawns libres',()=>{
  const covers=entities.filter(e=>(e.tags||[]).includes('Cover'));
  assert.ok(covers.length>=8,'au moins 8 décors de couvert');
  for(const c of covers){
    assert.equal(c.collision3d,true,c.name+' collider');
    assert.equal(c.collider3d?.enabled,true,c.name+' collider actif');
    assert.ok(c.assetId&&c.model3dId,c.name+' asset du catalogue');
    // Aucun décor sur un spawn d'unité.
    for(const u of units){
      const d=Math.hypot((c.x+c.w/2-u.x)/64,(c.y+c.depth3d/2-u.y)/64);
      assert.ok(d>2.5,c.name+' ne bloque pas le spawn de '+u.name);
    }
  }
  // Équilibre : chaque décor a son symétrique par rapport au centre
  // entre les deux camps (x = -32 m).
  const centers=covers.map(c=>[(c.x+c.w/2)/64,(c.y+c.depth3d/2)/64]);
  for(const [x,z] of centers)
    assert.ok(centers.some(([mx,mz])=>Math.abs(mx-(-64-x))<0.6&&
      Math.abs(mz-z)<0.6),'symétrique pour le couvert en '+x+','+z);
  // Paramètres de repositionnement réglés dans la scène, deux camps.
  for(const e of units){
    const v=scriptOf(e,'RTSUnitCombat.wls').values;
    assert.equal(v.repositionUnderFire,true,e.name+' repositionnement actif');
    assert.equal(v.preferCover,true);
    assert.equal(v.coverTag,'Cover');
    assert.ok(v.repositionDistance>0&&v.repositionCooldown>0);
  }
});

test('couvert rejoint sous le feu et ligne de vue bloquée derrière le décor',()=>{
  // Décor haut juste derrière le joueur : sous le feu, il doit se poster
  // derrière (point de couvert), où la vue de l'ennemi est bloquée.
  const cover={id:9998,name:'Couvert test',type:'mesh3d',
    assetId:'warlike-kit2-cover-wall',model3dId:'warlike-kit2-cover-wall',
    x:-0.5*64-32,y:4.9*64-128,w:64,h:128,depth3d:256,elevation3d:0.25,
    collision3d:true,solid3d:true,rotation:90,tags:['Cover'],
    collider3d:{enabled:true,shape:'box',width:0,height:0,depth:0,radius:0,
      offsetX:0,offsetY:0,offsetZ:0}};
  const {a,fields,maxXA}=duel(false,[cover],160);
  assert.ok(fields(a,'RTSUnitCombat.wls').repositions>=1,
    'le joueur rejoint un couvert');
  // Passage à l'est du décor pendant le duel ; ensuite l'avance
  // d'engagement reprend vers l'ouest.
  assert.ok(maxXA>-0.5,'joueur passé derrière le décor, x max='+maxXA.toFixed(1));
});

test('ordre explicite du joueur prioritaire sur le repositionnement',()=>{
  const {a,fields}=duel(false,[],120,(unit)=>{
    // Ordre de déplacement en cours dès le départ.
    const orders=scriptOf(unit,'RTSUnitOrders.wls');
    orders.values={...orders.values};
  });
  // Le duel de base repositionne ; avec un ordre actif injecté via les
  // champs runtime dès la première image, aucun repositionnement.
  const ordered=duel(false,[],80,(unit,enemy,runtime,ctx)=>{
    // Ordre de formation natif : destination NavMesh explicite, loin au nord.
    setAgentDestination(ctx.entities,unit,{x:unit.x,y:unit.y+15*64},'3d');
  });
  assert.equal(ordered.fields(ordered.a,'RTSUnitCombat.wls').repositions,0,
    'aucun repositionnement autonome pendant un ordre joueur');
  assert.ok(fields(a,'RTSUnitCombat.wls').repositions>=1,
    'sans ordre, le repositionnement a bien lieu (contrôle)');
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
    ['Cadre de selection','Cartes escouades','HUD Commandement','HUD Escouade','HUD Objectif']);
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
  assert.equal(resolvedSource(controller),hudControllerSource);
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

// --- Production par les bâtiments (Caserne / Usine / Héliport) ---
import {emitUiEvent} from '../js/core/ui-events.js';
const productionSource=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSBuildingProduction.wls',import.meta.url),'utf8');
const productionOf=name=>scriptOf(entities.find(e=>e.name===name),
  'RTSBuildingProduction.wls');

test('production : Caserne, Usine, Héliport et caserne ennemie branchés Inspector',()=>{
  const compiled=compileWarScript(productionSource);
  assert.deepEqual(compiled.diagnostics,[],'RTSBuildingProduction compile');
  for(const param of ['buildingType','factionId','unitModel','spawnPoint',
    'rallyPoint','creditCost','supplyCost','productionTime','maxQueue',
    'useOwnBudget','autoProduce','produceSignal','cancelSignal',
    'produceSquad','squadKeyPrefix','squadNumberStart','squadCards'])
    assert.match(productionSource,new RegExp('public\\s+\\w+\\s+'+param+'\\b'),
      param+' exposé à l’Inspector');
  const expected=[['Caserne','Caserne',0],['Usine','Usine',0],
    ['Héliport','Héliport',0],['Caserne ennemie','Caserne',1]];
  for(const [name,type,faction] of expected){
    const prod=productionOf(name);
    assert.ok(prod,name+' a RTSBuildingProduction');
    assert.equal(resolvedSource(prod),productionSource,name+' source = exemple repo');
    assert.equal(prod.values.buildingType,type);
    assert.equal(prod.values.factionId,faction);
    assert.ok(prod.values.creditCost>0&&prod.values.productionTime>0&&
      prod.values.maxQueue>=1,name+' coût/temps/file réglés');
    const model=entities.find(e=>e.id===prod.values.unitModel);
    assert.ok(model&&model.enabled===false,name+' modèle désactivé dans la scène');
    const building=entities.find(e=>e.name===name);
    assert.match(building.assetId,/^warlike-meshy-/,
      name+' bâtiment Realistic Assets');
    if(prod.values.produceSquad){
      // Caserne (deux factions) : modèle d'escouade RTSSquad, chaque
      // membre Realistic Assets animé, arme Tactical Weapons socketée.
      const squad=scriptOf(model,'RTSSquad.wls');
      assert.ok(squad,name+' modèle d’escouade RTSSquad');
      assert.ok(squad.values.targetSize>=5&&squad.values.targetSize<=6,
        name+' escouade de 5-6 soldats');
      for(let i=1;i<=squad.values.targetSize;i++){
        const member=entities.find(e=>e.id===squad.values['memberModel'+i]);
        assert.ok(member&&member.enabled===false,name+' membre '+i+' modèle désactivé');
        assert.match(member.assetId,/^warlike-meshy-.*-animated$/,
          name+' membre '+i+' Realistic Assets animé');
        assert.equal(member.navMeshAgent?.enabled,true,name+' membre '+i+' déplaçable');
        assert.ok(scriptOf(member,'RTSUnitCombat.wls'),name+' membre '+i+' combattant');
        const weapon=entities.find(w=>w.parentId===member.id&&w.socket3d);
        assert.ok(weapon&&weapon.assetId.includes('tactical-weapon'),
          name+' membre '+i+' arme Tactical Weapons');
        assert.equal(weapon.socket3d.targetId,member.id,
          name+' membre '+i+' socket sur son porteur');
      }
    }else{
      assert.ok((model.tags||[]).includes('RTSUnit'),name+' modèle tagué RTSUnit');
      // Source des unités produites : Realistic Assets uniquement
      // (armes Tactical Weapons à part, via Socket_Weapon).
      assert.match(model.assetId,/^warlike-meshy-/,
        name+' modèle Realistic Assets ('+model.assetId+')');
      assert.equal(model.navMeshAgent?.enabled,true,name+' modèle déplaçable');
    }
    for(const key of ['spawnPoint','rallyPoint'])
      assert.ok(entities.some(e=>e.id===prod.values[key]),
        name+' '+key+' présent dans la scène');
  }
  // Économie IA alignée sur le joueur : même départ (2500 cr. /
  // 500 munitions) et même revenu que le QG des communications
  // (+25 cr./5 s = 5 cr./s), aucun avantage artificiel par défaut.
  const enemyProd=productionOf('Caserne ennemie').values;
  assert.equal(enemyProd.ownCredits,2500,'IA : crédits de départ = joueur');
  assert.equal(enemyProd.ownSupplies,500,'IA : munitions de départ = joueur');
  assert.equal(enemyProd.budgetIncomePerSecond,5,'IA : revenu = QG joueur');
  // Interface Canvas native : panneau + boutons produire/annuler par type.
  const panel=entities.find(e=>e.name==='Panneau Production');
  assert.ok(panel,'panneau Production dans le Canvas');
  const buttons=entities.filter(e=>e.parentId===panel.id&&
    e.uiElement?.kind==='button');
  assert.equal(buttons.length,12,
    '7 escouades infanterie + annulation + véhicule/hélicoptère et annulations');
  for(const b of buttons){
    assert.match(b.uiElement.eventName,/^hud:produce:/);
    assert.equal(b.uiElement.onClick?.length,1,b.name+' onClick natif');
    assert.ok(['QueueProduction','CancelProduction','CancelSquadProduction']
      .includes(b.uiElement.onClick[0].method));
  }
  // Sauvegarde/réouverture : réglages production et boutons inchangés.
  const reopened=JSON.parse(JSON.stringify(scene)).workspaces['3d'].entities;
  for(const [name] of expected){
    const before=productionOf(name);
    const after=scriptOf(reopened.find(e=>e.name===name),
      'RTSBuildingProduction.wls');
    assert.deepEqual(after.values,before.values,name+' valeurs après sauvegarde');
  }
});

// Simulation réelle d'un bâtiment producteur de la scène.
function produce(buildingName,buttonLabel,steps,setup=null,overrides=null){
  const building=entities.find(e=>e.name===buildingName);
  const prod=productionOf(buildingName).values;
  const model=entities.find(e=>e.id===prod.unitModel);
  const ids=[259,building.id,prod.spawnPoint,prod.rallyPoint,model.id,
    ...entities.filter(e=>e.parentId===model.id).map(e=>e.id)];
  // Mode escouade : modèles des membres (et leurs enfants) + pool de cartes.
  const squadTemplate=scriptOf(model,'RTSSquad.wls');
  if(squadTemplate)for(let i=1;i<=6;i++){
    const memberId=squadTemplate.values['memberModel'+i];
    if(!memberId)continue;
    ids.push(memberId,...entities.filter(e=>e.parentId===memberId).map(e=>e.id));
  }
  if(prod.squadCards)ids.push(prod.squadCards);
  const button=buttonLabel?entities.find(e=>e.name==='Btn '+buttonLabel):null;
  if(button)ids.push(button.id);
  const list=[...new Set(ids)].map(id=>structuredClone(
    entities.find(e=>e.id===id)));
  if(overrides)for(const [entityName,scriptName,field,value] of overrides){
    const target=list.find(e=>e.name===entityName);
    scriptOf(target,scriptName).values[field]=value;
  }
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  const step=n=>{for(let i=0;i<n;i++){runtime.update(0.05,ctx);
    runtime.late?.();updateNavMeshAgents(list,0.05,'3d');}};
  step(5);
  if(setup)setup({list,ctx,runtime,step,button,
    fields:(e,n)=>scriptOf(e,n).runtime.fields,
    building:list.find(e=>e.id===building.id),
    manager:list.find(e=>e.id===259)});
  else if(button){emitUiEvent(button.id,'click');step(steps);}
  assert.deepEqual(runtime.errors,[],buildingName+' sans erreur runtime');
  return {list,ctx,step,
    fields:(e,n)=>scriptOf(e,n).runtime.fields,
    building:list.find(e=>e.id===building.id),
    manager:list.find(e=>e.id===259)};
}

test('production réelle par type : file, progression, coût, ralliement',()=>{
  const cases=[['Usine','Produire véhicule (300 cr.)',380,'4x4 tactique 1',300],
    ['Héliport','Produire hélicoptère (500 cr.)',700,'Hélicoptère 1',500]];
  for(const [name,button,steps,unitName,cost] of cases){
    const r=produce(name,button,steps);
    const prod=r.fields(r.building,'RTSBuildingProduction.wls');
    assert.equal(prod.produced,1,name+' a produit 1 unité');
    assert.equal(prod.queued,0,name+' file vidée');
    assert.equal(r.fields(r.manager,'RTSGameManager.wls').credits,2500-cost,
      name+' coût déduit');
    const unit=r.list.find(e=>e.name===unitName);
    assert.ok(unit,unitName+' apparue');
    assert.equal(unit.enabled===false,false,unitName+' active');
    assert.equal(r.fields(unit,'RTSUnitIdentity.wls').factionId,0,
      unitName+' faction joueur');
    const rally=entities.find(e=>e.id===productionOf(name).values.rallyPoint);
    const dist=Math.hypot(unit.x/64-rally.x/64,unit.y/64-rally.y/64);
    assert.ok(dist<6,unitName+' rejointe au ralliement ('+dist.toFixed(1)+' m)');
  }
  // Caserne : un ordre = une escouade complète de 6 soldats
  // identifiés RDC-INF-02, carte HUD activée, ralliement en formation.
  const squadRun=produce('Caserne','Escouade Fusiliers (400 cr.)',620);
  const squadProd=squadRun.fields(squadRun.building,'RTSBuildingProduction.wls');
  assert.equal(squadProd.produced,1,'une escouade produite');
  assert.equal(squadRun.fields(squadRun.manager,'RTSGameManager.wls').credits,2100,
    'coût escouade déduit (400 cr.)');
  const members=squadRun.list.filter(e=>(e.tags||[]).includes('RTSUnit')&&
    e.enabled!==false&&scriptOf(e,'RTSUnitIdentity.wls')?.runtime?.fields?.squadKey==='RDC-INF-02');
  assert.equal(members.length,6,'6 soldats dans la nouvelle escouade');
  assert.ok(members.every(e=>squadRun.fields(e,'RTSUnitIdentity.wls').factionId===0),
    'membres faction joueur');
  assert.ok(members.every(e=>squadRun.fields(e,'RTSUnitIdentity.wls').category==='Fusiliers'),
    'catégorie posée sur chaque membre');
  assert.equal(new Set(members.map(e=>
    squadRun.fields(e,'RTSUnitIdentity.wls').role)).size>=2,true,'rôles distincts');
  const anchor=squadRun.list.find(e=>e.name==='Escouade RDC-INF-02 · Fusiliers');
  assert.ok(anchor,'ancre escouade produite');
  assert.equal(squadRun.fields(anchor,'RTSSquad.wls').cardSlot,1,
    'carte HUD allouée (emplacement 1, le 0 est RDC-INF-01)');
  assert.match(String(squadRun.ctx.globals.squadCard1Label||''),/RDC-INF-02/,
    'carte HUD publiée');
  const rally=entities.find(e=>e.id===productionOf('Caserne').values.rallyPoint);
  for(const m of members){
    const dist=Math.hypot(m.x/64-rally.x/64,m.y/64-rally.y/64);
    assert.ok(dist<8,m.name+' au ralliement ('+dist.toFixed(1)+' m)');
  }
  // Progression publiée pendant la production.
  const mid=produce('Caserne','Escouade Fusiliers (400 cr.)',0,
    ({step,button})=>{emitUiEvent(button.id,'click');step(200);});
  const progress=mid.fields(mid.building,'RTSBuildingProduction.wls').progress;
  assert.ok(progress>0.2&&progress<0.9,'progression en cours '+progress);
  assert.ok(mid.ctx.globals.productionSquadFusiliersProgress>0,'progression HUD publiée');
  assert.equal(mid.ctx.globals.productionSquadFusiliersQueue,1,'file HUD publiée');
});

test('annulation et remboursement, refus si ressources insuffisantes',()=>{
  // File de 2, annulation d'un élément en attente : remboursement intégral.
  const two=produce('Caserne','Escouade Fusiliers (400 cr.)',0,
    ({step,button,list})=>{
      emitUiEvent(button.id,'click');step(2);
      emitUiEvent(button.id,'click');step(2);
      const cancelBtn=structuredClone(entities.find(
        e=>e.name==='Btn Annuler escouade'));
      list.push(cancelBtn);
      emitUiEvent(cancelBtn.id,'click');step(2);
    });
  assert.equal(two.fields(two.building,'RTSBuildingProduction.wls').queued,1,
    'un élément annulé, un reste en file');
  assert.equal(two.fields(two.manager,'RTSGameManager.wls').credits,2100,
    'remboursement intégral de l’escouade en attente (400 cr.)');
  // Annulation de l'unité en cours : remboursement au prorata.
  const current=produce('Caserne','Escouade Fusiliers (400 cr.)',0,
    ({step,button,list})=>{
      emitUiEvent(button.id,'click');step(200); // ~50 % de 20 s
      const cancelBtn=structuredClone(entities.find(
        e=>e.name==='Btn Annuler escouade'));
      list.push(cancelBtn);
      emitUiEvent(cancelBtn.id,'click');step(2);
    });
  const credits=current.fields(current.manager,'RTSGameManager.wls').credits;
  assert.equal(current.fields(current.building,
    'RTSBuildingProduction.wls').queued,0,'production en cours annulée');
  assert.ok(credits>2100&&credits<2500,
    'remboursement prorata ('+credits+' crédits)');
  // Refus si crédits insuffisants : rien en file, rien déduit.
  const poor=produce('Usine','Produire véhicule (300 cr.)',0,
    ({step,button})=>{emitUiEvent(button.id,'click');step(2);},
    [['Manager','RTSGameManager.wls','startingCredits',50]]);
  assert.equal(poor.fields(poor.building,'RTSBuildingProduction.wls').queued,0,
    'refusé sans crédits');
  assert.equal(poor.fields(poor.manager,'RTSGameManager.wls').credits,50,
    'aucun coût déduit en cas de refus');
});

test('caserne ennemie : production IA automatique sur budget propre',()=>{
  const r=produce('Caserne ennemie',null,0,({step})=>{
    step(700); // demande à 1 s + 22 s de production d'escouade + ralliement
  },[['Caserne ennemie','RTSBuildingProduction.wls','autoInterval',1]]);
  const prod=r.fields(r.building,'RTSBuildingProduction.wls');
  assert.equal(prod.produced,1,'escouade ennemie produite automatiquement');
  assert.ok(prod.ownCredits<2500,'budget propre ennemi débité (aligné joueur)');
  assert.equal(r.fields(r.manager,'RTSGameManager.wls').credits,2500,
    'crédits du joueur intacts');
  const foes=r.list.filter(e=>(e.tags||[]).includes('RTSUnit')&&e.enabled!==false&&
    scriptOf(e,'RTSUnitIdentity.wls')?.runtime?.fields?.squadKey==='HOSTILE-INF-02');
  assert.equal(foes.length,6,'escouade ennemie complète de 6 soldats');
  assert.ok(foes.every(e=>r.fields(e,'RTSUnitIdentity.wls').factionId===1),
    'faction ennemie');
  assert.ok(foes.every(e=>scriptOf(e,'RTSUnitCombat.wls')),
    'membres ennemis combattants');
});

test('avance comparable des deux camps sans ordre (régression 2026-12-29)',()=>{
  // Simulation réelle 7 contre 7 aux positions de référence de #967, couverts
  // inclus, 10 s, aucun ordre joueur. Avant correctif : avance nette
  // moyenne joueur 2,5 m / ennemi 3,9 m, parcouru 4,1 m / 9,2 m.
  const list=[...units,...entities.filter(e=>(e.tags||[]).includes('Cover'))]
    .map(e=>structuredClone(e));
  // Même montage que #967, sans changer les seuils de régression.
  const positions={"258":[-139.83495935675901,313.1247052219824],"274":[-115.83495935675901,-156.1238820514139],"278":[-91.83495935675901,-602.1944340827492],"282":[-328.9977918979006,458.553021187032],"286":[-217.47762975434412,168.43301594217252],"290":[-318.8132800470595,-237.6359261270439],"294":[-115.83495935675901,615.8000351115502],"443":[-1547.834959356759,313.1247052219824],"449":[-1523.834959356759,615.8000351115502],"455":[-1499.834959356759,-602.1944340827492],"461":[-1736.9977918979007,458.553021187032],"467":[-1625.4776297543442,168.43301594217252],"473":[-1726.8132800470594,-237.6359261270439],"479":[-1523.834959356759,-156.1238820514139],"500":[-864,256],"501":[-864,-128],"502":[-864,-512],"503":[-544,128],"504":[-544,-320],"505":[-1184,128],"506":[-1184,-320],"507":[-691,653],"508":[-1075,653],"509":[-691,-755],"510":[-1075,-755]};
  for(const e of list){assert.ok(positions[e.id],'fixture '+e.id);placeFixture(e,...positions[e.id]);}
  const simUnits=list.filter(e=>(e.tags||[]).includes('RTSUnit'));
  const start=new Map(simUnits.map(e=>[e.id,[e.x/64,e.y/64]]));
  const prev=new Map(simUnits.map(e=>[e.id,[e.x,e.y]]));
  const travelled=new Map(simUnits.map(e=>[e.id,0]));
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<200;i++){
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
    for(const e of simUnits){
      const p=prev.get(e.id);
      travelled.set(e.id,travelled.get(e.id)+
        Math.hypot(e.x-p[0],e.y-p[1])/64);
      prev.set(e.id,[e.x,e.y]);
    }
  }
  assert.deepEqual(runtime.errors,[]);
  const metrics=faction=>{
    const camp=simUnits.filter(e=>factionOf(e)===faction);
    const dir=faction===0?-1:1; // joueur à l'est, ennemi à l'ouest
    const advance=camp.map(e=>dir*(e.x/64-start.get(e.id)[0]));
    const path=camp.map(e=>travelled.get(e.id));
    const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
    return {advance:avg(advance),path:avg(path),
      repos:camp.reduce((a,e)=>a+
        scriptOf(e,'RTSUnitCombat.wls').runtime.fields.repositions,0)};
  };
  const p=metrics(0),en=metrics(1);
  assert.ok(p.advance>4,'joueur avance de '+p.advance.toFixed(1)+' m en moyenne');
  assert.ok(en.advance>4,'ennemi avance de '+en.advance.toFixed(1)+' m en moyenne');
  assert.ok(p.advance>en.advance*0.55,
    'avance joueur comparable ('+p.advance.toFixed(1)+' vs '+en.advance.toFixed(1)+' m)');
  assert.ok(p.path>7&&en.path>7,
    'aucun camp statique (parcouru '+p.path.toFixed(1)+' vs '+en.path.toFixed(1)+' m)');
  assert.ok(p.repos>=8&&en.repos>=8,'repositionnements des deux camps');
});

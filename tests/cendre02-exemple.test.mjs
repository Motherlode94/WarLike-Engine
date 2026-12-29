// Exemple Iron Defiance CENDRE_02, première tranche jouable : monde Gaia
// statique (terrain, route, village, rivière et gué, base, héliport,
// dépôt, couverts), escouades Alpha et Bravo contre un camp ennemi,
// objectif de capture branché au HUD, munitions réelles. Tout le décor
// et le HUD vivent dans la scène, visibles et modifiables avant Play ;
// aucun script ne les crée au lancement. Les scripts réutilisables
// vivent dans examples/gameplay/3d/rts/.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {validTerrainHeightfield,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {validRoadSpline} from '../js/core/gaia-road-spline.js';
import {validRiver} from '../js/core/gaia-water.js';
import {validTerrainScatter} from '../js/core/gaia-scatter.js';
import {uiMinimapTargetIds} from '../js/core/ui-layout-components.js';

const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-02/warlike-scene.json',import.meta.url),'utf8'));
const entities=scene.workspaces['3d'].entities;
const byId=new Map(entities.map(e=>[e.id,e]));
const byName=name=>entities.find(e=>e.name===name);
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
const repoScript=name=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8');
const units=entities.filter(e=>(e.tags||[]).includes('RTSUnit')&&e.enabled!==false);
const identity=e=>scriptOf(e,'RTSUnitIdentity.wls').values;
const player=units.filter(e=>identity(e).factionId===0);
const enemy=units.filter(e=>identity(e).factionId===1);
const alpha=player.filter(e=>identity(e).squadName==='Alpha');
const bravo=player.filter(e=>identity(e).squadName==='Bravo');
function ancestorNames(e){
  const names=[];let cur=e;
  while(cur?.parentId!=null){cur=byId.get(cur.parentId);if(cur)names.push(cur.name)}
  return names;
}

test('hiérarchie : les dix racines, dans l’ordre, tout est rangé dessous',()=>{
  const roots=entities.filter(e=>e.parentId==null);
  assert.deepEqual(roots.map(e=>e.name),
    ['World','Player','Enemy','Gameplay','Navigation','Physics','Cameras','Lighting','Audio','UI']);
  for(const e of entities)if(e.parentId!=null)
    assert.ok(byId.has(e.parentId),e.name+' parent existant');
  assert.ok(ancestorNames(byName('Terrain Gaia CENDRE_02')).includes('World'));
  assert.ok(ancestorNames(alpha[0]).includes('Player'));
  assert.ok(ancestorNames(enemy[0]).includes('Enemy'));
  assert.ok(ancestorNames(byName('HUD Tactique')).includes('UI'));
  assert.ok(ancestorNames(byName('Main Camera')).includes('Cameras'));
});

test('monde Gaia réel : terrain 220 m / 225, route, rivière, végétation',()=>{
  const terrain=byName('Terrain Gaia CENDRE_02');
  assert.equal(terrain.type,'terrain3d');
  assert.ok(validTerrainHeightfield(terrain.terrainHeightfield));
  // Carte <= 256 m et résolution 257 : espacement < 1 m, compatible
  // avec une future tranchée de 2 m (lot 4, aucun creusement ici).
  assert.equal(terrain.terrainHeightfield.size,220);
  assert.equal(terrain.terrainHeightfield.resolution,225);
  assert.ok(terrain.terrainHeightfield.size/(terrain.terrainHeightfield.resolution-1)<1);
  assert.ok(terrain.terrainNature3d?.enabled);
  assert.ok(validTerrainScatter(terrain.terrainScatter3d));
  assert.deepEqual(terrain.terrainScatter3d.layers.map(l=>l.kind),
    ['grass','bush','tree','pine','rock']);
  // Relief réel : les collines dépassent la plaine de la base, et la
  // réserve de profondeur sous la base dépasse 1,5 m.
  assert.ok(heightfieldAt3d(terrain.terrainHeightfield,-95,-95)>
    heightfieldAt3d(terrain.terrainHeightfield,-68,62)+2);
  assert.ok(heightfieldAt3d(terrain.terrainHeightfield,-68,62)>1.5);
  const roads=entities.filter(e=>e.roadSpline);
  assert.equal(roads.length,2);
  for(const road of roads)assert.ok(validRoadSpline(road.roadSpline),road.name);
  const river=entities.find(e=>e.gaiaRiver3d);
  assert.ok(river&&validRiver(river.gaiaRiver3d),'rivière Gaia valide');
  assert.ok(byName('Gué de la rivière (passage garanti)'),'gué explicite');
  // Pont en décor seulement : traversée NavMesh non prouvée, aucun
  // collider qui ferait semblant.
  const bridge=entities.find(e=>e.assetId==='warlike-structure-mobile-bridge');
  assert.ok(bridge);assert.equal(bridge.collision3d,false);
  assert.equal(bridge.collider3d.enabled,false);
});

test('décor statique avant Play : village, base, héliport, dépôt, véhicules, pelleteuse',()=>{
  const assets=id=>entities.filter(e=>e.assetId===id);
  assert.ok(assets('building-house').length>=6,'village');
  for(const id of ['warlike-structure-headquarters','warlike-structure-helipad',
      'warlike-structure-fuel-depot','warlike-structure-ammo-depot',
      'warlike-structure-logistics-warehouse','warlike-structure-checkpoint',
      'warlike-structure-watchtower','warlike-aircraft-transport-helicopter',
      'warlike-construction-excavator','warlike-vehicle-apc-wheeled',
      'warlike-vehicle-supply-truck','warlike-vehicle-main-battle-tank'])
    assert.ok(assets(id).length>=1,id+' présent en scène');
  // Tout décor est une entité de scène activée, visible, sélectionnable.
  for(const e of entities.filter(e=>e.assetId&&e.type==='mesh3d'&&
      !(e.tags||[]).includes('RTSUnit')&&!e.socket3d&&!e.name.startsWith('Marque de sélection'))){
    assert.notEqual(e.enabled,false,e.name+' activé');
    assert.notEqual(e.visible,false,e.name+' visible avant Play');
  }
  // Colliders explicites : le prefab natif les livre désactivés, la
  // scène les active (bâtiments, véhicules, couverts).
  for(const name of ['Quartier général','Pelleteuse (décor statique — creusement lot 4)'])
    assert.equal(byName(name).collider3d.enabled,true,name+' collider actif');
  const covers=entities.filter(e=>(e.tags||[]).includes('Cover'));
  assert.ok(covers.length>=12,'couverts tagués Cover : '+covers.length);
  for(const cover of covers){
    assert.equal(cover.collision3d,true,cover.name+' collision');
    assert.equal(cover.collider3d.enabled,true,cover.name+' collider explicite');
    assert.ok(cover.collider3d.width>0&&cover.collider3d.height>0,cover.name+' dimensions');
  }
});

test('Alpha, Bravo et ennemi : effectifs, escouades, stats par rôle',()=>{
  assert.equal(alpha.length,6);assert.equal(bravo.length,5);assert.equal(enemy.length,7);
  assert.ok(alpha.every(e=>identity(e).squadId===1));
  assert.ok(bravo.every(e=>identity(e).squadId===2));
  assert.ok(enemy.every(e=>identity(e).squadId===3&&identity(e).playerControlled===false));
  assert.ok(player.every(e=>(e.tags||[]).includes('PlayerUnit')));
  assert.ok(enemy.every(e=>(e.tags||[]).includes('EnemyUnit')));
  for(const e of units){
    assert.ok(e.animatorGraph?.states?.length,e.name+' Animator');
    assert.equal(e.navMeshAgent?.enabled,true,e.name+' NavMeshAgent');
    assert.equal(e.adaptiveMotion3d,true,e.name+' mouvement adaptatif');
    const weapons=entities.filter(w=>w.parentId===e.id&&(w.assetId||'').includes('tactical-weapon'));
    assert.equal(weapons.length,1,e.name+' une arme');
    assert.equal(weapons[0].socket3d.targetId,e.id,weapons[0].name+' socket sur son porteur');
    assert.equal(weapons[0].socket3d.bone,'Socket_Weapon');
  }
  // Différenciation par valeurs Inspector, pas par fork de script.
  const combat=e=>scriptOf(e,'RTSUnitCombat.wls').values;
  const byRole=role=>units.find(e=>identity(e).unitType===role);
  assert.ok(combat(byRole('Tireur d’élite')).attackRange>combat(byRole('Fusilier')).attackRange);
  assert.ok(combat(byRole('Mitrailleur')).fireInterval<combat(byRole('Fusilier')).fireInterval);
  assert.ok(combat(byRole('Antichar')).attackDamage>combat(byRole('Fusilier')).attackDamage);
  assert.ok(byRole('Éclaireur').navMeshAgent.speed>byRole('Mitrailleur').navMeshAgent.speed);
  assert.ok(player.every(e=>combat(e).chaseTarget===false),'joueur : ordres du joueur');
  assert.ok(enemy.some(e=>combat(e).chaseTarget===true),'ennemi : avance au contact');
  // Esquive/couvert #956 intégré : paramètres Inspector réglés en scène.
  for(const e of units){
    assert.equal(combat(e).repositionUnderFire,true,e.name+' repositionnement sous le feu');
    assert.equal(combat(e).preferCover,true,e.name+' préfère les couverts');
    assert.equal(combat(e).coverTag,'Cover',e.name+' tag couvert');
    assert.ok(combat(e).coverSearchRange>0&&combat(e).coverStandOff>0);
  }
});

test('objectif branché : zone, secteurs, timer, élimination, écrans de fin',()=>{
  const zone=entities.find(e=>(e.tags||[]).includes('Objective'));
  assert.ok(zone,'zone objectif taguée');
  const zoneScript=scriptOf(zone,'RTSObjectiveZone.wls');
  assert.ok(zoneScript);
  // Comptage par tag de camp, pas par faction : le piège de l’audit.
  assert.equal(zoneScript.values.friendlyTag,'PlayerUnit');
  assert.equal(zoneScript.values.enemyTag,'EnemyUnit');
  assert.ok(zoneScript.values.radius>0&&zoneScript.values.captureSeconds>0);
  const mission=byName('MissionManager');
  const match=scriptOf(mission,'RTSMatchObjectives.wls');
  assert.equal(match.values.requiredSectors,1);
  assert.ok(match.values.timeLimit>0,'défaite au timer possible');
  const controller=scriptOf(mission,'RTSMissionController.wls');
  assert.ok(controller);
  assert.equal(controller.values.victoryScreen,byName('Écran victoire').id);
  assert.equal(controller.values.defeatScreen,byName('Écran défaite').id);
  assert.equal(byName('Écran victoire').enabled,false,'écran de fin masqué avant la fin');
  assert.equal(byName('Écran défaite').enabled,false);
  const resupply=entities.find(e=>scriptOf(e,'RTSResupplyZone.wls'));
  assert.ok(resupply,'ravitaillement au dépôt');
  assert.equal(scriptOf(resupply,'RTSResupplyZone.wls').values.unitTag,'PlayerUnit');
});

test('HUD tactique statique, mini-carte à cibles explicites, caméra stratégie',()=>{
  const canvases=entities.filter(e=>e.hudPreset==='tactical-v1'&&e.uiCanvas);
  assert.equal(canvases.length,1,'un seul HUD tactique, aucun doublon');
  const hud=canvases[0];
  assert.equal(hud.parentId,byName('UI').id);
  const bindings={};
  for(const e of entities)if(e.uiElement?.dataBinding)
    (bindings[e.uiElement.dataBinding]??=[]).push(e.name);
  assert.deepEqual(bindings.selection,['HUD Sélection']);
  assert.deepEqual(bindings.alert,['HUD Alerte']);
  assert.equal(byName('HUD Munitions').uiElement.dataKey,'ammo');
  assert.equal(byName('HUD Objectif texte').uiElement.dataBinding,'variable');
  assert.equal(byName('HUD Objectif texte').uiElement.dataKey,'missionObjective');
  const minimap=byName('HUD Mini-carte');
  assert.equal(minimap.uiElement.kind,'minimap');
  assert.equal(minimap.uiElement.mapPlane,'xz');
  const targets=uiMinimapTargetIds(minimap.uiElement);
  for(const e of player)assert.ok(targets.includes(e.id),'mini-carte suit '+e.name);
  assert.ok(targets.includes(entities.find(e=>(e.tags||[]).includes('Objective')).id));
  for(const e of enemy)assert.ok(!targets.includes(e.id),'ennemi non révélé : '+e.name);
  const camera=byName('Main Camera');
  assert.equal(camera.sceneCamera3d.mode,'strategy');
  assert.equal(camera.sceneCamera3d.strategy.controls,true);
  assert.ok(camera.sceneCamera3d.strategy.zoomMax>camera.sceneCamera3d.strategy.zoomMin);
  // Composition RTS : caméra reculée, ennemi hors du village objectif,
  // distance Alpha/ennemi supérieure à deux fois la détection maximale.
  assert.ok(camera.sceneCamera3d.strategy.zoom>=72,'caméra reculée');
  const pos=e=>[e.worldMatrix3d[12],e.worldMatrix3d[14]];
  const cent=list=>list.reduce((a,e)=>[a[0]+pos(e)[0]/list.length,a[1]+pos(e)[1]/list.length],[0,0]);
  const ac=cent(alpha),ec=cent(enemy);
  const gap=Math.hypot(ac[0]-ec[0],ac[1]-ec[1]);
  const maxDetection=Math.max(...units.map(e=>scriptOf(e,'RTSUnitCombat.wls').values.detectionRange));
  assert.ok(gap>2*maxDetection,'zone neutre Alpha/ennemi '+gap.toFixed(1)+' m');
  assert.ok(enemy.every(e=>pos(e)[0]>48),'ennemi hors village objectif');
});

test('scripts réutilisables : sources du repo, compilation, aucune création au Play',()=>{
  for(const name of ['RTSUnitCombat.wls','RTSOrderPreview.wls','RTSTacticalHudController.wls',
      'RTSObjectiveZone.wls','RTSMatchObjectives.wls','RTSUnitAmmo.wls','RTSResupplyZone.wls',
      'RTSMissionController.wls','RTSUnitAmmoLink.wls']){
    const hosts=entities.filter(e=>scriptOf(e,name));
    assert.ok(hosts.length>=1,name+' attaché dans la scène');
    for(const host of hosts)
      assert.equal(scriptOf(host,name).source,repoScript(name),name+' source = repo');
    assert.deepEqual(compileWarScript(repoScript(name)).diagnostics,[],name+' compile');
  }
  for(const name of ['RTSTacticalHudController.wls','RTSMissionController.wls','RTSUnitAmmoLink.wls']){
    assert.doesNotMatch(repoScript(name),/CreateTactical|Instantiate\(/,
      name+' ne crée ni HUD ni décor au Play');
  }
  for(const param of ['objectiveLabel','objectiveTag','friendlyTag','enemyTag','victoryScreen'])
    assert.match(repoScript('RTSMissionController.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['reserveMagazines','reloadSeconds'])
    assert.match(repoScript('RTSUnitAmmoLink.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
});

test('scène cohérente et chargeable : copies synchronisées, ids, aucune donnée privée',()=>{
  assert.deepEqual(scene.entities,entities);
  assert.equal(scene.scene.objects.length,entities.length);
  assert.equal(new Set(entities.map(e=>e.id)).size,entities.length);
  assert.ok(scene.workspaces['3d'].nextId>Math.max(...entities.map(e=>e.id)));
  const reopened=JSON.parse(JSON.stringify(scene));
  assert.equal(reopened.workspaces['3d'].entities.length,entities.length);
  const raw=JSON.stringify(scene);
  assert.doesNotMatch(raw,/[\w.+-]+@[\w-]+\.[\w.]+/,'aucun e-mail');
  assert.doesNotMatch(raw,/https?:\/\//,'aucune URL');
});

function runRuntime(list,steps,dt=0.05){
  const ctx={entities:list,project:{scripts:[]},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<steps;i++)runtime.update(dt,ctx);
  assert.deepEqual(runtime.errors,[]);
  return {ctx,fields:(e,name)=>scriptOf(e,name).runtime.fields};
}

test('munitions réelles : tir consomme, chargeur vide recharge depuis la réserve',()=>{
  const a=structuredClone(alpha[0]),b=structuredClone(enemy[0]);
  a.x=0;a.y=0;a.elevation3d=0;b.x=10*64;b.y=0;b.elevation3d=0;
  scriptOf(a,'RTSUnitAmmo.wls').values.capacity=3;
  scriptOf(a,'RTSUnitAmmoLink.wls').values={reserveMagazines:1,reloadSeconds:0.3};
  const {fields}=runRuntime([a,b],400);
  assert.ok(fields(a,'RTSUnitCombat.wls').shotsFired>3,'plus de tirs que le chargeur');
  assert.ok(fields(a,'RTSUnitAmmoLink.wls').reloads>=1,'rechargement réel');
  assert.ok(fields(a,'RTSUnitAmmo.wls').rounds<=3,'chargeur borné');
  assert.ok(fields(b,'RTSUnitHealth.wls').currentHealth<
    scriptOf(b,'RTSUnitHealth.wls').values.maxHealth,'dégâts réels');
});

test('objectif réel : capture de la zone, victoire publiée, écran activé',()=>{
  const zone=structuredClone(entities.find(e=>(e.tags||[]).includes('Objective')));
  scriptOf(zone,'RTSObjectiveZone.wls').values.captureSeconds=0.5;
  const mission=structuredClone(byName('MissionManager'));
  const victory=structuredClone(byName('Écran victoire'));
  const defeat=structuredClone(byName('Écran défaite'));
  scriptOf(mission,'RTSMissionController.wls').values.victoryScreen=victory.id;
  scriptOf(mission,'RTSMissionController.wls').values.defeatScreen=defeat.id;
  scriptOf(mission,'RTSMissionController.wls').values.gameManager=0;
  const friendly=structuredClone(alpha[0]);friendly.x=zone.x;friendly.y=zone.y;
  const hostile=structuredClone(enemy[0]);hostile.x=zone.x+90*64;hostile.y=zone.y;
  const {ctx,fields}=runRuntime([zone,mission,victory,defeat,friendly,hostile],200);
  assert.equal(fields(zone,'RTSObjectiveZone.wls').captured,true,'zone capturée');
  assert.equal(fields(mission,'RTSMissionController.wls').won,true,'victoire');
  assert.equal(fields(mission,'RTSMissionController.wls').finished,true);
  assert.equal(ctx.globals.missionState,'won');
  assert.match(String(ctx.globals.missionObjective),/VICTOIRE/);
  assert.notEqual(victory.enabled,false,'écran victoire activé');
});

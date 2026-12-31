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
import {updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
import {previewGroupDestination,confirmGroupDestination,cancelGroupDestination}
  from '../js/core/destination-preview.js';

const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-02/warlike-scene.json',import.meta.url),'utf8'));
const entities=scene.workspaces['3d'].entities;
const byId=new Map(entities.map(e=>[e.id,e]));
const byName=name=>entities.find(e=>e.name===name);
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
// Sources dédupliquées : une copie par script dans game.scripts, les attaches
// la référencent par scriptId (warScriptSource du runtime). Résoudre comme lui.
const resolvedSource=comp=>scene.workspaces['3d'].game.scripts.find(s=>s.id===comp.scriptId)?.source??comp.source;
const repoScript=name=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8');
const units=entities.filter(e=>(e.tags||[]).includes('RTSUnit')&&e.enabled!==false);
const vehicles=units.filter(e=>(e.tags||[]).includes('Vehicle'));
const infantry=units.filter(e=>!(e.tags||[]).includes('Vehicle'));
const identity=e=>scriptOf(e,'RTSUnitIdentity.wls').values;
const player=units.filter(e=>identity(e).factionId===0);
const enemy=units.filter(e=>identity(e).factionId===1);
const enemyInfantry=infantry.filter(e=>identity(e).factionId===1);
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

test('décor statique avant Play : village, base, héliport, dépôt, pelleteuse',()=>{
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
  for(const name of ['Quartier général','Pelleteuse (décor statique — creusement lot 4)','Hélicoptère de transport · Aérien'])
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
  assert.equal(alpha.length,6);assert.equal(bravo.length,5);assert.equal(enemyInfantry.length,7);
  assert.ok(alpha.every(e=>identity(e).squadId===1));
  assert.ok(bravo.every(e=>identity(e).squadId===2));
  assert.ok(enemyInfantry.every(e=>identity(e).squadId===3&&identity(e).playerControlled===false));
  assert.ok(player.every(e=>(e.tags||[]).includes('PlayerUnit')));
  assert.ok(enemy.every(e=>(e.tags||[]).includes('EnemyUnit')));
  for(const e of units){
    assert.ok(e.animatorGraph?.states?.length,e.name+' Animator');
    assert.equal(e.navMeshAgent?.enabled,true,e.name+' NavMeshAgent');
    if(!(e.tags||[]).includes('Vehicle'))assert.equal(e.adaptiveMotion3d,true,e.name+' mouvement adaptatif');
    if(!(e.tags||[]).includes('Vehicle')){
      const weapons=entities.filter(w=>w.parentId===e.id&&(w.assetId||'').includes('tactical-weapon'));
      assert.equal(weapons.length,1,e.name+' une arme');
      assert.equal(weapons[0].socket3d.targetId,e.id,weapons[0].name+' socket sur son porteur');
      assert.equal(weapons[0].socket3d.bone,'Socket_Weapon');
    }
  }
  // Différenciation par valeurs Inspector, pas par fork de script.
  const combat=e=>scriptOf(e,'RTSUnitCombat.wls').values;
  const byRole=role=>infantry.find(e=>identity(e).unitType===role);
  assert.ok(combat(byRole('Tireur d’élite')).attackRange>combat(byRole('Fusilier')).attackRange);
  assert.ok(combat(byRole('Mitrailleur')).fireInterval<combat(byRole('Fusilier')).fireInterval);
  assert.ok(combat(byRole('Antichar')).attackDamage>combat(byRole('Fusilier')).attackDamage);
  assert.ok(byRole('Éclaireur').navMeshAgent.speed>byRole('Mitrailleur').navMeshAgent.speed);
  assert.ok(infantry.filter(e=>identity(e).factionId===0).every(e=>combat(e).chaseTarget===false),'joueur : ordres du joueur');
  assert.ok(enemyInfantry.some(e=>combat(e).chaseTarget===true),'ennemi : avance au contact');
  // Esquive/couvert #956 intégré : paramètres Inspector réglés en scène.
  for(const e of infantry){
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
  assert.ok(camera.sceneCamera3d.strategy.zoom>=72,'caméra reculée');
  const pos=e=>[e.worldMatrix3d[12],e.worldMatrix3d[14]];
  const cent=list=>list.reduce((a,e)=>[a[0]+pos(e)[0]/list.length,a[1]+pos(e)[1]/list.length],[0,0]);
  const ac=cent(alpha),ec=cent(enemy);
  const gap=Math.hypot(ac[0]-ec[0],ac[1]-ec[1]);
  const maxDetection=Math.max(...units.map(e=>scriptOf(e,'RTSUnitCombat.wls')?.values.detectionRange||0));
  assert.ok(gap>2*maxDetection,'zone neutre Alpha/ennemi '+gap.toFixed(1)+' m');
  assert.ok(enemy.every(e=>pos(e)[0]>48),'ennemi hors village objectif');
});

test('scripts réutilisables : sources du repo, compilation, aucune création au Play',()=>{
  for(const name of ['RTSUnitCombat.wls','RTSOrderPreview.wls','RTSTacticalHudController.wls',
      'RTSObjectiveZone.wls','RTSMatchObjectives.wls','RTSUnitAmmo.wls','RTSResupplyZone.wls',
      'RTSMissionController.wls','RTSUnitAmmoLink.wls','RTSVehicleController.wls',
      'RTSHelicopterController.wls','RTSLandingZone.wls']){
    const hosts=entities.filter(e=>scriptOf(e,name));
    assert.ok(hosts.length>=1,name+' attaché dans la scène');
    for(const host of hosts)
      assert.equal(resolvedSource(scriptOf(host,name)),repoScript(name),name+' source = repo');
    assert.deepEqual(compileWarScript(repoScript(name)).diagnostics,[],name+' compile');
  }
  for(const name of ['RTSTacticalHudController.wls','RTSMissionController.wls','RTSUnitAmmoLink.wls','RTSVehicleController.wls',
      'RTSHelicopterController.wls','RTSLandingZone.wls']){
    assert.doesNotMatch(repoScript(name),/CreateTactical|Instantiate\(/,
      name+' ne crée ni HUD ni décor au Play');
  }
  for(const param of ['objectiveLabel','objectiveTag','friendlyTag','enemyTag','victoryScreen'])
    assert.match(repoScript('RTSMissionController.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['capacity','embarkRadius','moveSpeed','acceleration','angularSpeed','stoppingDistance','exitPoint'])
    assert.match(repoScript('RTSVehicleController.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['capacity','embarkRadius','cruiseAltitude','moveSpeed','acceleration','angularSpeed','climbSpeed','descentSpeed','spinUpSeconds','landingRadius','maxSlopeDegrees','maxWaterDepth','exitPoint','landingZoneTag'])
    assert.match(repoScript('RTSHelicopterController.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['zoneName','radius','active'])
    assert.match(repoScript('RTSLandingZone.wls'),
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
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<steps;i++)runtime.update(dt,ctx);
  assert.deepEqual(runtime.errors,[]);
  return {ctx,fields:(e,name)=>scriptOf(e,name).runtime.fields};
}

test('munitions réelles : tir consomme, chargeur vide recharge depuis la réserve',()=>{
  const a=structuredClone(alpha[0]),b=structuredClone(enemyInfantry[0]);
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
  const hostile=structuredClone(enemyInfantry[0]);hostile.x=zone.x+90*64;hostile.y=zone.y;
  const {ctx,fields}=runRuntime([zone,mission,victory,defeat,friendly,hostile],200);
  assert.equal(fields(zone,'RTSObjectiveZone.wls').captured,true,'zone capturée');
  assert.equal(fields(mission,'RTSMissionController.wls').won,true,'victoire');
  assert.equal(fields(mission,'RTSMissionController.wls').finished,true);
  assert.equal(ctx.globals.missionState,'won');
  assert.match(String(ctx.globals.missionObjective),/VICTOIRE/);
  assert.notEqual(victory.enabled,false,'écran victoire activé');
});

// ---- Lot 1 : véhicules terrestres pilotables ----
const center=e=>[(e.x+e.w/2)/64,(e.y+(e.depth3d??e.h)/2)/64];
const place=(e,mx,mz)=>{e.x=mx*64-e.w/2;e.y=mz*64-(e.depth3d??e.h)/2;e.parentId=null;delete e.worldMatrix3d;return e};
const vehicleByType=t=>vehicles.find(e=>identity(e).unitType===t&&identity(e).factionId===0);
function cloneWithChildren(e){
  const root=structuredClone(e);root.parentId=null;
  return [root,...entities.filter(c=>c.parentId===e.id).map(c=>structuredClone(c))];
}
function driverScript(action,destX=0,destZ=0){
  return {id:9900,name:'Pilote test',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,collision3d:false,solid3d:false,
    warScripts:[{scriptId:'driver-test',name:'DriverTest.wls',enabled:true,unityAxes:true,
      values:{action,destX,destZ},
      source:`using UnityEngine;
public class DriverTest : MonoBehaviour {
  public int action; public float destX; public float destZ; public int frame; public bool done;
  void Update(){
    frame++;
    GameObject[] vs = GameObject.FindGameObjectsWithTag("Vehicle");
    if(vs.Length == 0) return;
    RTSUnitOrders orders = vs[0].GetComponent<RTSUnitOrders>();
    if(frame == 2) orders.SetSelected(true);
    if(action == 1 && frame == 4) orders.MoveTo(new Vector3(destX, 0f, destZ));
    if(action == 2 && frame == 4) orders.MoveTo(new Vector3(destX, 0f, destZ));
    if(action == 2 && frame > 20 && !orders.moving && !done){
      done = true;
      vs[0].GetComponent<RTSVehicleController>().DisembarkAll();
    }
  }
}`} ]};
}
function runVehicle(list,steps,{keysAt={}}={}){
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  const track=new Map();
  for(let i=0;i<steps;i++){
    ctx.pressedKeys=new Set(keysAt[i]||[]);
    ctx.keys=new Set(keysAt[i]||[]);
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
    for(const e of list){
      if(!track.has(e.id))track.set(e.id,[]);
      track.get(e.id).push([...center(e),e.rotation||0]);
    }
  }
  assert.deepEqual(runtime.errors,[]);
  return {ctx,track,fields:(e,name)=>scriptOf(e,name).runtime.fields};
}

test('véhicules pilotables : transport, blindés, char, camion, ennemi — statiques avant Play',()=>{
  assert.equal(vehicles.length,6);
  const playerVehicles=vehicles.filter(e=>identity(e).factionId===0
    &&identity(e).unitType!=='Hélicoptère de transport');
  assert.deepEqual(playerVehicles.map(e=>identity(e).unitType).sort(),
    ['Camion','Char','Jeep blindée','Transport']);
  assert.ok(playerVehicles.every(e=>identity(e).squadId===3&&identity(e).squadName==='Blindés'),
    'escouade Blindés, touche 3');
  assert.ok(playerVehicles.every(e=>ancestorNames(e).includes('Player')));
  const foe=vehicles.find(e=>identity(e).factionId===1);
  assert.ok(ancestorNames(foe).includes('Enemy')&&identity(foe).playerControlled===false);
  for(const v of vehicles.filter(e=>identity(e).unitType!=='Hélicoptère de transport')){
    assert.notEqual(v.enabled,false,v.name+' activé');
    assert.notEqual(v.visible,false,v.name+' visible avant Play');
    assert.equal(v.collider3d.enabled,true,v.name+' collider explicite');
    assert.equal(v.navMeshAgent.enabled,true,v.name+' NavMeshAgent');
    assert.equal(v.navMeshAgent.travelMode,'land',v.name+' terrestre : gués oui, eau profonde non');
    assert.equal(v.navMeshAgent.updateRotation,true,v.name+' facing de marche');
    assert.ok(v.navMeshAgent.radius>=1.3,v.name+' rayon véhicule');
    const ctrl=scriptOf(v,'RTSVehicleController.wls');
    assert.ok(ctrl,v.name+' contrôleur');
    assert.equal(ctrl.values.moveSpeed,v.navMeshAgent.speed,v.name+' vitesse Inspector cohérente');
    assert.equal(ctrl.values.acceleration,v.navMeshAgent.acceleration);
    assert.equal(ctrl.values.angularSpeed,v.navMeshAgent.angularSpeed);
    const orders=scriptOf(v,'RTSUnitOrders.wls');
    assert.equal(orders.values.selectionIndicator,
      entities.find(c=>c.parentId===v.id&&c.name.startsWith('Marque de sélection')).id,
      v.name+' marque de sélection statique');
    for(const socket of ['Socket_Driver','Socket_Passengers','Socket_Exit'])
      assert.ok(entities.some(c=>c.parentId===v.id&&c.name.startsWith(socket)),v.name+' '+socket);
    assert.equal(ctrl.values.exitPoint,
      entities.find(c=>c.parentId===v.id&&c.name.startsWith('Socket_Exit')).id,v.name+' sortie branchée');
    const clips=v.animatorGraph.states.map(s=>s.clip);
    assert.ok(clips.includes('Drive'),v.name+' clip Drive');
    assert.ok(v.animatorGraph.parameters.some(p=>p.name==='speed'&&p.type==='float'),v.name+' paramètre speed');
  }
  // Transport et blindé/armé présents ; le char ne transporte pas.
  assert.ok(scriptOf(vehicleByType('Transport'),'RTSVehicleController.wls').values.capacity>=6);
  assert.equal(scriptOf(vehicleByType('Char'),'RTSVehicleController.wls').values.capacity,0);
  for(const t of ['Transport','Jeep blindée','Char']){
    const combat=scriptOf(vehicleByType(t),'RTSUnitCombat.wls');
    assert.ok(combat,t+' armé (RTSUnitCombat réutilisé)');
    assert.equal(combat.values.chaseTarget,false,t+' ne chasse pas : ordres du joueur');
    assert.equal(combat.values.repositionUnderFire,false,t+' ne se repositionne pas comme un fantassin');
    assert.ok(entities.some(c=>c.parentId===vehicleByType(t).id&&c.name.startsWith('Socket_Gunner')),t+' Socket_Gunner');
  }
  assert.equal(scriptOf(vehicleByType('Camion'),'RTSUnitCombat.wls'),undefined,'camion non armé');
  // La pelleteuse reste décor statique (lot suivant) ; l'hélicoptère
  // est pilotable par son contrôleur aérien, pas par le terrestre.
  const excavator=byName('Pelleteuse (décor statique — creusement lot 4)');
  assert.equal(scriptOf(excavator,'RTSVehicleController.wls'),undefined,'pelleteuse non pilotable dans ce lot');
  assert.equal(excavator.navMeshAgent,undefined,'pelleteuse sans NavMeshAgent');
  const heli=byName('Hélicoptère de transport · Aérien');
  assert.equal(scriptOf(heli,'RTSVehicleController.wls'),undefined,'hélicoptère : pas le contrôleur terrestre');
  // Mini-carte : véhicules joueur suivis, ennemi non révélé.
  const targets=uiMinimapTargetIds(byName('HUD Mini-carte').uiElement);
  for(const v of playerVehicles)assert.ok(targets.includes(v.id),'mini-carte suit '+v.name);
  assert.ok(!targets.includes(foe.id),'transport ennemi non révélé');
});

test('ordre de déplacement : le transport contourne un bâtiment et atteint sa destination',()=>{
  const [apc,...kids]=cloneWithChildren(vehicleByType('Transport'));
  place(apc,0,0);apc.elevation3d=0;apc.rotation=0;
  // Bâtiment synthétique en travers de la route directe (x=10, z de -8 à 4).
  const wall={id:9800,name:'Bâtiment test',type:'mesh3d',x:9*64,y:-8*64,w:2*64,h:192,depth3d:12*64,
    elevation3d:0,collision3d:true,solid3d:true,rotation:0,
    collider3d:{enabled:true,shape:'box',width:2,height:3,depth:12,offsetX:0,offsetY:0,offsetZ:0}};
  const list=[apc,...kids,wall,driverScript(1,22,0)];
  const {track,fields}=runVehicle(list,700);
  const [fx,fz]=center(apc);
  assert.ok(Math.hypot(fx-22,fz-0)<2.2,'destination atteinte : '+fx.toFixed(1)+','+fz.toFixed(1));
  // Jamais dans l'emprise du bâtiment (avec marge du rayon).
  for(const [x,z] of track.get(apc.id))
    assert.ok(!(x>8.2&&x<11.8&&z>-8.8&&z<4.8),'traversée du bâtiment en '+x.toFixed(1)+','+z.toFixed(1));
  assert.ok(track.get(apc.id).some(([,z])=>z>4.5),'contournement par le nord prouvé');
  // Facing final : cap est (rotation -90) à l'arrivée vers +X.
  const yaws=track.get(apc.id).map(([,,r])=>((r%360)+360)%360);
  assert.ok(yaws.some(y=>Math.abs(y-270)<25),'facing est pendant le trajet');
  assert.ok(yaws.some(y=>Math.abs(y-180)<35),'facing nord pendant le contournement');
  assert.equal(fields(apc,'RTSUnitOrders.wls').moving,false,'ordre terminé');
});

test('gué franchi, rivière profonde refusée (terrain et eau réels de la scène)',()=>{
  const terrain=structuredClone(byName('Terrain Gaia CENDRE_02'));
  const river=structuredClone(entities.find(e=>e.gaiaRiver3d));
  // Traversée au gué (route principale, z≈18) d'ouest en est.
  const [apc,...kids]=cloneWithChildren(vehicleByType('Transport'));
  place(apc,-34,18);
  const ford=runVehicle([terrain,river,apc,...kids,driverScript(1,-2,18)],900);
  const [fx,fz]=center(apc);
  assert.ok(fx>-6,'gué franchi, x final '+fx.toFixed(1));
  assert.ok(Math.hypot(fx+2,fz-18)<3,'destination après gué atteinte');
  // Ordre au milieu de la rivière profonde (z=-40) : jamais dans l'eau.
  const [apc2,...kids2]=cloneWithChildren(vehicleByType('Transport'));
  place(apc2,-34,-40);
  const deep=runVehicle([structuredClone(terrain),structuredClone(river),apc2,...kids2,
    driverScript(1,-18,-40)],500);
  for(const [x] of deep.track.get(apc2.id))
    assert.ok(x<-24,'entrée dans la rivière profonde, x='+x.toFixed(1));
});

test('embarquement/débarquement : touches B/V, capacité, refus, état exact',()=>{
  const [apc,...kids]=cloneWithChildren(vehicleByType('Transport'));
  place(apc,0,0);apc.elevation3d=0;
  const s1=place(structuredClone(alpha[0]),3,2);s1.elevation3d=0;
  const s2=place(structuredClone(alpha[1]),-3,3);s2.elevation3d=0;
  const far=place(structuredClone(alpha[2]),40,0);far.elevation3d=0;
  const foe=place(structuredClone(enemyInfantry[0]),2,-3);foe.elevation3d=0;
  const jeep=place(structuredClone(vehicleByType('Jeep blindée')),4,-4);jeep.elevation3d=0;
  // B à l'étape 10 (véhicule sélectionné par le pilote à l'étape 2),
  // déplacement ordonné par le pilote (action 2), débarquement auto à l'arrivée.
  const list=[apc,...kids,s1,s2,far,foe,jeep,driverScript(2,26,0)];
  const seen={};
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<800;i++){
    ctx.pressedKeys=new Set(i===10?['b']:[]);
    ctx.keys=new Set(i===10?['b']:[]);
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
    if(i===30)Object.assign(seen,{
      count:scriptOf(apc,'RTSVehicleController.wls').runtime.fields.passengerCount,
      s1Active:s1.enabled,s2Active:s2.enabled,farActive:far.enabled,foeActive:foe.enabled});
  }
  assert.deepEqual(runtime.errors,[]);
  assert.equal(seen.count,2,'deux fantassins proches embarqués');
  assert.equal(seen.s1Active,false,'passager masqué à bord');
  assert.equal(seen.s2Active,false);
  assert.notEqual(seen.farActive,false,'trop loin : non embarqué');
  assert.notEqual(seen.foeActive,false,'ennemi refusé');
  const ctrl=scriptOf(apc,'RTSVehicleController.wls').runtime.fields;
  assert.equal(ctrl.embarkedTotal,2);
  assert.equal(ctrl.disembarkedTotal,2,'débarqués à l’arrivée centre='+center(apc)+' moving='+scriptOf(apc,'RTSUnitOrders.wls').runtime.fields.moving+' count='+ctrl.passengerCount);
  assert.equal(ctrl.passengerCount,0,'état exact : plus aucun passager');
  const [vx,vz]=center(apc);
  assert.ok(Math.hypot(vx-26,vz)<2.5,'véhicule arrivé : '+vx.toFixed(1));
  for(const s of [s1,s2]){
    assert.notEqual(s.enabled,false,s.name+' réactivé après débarquement');
    const [sx,sz]=center(s);
    assert.ok(Math.hypot(sx-vx,sz-vz)<9,s.name+' débarqué près du véhicule : '+sx.toFixed(1)+','+sz.toFixed(1));
    assert.ok(sx<vx+2,s.name+' débarqué à l’arrière, pas devant');
  }
});

test('tir véhicule : le char tire sans chasser, dégâts réels',()=>{
  const [tank,...kids]=cloneWithChildren(vehicleByType('Char'));
  place(tank,0,0);tank.elevation3d=0;
  const foe=place(structuredClone(enemyInfantry[0]),22,0);foe.elevation3d=0;
  // L'ennemi ne doit pas fuir/chasser pendant la mesure.
  scriptOf(foe,'RTSUnitCombat.wls').values.chaseTarget=false;
  scriptOf(foe,'RTSUnitCombat.wls').values.repositionUnderFire=false;
  const {fields}=runVehicle([tank,...kids,foe],300);
  assert.ok(fields(tank,'RTSUnitCombat.wls').shotsFired>=2,'obus tirés');
  assert.ok(fields(foe,'RTSUnitHealth.wls').currentHealth<
    scriptOf(foe,'RTSUnitHealth.wls').values.maxHealth,'dégâts du char réels');
  const [tx,tz]=center(tank);
  assert.ok(Math.hypot(tx,tz)<2,'char resté en position (pas de chasse)');
});

test('paramètres Inspector : vitesse et capacité réglées dans la scène sont respectées',()=>{
  const [apc,...kids]=cloneWithChildren(vehicleByType('Transport'));
  place(apc,0,0);apc.elevation3d=0;
  const ctrl=scriptOf(apc,'RTSVehicleController.wls');
  ctrl.values.moveSpeed=2;ctrl.values.acceleration=1;ctrl.values.capacity=1;
  const s1=place(structuredClone(alpha[0]),3,2);s1.elevation3d=0;
  const s2=place(structuredClone(alpha[1]),-3,3);s2.elevation3d=0;
  const list=[apc,...kids,s1,s2,driverScript(1,30,0)];
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();let maxSpeed=0;
  for(let i=0;i<400;i++){
    ctx.pressedKeys=new Set(i===10?['b']:[]);ctx.keys=new Set(i===10?['b']:[]);
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
    maxSpeed=Math.max(maxSpeed,scriptOf(apc,'RTSVehicleController.wls').runtime.fields.currentSpeed||0);
  }
  assert.deepEqual(runtime.errors,[]);
  assert.equal(apc.navMeshAgent.speed,2,'vitesse Inspector appliquée à l’agent');
  assert.equal(apc.navMeshAgent.acceleration,1,'accélération Inspector appliquée');
  assert.ok(maxSpeed>0.5&&maxSpeed<=2.6,'vitesse réelle bornée par l’Inspector : '+maxSpeed.toFixed(2));
  assert.equal(scriptOf(apc,'RTSVehicleController.wls').runtime.fields.passengerCount,1,
    'capacité Inspector = 1 respectée');
});

// ---- Lot 2 : hélicoptère de transport fonctionnel ----
const heliEntity=()=>byName('Hélicoptère de transport · Aérien');
function cloneHeliWorld(extra=[]){
  const heli=structuredClone(heliEntity());heli.parentId=null;
  const kids=entities.filter(c=>c.parentId===heli.id).map(c=>structuredClone(c));
  const terrain=structuredClone(byName('Terrain Gaia CENDRE_02'));
  const river=structuredClone(entities.find(e=>e.gaiaRiver3d));
  const zones=entities.filter(e=>(e.tags||[]).includes('LandingZone'))
    .map(e=>structuredClone(e));
  return {heli,list:[terrain,river,heli,...kids,...zones,...extra]};
}
function heliDriver(source){
  return {id:9902,name:'Pilote test',type:'object',x:0,y:0,w:64,h:64,
    depth3d:64,elevation3d:0,collision3d:false,solid3d:false,
    warScripts:[{scriptId:'driver-heli',name:'DriverTest.wls',enabled:true,
      unityAxes:true,values:{},source}]};
}
function runHeli(list,steps,{keysAt={},onStep=null}={}){
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<steps;i++){
    const keys=onStep?onStep(i)||[]:(keysAt[i]||[]);
    ctx.pressedKeys=new Set(keys);ctx.keys=new Set(keys);
    runtime.update(0.05,ctx);runtime.late?.();
    updateNavMeshAgents(list,0.05,'3d');
  }
  assert.deepEqual(runtime.errors,[]);
  return {ctx,fields:(e,name)=>scriptOf(e,name).runtime.fields};
}

test('hélicoptère statique avant Play : unité Aérien, sockets, zones éditables',()=>{
  const heli=heliEntity();
  assert.ok(ancestorNames(heli).includes('Player'),'sous Player');
  assert.deepEqual(heli.tags,['Vehicle','RTSUnit','PlayerUnit','Aircraft']);
  assert.equal(identity(heli).squadId,5,'escouade Aérien, touche 5');
  assert.equal(identity(heli).squadName,'Aérien');
  assert.notEqual(heli.enabled,false);assert.notEqual(heli.visible,false);
  assert.equal(heli.collider3d.enabled,true,'collider explicite');
  assert.equal(heli.assetId,'warlike-aircraft-transport-helicopter');
  const clips=heli.animatorGraph.states.map(s=>s.clip);
  for(const clip of ['RotorSpin','TailRotorSpin','DoorsOpen'])
    assert.ok(clips.includes(clip),'clip '+clip);
  for(const param of ['rotorSpin','tailRotorSpin','doorsOpen'])
    assert.ok(heli.animatorGraph.parameters.some(p=>p.name===param&&p.type==='bool'),
      'paramètre '+param);
  const ctrl=scriptOf(heli,'RTSHelicopterController.wls');
  assert.ok(ctrl,'contrôleur aérien attaché');
  assert.equal(ctrl.values.moveSpeed,heli.navMeshAgent.speed,'vitesse Inspector cohérente');
  assert.equal(ctrl.values.acceleration,heli.navMeshAgent.acceleration);
  assert.equal(ctrl.values.angularSpeed,heli.navMeshAgent.angularSpeed);
  assert.equal(heli.navMeshAgent.updateRotation,false,'le contrôleur tient le cap, pas l’agent');
  assert.ok(ctrl.values.capacity>=6,'Alpha entière embarquable');
  assert.equal(scriptOf(heli,'RTSUnitCombat.wls'),undefined,
    'transport non armé : pas de faux tir (hélicoptère d’attaque = limite documentée)');
  const orders=scriptOf(heli,'RTSUnitOrders.wls');
  assert.equal(orders.values.selectionIndicator,
    entities.find(c=>c.parentId===heli.id&&c.name.startsWith('Marque de sélection')).id,
    'marque de sélection statique');
  for(const socket of ['Socket_Pilot','Socket_Passengers','Socket_Exit'])
    assert.ok(entities.some(c=>c.parentId===heli.id&&c.name.startsWith(socket)),
      socket+' statique');
  assert.equal(ctrl.values.exitPoint,
    entities.find(c=>c.parentId===heli.id&&c.name.startsWith('Socket_Exit')).id,
    'sortie branchée');
  const zones=entities.filter(e=>(e.tags||[]).includes('LandingZone'));
  assert.equal(zones.length,3,'héliport, village, dépôt');
  for(const zone of zones){
    assert.ok(ancestorNames(zone).includes('Gameplay'),zone.name+' sous Gameplay');
    assert.equal(zone.collision3d,false,zone.name+' sans collider');
    const zs=scriptOf(zone,'RTSLandingZone.wls');
    assert.ok(zs&&zs.values.radius>0&&zs.values.active===true,zone.name+' réglable Inspector');
  }
  const targets=uiMinimapTargetIds(byName('HUD Mini-carte').uiElement);
  assert.ok(targets.includes(heli.id),'mini-carte suit l’hélicoptère');
});

test('Navigation.GroundHeight/Slope/WaterDepth : sol réel Gaia, sentinelle sans terrain',()=>{
  const driver=heliDriver(`using UnityEngine;
public class DriverTest : MonoBehaviour {
 public float villageHeight; public float riverDepth; public float slope;
 void Start(){
  villageHeight = Navigation.GroundHeight(28f, 18f);
  riverDepth = Navigation.WaterDepth(-22f, -40f);
  slope = Navigation.GroundSlope(96f, -30f);
 }
}`);
  const {list}=cloneHeliWorld([driver]);
  const {fields}=runHeli(list,5);
  const f=fields(driver,'DriverTest.wls');
  assert.ok(Math.abs(f.villageHeight-2.604)<0.05,'hauteur village '+f.villageHeight);
  assert.ok(f.riverDepth>0.8,'profondeur rivière '+f.riverDepth);
  assert.ok(f.slope>20,'pente mesurée '+f.slope);
  const flat=heliDriver(`using UnityEngine;
public class DriverTest : MonoBehaviour {
 public float height; public float depth;
 void Start(){ height = Navigation.GroundHeight(0f, 0f);
   depth = Navigation.WaterDepth(0f, 0f); }
}`);
  const flatRun=runHeli([flat],5);
  assert.equal(flatRun.fields(flat,'DriverTest.wls').height,-1000,'sentinelle scène plate');
  assert.equal(flatRun.fields(flat,'DriverTest.wls').depth,0);
});

test('cycle complet : embarquement B, décollage, vol, atterrissage zone, débarquement V',()=>{
  // Alpha rassemblée près de l'héliport (placement de test), un ennemi
  // et un véhicule proches doivent être refusés à l'embarquement.
  const squad=alpha.map((e,i)=>{
    const u=place(structuredClone(e),-34+i*2.2,58+(i%2)*3);u.elevation3d=2.4;return u;});
  const foe=place(structuredClone(enemyInfantry[0]),-30,62);foe.elevation3d=2.4;
  const jeep=place(structuredClone(vehicleByType('Jeep blindée')),-24,60);
  jeep.elevation3d=2.4;
  const driver=heliDriver(`using UnityEngine;
public class DriverTest : MonoBehaviour {
 public int frame; public bool ordered;
 void Update(){ frame++;
  GameObject[] vs = GameObject.FindGameObjectsWithTag("Aircraft");
  if(vs.Length == 0) return;
  if(frame == 2) vs[0].GetComponent<RTSUnitOrders>().SetSelected(true);
  if(frame == 30 && !ordered)
    ordered = vs[0].GetComponent<RTSHelicopterController>()
      .FlyTo(new Vector3(30f, 0f, 20f));
 }
}`);
  const {heli,list}=cloneHeliWorld([...squad,foe,jeep,driver]);
  const states=new Set();let maxAlt=0,maxRotor=0,boardedSeen=null,landedAt=-1;
  const {fields}=runHeli(list,1100,{onStep:i=>{
    const f=scriptOf(heli,'RTSHelicopterController.wls').runtime?.fields;
    if(f){states.add(f.stateName);
      maxAlt=Math.max(maxAlt,f.altitudeAboveGround||0);
      maxRotor=Math.max(maxRotor,f.rotorSpeed||0);
      if(i===25)boardedSeen={count:f.passengerCount,
        squadOff:squad.map(u=>u.enabled===false),foeOff:foe.enabled===false};
      if(f.landedCount>=1&&landedAt<0)landedAt=i;
      if(landedAt>0&&i===landedAt+2)return ['v'];
    }
    return i===10?['b']:[];
  }});
  assert.equal(boardedSeen.count,6,'Alpha entière embarquée');
  assert.ok(boardedSeen.squadOff.every(Boolean),'passagers masqués à bord');
  assert.equal(boardedSeen.foeOff,false,'ennemi refusé à l’embarquement');
  assert.equal(fields(driver,'DriverTest.wls').ordered,true,'ordre accepté');
  for(const state of ['SpinUp','Takeoff','Cruise','Landing','Landed'])
    assert.ok(states.has(state),'phase '+state+' traversée');
  assert.ok(maxRotor>=0.99,'rotor au régime plein');
  assert.ok(maxAlt>12&&maxAlt<24,'altitude de croisière réelle '+maxAlt.toFixed(1));
  const f=fields(heli,'RTSHelicopterController.wls');
  assert.equal(f.targetZoneName,"Zone d'atterrissage — village de Cendre",
    'ordre aimanté sur la zone éditable');
  assert.equal(f.takeoffCount,1);assert.equal(f.landedCount,1);
  assert.equal(f.embarkedTotal,6);assert.equal(f.disembarkedTotal,6);
  assert.equal(f.passengerCount,0,'état exact : plus aucun passager');
  assert.equal(f.rejectedOrders,0);
  const [hx,hz]=center(heli);
  assert.ok(Math.hypot(hx-28,hz-18)<1.2,'posé sur la zone village '+hx.toFixed(1)+','+hz.toFixed(1));
  assert.ok(Math.abs(heli.elevation3d-2.95)<0.15,'patins au sol du village, élévation '+heli.elevation3d.toFixed(2));
  for(const u of squad){
    assert.notEqual(u.enabled,false,u.name+' réactivé après débarquement');
    const [ux,uz]=center(u);
    assert.ok(Math.hypot(ux-hx,uz-hz)<14,u.name+' débarqué près de l’appareil');
    assert.ok(Math.abs(u.elevation3d-2.7)<0.3,u.name+' pied au sol réel');
  }
  assert.notEqual(foe.enabled,false,'ennemi jamais embarqué');
});

test('refus d’atterrissage : eau profonde, pente, bâtiment — aucun départ',()=>{
  const house=structuredClone(byName('Maison village 1'));house.parentId=null;
  const driver=heliDriver(`using UnityEngine;
public class DriverTest : MonoBehaviour {
 public int frame; public bool water; public bool slope; public bool house;
 public string waterReason; public string slopeReason; public string houseReason;
 void Update(){ frame++;
  GameObject[] vs = GameObject.FindGameObjectsWithTag("Aircraft");
  if(vs.Length == 0 || frame != 5) return;
  RTSHelicopterController heli = vs[0].GetComponent<RTSHelicopterController>();
  water = heli.FlyTo(new Vector3(-22f, 0f, -40f));
  waterReason = heli.lastRejection;
  slope = heli.FlyTo(new Vector3(96f, 0f, -30f));
  slopeReason = heli.lastRejection;
  house = heli.FlyTo(new Vector3(16.6f, 0f, 7.8f));
  houseReason = heli.lastRejection;
 }
}`);
  const {heli,list}=cloneHeliWorld([house,driver]);
  const {fields}=runHeli(list,200);
  const d=fields(driver,'DriverTest.wls');
  assert.equal(d.water,false,'rivière profonde refusée');
  assert.match(d.waterReason,/eau/);
  assert.equal(d.slope,false,'pente refusée');
  assert.match(d.slopeReason,/pente|accidenté|obstacle/);
  assert.equal(d.house,false,'toit de maison refusé');
  assert.match(d.houseReason,/obstacle/);
  const f=fields(heli,'RTSHelicopterController.wls');
  assert.equal(f.rejectedOrders,3);
  assert.equal(f.stateName,'Landed','jamais décollé');
  assert.equal(f.takeoffCount,0);
  const [hx,hz]=center(heli);
  assert.ok(Math.hypot(hx+28.8,hz-66.9)<0.5,'toujours sur l’héliport');
  // L'aperçu joueur refuse aussi la rivière avant confirmation.
  const plan=previewGroupDestination('test-heli-refus',entities,[heliEntity()],
    {x:-22*64,y:-40*64},'3d',{shape:'grid',spacing:160});
  assert.equal(plan.members[0].accepted,false,'fantôme rouge sur la rivière');
  cancelGroupDestination('test-heli-refus');
});

test('ordre joueur natif : aperçu confirmé, vol sans traînage au sol',()=>{
  const {heli,list}=cloneHeliWorld();
  const plan=previewGroupDestination('test-heli-vol',list,[heli],
    {x:28*64,y:18*64},'3d',{shape:'grid',spacing:160});
  assert.equal(plan.members[0].accepted,true,'fantôme vert au village');
  const confirmed=confirmGroupDestination('test-heli-vol',list);
  assert.equal(confirmed[0].accepted,true,'ordre confirmé dans l’agent');
  let firstMoveAlt=null;const [sx,sz]=center(heli);
  const {fields}=runHeli(list,900,{onStep:()=>{
    const f=scriptOf(heli,'RTSHelicopterController.wls').runtime?.fields;
    const [cx,cz]=center(heli);
    if(firstMoveAlt===null&&Math.hypot(cx-sx,cz-sz)>1.5)
      firstMoveAlt=f?f.altitudeAboveGround:0;
    return [];
  }});
  const f=fields(heli,'RTSHelicopterController.wls');
  assert.ok(firstMoveAlt>8,
    'déplacement horizontal seulement en altitude ('+firstMoveAlt?.toFixed(1)+' m), jamais traîné au sol par l’agent');
  assert.equal(f.stateName,'Landed');
  assert.equal(f.landedCount,1);
  const [hx,hz]=center(heli);
  assert.ok(Math.hypot(hx-28,hz-18)<1.2,'posé à la destination ordonnée');
  assert.ok(f.rotorSpeed<0.05,'rotor retombé après la pose');
  assert.equal(heli.animatorParameters.rotorSpin,false);
  assert.equal(heli.animatorParameters.doorsOpen,true,
    'portes ouvertes une fois le rotor arrêté (graphe mono-couche)');
});

test('paramètres Inspector hélicoptère : capacité, altitude et vitesse respectées',()=>{
  const s1=place(structuredClone(alpha[0]),-32,60);s1.elevation3d=2.4;
  const s2=place(structuredClone(alpha[1]),-30,63);s2.elevation3d=2.4;
  const driver=heliDriver(`using UnityEngine;
public class DriverTest : MonoBehaviour {
 public int frame; public bool ordered;
 void Update(){ frame++;
  GameObject[] vs = GameObject.FindGameObjectsWithTag("Aircraft");
  if(vs.Length == 0) return;
  if(frame == 2) vs[0].GetComponent<RTSUnitOrders>().SetSelected(true);
  if(frame == 30 && !ordered)
    ordered = vs[0].GetComponent<RTSHelicopterController>()
      .FlyTo(new Vector3(-28.8f, 0f, 40f));
 }
}`);
  const {heli,list}=cloneHeliWorld([s1,s2,driver]);
  const ctrl=scriptOf(heli,'RTSHelicopterController.wls');
  ctrl.values.capacity=1;ctrl.values.cruiseAltitude=7;
  ctrl.values.moveSpeed=6;ctrl.values.spinUpSeconds=0.5;
  let maxAlt=0,maxSpeed=0;
  const {fields}=runHeli(list,900,{keysAt:{10:['b']},onStep:i=>{
    const f=scriptOf(heli,'RTSHelicopterController.wls').runtime?.fields;
    if(f){maxAlt=Math.max(maxAlt,f.altitudeAboveGround||0);
      maxSpeed=Math.max(maxSpeed,f.currentSpeed||0);}
    return i===10?['b']:[];
  }});
  const f=fields(heli,'RTSHelicopterController.wls');
  assert.equal(f.passengerCount,1,'capacité Inspector = 1 respectée');
  assert.ok(maxAlt>4&&maxAlt<10,'altitude Inspector bornée '+maxAlt.toFixed(1));
  assert.ok(maxSpeed>2&&maxSpeed<=6.6,'vitesse Inspector bornée '+maxSpeed.toFixed(1));
  assert.equal(f.stateName,'Landed','posé à destination libre');
  const [hx,hz]=center(heli);
  assert.ok(Math.hypot(hx+28.8,hz-40)<1.5,'destination libre atteinte '+hx.toFixed(1)+','+hz.toFixed(1));
});

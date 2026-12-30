// Tranche B Iron Defiance — intégration prête-scène : garnison de
// bâtiment multi-niveaux (#977), production multi-types du roster
// véhicules/aéronefs (#975) par usine/héliport/aérodrome, presets
// de configuration dont la paire drone+opérateur (#974).
// Fichiers neufs dédiés, aucune scène CENDRE modifiée, aucun
// prototype : sans template en scène, production refusée.
// Deux factions, mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const src=n=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+n,import.meta.url),'utf8');
const presets=JSON.parse(src('rts-tranche-b-presets.json'));
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9700;
const ent=(name,x,z,tags,scripts)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;e.tags=tags;
  e.x=x*64;e.y=z*64;e.elevation3d=0;
  e.warScripts=scripts.map(([n,values={}])=>
    ({name:n,source:src(n),values}));
  return e;
};
let api=null;
const run=(list,seconds=0.1,step=0.05)=>{
  const ctx={entities:list,project:{scripts:[]},mode:'3d',
    globals:{},keys:new Set(),pressedKeys:new Set(),
    log(){},signal(){}};
  const rt=new WarScriptRuntime();
  for(let t=0;t<seconds;t+=step)rt.update(step,ctx);
  assert.deepEqual(rt.errors,[]);
  api=rt.scriptsApi();
  return rt;
};
const fields=(e,n)=>e.warScripts.find(s=>s.name===n).runtime.fields;
const call=(e,n,m,...a)=>api.call(e.id,n.replace('.wls',''),m,a);

test('compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of ['RTSVehicleProduction.wls',
    'RTSBuildingGarrison.wls'])
    assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['buildingType','factionId','templateTag',
    'maxQueue','usePresetCosts','useOwnBudget','autoTypeId',
    'selectedTypeId'])
    assert.match(src('RTSVehicleProduction.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  for(const p of ['factionId','searchRadius','garrisonCount'])
    assert.match(src('RTSBuildingGarrison.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  // Aucune création statique : la garnison ne crée rien, la
  // production ne copie que des templates déjà en scène.
  assert.doesNotMatch(src('RTSBuildingGarrison.wls'),
    /Instantiate\(/);
  assert.match(src('RTSVehicleProduction.wls'),
    /FindGameObjectsWithTag\(templateTag\)/);
});

test('presets : roster 20 types réparti, clés Inspector réelles',()=>{
  const roster=[...src('RTSVehicleType.wls')
    .matchAll(/if \(id == "([^"]+)"\)/g)].map(m=>m[1]);
  assert.equal(roster.length,20,'roster #975');
  const listed=presets.productionPresets
    .flatMap(p=>p.templateTypeIds);
  assert.deepEqual([...listed].sort(),[...roster].sort(),
    'chaque type produit à exactement un bâtiment');
  for(const p of presets.productionPresets)
    assert.equal(p.script.values.buildingType,p.buildingType);
  // Toutes les clés de valeurs des presets sont des champs
  // publics réels des scripts visés (pas de clé inventée).
  const checkKeys=(scriptName,values)=>{
    const s=src(scriptName);
    for(const k of Object.keys(values))
      assert.match(s,new RegExp('public\\s+[\\w.]+\\s+'+k+'\\b'),
        scriptName+' : '+k);
  };
  for(const b of presets.buildingPresets)
    for(const s of b.scripts)checkKeys(s.name,s.values);
  for(const d of presets.dronePairPresets){
    checkKeys(d.droneScript.name,d.droneScript.values);
    checkKeys(d.operatorScript.name,d.operatorScript.values);
  }
  for(const p of presets.productionPresets)
    checkKeys(p.script.name,p.script.values);
  assert.equal(presets.buildingPresets.length,3);
  assert.equal(presets.dronePairPresets.length,2);
});

const garrisonScene=(factionId=0)=>{
  const b=ent('Maison',0,0,['Building'],[
    ['RTSMultiLevelBuilding.wls',{levelCount:3,slotsPerLevel:2,
      levelHeight:3,moveSpeed:20,maxSectionHealth:100}],
    ['RTSBuildingGarrison.wls',{factionId,searchRadius:35,
      garrisonCount:4}]]);
  const units=[];
  for(let i=0;i<4;i++)
    units.push(ent('Soldat'+i,i*2-3,12,['RTSUnit'],
      [['RTSUnitIdentity.wls',{factionId}]]));
  // Adversaire plus proche : jamais ramassé par l'ordre de groupe.
  const foe=ent('Adversaire',0,8,['RTSUnit'],
    [['RTSUnitIdentity.wls',{factionId:1-factionId}]]);
  return {b,units,foe};
};

test('garnison : ordre de groupe, faction respectée, sortie',()=>{
  const {b,units,foe}=garrisonScene(0);
  const list=[b,...units,foe];
  run(list,0.2);
  assert.equal(call(b,'RTSBuildingGarrison.wls',
    'GarrisonNearest',4),4);
  run(list,6,0.05);
  let f=fields(b,'RTSBuildingGarrison.wls');
  assert.equal(f.occupants,4);
  assert.equal(f.capacity,6);
  assert.equal(fields(b,'RTSMultiLevelBuilding.wls')
    .occupantCount,4);
  // Postes en hauteur (étage/toit remplis avant le rez).
  const ys=units.map(u=>u.elevation3d??0);
  assert.ok(Math.min(...ys)>=2.5,'hauteurs '+ys);
  assert.equal(foe.elevation3d??0,0,'adversaire dehors');
  // Sortie de tous, quelle que soit l'entrée.
  assert.equal(call(b,'RTSBuildingGarrison.wls','ExitAll'),4);
  run(list,6,0.05);
  f=fields(b,'RTSBuildingGarrison.wls');
  assert.equal(f.occupants,0);
});

test('garnison ennemie : mêmes règles, faction 1',()=>{
  const {b,units,foe}=garrisonScene(1);
  const list=[b,...units,foe];
  run(list,0.2);
  assert.equal(call(b,'RTSBuildingGarrison.wls',
    'GarrisonNearest',4),4);
  run(list,6,0.05);
  assert.equal(fields(b,'RTSBuildingGarrison.wls').occupants,4);
  assert.equal(foe.elevation3d??0,0);
});

test('garnison : couvert publié et destruction de section',()=>{
  const {b,units}=garrisonScene(0);
  const drv=ent('Driver',0,50,['RTSUnit'],[]);
  drv.warScripts=[{name:'Driver.wls',values:{},source:
    'using UnityEngine;\npublic class Driver : MonoBehaviour {\n'+
    ' public float timer = 0f;\n public float mult = -1f;\n'+
    ' public float cover = -1f;\n'+
    ' void Update(){ timer += Time.deltaTime;\n'+
    '  if(timer > 5f){ RTSBuildingGarrison g = '+
    'GameObject.Find("Maison")'+
    '.GetComponent<RTSBuildingGarrison>();\n'+
    '   GameObject u = GameObject.Find("Soldat0");\n'+
    '   mult = g.DamageMultiplierFor(u);'+
    ' cover = g.CoverFor(u); } }\n}'}];
  const list=[b,...units,drv];
  run(list,0.2);
  call(b,'RTSBuildingGarrison.wls','GarrisonNearest',4);
  run(list,6,0.05);
  const d=fields(drv,'Driver.wls');
  assert.ok(d.cover>0,'couvert au poste '+d.cover);
  assert.ok(Math.abs(d.mult-(1-d.cover))<0.001,
    'multiplicateur = 1 - couvert');
  // Toit détruit : ses 2 occupants éjectés, bâtiment debout.
  assert.equal(call(b,'RTSBuildingGarrison.wls',
    'ApplyDamage',150,2),2);
  run(list,0.2);
  const f=fields(b,'RTSBuildingGarrison.wls');
  assert.equal(f.occupants,2);
  assert.equal(f.collapsed,false);
  assert.ok(f.integrityPercent<100&&f.integrityPercent>0);
  // Rez détruit : effondrement total, plus d'entrée possible.
  call(b,'RTSBuildingGarrison.wls','ApplyDamage',150,0);
  run(list,0.2);
  assert.equal(fields(b,'RTSBuildingGarrison.wls').collapsed,true);
  assert.equal(call(b,'RTSBuildingGarrison.wls',
    'GarrisonNearest',2),0);
});

const template=(typeId,x,extra=[])=>ent('Template '+typeId,x,-20,
  ['VehicleTemplate'],
  [['RTSVehicleType.wls',{typeId}],
   ['RTSUnitIdentity.wls',{factionId:0}],...extra]);
const factory=(values={})=>ent('Usine',0,0,['Building'],
  [['RTSVehicleProduction.wls',{buildingType:'factory',
    factionId:0,useOwnBudget:true,ownCredits:5000,
    ownSupplies:500,budgetIncomePerSecond:0,...values}]]);

test('production usine : file, paiement, sortie, refus explicites',()=>{
  const usine=factory();
  const light=template('light-tactical-vehicle',-10);
  const heli=template('attack-helicopter',10,
    [['RTSAircraftController.wls',{aircraftKind:0}]]);
  const list=[usine,light,heli];
  run(list,0.2);
  // Type d'héliport à l'usine, type sans template : refusés.
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','attack-helicopter'),false);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','main-battle-tank'),false);
  let f=fields(usine,'RTSVehicleProduction.wls');
  assert.equal(f.rejected,2);
  assert.match(f.lastRejection,/absent en scène/);
  assert.equal(f.ownCredits,5000,'aucun paiement sur refus');
  // Type valide : payé à la mise en file (300 cr. / 20 mun.).
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','light-tactical-vehicle'),true);
  f=fields(usine,'RTSVehicleProduction.wls');
  assert.equal(f.queued,1);
  assert.equal(f.currentTypeId,'light-tactical-vehicle');
  assert.equal(f.ownCredits,4700);
  assert.equal(f.ownSupplies,480);
  run(list,13,0.1);
  f=fields(usine,'RTSVehicleProduction.wls');
  assert.equal(f.produced,1);
  assert.equal(f.queued,0);
  assert.equal(f.lastProducedTypeId,'light-tactical-vehicle');
});

test('production : annulation remboursée, file pleine refusée',()=>{
  const usine=factory({maxQueue:2});
  const light=template('light-tactical-vehicle',-10);
  const tank=template('main-battle-tank',10);
  const list=[usine,light,tank];
  run(list,0.2);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','main-battle-tank'),true);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','light-tactical-vehicle'),true);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','light-tactical-vehicle'),false,'file pleine');
  let f=fields(usine,'RTSVehicleProduction.wls');
  assert.equal(f.ownCredits,5000-1400-300);
  // Dernier en file : remboursement intégral.
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'CancelProduction'),true);
  f=fields(usine,'RTSVehicleProduction.wls');
  assert.equal(f.ownCredits,5000-1400);
  assert.equal(f.queued,1);
  // Unité en cours après ~moitié du temps : prorata.
  run(list,21,0.1);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'CancelProduction'),true);
  f=fields(usine,'RTSVehicleProduction.wls');
  assert.ok(f.ownCredits>5000-1400&&f.ownCredits<5000,
    'prorata '+f.ownCredits);
  assert.equal(f.cancelled,2);
  assert.equal(f.produced,0);
});

test('production héliport : aéronef produit et envoyé au ralliement',()=>{
  const heliport=ent('Héliport',0,0,['Building'],
    [['RTSVehicleProduction.wls',{buildingType:'heliport',
      factionId:1,useOwnBudget:true,ownCredits:5000,
      ownSupplies:500,budgetIncomePerSecond:0}]]);
  const heli=template('attack-helicopter',10,
    [['RTSAircraftController.wls',{aircraftKind:0}]]);
  const list=[heliport,heli];
  run(list,0.2);
  assert.equal(call(heliport,'RTSVehicleProduction.wls',
    'QueueVehicle','attack-helicopter'),true);
  const before=list.length;
  run(list,40,0.1);
  const f=fields(heliport,'RTSVehicleProduction.wls');
  assert.equal(f.produced,1);
  assert.equal(f.lastProducedTypeId,'attack-helicopter');
  assert.ok(list.length>before,'clone ajouté à la scène');
});

test('production : économie partagée RTSGameManager',()=>{
  const gm=ent('GameManager',0,40,['RTSUnit'],[]);
  gm.warScripts=[{name:'RTSGameManager.wls',values:{},source:
    'using UnityEngine;\n'+
    'public class RTSGameManager : MonoBehaviour {\n'+
    ' public int credits = 1000;\n public int supplies = 100;\n'+
    ' public bool SpendCredits(int amount){\n'+
    '  if(credits < amount) return false;\n'+
    '  credits -= amount; return true; }\n'+
    ' public void AddCredits(int amount){ credits += amount; }\n'+
    '}'}];
  const usine=factory({useOwnBudget:false,gameManager:gm.id});
  const light=template('light-tactical-vehicle',-10);
  const list=[gm,usine,light];
  run(list,0.2);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'QueueVehicle','light-tactical-vehicle'),true);
  const g=fields(gm,'RTSGameManager.wls');
  assert.equal(g.credits,700);
  assert.equal(g.supplies,80);
  assert.equal(call(usine,'RTSVehicleProduction.wls',
    'CancelProduction'),true);
  run(list,0.2);
  assert.equal(fields(gm,'RTSGameManager.wls').credits,1000,
    'remboursement économie partagée');
});

test('preset drone+opérateur : paire fonctionnelle depuis le JSON',()=>{
  const preset=presets.dronePairPresets[0];
  const drone=ent('Drone reco',2,10,['Drone'],
    [[preset.droneScript.name,preset.droneScript.values]]);
  const operator=ent('Opérateur',0,10,['RTSUnit'],
    [['RTSUnitIdentity.wls',{factionId:0}],
     [preset.operatorScript.name,
      {...preset.operatorScript.values,drone:drone.id}]]);
  const list=[drone,operator];
  run(list,0.2);
  assert.equal(call(operator,'RTSDroneOperator.wls',
    'OrderDroneTakeOff'),true);
  run(list,4,0.05);
  const f=fields(drone,'RTSDroneController.wls');
  assert.equal(f.airborne,true,'drone en vol');
  assert.ok(f.altitudeAboveGround>5,
    'altitude '+f.altitudeAboveGround);
  assert.equal(call(operator,'RTSDroneOperator.wls',
    'OrderDroneReturn'),true);
});

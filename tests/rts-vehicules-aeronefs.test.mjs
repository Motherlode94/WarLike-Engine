// Véhicules et aéronefs RTS : roster types production (usine /
// héliport / aérodrome) sur modèles catalogue existants, contrôleur
// aéronef attaque/éclaireur/tiltrotor/voilure fixe. Deux factions,
// mêmes règles, aucune création au Play.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const NAMES=['RTSVehicleType.wls','RTSAircraftController.wls',
  'RTSUnitIdentity.wls'];
const src=n=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+n,import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9400;
const ent=(name,x,z,tags,scripts)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;e.tags=tags;
  e.x=x*64;e.y=z*64;e.elevation3d=0;
  e.warScripts=scripts.map(([n,values={}])=>({name:n,source:src(n),values}));
  return e;
};
let api=null;
const run=(list,seconds=0.1,step=0.05)=>{
  const ctx={entities:list,project:{scripts:[]},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const rt=new WarScriptRuntime();
  for(let t=0;t<seconds;t+=step)rt.update(step,ctx);
  assert.deepEqual(rt.errors,[]);
  api=rt.scriptsApi();
  return rt;
};
const fields=(e,n)=>e.warScripts.find(s=>s.name===n).runtime.fields;
const call=(e,n,m,...a)=>api.call(e.id,n.replace('.wls',''),m,a);

test('compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of NAMES.slice(0,2))
    assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['typeId','modelId','category','buildingType',
    'creditCost','buildSeconds','capacity','weaponRange'])
    assert.match(src('RTSVehicleType.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  for(const p of ['aircraftKind','cruiseAltitude','moveSpeed',
    'minForwardSpeed','maxFuel','lowFuelPercent'])
    assert.match(src('RTSAircraftController.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
});

test('roster : blindés usine, aéronefs héliport/aérodrome',()=>{
  const tank=ent('Char',0,0,['Vehicle'],
    [['RTSVehicleType.wls',{typeId:'main-battle-tank'}]]);
  const heli=ent('Hélico attaque',10,0,['Vehicle'],
    [['RTSVehicleType.wls',{typeId:'attack-helicopter'}]]);
  const jet=ent('Chasseur',20,0,['Vehicle'],
    [['RTSVehicleType.wls',{typeId:'fighter-jet'}]]);
  run([tank,heli,jet],0.2);
  let f=fields(tank,'RTSVehicleType.wls');
  assert.equal(f.buildingType,'factory');
  assert.equal(f.modelId,'warlike-vehicle-main-battle-tank');
  assert.ok(f.armor>100&&f.weaponDamage>0);
  assert.equal(call(tank,'RTSVehicleType.wls','IsAircraft'),false);
  f=fields(heli,'RTSVehicleType.wls');
  assert.equal(f.buildingType,'heliport');
  assert.equal(f.modelId,'warlike-aircraft-attack-helicopter');
  assert.equal(call(heli,'RTSVehicleType.wls','IsAircraft'),true);
  f=fields(jet,'RTSVehicleType.wls');
  assert.equal(f.buildingType,'airfield');
  assert.equal(f.category,'fixed-wing');
  // Type inconnu refusé, champs inchangés.
  assert.equal(call(jet,'RTSVehicleType.wls','ApplyPreset','inconnu'),false);
  assert.equal(fields(jet,'RTSVehicleType.wls').category,'fixed-wing');
});

test('hélicoptère attaque : décollage, déplacement, pose',()=>{
  const heli=ent('Hélico',0,0,['Vehicle'],[
    ['RTSUnitIdentity.wls',{factionId:1}],
    ['RTSAircraftController.wls',
      {aircraftKind:0,cruiseAltitude:18,moveSpeed:24,factionId:1}]]);
  run([heli],0.2);
  const drv=ent('D',0,50,[],[]);
  drv.warScripts=[{name:'AirDriver.wls',values:{},source:
    'using UnityEngine;\npublic class AirDriver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("Vehicle");\n'+
    '  foreach (GameObject o in u) { RTSAircraftController c = '+
    'o.GetComponent<RTSAircraftController>();\n'+
    '   if (c != null) c.OrderMove(new Vector3(40f,0f,0f)); } }\n}'}];
  run([heli,drv],6,0.05);
  let f=fields(heli,'RTSAircraftController.wls');
  assert.equal(f.phase,2);
  assert.ok(heli.x/64>30,'déplacé x='+(heli.x/64));
  assert.ok(f.altitudeAboveGround>12,'altitude '+f.altitudeAboveGround);
  assert.equal(call(heli,'RTSAircraftController.wls','ReturnHome'),true);
  run([heli],8,0.05);
  f=fields(heli,'RTSAircraftController.wls');
  assert.equal(f.phase,0,'posé au retour');
  assert.ok(f.landedCount>=1);
});

test('voilure fixe : jamais de stationnaire, pose refusée',()=>{
  const jet=ent('Chasseur',0,0,['Vehicle'],[
    ['RTSAircraftController.wls',
      {aircraftKind:2,cruiseAltitude:30,moveSpeed:40,
       minForwardSpeed:25,angularSpeed:45}]]);
  run([jet],0.2);
  assert.equal(call(jet,'RTSAircraftController.wls','CanHover'),false);
  assert.equal(call(jet,'RTSAircraftController.wls','TakeOff'),true);
  run([jet],8,0.05);
  const f=fields(jet,'RTSAircraftController.wls');
  assert.equal(f.phase,2);
  assert.ok(f.currentSpeed>=25,'vitesse avant '+f.currentSpeed);
  const before={x:jet.x,y:jet.y};
  run([jet],2,0.05);
  assert.ok(Math.hypot(jet.x-before.x,jet.y-before.y)>100,
    'avance en patrouille');
  const drv=ent('D',0,50,[],[]);
  drv.warScripts=[{name:'JetDriver.wls',values:{},source:
    'using UnityEngine;\npublic class JetDriver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("Vehicle");\n'+
    '  foreach (GameObject o in u) { RTSAircraftController c = '+
    'o.GetComponent<RTSAircraftController>();\n'+
    '   if (c != null) c.OrderLand(new Vector3(0f,0f,0f)); } }\n}'}];
  run([jet,drv],0.2);
  assert.ok(fields(jet,'RTSAircraftController.wls').rejectedOrders>=1);
});

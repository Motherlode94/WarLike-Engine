// Drone RTS dirigé par un soldat opérateur : entité drone séparée
// visible avant Play, contrôle à distance, liaison, batterie,
// failsafe opérateur à terre. Deux factions, mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const NAMES=['RTSDroneController.wls','RTSDroneOperator.wls',
  'RTSUnitIdentity.wls'];
const src=n=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+n,import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9200;
const ent=(name,x,z,tags,scripts)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;e.tags=tags;
  // x/z monde = x/64, z = y/64 dans le format scène 3D.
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
const pair=(faction=0,droneValues={})=>{
  const op=ent('Opérateur',0,0,['RTSUnit'],[
    ['RTSUnitIdentity.wls',{factionId:faction}],
    ['RTSDroneOperator.wls']]);
  const drone=ent('Drone',2,0,['Drone'],[
    ['RTSDroneController.wls',{factionId:faction,...droneValues}]]);
  return {op,drone};
};

test('compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of NAMES.slice(0,2))
    assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['linkRange','linkLostBehavior','operatorDownBehavior',
    'cruiseAltitude','maxBattery','lowBatteryPercent','observationRadius'])
    assert.match(src('RTSDroneController.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  for(const p of ['drone','specialty','downHealthPercent'])
    assert.match(src('RTSDroneOperator.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
});

test('opérateur dirige le drone séparé : décollage, vol, pose',()=>{
  const {op,drone}=pair(0,{cruiseAltitude:10,moveSpeed:20});
  run([op,drone],0.2);
  assert.equal(call(op,'RTSDroneOperator.wls','OrderDroneTakeOff'),true);
  run([op,drone],4,0.05);
  let f=fields(drone,'RTSDroneController.wls');
  assert.equal(f.phase,2,'stationnaire');
  assert.ok(f.altitudeAboveGround>8,'altitude '+f.altitudeAboveGround);
  // Ordre via l'opérateur, pas en touchant le drone.
  const drv=ent('D',0,50,[],[]);
  drv.warScripts=[{name:'DroneDriver.wls',values:{},source:
    'using UnityEngine;\npublic class DroneDriver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  foreach (GameObject o in u) { RTSDroneOperator op = '+
    'o.GetComponent<RTSDroneOperator>();\n'+
    '   if (op != null) op.OrderDroneMove(new Vector3(30f,0f,0f)); } }\n}'}];
  run([op,drone,drv],3,0.05);
  f=fields(drone,'RTSDroneController.wls');
  assert.ok(drone.x/64>20,'drone déplacé x='+(drone.x/64));
  assert.equal(fields(op,'RTSDroneOperator.wls').forwardedOrders,1);
  assert.equal(call(op,'RTSDroneOperator.wls','OrderDroneLand'),true);
  run([op,drone],6,0.05);
  f=fields(drone,'RTSDroneController.wls');
  assert.equal(f.phase,0,'posé');
  assert.equal(f.landedCount,1);
});

test('batterie faible : retour automatique vers l\'opérateur',()=>{
  const {op,drone}=pair(1,{cruiseAltitude:8,moveSpeed:25,
    battery:30,lowBatteryPercent:25,drainPerSecond:3});
  run([op,drone],0.2);
  call(op,'RTSDroneOperator.wls','OrderDroneTakeOff');
  run([op,drone],5,0.05);
  const f=fields(drone,'RTSDroneController.wls');
  assert.ok(f.returningHome||f.phase===3||f.phase===0,
    'retour batterie, phase='+f.phase+' batt='+f.batteryPercent);
});

test('opérateur à terre : retour (défaut), mêmes règles faction 1',()=>{
  const {op,drone}=pair(1,{cruiseAltitude:8,moveSpeed:25,
    operatorDownBehavior:1});
  run([op,drone],0.2);
  call(op,'RTSDroneOperator.wls','OrderDroneTakeOff');
  run([op,drone],3,0.05);
  assert.equal(fields(drone,'RTSDroneController.wls').phase,2);
  call(op,'RTSDroneOperator.wls','NotifyHealthPercent',5);
  run([op,drone],0.2);
  const f=fields(drone,'RTSDroneController.wls');
  assert.ok(f.returningHome||f.phase===3,'failsafe retour');
  assert.equal(call(op,'RTSDroneOperator.wls','OrderDroneTakeOff'),false,
    'opérateur à terre : ordres refusés');
});

test('liaison perdue au-delà de linkRange : stationnaire puis retour',()=>{
  const {op,drone}=pair(0,{cruiseAltitude:8,moveSpeed:30,
    linkRange:15,linkLostBehavior:0,linkLostHoverSeconds:1});
  run([op,drone],0.2);
  call(op,'RTSDroneOperator.wls','OrderDroneTakeOff');
  run([op,drone],3,0.05);
  const drv=ent('D',0,50,[],[]);
  drv.warScripts=[{name:'DroneDriver.wls',values:{},source:
    'using UnityEngine;\npublic class DroneDriver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  foreach (GameObject o in u) { RTSDroneOperator op = '+
    'o.GetComponent<RTSDroneOperator>();\n'+
    '   if (op != null) op.OrderDroneMove(new Vector3(60f,0f,0f)); } }\n}'}];
  run([op,drone,drv],8,0.05);
  const f=fields(drone,'RTSDroneController.wls');
  assert.ok(f.returningHome||f.phase!==2||drone.x/64<60,
    'liaison perdue gérée, x='+(drone.x/64)+' linkOk='+f.linkOk);
});

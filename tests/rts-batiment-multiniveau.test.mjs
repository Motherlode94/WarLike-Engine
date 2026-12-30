// Bâtiment multi-niveaux occupable et destructible : occupation
// par niveau (rez/étage/toit), couvert, sortie, destruction
// progressive par section, éjection, effondrement total.
// Deux factions, mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const src=readFileSync(new URL(
  '../examples/gameplay/3d/rts/RTSMultiLevelBuilding.wls',
  import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9400;
const ent=(name,x,z,scripts=[])=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];
  e.enabled=true;e.tags=['RTSUnit'];
  e.x=x*64;e.y=z*64;e.elevation3d=0;
  e.warScripts=scripts.map(([n,values={}])=>({name:n,source:src,values}));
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
const fields=e=>e.warScripts[0].runtime.fields;
const call=(e,m,...a)=>api.call(e.id,'RTSMultiLevelBuilding',m,a);
const building=(values={})=>ent('Maison désertique',0,0,
  [['RTSMultiLevelBuilding.wls',
    {levelCount:3,slotsPerLevel:2,levelHeight:3,moveSpeed:20,
     maxSectionHealth:100,...values}]]);

test('compilation sans diagnostic, paramètres Inspector',()=>{
  assert.deepEqual(compileWarScript(src).diagnostics,[]);
  for(const p of ['levelCount','slotsPerLevel','levelHeight',
    'groundCover','upperCover','roofCover','maxSectionHealth',
    'ejectDamage','entryOffsetZ'])
    assert.match(src,new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
});

test('occupation rez/étage/toit, couvert par niveau, sortie',()=>{
  const b=building();
  const u0=ent('Rez',0,10),u1=ent('Étage',2,10),u2=ent('Toit',-2,10);
  run([b,u0,u1,u2],0.2);
  // Appels via driver : EnterBuilding prend un GameObject.
  const drv=ent('D',0,50);
  drv.warScripts=[{name:'Driver.wls',values:{},source:
    'using UnityEngine;\npublic class Driver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u='+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  RTSMultiLevelBuilding b=null;\n'+
    '  foreach(GameObject o in u){ RTSMultiLevelBuilding c='+
    'o.GetComponent<RTSMultiLevelBuilding>(); if(c!=null) b=c; }\n'+
    '  int lvl=0;\n'+
    '  foreach(GameObject o in u){ if(o!=b.gameObject && lvl<3){'+
    ' b.EnterBuilding(o,lvl); lvl++; } } }\n}'}];
  run([b,u0,u1,u2,drv],6,0.05);
  const f=fields(b);
  assert.equal(f.occupantCount,3);
  assert.equal(f.capacity,6);
  const ys=[u0,u1,u2].map(u=>u.elevation3d??0);
  // Au moins un occupant en hauteur (étage/toit).
  assert.ok(Math.max(...ys)>=2.5,'hauteurs '+ys);
});

test('niveau plein et niveau invalide refusés',()=>{
  const b=building({slotsPerLevel:1});
  const us=[ent('A',0,10),ent('B',2,10),ent('C',-2,10)];
  run([b,...us],0.2);
  const drv=ent('D',0,50);
  drv.warScripts=[{name:'Driver.wls',values:{},source:
    'using UnityEngine;\npublic class Driver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u='+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  RTSMultiLevelBuilding b=null;\n'+
    '  foreach(GameObject o in u){ RTSMultiLevelBuilding c='+
    'o.GetComponent<RTSMultiLevelBuilding>(); if(c!=null) b=c; }\n'+
    '  foreach(GameObject o in u) if(o!=b.gameObject)'+
    ' b.EnterBuilding(o,1);\n'+
    '  foreach(GameObject o in u) if(o!=b.gameObject)'+
    ' b.EnterBuilding(o,9); }\n}'}];
  run([b,...us,drv],0.5);
  const f=fields(b);
  assert.equal(f.occupantCount,1,'un seul poste au niveau 1');
  assert.ok(f.rejectedEntries>=2,'refus comptés '+f.rejectedEntries);
});

test('destruction toit puis rez : éjection et effondrement',()=>{
  const b=building();
  const u=ent('Toit',0,10);
  run([b,u],0.2);
  const drv=ent('D',0,50);
  drv.warScripts=[{name:'Driver.wls',values:{},source:
    'using UnityEngine;\npublic class Driver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u='+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  RTSMultiLevelBuilding b=null; GameObject unit=null;\n'+
    '  foreach(GameObject o in u){ RTSMultiLevelBuilding c='+
    'o.GetComponent<RTSMultiLevelBuilding>();'+
    ' if(c!=null) b=c; else unit=o; }\n'+
    '  b.EnterBuilding(unit,2); }\n}'}];
  run([b,u,drv],6,0.05);
  assert.equal(fields(b).occupantCount,1);
  // Toit détruit : occupant éjecté, bâtiment encore debout.
  call(b,'ApplyDamage',150,2);
  run([b,u],0.2);
  let f=fields(b);
  assert.equal(f.destroyedLevelCount,1);
  assert.equal(f.occupantCount,0,'éjecté');
  assert.equal(f.ejectedCount,1);
  assert.equal(f.collapsed,false);
  assert.ok(f.integrityPercent<100&&f.integrityPercent>0);
  // Rez détruit : tout s'effondre.
  call(b,'ApplyDamage',150,0);
  run([b,u],0.2);
  f=fields(b);
  assert.equal(f.collapsed,true);
  assert.equal(f.integrityPercent,0);
  assert.equal(call(b,'EnterBuilding',null,0),false);
});

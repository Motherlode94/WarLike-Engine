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
// Driver nommé : retrouve le bâtiment et l'unité par leur nom.
const driver=(body,update='')=>{
  const d=ent('D',0,50);
  d.warScripts=[{name:'Driver.wls',values:{},source:
    'using UnityEngine;\npublic class Driver : MonoBehaviour {\n'+
    ' public float timer = 0f;\n public int phase = 0;\n'+
    ' public float cover = -1f;\n'+
    ' RTSMultiLevelBuilding b;\n GameObject unit;\n'+
    ' void Start(){ b=GameObject.Find("Maison désertique")'+
    '.GetComponent<RTSMultiLevelBuilding>();\n'+
    '  unit=GameObject.Find("Unité");\n'+body+' }\n'+
    ' void Update(){ timer += Time.deltaTime;\n'+update+' }\n}'}];
  return d;
};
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

test('rez-de-chaussée : pas d oscillation entrée/poste (Codex)',()=>{
  // slotsPerLevel=2, dimensions par défaut : les postes de façade
  // du rez (y=0) sont à plus de 2 unités de l'entrée. L'arrivée à
  // l'entrée doit être enregistrée, sinon la cible rebascule vers
  // l'entrée indéfiniment (état 1, couvert 0 après 12 s).
  const b=building({moveSpeed:3.5});
  const u=ent('Unité',0,10);
  const drv=driver('b.EnterBuilding(unit,0);',
    'if(timer>11f) cover=b.CoverFactorFor(unit);');
  run([b,u,drv],12,0.05);
  assert.equal(fields(drv).cover,0.6,'posté, couvert du rez');
  assert.equal(fields(b).occupantCount,1);
  // Poste 0 du rez : x=-5, z=3,9, y=0 (emprise 12x9, retrait 0,6).
  assert.ok(Math.abs(u.x/64-(-5))<0.4,'x poste '+(u.x/64));
  assert.ok(Math.abs(u.y/64-3.9)<0.4,'z poste '+(u.y/64));
  assert.equal(u.elevation3d??0,0);
});

test('occupant détruit pendant l entrée : poste libéré (Codex)',()=>{
  const b=building({slotsPerLevel:1,moveSpeed:3.5});
  const u=ent('Unité',0,20);
  const drv=driver('b.EnterBuilding(unit,0);',
    'if(phase==0 && timer>0.3f){ phase=1; Destroy(unit); }');
  // Sans correctif : MissingReferenceException, script failed,
  // occupantCount et poste bloqués.
  run([b,u,drv],2,0.05);
  assert.equal(fields(b).occupantCount,0,'réservation libérée');
  // Le poste unique est de nouveau libre pour un remplaçant.
  const u2=ent('Unité',0,10);
  const drv2=driver('b.EnterBuilding(unit,0);');
  run([b,u,u2,drv2],8,0.05);
  assert.equal(fields(b).occupantCount,1,'remplaçant entré');
  assert.ok(Math.abs(u2.x/64-0)<0.4,'x poste '+(u2.x/64));
  assert.ok(Math.abs(u2.y/64-3.9)<0.4,'z poste '+(u2.y/64));
});

test('occupant détruit pendant la sortie : poste libéré (Codex)',()=>{
  const b=building({slotsPerLevel:1,moveSpeed:3.5});
  const u=ent('Unité',0,10);
  const drv=driver('b.EnterBuilding(unit,0);',
    'if(phase==0 && timer>3f){ phase=1; b.ExitBuilding(unit); }\n'+
    'if(phase==1 && timer>3.3f){ phase=2; Destroy(unit); }');
  run([b,u,drv],5,0.05);
  assert.equal(fields(b).occupantCount,0,'réservation libérée');
});

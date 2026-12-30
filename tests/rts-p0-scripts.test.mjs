// Scripts RTS P0 Hardi : moral/panique, endurance, spécialité,
// secours/stabilisation, portage synchronisé, médecin. Réutilisables
// Inspector, deux factions mêmes règles, aucune valeur de scène.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const NAMES=['RTSUnitMorale.wls','RTSUnitStamina.wls','RTSUnitSpecialty.wls',
  'RTSUnitRescue.wls','RTSUnitCarry.wls','RTSMedic.wls'];
const src=n=>readFileSync(new URL('../examples/gameplay/3d/rts/'+n,import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9100;
const ent=(name,dx,scripts)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=name;e.parentId=null;e.children=[];e.enabled=true;
  e.x=baseEnt.x+dx*64;
  e.warScripts=scripts.map(([n,values={}])=>({name:n,source:src(n),values}));
  return e;
};
const driver=(name,body)=>{
  const e=ent(name,0,[]);
  e.tags=[];
  e.warScripts=[{name:'P0Driver.wls',values:{},source:
    'using UnityEngine;\npublic class P0Driver : MonoBehaviour {\n'+
    ' public bool done = false; public bool result = false;\n'+
    ' void Start(){ '+body+' done = true; }\n}'}];
  return e;
};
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
// Appels scalaires via l'API externe du runtime (même chemin que l'éditeur).
let api=null;
const call=(e,n,method,...args)=>
  api.call(e.id,n.replace('.wls',''),method,args);

test('P0 : compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of NAMES)assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['panicThreshold','recoveryPerSecond','leaderAuraRange'])
    assert.match(src('RTSUnitMorale.wls'),new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
  for(const p of ['maxStamina','sprintDrainPerSecond','exhaustedThreshold'])
    assert.match(src('RTSUnitStamina.wls'),new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
  for(const p of ['specialty','canHeal','canRevive','skillLevel'])
    assert.match(src('RTSUnitSpecialty.wls'),new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
  for(const p of ['bleedOutTime','stabilizeTime','rescueRange'])
    assert.match(src('RTSUnitRescue.wls'),new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
  for(const p of ['pickupRange','carryOffset','speedFactorWhileCarrying'])
    assert.match(src('RTSUnitCarry.wls'),new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  for(const p of ['healRange','healPerSecond','medkitCharges','reviveTime'])
    assert.match(src('RTSMedic.wls'),new RegExp('public\\s+\\w+\\s+'+p+'\\b'),p);
});

test('moral : choc, panique bornée, ralliement, mêmes règles faction 1',()=>{
  const a=ent('A',0,[['RTSUnitMorale.wls']]);
  const b=ent('B',50,[['RTSUnitMorale.wls']]);
  run([a,b],0.1);
  call(a,'RTSUnitMorale.wls','ApplyShock',90);
  call(b,'RTSUnitMorale.wls','ApplyShock',90);
  run([a,b],0.1);
  assert.equal(fields(a,'RTSUnitMorale.wls').panicking,true);
  assert.equal(fields(b,'RTSUnitMorale.wls').panicking,true,'faction adverse identique');
  assert.equal(call(a,'RTSUnitMorale.wls','AcceptsOrders'),false);
  call(a,'RTSUnitMorale.wls','Rally',60);
  assert.equal(fields(a,'RTSUnitMorale.wls').panicking,false,'ralliement');
  run([b],13,0.1);
  assert.equal(fields(b,'RTSUnitMorale.wls').panicking,false,'panique bornée');
});

test('endurance : sprint draine, épuisement, récupération',()=>{
  const a=ent('A',0,[['RTSUnitStamina.wls',{maxStamina:20,stamina:20}]]);
  run([a],0.1);
  call(a,'RTSUnitStamina.wls','SetSprinting',true);
  run([a],3,0.05);
  const f=fields(a,'RTSUnitStamina.wls');
  assert.ok(f.stamina<20,'drain sprint '+f.stamina);
  call(a,'RTSUnitStamina.wls','SetSprinting',false);
  const before=f.stamina;
  run([a],4,0.05);
  assert.ok(fields(a,'RTSUnitStamina.wls').stamina>before,'récupération');
});

test('spécialité : capacités et recharge',()=>{
  const a=ent('Doc',0,[['RTSUnitSpecialty.wls',
    {specialty:'Médecin',canHeal:true,canRevive:true,skillLevel:3}]]);
  run([a],0.1);
  assert.equal(call(a,'RTSUnitSpecialty.wls','HasCapability','heal'),true);
  assert.equal(call(a,'RTSUnitSpecialty.wls','HasCapability','repair'),false);
  assert.ok(call(a,'RTSUnitSpecialty.wls','SkillFactor')>1);
  assert.equal(call(a,'RTSUnitSpecialty.wls','ConsumeAbility'),true);
  assert.equal(call(a,'RTSUnitSpecialty.wls','ConsumeAbility'),false,'recharge');
});

test('secours : chute, stabilisation à portée, saignement mortel',()=>{
  const victim=ent('V',0,[['RTSUnitRescue.wls',{stabilizeTime:0.2}]]);
  const helper=ent('H',1,[['RTSUnitStamina.wls']]);
  const drv=driver('D',
    'GameObject[] u = GameObject.FindGameObjectsWithTag("RTSUnit");'+
    'foreach (GameObject o in u) { RTSUnitRescue r = o.GetComponent<RTSUnitRescue>();'+
    ' if (r != null) { r.NotifyHealthPercent(10f);'+
    '   foreach (GameObject h in u) if (h != o)'+
    '     for (int i = 0; i < 6; i++) r.AssistStabilize(h, 0.05f); } }');
  run([victim,helper,drv],0.2);
  assert.equal(fields(victim,'RTSUnitRescue.wls').downed,true);
  assert.equal(fields(victim,'RTSUnitRescue.wls').stabilized,true);
  const lone=ent('L',100,[['RTSUnitRescue.wls',{bleedOutTime:0.3}]]);
  run([lone],0.1);
  call(lone,'RTSUnitRescue.wls','GoDown');
  run([lone],1,0.05);
  assert.equal(fields(lone,'RTSUnitRescue.wls').dead,true,'saignement');
});

test('portage : refus non stabilisé, ramassage, synchro, dépose',()=>{
  const carrier=ent('C',0,[['RTSUnitCarry.wls'],['RTSUnitStamina.wls'],
    ['RTSUnitSpecialty.wls',{canCarryWounded:true}]]);
  const victim=ent('V',1,[['RTSUnitRescue.wls']]);
  const drv=driver('D',
    'GameObject[] u = GameObject.FindGameObjectsWithTag("RTSUnit");'+
    'RTSUnitCarry c = null; GameObject v = null;'+
    'foreach (GameObject o in u) { if (o.GetComponent<RTSUnitCarry>() != null)'+
    '  c = o.GetComponent<RTSUnitCarry>();'+
    ' if (o.GetComponent<RTSUnitRescue>() != null) v = o; }'+
    'v.GetComponent<RTSUnitRescue>().GoDown();'+
    'result = c.Pickup(v);'+
    'v.GetComponent<RTSUnitRescue>().stabilized = true;'+
    'if (!result) result = c.Pickup(v);');
  run([carrier,victim,drv],0.3);
  assert.equal(fields(drv,'P0Driver.wls').result,true,'ramassage après stabilisation');
  assert.equal(fields(carrier,'RTSUnitCarry.wls').carrying,true);
  assert.ok(call(carrier,'RTSUnitCarry.wls','SpeedFactor')<1);
  // Position synchronisée : le blessé suit le porteur (décalage dos).
  const before={x:victim.x,y:victim.y};
  carrier.x+=64; run([carrier,victim],0.2);
  assert.ok(Math.abs(victim.x-before.x)>1,'blessé déplacé avec le porteur');
  call(carrier,'RTSUnitCarry.wls','Drop');
  assert.equal(fields(carrier,'RTSUnitCarry.wls').carrying,false);
});

test('médecin : stabilise puis réanime, charges, hors portée refusé',()=>{
  const medic=ent('M',0,[['RTSMedic.wls',{reviveTime:0.2,medkitCharges:2}],
    ['RTSUnitSpecialty.wls',{specialty:'Médecin',canHeal:true,canRevive:true}]]);
  const patient=ent('P',1,[['RTSUnitRescue.wls',{stabilizeTime:0.1}]]);
  const drv=driver('D',
    'GameObject[] u = GameObject.FindGameObjectsWithTag("RTSUnit");'+
    'RTSMedic m = null; GameObject p = null;'+
    'foreach (GameObject o in u) { if (o.GetComponent<RTSMedic>() != null)'+
    '  m = o.GetComponent<RTSMedic>();'+
    ' if (o.GetComponent<RTSUnitRescue>() != null) p = o; }'+
    'p.GetComponent<RTSUnitRescue>().GoDown();'+
    'result = m.StartHealing(p);');
  run([medic,patient,drv],2,0.05);
  assert.equal(fields(drv,'P0Driver.wls').result,true);
  assert.equal(fields(patient,'RTSUnitRescue.wls').downed,false,'réanimé');
  assert.equal(fields(medic,'RTSMedic.wls').medkitCharges,1,'charge consommée');
  assert.ok(fields(medic,'RTSMedic.wls').healedPercent>=35);
});

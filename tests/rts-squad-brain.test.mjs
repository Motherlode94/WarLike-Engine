// Cerveau d'escouade : RTSSquadManager (7 ordres, formation,
// matrice de cibles, succession, reddition, civils) + RTSSoldierAI
// (slot, CoverSnap, capacité spéciale). Deux factions, mêmes règles.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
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
// Driver : appelle une méthode du manager avec un Vector3.
const driver=(method,x,z,extra='')=>{
  const d=ent('Driver',0,80,[],[]);
  d.warScripts=[{name:'SquadDriver.wls',values:{},source:
    'using UnityEngine;\npublic class SquadDriver : MonoBehaviour {\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("SquadBrain");\n'+
    '  foreach (GameObject o in u) { RTSSquadManager m = '+
    'o.GetComponent<RTSSquadManager>();\n'+
    '   if (m != null) m.'+method+'(new Vector3('+x+'f,0f,'+z+'f)'+extra+'); } }\n}'}];
  return d;
};
const soldier=(name,x,z,faction,specialty,extra={})=>ent(name,x,z,['RTSUnit'],[
  ['RTSUnitIdentity.wls',{factionId:faction,squadKey:'SQ'+faction,
    role:extra.role||'',unitType:extra.unitType||'Infantry'}],
  ['RTSSoldierAI.wls',{specialty,experience:extra.xp||0,
    isLeader:!!extra.leader,baseSpeed:extra.speed||3.5}],
  ['RTSUnitMorale.wls',{morale:extra.morale??100}],
  ['RTSUnitStamina.wls'],
  ['RTSUnitSpecialty.wls',{specialty}],
]);
const manager=(faction)=>ent('Manager'+faction,0,0,['SquadBrain'],[
  ['RTSSquadManager.wls',{squadKey:'SQ'+faction,factionId:faction}]]);

test('compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of ['RTSSquadManager.wls','RTSSoldierAI.wls'])
    assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['squadKey','formation','spacing','thinkInterval',
    'leaderDownMoraleShock','surrenderDownFraction','surrenderEnemyRange'])
    assert.match(src('RTSSquadManager.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
  for(const p of ['specialty','experience','coverSearchRadius',
    'leaderBeret','leaderAntenna','baseSpeed'])
    assert.match(src('RTSSoldierAI.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
});

test('ordres Move/Hold : slots formation, vitesse membre lent, crouch',()=>{
  const mgr=manager(0);
  const a=soldier('Chef',0,0,0,'Chef',{leader:true,xp:5,speed:4});
  const b=soldier('Lent',2,0,0,'Fusilier',{speed:2});
  const c=soldier('Rapide',4,0,0,'Fusilier',{speed:5});
  run([mgr,a,b,c,driver('OrderMove',30,0)],0.3);
  let f=fields(mgr,'RTSSquadManager.wls');
  assert.equal(f.orderName,'Move');
  assert.equal(f.anchorSpeed,2,'bridée par le plus lent');
  for(const s of [a,b,c]){
    const ai=fields(s,'RTSSoldierAI.wls');
    assert.equal(ai.hasSlot,true);
    assert.equal(ai.currentOrder,1);
  }
  run([mgr,a,b,c,driver('OrderHoldPosition',30,0)],0.3);
  f=fields(mgr,'RTSSquadManager.wls');
  assert.equal(f.formation,1,'ligne en défense');
  assert.equal(fields(a,'RTSSoldierAI.wls').crouched,true,'crouch en tenue');
});

test('matrice cibles : AT→blindé, AA→aéronef/veille, sniper→chef',()=>{
  const mgr=manager(0);
  const at=soldier('AT',0,0,0,'AntiTank');
  const aa=soldier('AA',2,0,0,'AA');
  const sn=soldier('Sniper',4,0,0,'Sniper');
  const tank=soldier('Char',20,0,1,'Fusilier',{unitType:'Tank'});
  const heli=soldier('Heli',25,0,1,'Fusilier',{unitType:'Helicopter'});
  const echef=soldier('ChefEnnemi',15,0,1,'Chef',{role:'Chef'});
  const einf=soldier('InfEnnemi',12,0,1,'Fusilier');
  run([mgr,at,aa,sn,tank,heli,echef,einf],0.2);
  call(mgr,'RTSSquadManager.wls','AllocateTargets');
  assert.equal(fields(at,'RTSSoldierAI.wls').assignedTargetKind,'armor');
  assert.equal(fields(aa,'RTSSoldierAI.wls').assignedTargetKind,'aircraft');
  assert.equal(fields(sn,'RTSSoldierAI.wls').assignedTargetName,'ChefEnnemi');
  // Sans aéronef : AA en veille, ne gaspille pas sur l'infanterie.
  const mgr2=manager(0);
  const aa2=soldier('AA2',0,0,0,'AA');
  const einf2=soldier('Inf2',10,0,1,'Fusilier');
  run([mgr2,aa2,einf2],0.2);
  call(mgr2,'RTSSquadManager.wls','AllocateTargets');
  assert.equal(fields(aa2,'RTSSoldierAI.wls').assignedTargetKind,'veille');
});

test('capacité spéciale contextuelle par spécialiste',()=>{
  const mgr=manager(0);
  const gren=soldier('Grenadier',0,0,0,'Grenadier');
  const comm=soldier('Commando',2,0,0,'Commando');
  const jtac=soldier('JTAC',4,0,0,'JTAC');
  const fus=soldier('Fusilier',6,0,0,'Fusilier');
  run([mgr,gren,comm,jtac,fus],0.2);
  const used=call(mgr,'RTSSquadManager.wls','OrderSpecialAbility');
  assert.equal(used,3);
  assert.equal(fields(gren,'RTSSoldierAI.wls').specialAbilityName,'grenade40');
  assert.equal(fields(comm,'RTSSoldierAI.wls').specialAbilityName,'c4');
  assert.equal(fields(jtac,'RTSSoldierAI.wls').specialAbilityName,'designate');
  assert.equal(fields(fus,'RTSSoldierAI.wls').specialUses,0);
});

test('succession chef : XP promu, choc moral, faction 1 idem',()=>{
  const mgr=manager(1);
  const chef=soldier('Chef',0,0,1,'Chef',{leader:true,xp:9});
  const vet=soldier('Veteran',2,0,1,'Fusilier',{xp:7});
  const bleu=soldier('Bleu',4,0,1,'Fusilier',{xp:1});
  run([mgr,chef,vet,bleu],0.6);
  assert.equal(fields(mgr,'RTSSquadManager.wls').leaderName,'Chef');
  call(chef,'RTSSoldierAI.wls','NotifyDowned',true);
  run([mgr,chef,vet,bleu],0.6);
  const f=fields(mgr,'RTSSquadManager.wls');
  assert.equal(f.leaderName,'Veteran','plus expérimenté promu');
  assert.equal(f.leaderSuccessions,1);
  assert.equal(fields(vet,'RTSSoldierAI.wls').isLeader,true);
  assert.ok(fields(vet,'RTSUnitMorale.wls').morale<100,'choc -15 appliqué');
});

test('reddition : >60% à terre/panique et ennemi proche',()=>{
  const mgr=manager(0);
  const a=soldier('A',0,0,0,'Chef',{leader:true});
  const b=soldier('B',2,0,0,'Fusilier');
  const c=soldier('C',4,0,0,'Fusilier');
  const enemy=soldier('Ennemi',8,0,1,'Fusilier');
  run([mgr,a,b,c,enemy],0.6);
  assert.equal(fields(mgr,'RTSSquadManager.wls').surrendered,false);
  call(a,'RTSSoldierAI.wls','NotifyDowned',true);
  call(b,'RTSSoldierAI.wls','NotifyDowned',true);
  run([mgr,a,b,c,enemy],0.6);
  assert.equal(fields(mgr,'RTSSquadManager.wls').surrendered,true);
  assert.equal(fields(c,'RTSSoldierAI.wls').surrendered,true,'capturable');
});

test('civils escortés ralliés par RescueAndEscort',()=>{
  const mgr=manager(0);
  const a=soldier('Chef',0,0,0,'Chef',{leader:true});
  const civil=ent('Civil',3,3,['Civilian'],[]);
  run([mgr,a,civil,driver('OrderRescueAndEscort',20,0)],0.3);
  assert.equal(fields(mgr,'RTSSquadManager.wls').escortedCivilians,1);
  assert.equal(fields(mgr,'RTSSquadManager.wls').orderName,'RescueAndEscort');
});

test('sprint : vitesse rafraîchie quand la fatigue/épuisement change',()=>{
  const mgr=manager(0);
  const a=soldier('Chef',0,0,0,'Chef',{leader:true,xp:5,speed:4});
  const b=soldier('Fusilier',2,0,0,'Fusilier',{speed:4});
  run([mgr,a,b,driver('OrderSprint',80,0)],0.3);
  const initial=a.navMeshAgent.speed;
  assert.ok(initial>6,'sprint plein régime au départ: '+initial);
  // ~11 s de sprint sans nouvel ordre : endurance drainée,
  // épuisement franchi, la boucle du manager doit re-brider.
  run([mgr,a,b],11,0.05);
  assert.ok(a.navMeshAgent.speed<initial*0.5,
    'agent.speed rafraîchi après épuisement: '+a.navMeshAgent.speed);
  assert.ok(Math.abs(fields(a,'RTSSoldierAI.wls').currentSpeed-
    a.navMeshAgent.speed)<0.01,'vitesse publiée alignée');
  assert.ok(fields(mgr,'RTSSquadManager.wls').anchorSpeed<initial*0.5,
    'anchorSpeed rafraîchie');
});

test('reddition : proximité mesurée depuis les soldats, pas le manager',()=>{
  // Manager immobile à l'origine, escouade à 100 m, ennemi à
  // 8 m des soldats : reddition malgré le manager lointain.
  const mgr=manager(0);
  const a=soldier('A',100,0,0,'Chef',{leader:true});
  const b=soldier('B',102,0,0,'Fusilier');
  const c=soldier('C',104,0,0,'Fusilier');
  const enemy=soldier('Ennemi',110,0,1,'Fusilier');
  run([mgr,a,b,c,enemy],0.6);
  call(a,'RTSSoldierAI.wls','NotifyDowned',true);
  call(b,'RTSSoldierAI.wls','NotifyDowned',true);
  run([mgr,a,b,c,enemy],0.6);
  assert.equal(fields(mgr,'RTSSquadManager.wls').surrendered,true,
    'ennemi proche du centroïde des soldats');
  // Inverse : ennemi collé au manager mais loin des soldats.
  const mgr2=manager(0);
  const a2=soldier('A2',100,0,0,'Chef',{leader:true});
  const b2=soldier('B2',102,0,0,'Fusilier');
  const c2=soldier('C2',104,0,0,'Fusilier');
  const enemy2=soldier('Ennemi2',8,0,1,'Fusilier');
  run([mgr2,a2,b2,c2,enemy2],0.6);
  call(a2,'RTSSoldierAI.wls','NotifyDowned',true);
  call(b2,'RTSSoldierAI.wls','NotifyDowned',true);
  run([mgr2,a2,b2,c2,enemy2],0.6);
  assert.equal(fields(mgr2,'RTSSquadManager.wls').surrendered,false,
    'ennemi près du manager seul ne déclenche rien');
});

test('promotion chef : RTSUnitSpecialty synchronisé (Chef + rally)',()=>{
  const mgr=manager(0);
  const chef=soldier('Chef',0,0,0,'Chef',{leader:true,xp:9});
  const vet=soldier('Veteran',2,0,0,'Fusilier',{xp:7});
  run([mgr,chef,vet],0.6);
  call(chef,'RTSSoldierAI.wls','NotifyDowned',true);
  run([mgr,chef,vet],0.6);
  assert.equal(fields(vet,'RTSUnitSpecialty.wls').specialty,'Chef',
    'composant spécialité synchronisé, pas seulement le repli');
  assert.equal(fields(vet,'RTSUnitSpecialty.wls').canRally,true);
  assert.equal(call(vet,'RTSSoldierAI.wls','UseSpecialAbility'),true);
  assert.equal(fields(vet,'RTSSoldierAI.wls').specialAbilityName,'rally',
    'SpecialtyName() voit le chef promu');
});

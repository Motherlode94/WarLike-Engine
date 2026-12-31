// Étape 2 tranche A : 9 types d'escouades (RTSSquadPreset),
// animations raccordées aux spécialités via les paramètres
// Animator existants, secours/portage/médecin actifs. Deux
// factions, mêmes règles, aucun prototype DA, scènes non touchées
// (la scène CENDRE_01 ne sert ici que de gabarit d'entité lu).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const src=n=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+n,import.meta.url),'utf8');
const doc=readFileSync(new URL(
  '../docs/rts-escouades-secours.md',import.meta.url),'utf8');
const scene=JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/cendre-01/warlike-scene.json',
  import.meta.url),'utf8'));
const baseEnt=scene.workspaces['3d'].entities.find(
  e=>(e.tags||[]).includes('RTSUnit'));
let nextId=9800;
const BUNDLE=['RTSUnitIdentity.wls','RTSUnitSpecialty.wls',
  'RTSSoldierAI.wls','RTSUnitMorale.wls','RTSUnitStamina.wls',
  'RTSUnitRescue.wls','RTSUnitCarry.wls','RTSMedic.wls',
  'RTSSquadPreset.wls'];
const member=(type,slot,faction,x=0)=>{
  const e=structuredClone(baseEnt);
  e.id=nextId++;e.name=`T${type}S${slot}F${faction}`;
  e.parentId=null;e.children=[];e.enabled=true;e.tags=['RTSUnit'];
  e.x=baseEnt.x+x*64;e.elevation3d=0;
  e.warScripts=BUNDLE.map(n=>({name:n,source:src(n),values:
    n==='RTSUnitIdentity.wls'?{factionId:faction,squadKey:'SQ'+faction}:
    n==='RTSSquadPreset.wls'?{squadType:type,slotIndex:slot}:{},
  }));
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

// Composition attendue : [rôle, spécialité] slots 1..6.
const EXPECTED=[
  [['Chef','Chef'],['Fusilier','Fusilier'],['Fusilier','Fusilier'],
   ['Fusilier','Fusilier'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Fusilier','Fusilier'],['Fusilier','Fusilier'],
   ['Grenadier','Grenadier'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Mitrailleur','MachineGunner'],
   ['Mitrailleur','MachineGunner'],['Fusilier','Fusilier'],
   ['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Antichar','AntiTank'],['Antichar','AntiTank'],
   ['Fusilier','Fusilier'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Antiaérien','AA'],['Antiaérien','AA'],
   ['Fusilier','Fusilier'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Grenadier','Grenadier'],['Grenadier','Grenadier'],
   ['Fusilier','Fusilier'],['Mitrailleur','MachineGunner'],
   ['Médecin','Medic']],
  [['Chef','Chef'],["Tireur d'élite",'Sniper'],["Tireur d'élite",'Sniper'],
   ['Éclaireur','Eclaireur'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['JTAC','JTAC'],['Radio','Radio'],
   ['Fusilier','Fusilier'],['Fusilier','Fusilier'],['Médecin','Medic']],
  [['Chef','Chef'],['Commando','Commando'],['Commando','Commando'],
   ['Commando','Commando'],['Grenadier','Grenadier'],['Médecin','Medic']],
];
const CATEGORIES=['Fusiliers','Assaut','Soutien','Antichar','AA MANPADS',
  'Grenadier',"Tireur d'élite",'JTAC','Commando'];
const CATALOG=new Set([
  'warlike-tactical-modern-infantry-soldier',
  'warlike-tactical-squad-leader-soldier',
  'warlike-tactical-anti-air-manpads-soldier',
  'warlike-tactical-grenadier-breacher-soldier',
  'warlike-tactical-radio-jtac-operator-soldier',
  'warlike-tactical-commando-soldier']);
const ABILITY={Chef:'rally',Medic:'heal',MachineGunner:'suppress',
  AntiTank:'rocket',AA:'manpads',Grenadier:'grenade40',Sniper:'precision',
  JTAC:'designate',Radio:'designate',Commando:'c4',Fusilier:'',
  Eclaireur:''};

test('compilation sans diagnostic, paramètres Inspector',()=>{
  for(const n of ['RTSSquadPreset.wls','RTSSoldierAI.wls'])
    assert.deepEqual(compileWarScript(src(n)).diagnostics,[],n);
  for(const p of ['squadType','slotIndex','applyOnStart','speedFactor',
    'rescueEnabled','carryEnabled','medicEnabled','downedThreshold',
    'bleedOutTime','stabilizeTime','pickupRange','healRange',
    'medkitCharges','reviveTime','crouchParam','interactParam',
    'downedParam','carryingParam','healingParam'])
    assert.match(src('RTSSquadPreset.wls'),
      new RegExp('public\\s+[\\w.]+\\s+'+p+'\\b'),p);
});

test('9 types x 6 slots x 2 factions : rôles, capacités, secours',()=>{
  for(let type=0;type<9;type++){
    for(const faction of [0,1]){
      const squad=[1,2,3,4,5,6].map(slot=>member(type,slot,faction,slot));
      run(squad,0.1);
      squad.forEach((e,i)=>{
        const [role,specialty]=EXPECTED[type][i];
        const at=`type ${type} slot ${i+1} faction ${faction}`;
        const preset=fields(e,'RTSSquadPreset.wls');
        assert.equal(preset.configured,true,at+' '+preset.missingComponents);
        assert.equal(preset.role,role,at);
        assert.equal(preset.specialty,specialty,at);
        assert.equal(preset.category,CATEGORIES[type],at);
        assert.equal(preset.targetSize,6,at);
        assert.equal(preset.buildingType,'Caserne',at);
        assert.ok(CATALOG.has(preset.catalogModelId),
          at+' modèle catalogue '+preset.catalogModelId);
        assert.ok(!preset.catalogModelId.includes('primitive'),at);
        assert.equal(preset.specialAbility,ABILITY[specialty],at);
        const id=fields(e,'RTSUnitIdentity.wls');
        assert.equal(id.role,role,at);
        assert.equal(id.category,CATEGORIES[type],at);
        assert.equal(id.factionId,faction,at+' faction inchangée');
        const spec=fields(e,'RTSUnitSpecialty.wls');
        assert.equal(spec.specialty,specialty,at);
        assert.equal(spec.canHeal,specialty==='Medic',at);
        assert.equal(spec.canRevive,specialty==='Medic',at);
        assert.equal(spec.canDesignateTarget,
          specialty==='JTAC'||specialty==='Radio',at);
        assert.equal(spec.canBreach,
          specialty==='Grenadier'||specialty==='Commando',at);
        assert.equal(spec.canRally,specialty==='Chef',at);
        assert.equal(spec.canCarryWounded,
          !['MachineGunner','AntiTank','AA','Sniper'].includes(specialty),at);
        const ai=fields(e,'RTSSoldierAI.wls');
        assert.equal(ai.specialty,specialty,at);
        assert.equal(ai.isLeader,i===0,at);
        assert.equal(ai.crouchParam,'Crouch',at);
        assert.equal(ai.interactParam,'Interact',at);
        assert.equal(ai.crouched,
          ['MachineGunner','AntiTank','Sniper','Eclaireur']
            .includes(specialty),at+' poste accroupi');
        // Secours/portage/médecin configurés sur chaque membre.
        const rescue=fields(e,'RTSUnitRescue.wls');
        assert.equal(rescue.downedParam,'Downed',at);
        assert.equal(rescue.stabilizedParam,'Stabilized',at);
        assert.equal(rescue.bleedOutTime,90,at);
        const carry=fields(e,'RTSUnitCarry.wls');
        assert.equal(carry.carryingParam,'Carrying',at);
        assert.equal(carry.carriedParam,'Carried',at);
        const medic=fields(e,'RTSMedic.wls');
        assert.equal(medic.healingParam,'Healing',at);
        assert.equal(medic.medkitCharges,6,at);
      });
    }
  }
});

test('variantes catalogue par rôle spécialisé',()=>{
  const check=(type,slot,model)=>{
    const e=member(type,slot,0);run([e],0.1);
    assert.equal(fields(e,'RTSSquadPreset.wls').catalogModelId,model);
  };
  check(0,1,'warlike-tactical-squad-leader-soldier');
  check(4,2,'warlike-tactical-anti-air-manpads-soldier');
  check(5,2,'warlike-tactical-grenadier-breacher-soldier');
  check(7,2,'warlike-tactical-radio-jtac-operator-soldier');
  check(7,3,'warlike-tactical-radio-jtac-operator-soldier');
  check(8,2,'warlike-tactical-commando-soldier');
  // Sans variante dédiée : fantassin catalogue, aucun prototype.
  check(2,2,'warlike-tactical-modern-infantry-soldier');
  check(3,2,'warlike-tactical-modern-infantry-soldier');
  check(6,2,'warlike-tactical-modern-infantry-soldier');
  check(0,6,'warlike-tactical-modern-infantry-soldier');
});

test('secours réel : médecin du preset stabilise et réanime',()=>{
  const medic=member(0,6,1,0);
  const victim=member(0,2,1,1);
  // Réglages courts via les champs Inspector du preset.
  medic.warScripts.find(s=>s.name==='RTSSquadPreset.wls')
    .values={squadType:0,slotIndex:6,stabilizeTime:0.1,reviveTime:0.2};
  victim.warScripts.find(s=>s.name==='RTSSquadPreset.wls')
    .values={squadType:0,slotIndex:2,stabilizeTime:0.1};
  const drv=structuredClone(baseEnt);
  drv.id=nextId++;drv.name='Driver';drv.parentId=null;drv.children=[];
  drv.enabled=true;drv.tags=[];
  drv.warScripts=[{name:'PresetDriver.wls',values:{},source:
    'using UnityEngine;\npublic class PresetDriver : MonoBehaviour {\n'+
    ' public bool result = false;\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  RTSMedic m = null; GameObject p = null;\n'+
    '  foreach (GameObject o in u) { '+
    'if (o.GetComponent<RTSSquadPreset>().slotIndex == 6) '+
    'm = o.GetComponent<RTSMedic>();\n'+
    '   if (o.GetComponent<RTSSquadPreset>().slotIndex == 2) p = o; }\n'+
    '  p.GetComponent<RTSUnitRescue>().GoDown();\n'+
    '  result = m.StartHealing(p); } }'}];
  run([medic,victim,drv],2,0.05);
  assert.equal(fields(drv,'PresetDriver.wls').result,true);
  assert.equal(fields(victim,'RTSUnitRescue.wls').downed,false,'réanimé');
  assert.equal(fields(medic,'RTSMedic.wls').medkitCharges,5);
});

test('portage réel : fusilier du preset porte le blessé stabilisé',()=>{
  const carrier=member(0,2,0,0);
  const victim=member(0,3,0,1);
  run([carrier,victim],0.1);
  call(victim,'RTSUnitRescue.wls','GoDown');
  // Non stabilisé : refus (règle P0 conservée).
  const drv=structuredClone(baseEnt);
  drv.id=nextId++;drv.name='Driver2';drv.parentId=null;drv.children=[];
  drv.enabled=true;drv.tags=[];
  drv.warScripts=[{name:'PresetDriver2.wls',values:{},source:
    'using UnityEngine;\npublic class PresetDriver2 : MonoBehaviour {\n'+
    ' public bool refused = false; public bool picked = false;\n'+
    ' void Start(){ GameObject[] u = '+
    'GameObject.FindGameObjectsWithTag("RTSUnit");\n'+
    '  RTSUnitCarry c = null; GameObject v = null;\n'+
    '  foreach (GameObject o in u) { '+
    'if (o.GetComponent<RTSSquadPreset>().slotIndex == 2) '+
    'c = o.GetComponent<RTSUnitCarry>();\n'+
    '   if (o.GetComponent<RTSSquadPreset>().slotIndex == 3) v = o; }\n'+
    '  refused = !c.Pickup(v);\n'+
    '  v.GetComponent<RTSUnitRescue>().stabilized = true;\n'+
    '  picked = c.Pickup(v); } }'}];
  run([carrier,victim,drv],0.3);
  assert.equal(fields(drv,'PresetDriver2.wls').refused,true);
  assert.equal(fields(drv,'PresetDriver2.wls').picked,true);
  assert.equal(fields(carrier,'RTSUnitCarry.wls').carrying,true);
  assert.ok(call(carrier,'RTSUnitCarry.wls','SpeedFactor')<1);
});

test('script manquant signalé, pas de faux configuré',()=>{
  const e=member(0,6,0);
  e.warScripts=e.warScripts.filter(s=>s.name!=='RTSMedic.wls');
  run([e],0.1);
  const preset=fields(e,'RTSSquadPreset.wls');
  assert.equal(preset.configured,false);
  assert.match(preset.missingComponents,/RTSMedic/);
});

test('doc : 9 types, recette, limites honnêtes',()=>{
  for(const name of ['Infanterie','Assaut','Soutien/MG','Antichar',
    'AA MANPADS','Grenadier','Sniper','JTAC/radio','Commando'])
    assert.ok(doc.includes(name),'doc '+name);
  assert.match(doc,/CENDRE_01/);
  assert.match(doc,/missingEquipment|absent du catalogue/);
});

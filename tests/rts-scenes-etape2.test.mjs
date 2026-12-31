// Étape 2 tranche scènes Iron Defiance : attache aux scènes
// CENDRE_01/02 des tranches fusionnées (presets escouades/secours
// #984, garnison/production véhicules #983, audio gameplay #985,
// drone #974, roster #975, bâtiment #977, P0 #973, cerveau #978).
// Deux factions, statique éditable avant Play, aucun prototype :
// modèles catalogue déjà en scène ou clones catalogue désactivés.
// Sources dédupliquées : une copie par script dans game.scripts,
// attaches par scriptId (résolution warScriptSource du runtime).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

const load=name=>JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/'+name+'/warlike-scene.json',import.meta.url),'utf8'));
const repoScript=name=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8');
const scenes=[['cendre-01',load('cendre-01')],['cendre-02',load('cendre-02')]];
const entsOf=scene=>scene.workspaces['3d'].entities;
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
const resolved=(scene,comp)=>scene.workspaces['3d'].game.scripts
  .find(s=>s.id===comp.scriptId)?.source??comp.source;
const identity=e=>scriptOf(e,'RTSUnitIdentity.wls')?.values||{};
const LOT=['RTSUnitSpecialty.wls','RTSSoldierAI.wls','RTSUnitMorale.wls',
  'RTSUnitStamina.wls','RTSUnitRescue.wls','RTSUnitCarry.wls','RTSMedic.wls',
  'RTSUnitAudio.wls','RTSUnitAudioLink.wls'];
const infantryOf=scene=>entsOf(scene).filter(e=>
  (e.tags||[]).includes('RTSUnit')&&!(e.tags||[]).includes('Vehicle')&&
  scriptOf(e,'RTSUnitCombat.wls'));

test('scènes cohérentes : copies synchronisées, ids uniques, taille maîtrisée',()=>{
  for(const [name,scene] of scenes){
    const ents=entsOf(scene);
    assert.deepEqual(scene.entities,ents,name+' entities = workspace');
    assert.equal(scene.scene.objects.length,ents.length,name+' objects');
    assert.equal(new Set(ents.map(e=>e.id)).size,ents.length,name+' ids uniques');
    assert.ok(scene.workspaces['3d'].nextId>Math.max(...ents.map(e=>e.id)));
    const raw=JSON.stringify(scene);
    assert.ok(raw.length<4000000,name+' JSON dédupliqué < 4 Mo : '+raw.length);
    assert.doesNotMatch(raw,/https?:\/\//,name+' aucune URL');
  }
});

test('sources synchronisées repo via registre, exceptions documentées',()=>{
  // Exceptions volontaires, épinglées ci-dessous : la santé gameplay
  // de scène, les ordres complets de scène (le fichier repo est le
  // stub minimal PM.09, sans identité/posture : le synchroniser sur
  // la scène casserait ordres et véhicules, et l'inverse casserait
  // PM.09) et l'ancien manager de scène avec espace.
  const exceptions=new Set(['RTSUnitHealth.wls','RTSUnitOrders.wls',
    'RTSSquadManager .wls']);
  for(const [name,scene] of scenes){
    const registry=scene.workspaces['3d'].game.scripts;
    const mismatches=[];
    for(const rec of registry){
      let repo=null;
      try{repo=repoScript(rec.name)}catch{}
      if(repo&&rec.source!==repo)mismatches.push(rec.name);
      if(repo&&!exceptions.has(rec.name))
        assert.equal(rec.source,repo,name+' '+rec.name+' registre = repo');
    }
    // Aucune divergence silencieuse : exactement les exceptions
    // documentées divergent du repo, ni plus ni moins.
    assert.deepEqual(mismatches.sort(),
      ['RTSUnitHealth.wls','RTSUnitOrders.wls'],
      name+' divergences registre/repo = exceptions documentées');
    // Santé gameplay scène : alias defeated synchronisé pour le cerveau.
    const health=registry.find(s=>s.name==='RTSUnitHealth.wls');
    assert.match(health.source,/public bool defeated/);
    assert.match(health.source,/defeated = true/);
    assert.match(health.source,/totalDamageReceived/);
    // Ordres complets de scène (version 2.0) : identité, posture,
    // déplacement forcé et état d'ordre, absents du stub repo.
    const orders=registry.find(s=>s.name==='RTSUnitOrders.wls');
    assert.match(orders.source,/public bool ForceMoveTo/);
    assert.match(orders.source,/public bool CanReceiveOrders/);
    assert.match(orders.source,/public bool moving = false/);
    assert.match(orders.source,/RTSUnitOrders\.wls - Version 2\.0/);
    // Chaque attache résout vers une source non vide du registre.
    for(const e of entsOf(scene))for(const comp of e.warScripts||[])
      assert.ok(resolved(scene,comp).length>0,
        name+' '+e.name+' '+comp.name+' source résolue');
  }
});

test('lot infanterie complet deux factions : spécialité, cerveau, secours, audio',()=>{
  for(const [name,scene] of scenes){
    const infantry=infantryOf(scene);
    assert.ok(infantry.length>=18,name+' infanterie active + modèles');
    for(const faction of [0,1]){
      const side=infantry.filter(e=>identity(e).factionId===faction);
      assert.ok(side.length>=7,name+' faction '+faction+' présente');
      assert.ok(side.some(e=>scriptOf(e,'RTSUnitSpecialty.wls').values.canHeal),
        name+' faction '+faction+' médecin capable (canHeal)');
    }
    for(const e of infantry){
      for(const script of LOT)
        assert.ok(scriptOf(e,script),name+' '+e.name+' '+script);
      assert.equal(e.audioEnabled,true,e.name+' Audio Source en scène');
      assert.equal(e.audioSpatialBlend,1,e.name+' spatial blend 1');
      assert.equal(e.audioSpatialModel,'world3d',e.name+' spatial 3D');
      assert.equal(e.audioClip,'none',e.name+' pas de boucle ambiante');
      assert.ok(identity(e).factionId===0||identity(e).factionId===1,
        e.name+' faction réglée');
    }
  }
});

test('presets escouades : 9 types productibles CENDRE_01, modèles preset deux factions',()=>{
  const [name,scene]=scenes[0];const ents=entsOf(scene);
  const anchors=ents.filter(e=>(e.tags||[]).includes('RTSSquad')&&e.enabled===false);
  for(const faction of [0,1]){
    const cats=new Set(anchors.filter(e=>
      scriptOf(e,'RTSSquad.wls').values.factionId===faction)
      .map(e=>scriptOf(e,'RTSSquad.wls').values.category));
    for(const cat of ['Fusiliers','Assaut','Soutien','Antichar','AA MANPADS',
        'Grenadier',"Tireur d’élite",'JTAC','Commando'])
      assert.ok(cats.has(cat),'faction '+faction+' type '+cat);
  }
  // Slot 6 médecin sur chaque modèle d'escouade productible.
  for(const a of anchors){
    const v=scriptOf(a,'RTSSquad.wls').values;
    assert.equal(v.memberRole6,'Médecin',a.name+' slot 6 médecin');
    const medic=ents.find(e=>e.id===v.memberModel6);
    assert.ok(medic&&scriptOf(medic,'RTSMedic.wls'),a.name+' modèle médecin');
    assert.equal(scriptOf(medic,'RTSUnitSpecialty.wls').values.canHeal,true);
  }
  for(const [sname,s] of scenes){
    const presets=entsOf(s).filter(e=>scriptOf(e,'RTSSquadPreset.wls'));
    assert.ok(presets.length>=13,sname+' modèles preset distincts : '+presets.length);
    for(const faction of [0,1])
      assert.ok(presets.some(e=>identity(e).factionId===faction),
        sname+' preset faction '+faction);
    for(const e of presets){
      const v=scriptOf(e,'RTSSquadPreset.wls').values;
      assert.ok(v.squadType>=0&&v.squadType<=8&&v.slotIndex>=1&&v.slotIndex<=6,
        e.name+' preset Inspector valide');
    }
  }
});

test('garnison bâtiment deux factions, drone+opérateur séparés, production véhicules',()=>{
  for(const [name,scene] of scenes){
    const ents=entsOf(scene);
    const garrisons=ents.filter(e=>scriptOf(e,'RTSBuildingGarrison.wls'));
    assert.equal(garrisons.length,2,name+' deux garnisons');
    assert.deepEqual(garrisons.map(e=>
      scriptOf(e,'RTSBuildingGarrison.wls').values.factionId).sort(),[0,1]);
    for(const g of garrisons){
      assert.ok(scriptOf(g,'RTSMultiLevelBuilding.wls'),g.name+' multi-niveaux');
      assert.ok(g.assetId&&!g.assetId.startsWith('primitive'),
        g.name+' bâtiment catalogue, pas de prototype');
      assert.notEqual(g.visible,false,g.name+' visible avant Play');
    }
    const drones=ents.filter(e=>(e.tags||[]).includes('Drone'));
    assert.equal(drones.length,2,name+' un drone par faction');
    for(const d of drones){
      assert.equal(d.assetId,'warlike-drone-quadcopter',d.name+' modèle catalogue');
      const ctrl=scriptOf(d,'RTSDroneController.wls');
      assert.ok(ctrl,d.name+' contrôleur');
      const operator=ents.find(e=>e.id===ctrl.values.operatorUnit);
      assert.ok(operator&&operator.id!==d.id,d.name+' opérateur séparé');
      assert.equal(scriptOf(operator,'RTSDroneOperator.wls').values.drone,d.id,
        d.name+' opérateur lié par champ drone');
      assert.equal(identity(operator).factionId,ctrl.values.factionId,
        d.name+' même faction opérateur/drone');
    }
    const productions=ents.filter(e=>scriptOf(e,'RTSVehicleProduction.wls'));
    assert.equal(productions.length,4,name+' usine+héliport x2 factions');
    for(const faction of [0,1])for(const type of ['factory','heliport'])
      assert.ok(productions.some(e=>{
        const v=scriptOf(e,'RTSVehicleProduction.wls').values;
        return v.factionId===faction&&v.buildingType===type;
      }),name+' production '+type+' faction '+faction);
    const templates=ents.filter(e=>(e.tags||[]).includes('VehicleTemplate'));
    assert.ok(templates.length>=4,name+' templates véhicules/aéronefs');
    for(const t of templates){
      assert.equal(t.enabled,false,t.name+' template désactivé en scène');
      assert.ok(scriptOf(t,'RTSVehicleType.wls'),t.name+' type roster');
      assert.ok(scriptOf(t,'RTSUnitAudio.wls')&&scriptOf(t,'RTSUnitAudioLink.wls'),
        t.name+' audio+lien');
    }
    assert.ok(templates.some(t=>scriptOf(t,'RTSAircraftController.wls')),
      name+' template aéronef avec contrôleur');
    // Audio+lien sur tous les véhicules actifs des deux camps.
    for(const e of ents.filter(x=>(x.tags||[]).includes('Vehicle')&&
        x.enabled!==false&&(x.tags||[]).includes('RTSUnit'))){
      assert.ok(scriptOf(e,'RTSUnitAudio.wls'),e.name+' audio véhicule');
      assert.ok(scriptOf(e,'RTSUnitAudioLink.wls'),e.name+' lien véhicule');
      assert.equal(e.audioEnabled,true,e.name+' Audio Source véhicule');
    }
  }
});

test('runtime réel : preset médecin configuré, cerveau compte ses membres',()=>{
  const [name,scene]=scenes[0];const ents=entsOf(scene);
  const medic=structuredClone(ents.find(e=>e.name==='Modèle · RDC Médecin'));
  medic.enabled=true;
  const anchor=structuredClone(ents.find(e=>e.id===606));
  const members=ents.filter(e=>identity(e).squadKey==='RDC-INF-01'&&
    e.enabled!==false).map(e=>structuredClone(e));
  const list=[medic,anchor,...members];
  const ctx={entities:list,project:{scripts:scene.workspaces['3d'].game.scripts},
    mode:'3d',globals:{},keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<10;i++)runtime.update(0.05,ctx);
  assert.deepEqual(runtime.errors,[]);
  const preset=scriptOf(medic,'RTSSquadPreset.wls').runtime.fields;
  assert.equal(preset.configured,true,'preset médecin configuré sans manquant');
  assert.equal(preset.role,'Médecin');
  assert.equal(preset.specialty,'Medic');
  const brain=scriptOf(anchor,'RTSSquadManager.wls').runtime.fields;
  assert.equal(brain.memberCount,7,'cerveau Alpha compte 7 membres');
  assert.equal(brain.aliveCount,7);
});

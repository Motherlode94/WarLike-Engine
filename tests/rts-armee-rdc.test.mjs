// Armée RDC extensible, tranche 1 : modèle d'escouade générique
// (deux factions), modèles d'escouades par catégorie, cartes HUD
// Canvas en pool, production d'escouade complète depuis la caserne,
// unités existantes conservées et rattachées, palier 50 mesuré.
// Plan complet : docs/rts-armee-extensible.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
import {emitUiEvent} from '../js/core/ui-events.js';
import {runBench} from '../scripts/bench-rts-squads.mjs';

const load=name=>JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/'+name+'/warlike-scene.json',import.meta.url),'utf8'));
const c01=load('cendre-01'),c02=load('cendre-02');
const ents01=c01.workspaces['3d'].entities,ents02=c02.workspaces['3d'].entities;
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
const repoScript=name=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8');
const identity=e=>scriptOf(e,'RTSUnitIdentity.wls').values;
// Sources dédupliquées dans game.scripts, attaches par scriptId : résoudre
// comme warScriptSource du runtime.
const resolvedSource=(scene,comp)=>scene.workspaces['3d'].game.scripts.find(s=>s.id===comp.scriptId)?.source??comp.source;
const activeUnits=ents=>ents.filter(e=>(e.tags||[]).includes('RTSUnit')&&
  e.enabled!==false);
const anchors=ents=>ents.filter(e=>(e.tags||[]).includes('RTSSquad'));

test('scripts escouade : compilation, Inspector, sources embarquées = repo',()=>{
  for(const name of ['RTSUnitIdentity.wls','RTSSquad.wls','RTSSquadCards.wls',
      'RTSBuildingProduction.wls']){
    const source=repoScript(name);
    assert.deepEqual(compileWarScript(source).diagnostics,[],
      name+' compile sans diagnostic');
    for(const [scene,ents] of [[c01,ents01],[c02,ents02]])
      for(const e of ents){
        const s=scriptOf(e,name);
        if(s)assert.equal(resolvedSource(scene,s),source,e.name+' '+name+' source = repo');
      }
  }
  for(const param of ['squadKey','displayName','category','buildingType',
      'factionId','targetSize','memberModel1','memberModel6','memberRole1',
      'cardSlot','refreshInterval'])
    assert.match(repoScript('RTSSquad.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['poolSize','nextSlot','squadTag','productionTag'])
    assert.match(repoScript('RTSSquadCards.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' exposé à l’Inspector');
  for(const param of ['squadKey','category','role'])
    assert.match(repoScript('RTSUnitIdentity.wls'),
      new RegExp('public\\s+string\\s+'+param+'\\b'),param+' sur l’identité');
});

test('unités existantes conservées et rattachées, clés uniques',()=>{
  // CENDRE_01 : 7 RDC + 7 Hostile, mêmes ids, escouades identifiées.
  const units01=activeUnits(ents01);
  assert.equal(units01.length,14);
  const rdc01=units01.filter(e=>(identity(e).factionId??0)===0);
  const foe01=units01.filter(e=>identity(e).factionId===1);
  assert.equal(rdc01.length,7);assert.equal(foe01.length,7);
  assert.ok(rdc01.every(e=>identity(e).squadKey==='RDC-INF-01'));
  assert.ok(foe01.every(e=>identity(e).squadKey==='HOSTILE-INF-01'));
  assert.ok(units01.every(e=>identity(e).role&&identity(e).category));
  // CENDRE_02 : Alpha 6 + Bravo 5 + 7 ennemis, pas limité Alpha/Bravo.
  const units02=activeUnits(ents02);
  assert.equal(units02.length,24); // + hélicoptère joueur (#964)
  assert.equal(units02.filter(e=>identity(e).squadKey==='RDC-INF-01').length,6);
  assert.equal(units02.filter(e=>identity(e).squadKey==='RDC-INF-02').length,5);
  assert.equal(units02.filter(e=>identity(e).squadKey==='HOSTILE-INF-01').length,7);
  assert.equal(units02.filter(e=>identity(e).squadKey==='RDC-BLI-01').length,4);
  assert.equal(units02.filter(e=>identity(e).squadKey==='HOSTILE-BLI-01').length,1);
  assert.equal(units02.filter(e=>identity(e).squadKey==='RDC-AIR-01').length,1);
  // Ancres en scène : une par escouade existante, effectif cible réglé.
  for(const [ents,keys] of [[ents01,['RDC-INF-01','HOSTILE-INF-01']],
      [ents02,['RDC-INF-01','RDC-INF-02','RDC-BLI-01','RDC-AIR-01','HOSTILE-INF-01','HOSTILE-BLI-01']]]){
    const placed=anchors(ents).filter(e=>e.enabled!==false);
    assert.deepEqual(placed.map(e=>scriptOf(e,'RTSSquad.wls').values.squadKey)
      .sort(),[...keys].sort());
    for(const a of placed){
      const v=scriptOf(a,'RTSSquad.wls').values;
      assert.equal(v.targetSize,
        units01.concat(units02).filter(e=>identity(e).squadKey===v.squadKey&&
          (ents===ents01?units01:units02).includes(e)).length,
        v.squadKey+' effectif cible = membres placés');
    }
  }
});

test('modèles d’escouades par catégorie : 5-6 soldats animés armés',()=>{
  const templates=anchors(ents01).filter(e=>e.enabled===false);
  const categories=templates.map(e=>scriptOf(e,'RTSSquad.wls').values.category);
  for(const cat of ['Fusiliers','Assaut','Soutien','Antichar','Tireur d’élite',
      'Grenadier','Éclaireur'])
    assert.ok(categories.includes(cat),'modèle '+cat+' productible');
  assert.ok(templates.some(e=>scriptOf(e,'RTSSquad.wls').values.factionId===1),
    'modèle escouade ennemie (mêmes systèmes, deux factions)');
  for(const t of templates){
    const v=scriptOf(t,'RTSSquad.wls').values;
    assert.ok(v.targetSize>=5&&v.targetSize<=6,t.name+' 5-6 soldats');
    assert.equal(v.buildingType,'Caserne',t.name+' produit par la caserne');
    const roles=[];
    for(let i=1;i<=v.targetSize;i++){
      const member=ents01.find(e=>e.id===v['memberModel'+i]);
      assert.ok(member&&member.enabled===false,t.name+' membre '+i+' modèle');
      assert.match(member.assetId,/^warlike-meshy-.*-animated$/,
        t.name+' membre '+i+' Realistic Assets animé');
      assert.ok(member.animatorGraph?.states?.length,t.name+' membre '+i+' Animator');
      const weapon=ents01.find(w=>w.parentId===member.id&&w.socket3d);
      assert.ok(weapon.assetId.includes('tactical-weapon'),
        t.name+' membre '+i+' arme Tactical Weapons');
      assert.equal(weapon.socket3d.bone,'Socket_Weapon');
      roles.push(v['memberRole'+i]);
    }
    assert.ok(roles.every(Boolean),t.name+' rôles réglés');
  }
  // Lignes de production par catégorie, clés numérotées sans limite.
  const lines=ents01.filter(e=>(e.tags||[]).includes('SquadProduction'));
  assert.equal(lines.length,19,'lignes production : 10 joueur + 9 ennemi (9 types preset + Éclaireur)');
  assert.equal(lines.filter(e=>scriptOf(e,'RTSBuildingProduction.wls').values.factionId===0).length,10,'10 lignes joueur');
  assert.equal(lines.filter(e=>scriptOf(e,'RTSBuildingProduction.wls').values.factionId===1).length,9,'9 lignes ennemi, mêmes types');
  const prefixes=lines.map(e=>
    scriptOf(e,'RTSBuildingProduction.wls').values.squadKeyPrefix);
  assert.equal(new Set(prefixes).size,19,'préfixes de clé distincts');
  assert.ok(lines.every(e=>
    scriptOf(e,'RTSBuildingProduction.wls').values.produceSquad===true));
});

test('cartes HUD Canvas : pool en scène, clic = sélection escouade',()=>{
  for(const ents of [ents01,ents02]){
    const panel=ents.find(e=>e.name==='Cartes escouades');
    assert.ok(panel,'panneau cartes dans la scène');
    assert.ok(scriptOf(panel,'RTSSquadCards.wls'),'routeur de cartes attaché');
    const cards=ents.filter(e=>e.parentId===panel.id&&
      e.uiElement?.kind==='button');
    const bars=ents.filter(e=>e.parentId===panel.id&&
      e.uiElement?.kind==='progress');
    assert.equal(cards.length,8,'pool de 8 cartes présent avant Play');
    assert.equal(bars.length,8,'barre de santé par carte');
    cards.forEach((card,i)=>{
      assert.equal(card.uiElement.dataKey,'squadCard'+i+'Label');
      assert.equal(card.uiElement.onClick[0].method,'SelectCard');
      assert.equal(card.uiElement.onClick[0].targetId,panel.id);
      assert.equal(card.uiElement.onClick[0].argument,String(i));
    });
  }
  // Runtime réel CENDRE_02 : clic carte 0 sélectionne Alpha entière,
  // pas Bravo ; agrégation publiée sur la carte.
  const panel=ents02.find(e=>e.name==='Cartes escouades');
  const card=ents02.find(e=>e.name==='Carte escouade 0');
  const alphaAnchor=anchors(ents02).find(e=>
    scriptOf(e,'RTSSquad.wls').values.squadKey==='RDC-INF-01');
  const list=[panel,card,alphaAnchor,...activeUnits(ents02)]
    .map(e=>structuredClone(e));
  const ctx={entities:list,project:{scripts:c02.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  for(let i=0;i<5;i++)runtime.update(0.05,ctx);
  emitUiEvent(card.id,'click');
  for(let i=0;i<5;i++)runtime.update(0.05,ctx);
  assert.deepEqual(runtime.errors,[]);
  const fields=(e,n)=>scriptOf(e,n).runtime.fields;
  const selected=list.filter(e=>(e.tags||[]).includes('RTSUnit')&&
    fields(e,'RTSUnitOrders.wls')?.selected);
  assert.equal(selected.length,6,'Alpha entière sélectionnée au clic carte');
  assert.ok(selected.every(e=>identity(e).squadKey==='RDC-INF-01'));
  const anchor=list.find(e=>e.id===alphaAnchor.id);
  assert.equal(fields(anchor,'RTSSquad.wls').aliveCount,6);
  assert.equal(fields(anchor,'RTSSquad.wls').averageHealthPercent,100);
  assert.match(String(ctx.globals.squadCard0Label),/RDC-INF-01.*6\/6/);
  assert.equal(ctx.globals.squadCard0Health,100);
});

test('production catégorie Soutien : escouade complète numérotée',()=>{
  const line=ents01.find(e=>e.name==='Production escouade · Soutien');
  const prod=scriptOf(line,'RTSBuildingProduction.wls').values;
  const template=ents01.find(e=>e.id===prod.unitModel);
  const ids=[259,511,line.id,prod.spawnPoint,prod.rallyPoint,template.id,
    prod.squadCards];
  const squad=scriptOf(template,'RTSSquad.wls').values;
  for(let i=1;i<=6;i++){
    ids.push(squad['memberModel'+i],
      ...ents01.filter(e=>e.parentId===squad['memberModel'+i]).map(e=>e.id));
  }
  const button=ents01.find(e=>e.name==='Btn Escouade Soutien (550 cr.)');
  ids.push(button.id);
  const list=[...new Set(ids)].map(id=>structuredClone(
    ents01.find(e=>e.id===id)));
  const ctx={entities:list,project:{scripts:c01.workspaces['3d'].game.scripts},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const runtime=new WarScriptRuntime();
  const step=n=>{for(let i=0;i<n;i++){runtime.update(0.05,ctx);
    runtime.late?.();updateNavMeshAgents(list,0.05,'3d')}};
  step(5);emitUiEvent(button.id,'click');step(700); // 26 s + ralliement
  assert.deepEqual(runtime.errors,[]);
  const fields=(e,n)=>scriptOf(e,n).runtime.fields;
  const members=list.filter(e=>(e.tags||[]).includes('RTSUnit')&&
    e.enabled!==false&&
    scriptOf(e,'RTSUnitIdentity.wls')?.runtime?.fields?.squadKey==='RDC-SOU-01');
  assert.equal(members.length,6,'escouade Soutien complète');
  assert.equal(members.filter(e=>
    fields(e,'RTSUnitIdentity.wls').role==='Mitrailleur').length,2,
    'deux mitrailleurs dans la composition Soutien');
  assert.equal(fields(list.find(e=>e.id===259),'RTSGameManager.wls').credits,
    2500-550,'coût escouade Soutien déduit');
  assert.match(String(ctx.globals.squadCard1Label||''),/RDC-SOU-01/,
    'carte HUD de la nouvelle escouade active');
});

test('palier 50 : 50 soldats en 10 escouades, logique mesurée',()=>{
  const report=runBench(50,60);
  assert.equal(report.units,50);
  assert.equal(report.squads,10);
  assert.equal(report.aliveAggregated,50,'agrégation RTSSquad complète');
  assert.ok(report.frameLogicMs.median>0,'temps de frame logique mesuré');
  assert.ok(report.entities>=150,'entités comptées');
  assert.equal(report.drawCallsEstimated,100,
    'draw calls estimés : 50 soldats + 50 armes (marqueurs masqués)');
  assert.ok(report.memoryMB.rssAfter>0,'mémoire process mesurée');
});

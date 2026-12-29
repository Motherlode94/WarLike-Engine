// HUD natif allégé Iron Defiance (direction Best/Hardi, #engineering
// seq 253-254) : LE JEU D'ABORD, LE HUD ENSUITE. Permanent compact,
// contextuel masqué par défaut, catalogue bâtiment filtré, file de
// production séparée, aucun chevauchement 1080p / résolution réduite,
// chargement scène sans diagnostic de script (bug RTSUnitAmmo).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime,inspectWarScripts} from '../js/core/war-script-runtime.js';
import {uiLayoutTree} from '../js/core/ui-canvas-layout.js';
import {emitUiEvent} from '../js/core/ui-events.js';

const load=name=>JSON.parse(readFileSync(new URL(
  '../examples/iron-defiance/'+name+'/warlike-scene.json',import.meta.url),'utf8'));
const scenes={c01:load('cendre-01'),c02:load('cendre-02')};
const ents=s=>s.workspaces['3d'].entities;
const byName=(list,name)=>list.find(e=>e.name===name);
const scriptOf=(e,name)=>(e.warScripts||[]).find(s=>s.name===name);
const repoScript=name=>readFileSync(new URL(
  '../examples/gameplay/3d/rts/'+name,import.meta.url),'utf8');

test('scripts HUD : compilation, Inspector, sources embarquées = repo',()=>{
  for(const name of ['RTSTacticalHudController.wls','RTSSquad.wls',
      'RTSBuildingHUD.wls','RTSMainMenu.wls','RTSHudDisplay.wls',
      'RTSUnitAmmo.wls','RTSUnitAmmoLink.wls']){
    const source=repoScript(name);
    assert.deepEqual(compileWarScript(source).diagnostics,[],name+' compile');
    for(const scene of Object.values(scenes)){
      for(const e of ents(scene)){
        const s=scriptOf(e,name);
        if(s)assert.equal(s.source,source,e.name+' '+name+' source = repo');
      }
      for(const s of scene.workspaces['3d'].game.scripts)
        if(s.name===name)assert.equal(s.source,source,name+' game.scripts = repo');
    }
  }
  for(const param of ['unitPanel','commandPanel','ordersPanel','resourcesKey'])
    assert.match(repoScript('RTSTacticalHudController.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' Inspector');
  for(const param of ['cataloguePanel','catalogueInfantry','catalogueVehicle',
      'catalogueAir','queuePanel','queueLabel','queueProgress','productionTag'])
    assert.match(repoScript('RTSBuildingHUD.wls'),
      new RegExp('public\\s+\\w+\\s+'+param+'\\b'),param+' Inspector');
});

test('chargement scène sans diagnostic de script (RTSUnitAmmo inclus)',()=>{
  for(const [key,scene] of Object.entries(scenes)){
    const issues=inspectWarScripts(ents(scene),scene.workspaces['3d'].game);
    assert.deepEqual(issues.filter(i=>i.severity==='error'),[],
      key+' aucune erreur de script au chargement');
    assert.ok(!issues.some(i=>/RTSUnitAmmo/.test(i.message)),
      key+' RTSUnitAmmo défini dans la scène');
  }
  // Munitions réelles CENDRE_01 : chaque unité combattante porte
  // chargeur + lien, capacité par rôle.
  const units=ents(scenes.c01).filter(e=>(e.tags||[]).includes('RTSUnit')&&
    scriptOf(e,'RTSUnitCombat.wls'));
  assert.ok(units.length>=25,'unités combattantes CENDRE_01 : '+units.length);
  for(const u of units){
    assert.ok(scriptOf(u,'RTSUnitAmmo.wls'),u.name+' chargeur');
    assert.ok(scriptOf(u,'RTSUnitAmmoLink.wls'),u.name+' lien munitions');
    assert.ok(scriptOf(u,'RTSUnitAmmo.wls').values.capacity>0,u.name+' capacité');
  }
});

test('permanent compact, contextuel masqué par défaut, doublons éteints',()=>{
  const e01=ents(scenes.c01),e02=ents(scenes.c02);
  for(const name of ['HUD Escouade','HUD Commandement','Ordres',
      'Fiche du bâtiment','Panneau Production','File de production',
      'Unite selectionnee','Barre des bâtiments'])
    assert.equal(byName(e01,name).enabled,false,name+' masqué par défaut');
  for(const name of ['HUD Escouade','HUD Commandement'])
    assert.equal(byName(e02,name).enabled,false,name+' C02 masqué par défaut');
  // Permanent : ressources coin, objectif court, mini-carte discrète,
  // glyphes numérotés étroits.
  assert.deepEqual(byName(e01,'Barre du haut').uiRect.sizeDelta,[360,30]);
  assert.deepEqual(byName(e01,'HUD Objectif').uiRect.sizeDelta,[440,58]);
  assert.deepEqual(byName(e01,'Mini-carte').uiRect.sizeDelta,[150,150]);
  assert.deepEqual(byName(e02,'HUD Mini-carte').uiRect.sizeDelta,[150,150]);
  assert.deepEqual(byName(e01,'Cartes escouades').uiRect.sizeDelta,[64,352]);
  assert.equal(byName(e01,'Cartes escouades titre').enabled,false);
  const glyph=byName(e01,'Carte escouade 0');
  assert.equal(glyph.uiElement.dataKey,'squadCard0Glyph');
  assert.deepEqual(glyph.uiRect.sizeDelta,[52,32]);
  // Catalogue filtré : conteneurs par type, boutons escouades complètes.
  const cat=byName(e01,'Panneau Production');
  const containers=e01.filter(e=>e.parentId===cat.id&&e.name.startsWith('Catalogue'));
  assert.deepEqual(containers.map(e=>e.name).sort(),
    ['Catalogue aérien','Catalogue escouades','Catalogue véhicules']);
  const infantry=byName(e01,'Catalogue escouades');
  const squadButtons=e01.filter(e=>e.parentId===infantry.id);
  assert.equal(squadButtons.length,8,'7 escouades + annulation');
  for(const b of squadButtons.slice(0,7))
    assert.match(b.uiElement.text,/×[56] — \d+ cr\./,b.name+' effectif + coût');
  const queue=byName(e01,'File de production');
  assert.ok(byName(e01,'File progression'),'progression file séparée');
  assert.equal(byName(e01,'Btn Annuler file').uiElement.onClick[0].method,'CancelQueue');
  assert.equal(byName(e01,'Btn Ralliement').uiElement.onClick[0].method,'ArmRally');
  assert.equal(queue.parentId,byName(e01,'HUD Canvas').id);
});

function overlap(a,b){
  return a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
}
test('aucun chevauchement panneaux 1080p et résolution réduite, ~90 % jeu',()=>{
  const panels01=['Barre du haut','HUD Objectif','Mini-carte','Cartes escouades',
    'HUD Escouade','HUD Commandement','Ordres','Fiche du bâtiment',
    'Panneau Production','File de production'];
  const panels02=['HUD Ressources','HUD Objectif','HUD Mini-carte',
    'Cartes escouades','HUD Escouade','HUD Commandement'];
  for(const [scene,names] of [[scenes.c01,panels01],[scenes.c02,panels02]]){
    // Contextuels forcés visibles : le pire cas ne doit pas chevaucher.
    const list=structuredClone(ents(scene));
    for(const e of list)if(names.includes(e.name))delete e.enabled;
    for(const [w,h] of [[1920,1080],[1280,720]]){
      const layout=uiLayoutTree(list,w,h);
      const rects=names.map(name=>{
        const item=layout.find(i=>i.id===list.find(e=>e.name===name).id);
        assert.ok(item,name+' dans le layout '+w+'x'+h);
        return {name,...item.rect};
      });
      for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++)
        assert.ok(!overlap(rects[i],rects[j]),
          rects[i].name+' / '+rects[j].name+' sans chevauchement '+w+'x'+h);
      for(const r of rects)
        assert.ok(r.x>=-1&&r.y>=-1&&r.x+r.width<=w+1&&r.y+r.height<=h+1,
          r.name+' dans l’écran '+w+'x'+h);
    }
  }
  // Surface permanente CENDRE_01 mesurée sur le layout 1080p.
  const permanent=['Barre du haut','HUD Objectif','Mini-carte','Cartes escouades'];
  const layout=uiLayoutTree(structuredClone(ents(scenes.c01)),1920,1080);
  const area=permanent.reduce((sum,name)=>{
    const r=layout.find(i=>i.id===ents(scenes.c01).find(e=>e.name===name).id).rect;
    return sum+r.width*r.height;
  },0);
  assert.ok(area/(1920*1080)<0.10,
    'permanent < 10 % écran : '+(100*area/(1920*1080)).toFixed(1)+' %');
});

function runtime(list,steps=5){
  const ctx={entities:list,project:{scripts:[]},mode:'3d',globals:{},
    keys:new Set(),pressedKeys:new Set(),log(){},signal(){}};
  const rt=new WarScriptRuntime();
  const step=n=>{for(let i=0;i<n;i++)rt.update(0.05,ctx);};
  step(steps);
  return {ctx,rt,step,fields:(e,n)=>scriptOf(e,n).runtime.fields};
}

test('sélection/désélection : panneau contextuel suit, glyphe marqué',()=>{
  const e02=ents(scenes.c02);
  const names=['HUD Tactique','HUD Escouade','HUD Commandement','Cartes escouades',
    'Carte escouade 0','Escouade RDC-INF-01 · Alpha','GroupOrderManager'];
  const units=e02.filter(e=>(e.tags||[]).includes('RTSUnit')&&e.enabled!==false);
  const list=[...names.map(n=>byName(e02,n)),...units]
    .map(e=>structuredClone(e));
  const {ctx,rt,step}=runtime(list);
  const panel=n=>list.find(e=>e.name===n);
  assert.equal(panel('HUD Escouade').enabled,false,'rien sélectionné : absent');
  assert.equal(panel('HUD Commandement').enabled,false,'ordres absents');
  emitUiEvent(panel('Carte escouade 0').id,'click');
  step(5);
  assert.deepEqual(rt.errors,[]);
  assert.notEqual(panel('HUD Escouade').enabled,false,'sélection : panneau unité');
  assert.notEqual(panel('HUD Commandement').enabled,false,'sélection : ordres');
  assert.match(String(ctx.globals.squadCard0Glyph),/▶ 1 · 6\/6/,'glyphe sélectionné');
  assert.ok(Number(ctx.globals.ammo)>0,'munitions réelles publiées');
  for(const u of list.filter(e=>(e.tags||[]).includes('RTSUnit')))
    rt.setField(scriptOf(u,'RTSUnitOrders.wls'),'selected',false);
  step(5);
  assert.equal(panel('HUD Escouade').enabled,false,'désélection : panneau absent');
  assert.equal(panel('HUD Commandement').enabled,false,'désélection : ordres absents');
});

test('bâtiment sélectionné : catalogue filtré, file réelle, annulation',()=>{
  const e01=ents(scenes.c01);
  const keep=['HUD Canvas','Fiche du bâtiment','Panneau Production',
    'Catalogue escouades','Catalogue véhicules','Catalogue aérien',
    'File de production','File état','File progression','Btn Annuler file',
    'Btn Ralliement','Btn Héliport','Héliport','Manager','SquadManager',
    'GroupOrderManager'];
  const ids=new Set(keep.map(n=>byName(e01,n).id));
  // Enfants des panneaux + points de production héliport.
  for(const e of e01)if(ids.has(e.parentId))ids.add(e.id);
  const heli=byName(e01,'Héliport');
  const prod=scriptOf(heli,'RTSBuildingProduction.wls').values;
  ids.add(prod.spawnPoint);ids.add(prod.rallyPoint);ids.add(prod.unitModel);
  const list=[...ids].map(id=>structuredClone(e01.find(e=>e.id===id)));
  const {rt,step,fields}=runtime(list);
  const el=n=>list.find(e=>e.name===n);
  assert.equal(el('Panneau Production').enabled,false,'catalogue absent sans sélection');
  emitUiEvent(el('Btn Héliport').id,'click');
  step(5);
  assert.deepEqual(rt.errors,[]);
  assert.notEqual(el('Panneau Production').enabled,false,'catalogue bâtiment');
  assert.notEqual(el('Catalogue aérien').enabled,false,'aérien pour héliport');
  assert.equal(el('Catalogue escouades').enabled,false,'escouades filtrées');
  assert.equal(el('Catalogue véhicules').enabled,false,'véhicules filtrés');
  assert.notEqual(el('File de production').enabled,false,'file séparée visible');
  // Recrutement réel puis annulation remboursée via la file.
  const manager=el('Manager');
  const creditsBefore=fields(manager,'RTSGameManager.wls').credits;
  emitUiEvent(el('Btn Produire hélicoptère (500 cr.)').id,'click');
  step(10);
  assert.equal(fields(el('Héliport'),'RTSBuildingProduction.wls').queued,1,'en file');
  assert.equal(fields(manager,'RTSGameManager.wls').credits,creditsBefore-500);
  emitUiEvent(el('Btn Annuler file').id,'click');
  step(10);
  assert.deepEqual(rt.errors,[]);
  assert.equal(fields(el('Héliport'),'RTSBuildingProduction.wls').queued,0,'file annulée');
  assert.ok(fields(manager,'RTSGameManager.wls').credits>creditsBefore-500,
    'remboursement annulation');
});

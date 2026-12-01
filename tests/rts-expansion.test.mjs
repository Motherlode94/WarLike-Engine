// RTS extension, second lot: construction in game, technologies, command camera,
// clickable minimap, mouse shared with exported 2D games, and the starter kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as rts from '../js/core/rts-economy.js';
import * as build from '../js/core/rts-build.js';
import * as tech from '../js/core/rts-tech.js';
import * as cam from '../js/core/rts-camera.js';
import {updateRtsOrders,defaultTacticalUnit} from '../js/core/rts-orders.js';
import {healthOf} from '../js/core/ai-perception.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {viewport3dSource} from './viewport-3d-source.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
let nextId=1;
const stats=(max=300,health=max)=>({maxHealth:max,health,maxStamina:100,stamina:100,staminaRegen:14});
const thing=(name,x,y,extra={})=>({id:nextId++,name,type:'object',x,y,w:32,h:32,color:'#336699',...extra});
const building=(name,x,y,extra={})=>thing(name,x,y,{w:96,h:96,solid2d:true,stats:stats(),...extra});
const unit=(name,x,y,extra={})=>thing(name,x,y,{type:'character',stats:stats(80),...extra});
const hqOf=(x=0,y=0,extra={})=>building('HQ',x,y,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:500'},...extra});
const worker=(x,y,extra={})=>unit('Worker',x,y,{rtsHarvester:rts.defaultRtsHarvester(),rtsBuilder:build.defaultRtsBuilder(),...extra});
const model=(name,extra={},buildable={})=>building(name,-900,-900,{enabled:false,rtsBuildable:{...build.defaultRtsBuildable(),label:name,cost:100,buildTime:4,...buildable},...extra});
// One game with every RTS system, like the engine frame: orders, economy, construction, technologies,
// then the objects marked destroyed leave the scene.
function game(entities,{mode='2d'}={}){
 rts.resetRtsEconomy();build.resetRtsBuild();tech.resetRtsTech();
 const globals={},signals=[],phases=[],ctx={mode,playing:true,entities,player:null,allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1};
 const options={globals,emitSignal:(name,id)=>signals.push([name,id]),setPhase:(phase,message)=>phases.push([phase,message])};
 const frame=dt=>{updateRtsOrders(entities,dt,true,{mode});rts.updateRtsEconomy(dt,ctx,options);build.updateRtsBuild(dt,ctx,options);tech.updateRtsTech(dt,ctx,options);for(let i=entities.length-1;i>=0;i--)if(entities[i]._sequenceDestroyed)entities.splice(i,1)};
 const run=(seconds,dt=.05)=>{for(let t=0;t<seconds-1e-9;t+=dt)frame(dt)};
 return {globals,signals,phases,ctx,options,run,frame,gold:(team='player')=>rts.rtsStock(globals,team,'gold')};
}
const fakeDocument=()=>{const previous=globalThis.document,element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]});globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};return ()=>{globalThis.document=previous}};

test('five new components; scenes made before them run unchanged and receive no new data',()=>{
 for(const mode of ['2d','3d']){const ids=componentChoices(mode).map(c=>c.id);for(const id of ['rtsCamera',...build.rtsBuildComponentIds,'rtsTech'])assert.ok(ids.includes(id),mode+' '+id)}
 // New fields of older components: the default shown by the Inspector is the behaviour when the field is absent.
 assert.equal(rts.defaultRtsProduction().requires,'');assert.equal(rts.defaultRtsCommander().build,false);assert.equal(rts.defaultRtsCommander().research,false);
 // A base saved by the first RTS lot: no « requires », no « build », no builder, no technology.
 const template=unit('T',-600,0,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const legacy=()=>({enabled:true,unitSourceId:template.id,unitName:'',costResource:'gold',cost:50,buildTime:.5,queue:2,progress:0,maxQueue:5,autoTrain:false,spawnOffsetX:0,spawnOffsetY:80,rallyX:0,rallyY:160,eventName:''});
 const hq=hqOf(0,0),barracks=building('Barracks',300,0,{rtsProduction:legacy()}),old=unit('Old worker',100,200,{rtsHarvester:rts.defaultRtsHarvester(),unknownExtension:{keep:[1,2,3]}});
 const boss=thing('Boss',800,0,{team:'enemy',rtsCommander:{enabled:true,firstAttack:30,attackInterval:25,waveSize:3,train:true,target:'nearest'}});
 const entities=[template,hq,barracks,old,boss],keys=o=>Object.keys(o).sort().join(),before={production:keys(barracks.rtsProduction),commander:keys(boss.rtsCommander),worker:keys(old)};
 const g=game(entities);g.run(3);
 assert.equal(entities.filter(o=>o.tacticalUnit&&o.enabled!==false).length,2,'the old barracks still trains its queue');
 assert.equal(keys(barracks.rtsProduction),before.production);assert.equal(keys(boss.rtsCommander),before.commander);
 assert.equal(Object.keys(old).filter(key=>!key.startsWith('_')&&key!=='rtsOrder').sort().join(),before.worker,'no new key on an old worker');assert.deepEqual(old.unknownExtension,{keep:[1,2,3]});
 assert.ok(!entities.some(o=>o.rtsUpgrades||o.rtsConstruction),'nothing of the new systems appears by itself');
 assert.deepEqual(Object.keys(g.globals).filter(key=>key.includes('_tech_')),[]);
 // Nothing runs in a scene without the extension, and nothing while not playing.
 assert.equal(build.updateRtsBuild(.05,{playing:true,mode:'2d',entities:[thing('Rock',0,0)]}),false);assert.equal(tech.updateRtsTech(.05,{playing:true,entities:[thing('Rock',0,0)]}),false);
 assert.equal(build.updateRtsBuild(.05,{playing:false,entities}),false);assert.equal(tech.updateRtsTech(.05,null),false);
});

test('construction: what a builder can build, with price, requirement and maximum',()=>{
 const hq=hqOf(),w=worker(200,200),barracksModel=model('Caserne',{rtsProduction:rts.defaultRtsProduction()}),tower=model('Tour',{},{cost:80,requires:'Maçonnerie',max:1}),enemyModel=model('Caserne ennemie',{team:'enemy'});
 const entities=[hq,w,barracksModel,tower,enemyModel],globals={rts_player_gold:90};
 let options=build.rtsBuildOptions(entities,w,globals);
 assert.deepEqual(options.map(o=>o.label),['Caserne','Tour'],'only the models of the builder’s team');
 assert.deepEqual(options.map(o=>o.affordable),[false,true]);assert.equal(options[0].locked,'');assert.match(options[1].locked,/Technologie requise : Maçonnerie/);
 globals[rts.rtsTechVariable('player','Maçonnerie')]=1;assert.equal(build.rtsBuildOptions(entities,w,globals)[1].locked,'');
 // A list of allowed models on the builder.
 w.rtsBuilder.builds=String(tower.id);assert.deepEqual(build.rtsBuildOptions(entities,w,globals).map(o=>o.label),['Tour']);w.rtsBuilder.builds='';
 // Maximum per team: one tower standing or in progress is enough to lock the model.
 const placed=build.rtsPlaceBuilding(entities,tower,{x:500,y:500},{globals,builders:[w]});assert.equal(placed.ok,true);
 assert.match(build.rtsBuildOptions(entities,w,globals)[1].locked,/Maximum atteint \(1\)/);
 assert.equal(build.rtsPlaceBuilding(entities,tower,{x:900,y:500},{globals}).reason,'Maximum atteint (1)');
 assert.deepEqual(build.rtsBuildOptions(entities,thing('Rock',0,0),globals),[],'no builder component: nothing');
 assert.equal(build.rtsBuildModels(entities,'player').length,2,'the placed copy is not a model');
});

test('placement: free ground only; buildings, gisements, scenery and units block; the 3D ground does not',()=>{
 const hq=hqOf(0,0),node=thing('Gold',300,0,{w:72,h:72,rtsResource:rts.defaultRtsResource()}),wall=thing('Wall',0,400,{w:200,h:40,solid2d:true,collider2d:{enabled:true}}),soldier=unit('Soldier',600,0,{tacticalUnit:defaultTacticalUnit()}),m=model('Caserne');
 const entities=[hq,node,wall,soldier,m],at=(x,y,mode='2d')=>build.rtsPlacementCheck(entities,m,{x,y},mode);
 assert.deepEqual(build.rtsFootprint(m,{x:500,y:300}),{x:452,y:252,w:96,h:96},'centred on the point');
 assert.equal(at(1000,1000).ok,true);
 assert.equal(at(60,60).reason,'Emplacement occupé');assert.equal(at(330,30).reason,'Emplacement occupé');assert.equal(at(100,420).reason,'Emplacement occupé');
 assert.equal(at(610,10).reason,'Une unité occupe l’emplacement');
 assert.equal(at(150,48).ok,false,'eight units of margin around buildings');assert.equal(at(152,48).ok,true);
 assert.equal(at(NaN,0).ok,false);assert.equal(build.rtsPlacementCheck(entities,null,{x:0,y:0}).ok,false);
 // The model itself, inactive, is not an obstacle (it is not in the game).
 assert.equal(at(m.x+48,m.y+48).ok,true);
 // 3D: a ground slab under everything is not an obstacle, a crate standing on it is.
 const ground={id:nextId++,name:'Ground',x:-2000,y:-2000,w:4000,h:16,depth3d:4000,elevation3d:-.25,solid3d:true,collision3d:true},crate={id:nextId++,name:'Crate',x:1500,y:1500,w:64,h:64,depth3d:64,elevation3d:0,solid3d:true,collision3d:true};
 const m3={...m,id:nextId++,depth3d:128,h:96,w:128},scene=[ground,crate,m3];
 assert.equal(build.rtsPlacementCheck(scene,m3,{x:0,y:0},'3d').ok,true,'the ground does not block');
 assert.equal(build.rtsPlacementCheck(scene,m3,{x:1530,y:1530},'3d').reason,'Emplacement occupé');
 assert.deepEqual(build.rtsFootprint(m3,{x:0,y:0},'3d'),{x:-64,y:-64,w:128,h:128},'3D uses the depth, not the height');
});

test('a worker places a barracks, walks to it, builds it, and goes back to harvesting',()=>{
 const template=unit('Modèle · Soldat',-700,-700,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const hq=hqOf(0,0),node=thing('Gold',260,0,{w:72,h:72,rtsResource:{...rts.defaultRtsResource(),amount:5000}}),w=worker(140,160);
 const barracksModel=model('Modèle · Caserne',{color:'#6366f1',rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:.5,queue:1},rtsDepot:rts.defaultRtsDepot()},{label:'',cost:120,buildTime:4});
 const entities=[template,hq,node,w,barracksModel],g=game(entities);
 g.run(.1);assert.equal(g.gold(),500);
 const before=JSON.stringify(barracksModel);
 const result=build.rtsPlaceBuilding(entities,barracksModel,{x:160,y:520},{globals:g.globals,ctx:g.ctx,builders:[w]});
 assert.equal(result.ok,true,result.reason);const site=result.site;
 assert.equal(g.gold(),380,'paid when placed');assert.equal(JSON.stringify(barracksModel),before,'the model is not touched');
 assert.equal(site.enabled,true);assert.equal(site.name,'Caserne '+site.id,'named after the model, without « Modèle · »');assert.equal(site.rtsBuildable,undefined);
 assert.deepEqual([site.x,site.y],[112,472]);assert.equal(site.rtsConstruction.sourceId,barracksModel.id);assert.equal(site.rtsConstruction.cost,120);
 assert.equal(site.stats.health,30,'a tenth of its health');assert.notEqual(site.color,'#6366f1','greyed while under construction');assert.equal(site.rtsConstruction.finalColor,'#6366f1');
 assert.equal(site.rtsProduction.queue,0,'the queue of the model is not inherited');assert.equal(build.isRtsSite(site),true);assert.equal(rts.rtsBuilt(site),false);
 assert.equal(w.rtsBuilder.siteId,site.id);
 // Not finished: no production, not a depot, selectable and attackable like a building.
 rts.rtsQueueUnits(site,1);g.run(1);
 assert.equal(entities.filter(o=>o.tacticalUnit&&o.enabled!==false).length,0,'a site does not train');assert.ok(build.rtsSiteProgress(site)<1);
 assert.equal(rts.isRtsBuilding(site),true);
 // The worker arrives and the site fills up in about buildTime seconds of work.
 g.run(12);
 assert.equal(rts.rtsBuilt(site),true,'built: '+site.rtsConstruction.progress);assert.equal(site.rtsConstruction.progress,1);assert.equal(site.stats.health,300);assert.equal(site.color,'#6366f1');assert.equal(site.rtsConstruction.finalColor,'');
 assert.equal(w.rtsBuilder.siteId,0,'the worker is free again');
 // …then the barracks works: the queued unit comes out, and the worker harvests again.
 g.run(6);
 assert.equal(entities.filter(o=>o.tacticalUnit&&o.enabled!==false).length,1,'the finished barracks trains');
 assert.ok(g.gold()>380-50,'harvesting resumed after the site: '+g.gold());
 assert.equal(rts.rtsBuilt(barracksModel),true,'an object without a site component counts as built');
});

test('sites: two builders are twice as fast, a new order leaves the site, a right click resumes it, cancelling refunds',()=>{
 const scene=()=>{const hq=hqOf(0,0),a=worker(300,330,{rtsHarvester:undefined}),b=worker(420,330,{rtsHarvester:undefined}),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60,buildTime:8,eventName:'never'});delete a.rtsHarvester;delete b.rtsHarvester;return {hq,a,b,m,entities:[hq,a,b,m]}};
 const timeToBuild=count=>{const s=scene(),g=game(s.entities);g.run(.1);const site=build.rtsPlaceBuilding(s.entities,s.m,{x:360,y:480},{globals:g.globals,ctx:g.ctx,builders:[s.a,s.b].slice(0,count)}).site;site.rtsConstruction.eventName='built';let t=0;while(!rts.rtsBuilt(site)&&t<60){g.frame(.05);t+=.05}return {t,g,site}};
 const one=timeToBuild(1),two=timeToBuild(2);
 assert.ok(one.t>8&&one.t<11,'one builder: the build time plus the walk: '+one.t);assert.ok(two.t<one.t*.62,'two builders: '+two.t+' against '+one.t);
 assert.deepEqual(one.g.signals,[['built',one.site.id]],'the signal of the site is sent once, when it is finished');
 // A move order from the player: the worker leaves, the site waits; assigning again resumes it.
 const s=scene(),g=game(s.entities);g.run(.1);
 const site=build.rtsPlaceBuilding(s.entities,s.m,{x:360,y:480},{globals:g.globals,ctx:g.ctx,builders:[s.a]}).site;g.run(3);
 const reached=site.rtsConstruction.progress;assert.ok(reached>0&&reached<1);
 s.a.rtsOrder={type:'move',x:-400,y:-400};g.run(2);
 assert.equal(s.a.rtsBuilder.siteId,0,'the order of the player wins');assert.equal(site.rtsConstruction.progress,reached,'nobody builds: the site waits');
 assert.equal(build.rtsAssignBuilder(s.b,site),true);g.run(1.5);assert.ok(site.rtsConstruction.progress>reached,'another builder resumes it');
 assert.equal(build.rtsAssignBuilder(thing('Rock',0,0),site),false);assert.equal(build.rtsAssignBuilder(worker(0,0,{team:'enemy'}),site),false,'not for the other team');
 // Cancelling gives the price back and removes the site; a finished building cannot be cancelled.
 const gold=g.gold();assert.equal(build.rtsCancelSite(site,g.globals),true);g.run(.2);
 assert.equal(g.gold(),gold+60);assert.ok(!s.entities.includes(site));assert.equal(s.b.rtsBuilder.siteId,0);
 assert.equal(build.rtsCancelSite(one.site,one.g.globals),false);
 // Not enough gold: nothing is placed, nothing is paid.
 g.globals.rts_player_gold=10;const refused=build.rtsPlaceBuilding(s.entities,s.m,{x:900,y:900},{globals:g.globals,ctx:g.ctx,builders:[s.a]});
 assert.deepEqual([refused.ok,refused.reason,g.gold()],[false,'Pas assez de gold',10]);assert.equal(s.entities.filter(build.isRtsSite).length,0);
});

test('a saved game keeps the site, its progress and its worker; a site placed by hand in the editor works too',()=>{
 const hq=hqOf(0,0),a=worker(300,330),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60,buildTime:6});delete a.rtsHarvester;
 const entities=[hq,a,m],g=game(entities);g.run(.1);
 const site=build.rtsPlaceBuilding(entities,m,{x:360,y:480},{globals:g.globals,ctx:g.ctx,builders:[a]}).site;g.run(3);
 const progress=site.rtsConstruction.progress;assert.ok(progress>0&&progress<1);
 // Save = the objects as JSON; load = fresh objects and a fresh runtime.
 const loaded=JSON.parse(JSON.stringify(entities)),again=game(loaded);Object.assign(again.globals,JSON.parse(JSON.stringify(g.globals)));
 const site2=loaded.find(o=>o.id===site.id),a2=loaded.find(o=>o.id===a.id);
 assert.equal(site2.rtsConstruction.progress,progress);assert.equal(a2.rtsBuilder.siteId,site.id);
 again.run(.5);assert.ok(site2.rtsConstruction.progress>progress,'the worker carries on after loading');
 again.run(8);assert.equal(rts.rtsBuilt(site2),true);assert.equal(a2.rtsBuilder.siteId,0);
 // A half-built headquarters placed in the editor: no stock, no room, no defeat until it is finished.
 const half=building('HQ en chantier',0,0,{team:'blue',rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:300',supplyCap:9},rtsConstruction:{...build.defaultRtsConstruction(),progress:.5,buildTime:2}}),mason=worker(150,150,{team:'blue'});delete mason.rtsHarvester;
 const scene=[half,mason],g2=game(scene);g2.run(.2);
 assert.equal(rts.rtsStock(g2.globals,'blue','gold'),0);assert.equal(rts.rtsSupply(scene,'blue').cap,0);
 build.rtsAssignBuilder(mason,half);g2.run(3);
 assert.equal(rts.rtsBuilt(half),true);assert.equal(rts.rtsStock(g2.globals,'blue','gold'),300,'the starting stock arrives when the headquarters is finished');assert.equal(rts.rtsSupply(scene,'blue').cap,9);
 // A site destroyed before it is finished does not end the game.
 const doomed=building('HQ',0,0,{rtsHeadquarters:rts.defaultRtsHeadquarters(),rtsConstruction:{...build.defaultRtsConstruction(),progress:.2}}),g3=game([doomed]);doomed.stats.health=0;g3.run(.2);assert.deepEqual(g3.phases,[]);
});

test('technologies: pay, wait, one research per building, requirement chain, cancel',()=>{
 const hq=hqOf(0,0),lab=building('Lab',300,0),soldier=unit('Soldier',100,200,{tacticalUnit:defaultTacticalUnit()});
 const t=(name,values={},extra={})=>thing('Tech '+name,0,-300,{visible:false,rtsTech:{...tech.defaultRtsTech(),name,cost:100,researchTime:2,...values},...extra});
 const arms=t('Armes I',{effect:'damage',amount:50,eventName:'armed'}),arms2=t('Armes II',{requires:'Armes I',effect:'damage',amount:100}),armor=t('Blindage',{effect:'health',amount:50}),optics=t('Optique',{buildingId:lab.id,effect:'range',amount:10}),foe=t('Armes I',{},{team:'enemy'});
 const entities=[hq,lab,soldier,arms,arms2,armor,optics,foe],g=game(entities);g.run(.1);
 assert.deepEqual(tech.rtsTechsAt(entities,hq).map(o=>o.rtsTech.name),['Armes I','Armes II','Blindage'],'unattached technologies show on the headquarters');
 assert.deepEqual(tech.rtsTechsAt(entities,lab).map(o=>o.rtsTech.name),['Optique']);
 assert.equal(tech.rtsFindTech(entities,'player','armes i'),arms,'names ignore case and punctuation');assert.equal(tech.rtsFindTech(entities,'enemy','Armes I'),foe);assert.equal(tech.rtsFindTech(entities,'player','Rien'),null);
 assert.match(tech.rtsTechState(arms2,entities,g.globals).locked,/Technologie requise : Armes I/);assert.equal(tech.rtsStartResearch(arms2,entities,g.globals).ok,false);
 assert.equal(tech.rtsStartResearch(arms,entities,g.globals).ok,true);assert.equal(g.gold(),400);assert.equal(arms.rtsTech.status,'researching');
 // One research at a time in the same building; another building researches in parallel.
 assert.match(tech.rtsStartResearch(armor,entities,g.globals).reason,/déjà en cours dans ce bâtiment/);assert.equal(tech.rtsStartResearch(optics,entities,g.globals).ok,true);assert.equal(g.gold(),300);
 assert.equal(tech.rtsStartResearch(arms,entities,g.globals).reason,'Déjà en cours');
 g.run(1);assert.ok(arms.rtsTech.progress>.4&&arms.rtsTech.progress<.6,'half way: '+arms.rtsTech.progress);assert.equal(rts.rtsHasTech(g.globals,'player','Armes I'),false);assert.equal(soldier.tacticalUnit.damage,9);
 g.run(1.1);
 assert.equal(arms.rtsTech.status,'done');assert.equal(g.globals.rts_player_tech_armes_i,1);assert.equal(rts.rtsHasTech(g.globals,'player','Armes I'),true);assert.equal(rts.rtsHasTech(g.globals,'enemy','Armes I'),false,'per team');
 assert.deepEqual(g.signals,[['armed',arms.id]]);assert.equal(soldier.tacticalUnit.damage,13.5);assert.equal(soldier.tacticalUnit.attackRange,209,'the lab finished too');
 assert.equal(tech.rtsStartResearch(arms,entities,g.globals).reason,'Déjà acquise');
 // The chain opens; cancelling a research gives the price back.
 assert.equal(tech.rtsStartResearch(arms2,entities,g.globals).ok,true);assert.equal(g.gold(),200);g.run(.5);
 assert.equal(tech.rtsCancelResearch(arms2,g.globals),true);assert.equal(g.gold(),300);assert.equal(arms2.rtsTech.status,'available');assert.equal(arms2.rtsTech.progress,0);assert.equal(tech.rtsCancelResearch(arms2,g.globals),false);
 // Not enough gold: refused, nothing taken. A technology without a name requirement is free of lock.
 g.globals.rts_player_gold=50;assert.deepEqual(tech.rtsStartResearch(armor,entities,g.globals),{ok:false,reason:'Pas assez de gold'});assert.equal(g.gold(),50);
 assert.equal(rts.rtsHasTech(g.globals,'player',''),true,'an empty requirement is always met');
 // The research building is destroyed during the research: it is lost.
 g.globals.rts_player_gold=500;const lens=t('Lentilles',{buildingId:lab.id});entities.push(lens);assert.equal(tech.rtsStartResearch(lens,entities,g.globals).ok,true);g.run(.5);
 lab.stats.health=0;g.run(.2);assert.equal(lens.rtsTech.status,'available');assert.equal(lens.rtsTech.progress,0);assert.match(tech.rtsTechState(lens,entities,g.globals).locked,/Bâtiment de recherche absent/);
});

test('technology effects reach present units, models and future units, exactly once, also after a saved game',()=>{
 const template=unit('Modèle · Soldat',-700,-700,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const hq=hqOf(0,0),barracks=building('Barracks',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:4,cost:50}});
 const soldier=unit('Soldier',100,200,{tacticalUnit:defaultTacticalUnit()}),hurt=unit('Hurt',160,200,{tacticalUnit:defaultTacticalUnit(),stats:stats(80,20)}),w=worker(100,300),foe=unit('Foe',900,0,{team:'enemy',tags:['enemy'],tacticalUnit:{...defaultTacticalUnit(),autoAttack:false}});
 const t=(name,effect,amount)=>thing('Tech '+name,0,-300,{visible:false,rtsTech:{...tech.defaultRtsTech(),name,cost:10,researchTime:.2,effect,amount,status:'done'}});
 const techs=[t('Lames','damage',50),t('Jumelles','range',10),t('Bottes','speed',20),t('Cuir','health',25),t('Pierre','buildingHealth',50),t('Sacs','harvest',100),t('Chaîne','production',100),t('Maisons','supply',10),t('Clef','none',0)];
 const entities=[template,hq,barracks,soldier,hurt,w,foe,...techs],g=game(entities);
 // Technologies marked « Acquise » in the editor are given at the first frame.
 g.run(.3);
 for(const o of [soldier,template]){assert.equal(o.tacticalUnit.damage,13.5,o.name);assert.equal(o.tacticalUnit.attackRange,209);assert.equal(o.tacticalUnit.speed,120);assert.equal(o.stats.maxHealth,100)}
 assert.equal(soldier.stats.health,100,'a healthy unit gains the added health');assert.equal(hurt.stats.health,40,'a hurt unit gains the same amount, not a full heal');
 assert.equal(w.rtsHarvester.capacity,20);assert.equal(w.rtsHarvester.speed,108);assert.equal(w.stats.maxHealth,100);
 assert.equal(hq.stats.maxHealth,450);assert.equal(barracks.stats.maxHealth,450);assert.equal(barracks.rtsProduction.buildTime,2);assert.equal(hq.rtsHeadquarters.supplyCap,30);
 assert.equal(foe.tacticalUnit.damage,9,'the other team gets nothing');assert.equal(foe.rtsUpgrades,undefined);
 assert.equal(g.globals.rts_player_tech_clef,1,'« Aucun » only sets the variable');
 // Nothing is applied twice, however long the game runs.
 const snapshot=JSON.stringify([soldier,template,w,hq,barracks]);g.run(2);assert.equal(JSON.stringify([soldier,template,w,hq,barracks]),snapshot);
 assert.deepEqual(soldier.rtsUpgrades,['lames','jumelles','bottes','cuir']);
 // A unit trained afterwards is a copy of the upgraded model: same values, not upgraded again.
 rts.rtsQueueUnits(barracks,1);g.run(2.5);
 const recruit=entities.find(o=>o.tacticalUnit&&o.enabled!==false&&![soldier,hurt,foe].includes(o));assert.ok(recruit,'a unit was trained');
 assert.equal(recruit.tacticalUnit.damage,13.5);assert.equal(recruit.stats.maxHealth,100);g.run(1);assert.equal(recruit.tacticalUnit.damage,13.5);
 // A unit that joins the team later (spawned by a Blueprint, converted…) is upgraded when it appears.
 const late=unit('Late',200,400,{tacticalUnit:defaultTacticalUnit()});entities.push(late);g.run(.4);assert.equal(late.tacticalUnit.damage,13.5);
 // Saved and loaded: the objects remember what they received.
 const loaded=JSON.parse(JSON.stringify(entities)),again=game(loaded);again.run(1);
 assert.equal(loaded.find(o=>o.id===soldier.id).tacticalUnit.damage,13.5);assert.equal(loaded.find(o=>o.id===hq.id).rtsHeadquarters.supplyCap,30);assert.equal(again.globals.rts_player_tech_lames,1,'the variables come back from the technologies themselves');
});

test('requirements: a production and a model wait for their technology; nothing is paid meanwhile',()=>{
 const template=unit('T',-700,-700,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const hq=hqOf(0,0),barracks=building('Barracks',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:.5,requires:'Forge',queue:1}}),forge=thing('Tech',0,-300,{rtsTech:{...tech.defaultRtsTech(),name:'Forge',cost:100,researchTime:1,effect:'none'}});
 const entities=[template,hq,barracks,forge],g=game(entities);g.run(2);
 assert.equal(entities.length,4,'locked: nothing trained');assert.equal(g.gold(),500,'and nothing paid');assert.equal(barracks.rtsProduction.queue,1,'the queue waits');
 tech.rtsStartResearch(forge,entities,g.globals);g.run(2);
 assert.equal(entities.length,5,'unlocked: the queued unit is trained');assert.equal(g.gold(),350);
});

test('commander: saves for its technology and its building, then goes back to training',()=>{
 const template=unit('Modèle',1700,900,{team:'enemy',enabled:false,tags:['enemy'],tacticalUnit:defaultTacticalUnit()});
 const hq=hqOf(1000,0,{team:'enemy',tags:['enemy']});hq.rtsHeadquarters.startResources='gold:200';
 const barracks=building('Barracks',1000,300,{team:'enemy',tags:['enemy'],rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:1,cost:50}});
 const mason=worker(1200,100,{team:'enemy',tags:['enemy']});delete mason.rtsHarvester;
 const depot=model('Dépôt',{team:'enemy',tags:['enemy'],rtsDepot:rts.defaultRtsDepot()},{cost:100,buildTime:3}),arms=thing('Tech',1000,-300,{team:'enemy',rtsTech:{...tech.defaultRtsTech(),name:'Armes I',cost:150,researchTime:2,effect:'damage',amount:100}});
 const boss=thing('Boss',1000,-200,{team:'enemy',rtsCommander:{...rts.defaultRtsCommander(),firstAttack:999,waveSize:1,build:true,research:true}});
 const entities=[template,hq,barracks,mason,depot,arms,boss],g=game(entities);
 // Income arrives little by little, as from harvesters.
 for(let t=0;t<60;t+=.5){g.run(.5);rts.rtsGain(g.globals,'enemy','gold',10)}
 const army=entities.filter(o=>o.tacticalUnit&&o.enabled!==false&&rts.rtsAlive(o));
 assert.equal(arms.rtsTech.status,'done','the commander researched its technology');
 const built=entities.find(o=>o.rtsConstruction&&o.rtsConstruction.sourceId===depot.id);assert.ok(built,'and placed its building');assert.equal(rts.rtsBuilt(built),true,'its builder finished it');assert.equal(rts.rtsTeamOf(built),'enemy');
 assert.equal(entities.filter(o=>o.rtsConstruction).length,1,'an unlimited model is built once');
 assert.ok(army.length>=6,'training went on afterwards: '+army.length);assert.ok(army.every(o=>o.tacticalUnit.damage===18),'every unit has the upgrade once');
 assert.ok(Math.hypot(built.x-hq.x,built.y-hq.y)<700,'next to its headquarters');
 // The same commander without the two switches never builds nor researches (commanders saved before).
 nextId+=100;const hq2=hqOf(0,0,{team:'enemy'}),mason2=worker(200,100,{team:'enemy'}),depot2=model('Dépôt',{team:'enemy'}),arms2=thing('Tech',0,-300,{team:'enemy',rtsTech:tech.defaultRtsTech()}),boss2=thing('Boss',0,-200,{team:'enemy',rtsCommander:{enabled:true,firstAttack:999,attackInterval:25,waveSize:3,train:true,target:'nearest'}});
 const scene=[hq2,mason2,depot2,arms2,boss2],g2=game(scene);g2.globals.rts_enemy_gold=5000;g2.run(20);
 assert.equal(arms2.rtsTech.status,'available');assert.ok(!scene.some(o=>o.rtsConstruction));
});

test('command camera: when it drives the view, keys and edges, 2D and 3D steps inside the world',()=>{
 assert.equal(cam.rtsCameraSettings([thing('Rock',0,0),unit('Hero',0,0,{tacticalUnit:defaultTacticalUnit()})]),null,'a scene without the extension keeps its camera');
 const auto=cam.rtsCameraSettings([hqOf()]);assert.deepEqual(auto,{speed:900,edgeScroll:true,startOnBase:false,zoom:0,distance:0},'an RTS scene without the component scrolls, start view unchanged');
 const owner=thing('Cam',0,0,{rtsCamera:{...cam.defaultRtsCamera(),speed:400,edgeScroll:false,zoom:.75,distance:26}});
 assert.deepEqual(cam.rtsCameraSettings([hqOf(),owner]),{speed:400,edgeScroll:false,startOnBase:true,zoom:.75,distance:26});
 owner.rtsCamera.enabled=false;assert.equal(cam.rtsCameraSettings([hqOf(),owner]),null,'switched off: no command camera at all');
 // Direction: arrows, WASD and ZQSD; opposite keys cancel; edges only when the pointer is over the game.
 const keys=(...names)=>new Set(names),view={width:1000,height:600};
 assert.deepEqual(cam.rtsPanDirection(keys('arrowright','arrowup')),{x:1,y:-1});assert.deepEqual(cam.rtsPanDirection(keys('q','s')),{x:-1,y:1});assert.deepEqual(cam.rtsPanDirection(keys('a','d','z','w')),{x:0,y:-1});
 assert.deepEqual(cam.rtsPanDirection(keys(),{x:3,y:300,inside:true},view),{x:-1,y:0});assert.deepEqual(cam.rtsPanDirection(keys(),{x:995,y:598,inside:true},view),{x:1,y:1});
 assert.deepEqual(cam.rtsPanDirection(keys(),{x:3,y:300,inside:false},view),{x:0,y:0},'pointer outside the game: no scrolling');
 assert.deepEqual(cam.rtsPanDirection(keys(),{x:3,y:300,inside:true},view,{edgeScroll:false}),{x:0,y:0});assert.deepEqual(cam.rtsPanDirection(null),{x:0,y:0});
 // 2D: screen = world × zoom + offset.
 const bounds={x:0,y:0,width:3000,height:2000};let camera={x:0,y:0,zoom:.5};
 assert.deepEqual(cam.rtsCenter2d(camera,view),{x:1000,y:600});
 let next=cam.stepRtsCamera2d(camera,{x:1,y:0},.1,view,bounds,{speed:900});assert.deepEqual(cam.rtsCenter2d(next,view),{x:1180,y:600},'900 screen pixels per second = 1800 world units at zoom 0.5');
 assert.equal(cam.stepRtsCamera2d(camera,{x:0,y:0},.1,view,bounds),camera,'no input: the same object, nothing written');
 for(let i=0;i<200;i++)camera=cam.stepRtsCamera2d(camera,{x:1,y:1},.1,view,bounds);assert.deepEqual(cam.rtsCenter2d(camera,view),{x:3000,y:2000},'stops at the edge of the world');
 const diagonal=cam.stepRtsCamera2d({x:0,y:0,zoom:1},{x:1,y:1},.1,view,null,{speed:1000}),moved=cam.rtsCenter2d(diagonal,view);assert.ok(Math.abs(Math.hypot(moved.x-500,moved.y-300)-100)<.02,'a diagonal is not faster');
 assert.deepEqual(cam.rtsCenter2d(cam.centerRtsCamera2d({x:0,y:0,zoom:1},{x:-500,y:900},view,bounds),view),{x:0,y:900},'centring is clamped too');
 assert.equal(cam.centerRtsCamera2d({x:0,y:0,zoom:1},{x:10,y:10},view,null,.75).zoom,.75);
 // Zoom keeps what is under the pointer and stays in range.
 const zoomed=cam.zoomRtsCamera2d({x:100,y:50,zoom:1},1.25,{x:400,y:300},view,null);assert.equal(zoomed.zoom,1.25);assert.ok(Math.abs((400-zoomed.x)/1.25-300)<.01&&Math.abs((300-zoomed.y)/1.25-250)<.01);
 assert.equal(cam.zoomRtsCamera2d({x:0,y:0,zoom:2},1.5,{x:0,y:0},view).zoom,2);assert.equal(cam.zoomRtsCamera2d({x:0,y:0,zoom:.04},.5,{x:0,y:0},view).zoom,.04,'zooms out to 4 %: a 500 m map fits on screen');
 assert.deepEqual(cam.rtsView2d({x:-200,y:-100,zoom:.5},view),{x:400,y:200,width:2000,height:1200});
 // 3D: metres on the ground; « up » on the screen moves away from the camera whatever the yaw.
 const forward=cam.stepRtsCamera3d([10,0,10],0,{x:0,y:-1},.1,null,{speed:640,distance:22});assert.ok(forward[2]<10&&Math.abs(forward[0]-10)<1e-9,'yaw 0: forward is −z');
 const turned=cam.stepRtsCamera3d([10,0,10],Math.PI/2,{x:0,y:-1},.1,null,{speed:640,distance:22});assert.ok(turned[0]<10&&Math.abs(turned[2]-10)<1e-9,'yaw 90°: forward is −x');
 assert.ok(Math.abs((10-forward[2])-1)<1e-9,'640 scene units per second = 1 m in 0.1 s at the reference distance');
 const far=cam.stepRtsCamera3d([10,0,10],0,{x:1,y:0},.1,null,{speed:640,distance:66});assert.ok(far[0]-10>2.9,'further away, the ground scrolls faster');
 assert.deepEqual(cam.stepRtsCamera3d([10,0,10],0,{x:1,y:0},1,{x:0,y:0,width:704,height:704},{speed:6000,distance:90}),[11,0,10],'clamped to the world (704 units = 11 m)');
 assert.deepEqual(cam.centerRtsCamera3d([0,2,0],{x:640,y:-320}),[10,2,-5]);assert.equal(cam.zoomRtsCamera3d(25,100),450);assert.equal(cam.zoomRtsCamera3d(25,.01),6);
 // Start on the headquarters of the player, finished ones only.
 const mine=hqOf(-700,100),theirs=hqOf(700,100,{team:'enemy'});assert.deepEqual(cam.rtsStartPoint([theirs,mine],'player'),{x:-652,y:148});assert.deepEqual(cam.rtsStartPoint([theirs,mine],'enemy'),{x:748,y:148});
 mine.rtsConstruction={enabled:true,progress:.4};assert.equal(cam.rtsStartPoint([theirs,mine],'player'),null);assert.equal(cam.rtsStartPoint([],'player'),null);
});

test('mouse in a 2D game: selection, orders to my own units only, placement, resuming a site',async()=>{
 const restore=fakeDocument();
 try{
  const {state}=await import('../js/core/state.js'),{rtsPointerDown2d,rtsObjectAt}=await import('../js/core/rts-play-2d.js'),{sequenceRuntime,resetSequences}=await import('../js/core/logic-sequences.js');
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId};
  try{
   resetSequences();
   // A ground object drawn after the units must not swallow the click.
   const mine=unit('Mine',100,100,{tacticalUnit:defaultTacticalUnit()}),theirs=unit('Theirs',400,100,{team:'enemy',tags:['enemy'],tacticalUnit:defaultTacticalUnit()}),hq=hqOf(-400,-400),ground=thing('Ground',-2000,-2000,{w:4000,h:4000,collision2d:false}),hidden=unit('Hidden',100,100,{enabled:false,tacticalUnit:defaultTacticalUnit()});
   const entities=[mine,theirs,hq,ground,hidden];state.entities=entities;state.selected=[];state.nextId=nextId+50;
   assert.equal(rtsObjectAt(entities,{x:110,y:110}),ground);assert.equal(rtsPointerDown2d(entities,{x:110,y:110},{button:0}),true);assert.deepEqual(state.selected,[mine.id]);
   assert.equal(rtsPointerDown2d(entities,{x:410,y:110},{button:0,additive:true}),true);assert.deepEqual(state.selected,[mine.id,theirs.id]);
   assert.equal(rtsPointerDown2d(entities,{x:1500,y:1500},{button:0}),false,'empty ground: the selection stays');assert.deepEqual(state.selected,[mine.id,theirs.id]);
   // Right click on the ground: my unit goes, the enemy unit I also selected does not obey.
   assert.equal(rtsPointerDown2d(entities,{x:900,y:900},{button:2}),true);assert.equal(mine.rtsOrder.type,'move');assert.equal(theirs.rtsOrder,undefined);
   // Right click on an enemy: attack.
   state.selected=[mine.id];assert.equal(rtsPointerDown2d(entities,{x:410,y:110},{button:2}),true);assert.deepEqual(mine.rtsOrder,{type:'attack',targetId:theirs.id});
   state.selected=[theirs.id];assert.equal(rtsPointerDown2d(entities,{x:900,y:900},{button:2}),false,'nothing of mine selected: the click is not used');
   assert.deepEqual(rts.rtsOrderableIds([mine,theirs],[mine.id,theirs.id]),[mine.id,theirs.id],'a scene without headquarters has no declared teams: as before the extension');
   // Placement: the HUD arms it, the pointer shows where, a left click builds, a right click cancels.
   const w=worker(0,0),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60});entities.push(w,m);sequenceRuntime.globals.rts_player_gold=200;
   assert.equal(build.rtsBeginPlacement(m,[w]),true);assert.equal(build.rtsPlacing(),true);
   assert.equal(build.rtsHoverPlacement(entities,{x:-350,y:-350},'2d'),false);assert.equal(build.rtsPlacement.reason,'Emplacement occupé');
   assert.equal(rtsPointerDown2d(entities,{x:-350,y:-350},{button:0}),true);assert.equal(build.rtsPlacing(),true,'refused: still placing');assert.equal(sequenceRuntime.globals.rts_player_gold,200);
   assert.equal(build.rtsHoverPlacement(entities,{x:1200,y:300},'2d'),true);assert.deepEqual(build.rtsPlacement.point,{x:1200,y:300});
   assert.equal(rtsPointerDown2d(entities,{x:1200,y:300},{button:0}),true);assert.equal(build.rtsPlacing(),false);
   const site=entities.find(build.isRtsSite);assert.ok(site);assert.equal(sequenceRuntime.globals.rts_player_gold,140);assert.equal(w.rtsBuilder.siteId,site.id);assert.equal(state.nextId,site.id+1,'the id counter of the scene moved on');
   build.rtsBeginPlacement(m,[w]);assert.equal(rtsPointerDown2d(entities,{x:1600,y:300},{button:2}),true);assert.equal(build.rtsPlacing(),false,'right click cancels');assert.equal(entities.filter(build.isRtsSite).length,1);
   // Right click on my site with a builder selected: he goes and builds it.
   w.rtsBuilder.siteId=0;delete w.rtsOrder;state.selected=[w.id];assert.equal(rtsPointerDown2d(entities,{x:site.x+10,y:site.y+10},{button:2}),true);assert.equal(w.rtsBuilder.siteId,site.id);
   resetSequences();assert.equal(build.rtsPlacing(),false,'every Play starts without a pending placement');
  }finally{Object.assign(state,saved);build.rtsCancelPlacement()}
 }finally{restore()}
});

test('HUD: the command panel follows the selection, the stock bar ignores technology variables',async()=>{
 const {rtsPanelModel,rtsStockLines}=await import('../js/runtime/ui/rts-hud-ui.js');
 const template=unit('Modèle · Soldat',-700,-700,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const hq=hqOf(0,0),barracks=building('Caserne',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,unitName:'Soldat',requires:'Forge'}}),w=worker(100,200),foe=worker(900,0,{team:'enemy'});
 const forge=thing('Tech',0,-300,{rtsTech:{...tech.defaultRtsTech(),name:'Forge',cost:100,researchTime:1,effect:'none'}}),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60});
 const entities=[template,hq,barracks,w,foe,forge,m],globals={rts_player_gold:70,rts_player_supply:1,rts_player_supplyCap:20,rts_player_ready:1};
 assert.deepEqual(rtsStockLines({...globals,rts_player_tech_forge:1,rts_player_wood:5},'player'),[{resource:'gold',amount:70},{resource:'wood',amount:5}]);
 assert.equal(rtsPanelModel(entities,[],'player',globals),null);assert.equal(rtsPanelModel(entities,[foe.id],'player',globals),null,'nothing for the other team');
 // Headquarters: its technologies.
 let panel=rtsPanelModel(entities,[hq.id],'player',globals);assert.equal(panel.title,'HQ');
 assert.deepEqual(panel.actions.map(a=>[a.label,!!a.disabled,!!a.dim]),[['Rechercher · Forge (100 gold)',false,true]]);assert.match(panel.actions[0].title,/Pas assez de gold/);
 // Barracks: training is locked by the technology, and says so.
 panel=rtsPanelModel(entities,[barracks.id],'player',globals);assert.deepEqual(panel.actions.map(a=>a.key),['train','train-cancel']);assert.equal(panel.actions[0].disabled,true);assert.match(panel.actions[0].title,/Technologie requise : Forge/);assert.equal(panel.note,'File 0');
 globals.rts_player_gold=300;rtsPanelModel(entities,[hq.id],'player',globals).actions[0].run();assert.equal(forge.rtsTech.status,'researching');assert.equal(globals.rts_player_gold,200);
 panel=rtsPanelModel(entities,[hq.id],'player',globals);assert.match(panel.actions[0].label,/^Recherche · Forge 0 % \(annuler\)$/);
 forge.rtsTech.status='done';forge.rtsTech.progress=1;globals.rts_player_tech_forge=1;
 assert.deepEqual(rtsPanelModel(entities,[hq.id],'player',globals).actions.map(a=>[a.label,a.disabled]),[['✓ Forge',true]]);
 panel=rtsPanelModel(entities,[barracks.id],'player',globals);assert.equal(panel.actions[0].disabled,false);assert.equal(panel.actions[0].label,'Former · Soldat (50 gold)');panel.actions[0].run();assert.equal(barracks.rtsProduction.queue,1);
 // Worker: what he can build. Clicking arms the placement; the panel then explains it.
 panel=rtsPanelModel(entities,[w.id],'player',globals);assert.equal(panel.title,'Worker');assert.deepEqual(panel.actions.map(a=>a.label),['Construire · Dépôt (60 gold)']);
 panel.actions[0].run();assert.equal(build.rtsPlacing(),true);
 panel=rtsPanelModel(entities,[w.id],'player',globals);assert.equal(panel.title,'Construire · Dépôt');assert.match(panel.note,/Clic gauche : poser/);
 build.rtsHoverPlacement(entities,{x:40,y:40},'2d');assert.equal(rtsPanelModel(entities,[w.id],'player',globals).note,'Emplacement occupé');
 rtsPanelModel(entities,[w.id],'player',globals).actions[0].run();assert.equal(build.rtsPlacing(),false);
 // A site: progress and cancel.
 const site=build.rtsPlaceBuilding(entities,m,{x:600,y:600},{globals,builders:[w]}).site;site.rtsConstruction.progress=.25;
 panel=rtsPanelModel(entities,[site.id],'player',globals);assert.match(panel.title,/· chantier$/);assert.equal(panel.note,'25 %');assert.equal(panel.progress,.25);
 const gold=globals.rts_player_gold;panel.actions[0].run();assert.equal(globals.rts_player_gold,gold+60);assert.equal(site._sequenceDestroyed,true);
 // Not affordable: the build button does not arm the placement.
 globals.rts_player_gold=0;rtsPanelModel(entities,[w.id],'player',globals).actions[0].run();assert.equal(build.rtsPlacing(),false);
});

test('script API: technologies and construction, direct execution',async()=>{
 const {createScriptApi}=await import('../js/core/war-script-runtime.js'),{rtsScriptMethods}=await import('../js/core/rts-script-api.js'),{warScriptCalls}=await import('../script-editor/warscript.js');
 for(const method of ['HasTech','Research','ResearchProgress','Build','IsBuilding','BuildProgress']){assert.ok(rtsScriptMethods.includes(method),method);assert.ok(warScriptCalls.includes('RTS.'+method),'WarScript accepts RTS.'+method)}
 assert.match(read('js/core/web-script-runtime.js'),/'Build', 'IsBuilding', 'BuildProgress'\]/,'JavaScript and TypeScript get the same calls');
 const hq=hqOf(0,0),w=worker(200,200),soldier=unit('Soldier',100,300,{tacticalUnit:defaultTacticalUnit()}),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60,buildTime:2}),foreign=model('Autre',{team:'enemy'});
 const arms=thing('Tech',0,-300,{rtsTech:{...tech.defaultRtsTech(),name:'Armes I',cost:100,researchTime:1}}),entities=[hq,w,soldier,m,foreign,arms],g=game(entities);g.run(.1);
 const ctx={mode:'2d',playing:true,entities,globals:g.globals,allocateId:g.ctx.allocateId},on=entity=>createScriptApi(entity,ctx,{delta:.05,elapsed:1},{enabled:true}).call;
 assert.equal(on(soldier)('RTS.HasTech',['Armes I']),false);assert.equal(on(soldier)('RTS.ResearchProgress',['Armes I']),0);
 assert.equal(on(soldier)('RTS.Research',['Armes I']),null);assert.equal(arms.rtsTech.status,'researching');assert.equal(g.gold(),400);
 g.run(.5);assert.ok(on(hq)('RTS.ResearchProgress',['armes i'])>.3);g.run(.7);assert.equal(on(soldier)('RTS.HasTech',['Armes I']),true);assert.equal(on(soldier)('RTS.ResearchProgress',['Armes I']),1);
 assert.throws(()=>on(soldier)('RTS.Research',['Inconnue']),/technologie « Inconnue » introuvable dans l’équipe player/);assert.throws(()=>on(soldier)('RTS.HasTech',[]),/attend le nom/);assert.throws(()=>on(soldier)('RTS.HasTech',[12]),/entre guillemets/);
 // Build: by a builder, from a model of his team.
 assert.equal(on(w)('RTS.IsBuilding',[]),false);assert.equal(on(w)('RTS.Build',[m.id,600,600]),null);
 const site=entities.find(build.isRtsSite);assert.ok(site);assert.equal(on(w)('RTS.IsBuilding',[]),true);assert.equal(on(site)('RTS.BuildProgress',[]),0);assert.equal(on(hq)('RTS.BuildProgress',[]),1);
 g.run(8);assert.equal(on(site)('RTS.BuildProgress',[]),1);assert.equal(on(w)('RTS.IsBuilding',[]),false);
 assert.throws(()=>on(soldier)('RTS.Build',[m.id,0,0]),/« RTS · Bâtisseur » requis/);assert.throws(()=>on(w)('RTS.Build',[foreign.id,900,900]),/modèle constructible introuvable/);
 assert.throws(()=>on(w)('RTS.Build',[m.id,900]),/attend l’ID du modèle, x et y/);assert.throws(()=>on(w)('RTS.Build',['x',1,2]),/ID d’un modèle/);assert.throws(()=>on(w)('RTS.Build',[site.id,900,900]),/introuvable/,'a placed building is not a model');
 // Occupied ground or an empty purse: no error, nothing built — the script reads IsBuilding.
 const count=entities.length;on(w)('RTS.Build',[m.id,40,40]);assert.equal(entities.length,count);assert.equal(on(w)('RTS.IsBuilding',[]),false);
});

test('Blueprint and nodes: research, build and « technology acquired » in a real sequence',async()=>{
 const {updateSequences,resetSequences,sequenceRuntime,sequenceConditions,sequenceInstructions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 for(const id of ['rtsResearch','rtsBuild']){assert.ok(sequenceInstructions.includes(id),id);assert.match(catalog.labelFor(id),/^RTS · /);assert.equal(catalog.actionGroup(id),'RTS · Économie')}
 assert.ok(sequenceConditions.includes('rtsHasTech'));assert.match(catalog.conditionLabels.rtsHasTech,/^RTS · /);assert.deepEqual(catalog.conditionFields('rtsHasTech').map(f=>f.key),['key']);
 assert.deepEqual(catalog.actionFields('rtsBuild').map(f=>f.key),['value','x','y']);assert.deepEqual(catalog.actionFields('rtsResearch').map(f=>f.key),['key']);
 resetSequences();
 const hq=hqOf(0,0),m=model('Dépôt',{rtsDepot:rts.defaultRtsDepot()},{cost:60,buildTime:1}),arms=thing('Tech',0,-300,{rtsTech:{...tech.defaultRtsTech(),name:'Armes I',cost:100,researchTime:.5,effect:'none'}});
 // « At start: research Armes I. Every 0.2 s, once it is acquired and only once: build a depot. »
 const w=worker(200,200,{sequences:[
  {enabled:true,event:'start',instructions:[{type:'rtsResearch',key:'Armes I'}]},
  {enabled:true,event:'interval',interval:.2,once:true,conditions:[{type:'rtsHasTech',key:'Armes I'}],instructions:[{type:'rtsBuild',value:m.id,x:600,y:600},{type:'setVariable',key:'asked',value:1}]}]});delete w.rtsHarvester;
 const entities=[hq,m,arms,w],ctx={mode:'2d',playing:true,entities,keys:new Set(),pressedKeys:new Set(),player:null,allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1};
 for(let i=0;i<8;i++)updateSequences(.05,ctx);
 assert.equal(arms.rtsTech.status,'researching');assert.equal(entities.filter(build.isRtsSite).length,0,'not acquired yet: the condition holds the building back');
 for(let i=0;i<200;i++){updateRtsOrders(entities,.05,true,{mode:'2d'});updateSequences(.05,ctx)}
 assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));
 assert.equal(sequenceRuntime.globals.rts_player_tech_armes_i,1);
 const placed=entities.filter(o=>o.rtsConstruction);assert.ok(placed.length>=1,'the worker placed the depot');assert.equal(rts.rtsBuilt(placed[0]),true,'and built it in the real frame loop');
 assert.equal(sequenceRuntime.globals.rts_player_gold,500-100-60*placed.length);
 resetSequences();
});

test('wiring: one mouse module for the editor, the player and exported games; frame hooks; menus',()=>{
 const gameplay=read('js/core/gameplay.js'),input=read('js/core/input.js'),sequences=read('js/core/logic-sequences.js'),view=viewport3dSource();
 assert.match(gameplay,/export function bindGameInput\(canvas\)\{bindRtsPlay2d\(canvas,\{player:playerEntity\}\);/,'bound by the function the editor and the player both call, before the game’s own pointer handler');
 assert.match(gameplay,/if\(!p\)\{updateRtsCamera2d\(dt,document\.getElementById\('canvas'\)\);/);assert.match(gameplay,/export function resetGame\(\)\{resetRtsPlay2d\(\);/);
 assert.match(input,/if\(state\.playing\)return;/);assert.doesNotMatch(input,/orderRtsMove|orderRtsGroup/,'the editor no longer has its own copy of the Play mouse');
 for(const file of ['js/editor.js','js/runtime/bootstrap.js'])assert.match(read(file),/bindGameInput\(canvas\)/,file);
 assert.match(sequences,/updateRtsBuild\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal\}\);updateRtsTech\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal\}\)/);
 assert.match(sequences,/export function resetSequences\(\)\{resetRtsEconomy\(\);resetFpsExtension\(\);resetRtsBuild\(\);resetRtsTech\(\);/,'every Play starts without sites in memory nor a pending placement');
 assert.match(view,/if\(!state\.playing\|\|companyController\(state\.entities\)\|\|(?:vp\.)?rtsCam\)return \{\.\.\.desired,farClip:Math\.max\(300,view3d\.radius\*4\)\};/,'the command camera is not pulled in by buildings');
 assert.match(view,/rtsOrderableIds\(state\.entities,state\.selected\)/);assert.match(view,/rtsConfirmPlacement\(state\.entities,\{x:hit\[0\]\*64,y:hit\[2\]\*64\}/);
 const menu=read('js/ui/unity-menubar.js');for(const kind of ['rts-model-barracks','rts-model-depot','rts-tech','rts-camera'])assert.ok(menu.includes("'"+kind+"'"),kind);
 const tree=read('js/ui/component-menu-tree.js');for(const id of ['rtsCamera','rtsBuildable','rtsBuilder','rtsConstruction','rtsTech'])assert.ok(tree.includes(id+":['Gameplay','RTS']"),id);
 const modules=read('js/core/player-modules.js');for(const file of ['rts-build.js','rts-tech.js','rts-camera.js','rts-play-2d.js'])assert.ok(modules.includes('"js/core/'+file+'"'),file+' is shipped with exported games');
});

test('starter kit: what it contains, and how a game goes when the player does nothing or defends',async()=>{
 const restore=fakeDocument();
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,sceneCreateItems}=await import('../js/core/editor-create-catalog.js');
  const kinds=sceneCreateItems.flatMap(group=>group.items.map(item=>item[0]));for(const kind of ['rts-camera','rts-model-barracks','rts-model-depot','rts-tech'])assert.ok(kinds.includes(kind),kind);
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   for(const mode of ['2d','3d']){
    workspace.mode=mode;state.playing=false;state.entities=[];state.nextId=1;assert.ok(createSceneItem('rts-kit'));
    const kit=state.entities,of=(team,test)=>kit.filter(o=>rts.rtsTeamOf(o)===team&&test(o));
    assert.equal(of('player',o=>o.rtsBuilder&&o.rtsHarvester).length,2,'the workers harvest and build');assert.equal(of('player',o=>o.tacticalUnit&&o.enabled!==false).length,3);
    const models=of('player',o=>o.rtsBuildable);assert.deepEqual(models.map(o=>[o.rtsBuildable.label,o.enabled]),[['Caserne',false],['Dépôt',false]]);
    const barracksModel=models[0],template=kit.find(o=>o.id===barracksModel.rtsProduction.unitSourceId);assert.ok(template?.tacticalUnit&&template.enabled===false,'a barracks built in game trains the same model');
    assert.deepEqual(of('player',o=>o.rtsTech).map(o=>[o.rtsTech.name,o.rtsTech.requires]),[['Armes I',''],['Blindage I',''],['Armes II','Armes I']]);assert.equal(of('enemy',o=>o.rtsTech).length,1);
    assert.equal(kit.filter(o=>o.rtsCamera).length,1);assert.equal(kit.filter(o=>o.rtsMinimap).length,1);assert.equal(kit.find(o=>o.rtsCommander).rtsCommander.research,true);
    assert.ok(new Set(kit.map(o=>o.id)).size===kit.length);
    // Selecting a worker of the kit offers both models.
    const w=of('player',o=>o.rtsBuilder)[0];assert.deepEqual(build.rtsBuildOptions(kit,w,{rts_player_gold:200}).map(o=>[o.label,o.cost,o.affordable]),[['Caserne',120,true],['Dépôt',60,true]]);
    // The player does nothing: the base holds for more than two minutes and a half (it fell in 75 s before), then falls.
    const idle=structuredClone(kit),g=game(idle,{mode});let t=0;while(!g.phases.length&&t<420){g.run(5);t+=5}
    assert.deepEqual(g.phases.map(p=>p[0]),['lost'],mode+': an undefended base ends up lost');assert.ok(t>=150,mode+': not before 150 s, lost at '+t+' s');
    assert.equal(g.globals.rts_enemy_tech_armes_i,1,mode+': the commander researched its technology meanwhile');
    // The player only trains soldiers at his barracks: the base is still standing after five minutes.
    const defended=structuredClone(kit),g2=game(defended,{mode});
    for(let s=0;s<300&&!g2.phases.length;s+=1){g2.run(1);for(const b of defended)if(b.rtsProduction&&rts.rtsTeamOf(b)==='player'&&rts.rtsAlive(b)&&!b.rtsProduction.queue&&g2.gold()>=50)rts.rtsQueueUnits(b,1)}
    assert.deepEqual(g2.phases,[],mode+': a base that trains soldiers holds');
   }
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{restore()}
});

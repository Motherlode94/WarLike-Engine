// RTS extension: economy, production, headquarters, commander, minimap.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as rts from '../js/core/rts-economy.js';
import {updateRtsOrders,isRtsUnit,defaultTacticalUnit} from '../js/core/rts-orders.js';
import {healthOf} from '../js/core/ai-perception.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {sequenceInstructions} from '../js/core/logic-sequences.js';
import {rtsStockLines,rtsPlayerTeam,rtsHudActive} from '../js/runtime/ui/rts-hud-ui.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
let nextId=1;
const thing=(name,x,y,extra={})=>({id:nextId++,name,type:'object',x,y,w:32,h:32,color:'#fff',...extra});
const building=(name,x,y,extra={})=>thing(name,x,y,{w:96,h:96,solid2d:false,stats:{maxHealth:300,health:300,maxStamina:100,stamina:100,staminaRegen:14},...extra});
// One game: the orders move the units, the economy runs on top, like in the engine.
function game(entities,{mode='2d',player=null}={}){
 rts.resetRtsEconomy();
 const globals={},signals=[],phases=[],ctx={mode,playing:true,entities,player,allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1};
 const options={globals,emitSignal:(name,id)=>signals.push([name,id]),setPhase:(phase,message)=>phases.push([phase,message])};
 const run=(seconds,dt=.05)=>{for(let t=0;t<seconds;t+=dt){updateRtsOrders(entities,dt,true,{mode});rts.updateRtsEconomy(dt,ctx,options)}};
 return {globals,signals,phases,ctx,options,run,stock:(resource,team='player')=>rts.stockOf?.(globals,team,resource)??rts.rtsStock(globals,team,resource)};
}

test('the extension adds seven components, three Blueprint instructions, and leaves other scenes alone',()=>{
 for(const mode of ['2d','3d']){const ids=componentChoices(mode).map(c=>c.id);for(const id of rts.rtsComponentIds)assert.ok(ids.includes(id),mode+' '+id)}
 for(const id of ['rtsTrain','rtsCancelTrain','rtsAddResource'])assert.ok(sequenceInstructions.includes(id),id);
 const plain=[thing('Rock',0,0),thing('Hero',50,0,{tacticalUnit:defaultTacticalUnit()})],before=JSON.stringify(plain),g=game(plain);
 assert.equal(rts.updateRtsEconomy(.05,g.ctx,g.options),false,'no RTS extension component: nothing runs');
 assert.equal(JSON.stringify(plain),before);assert.deepEqual(g.globals,{});
 assert.equal(rtsHudActive(plain),false);
 assert.equal(rts.updateRtsEconomy(.05,{playing:false,entities:plain},g.options),false);assert.equal(rts.updateRtsEconomy(.05,null),false);
});

test('team stock: keys, gain, pay, and parsing of starting resources',()=>{
 assert.equal(rts.rtsKey('player','gold'),'rts_player_gold');assert.equal(rts.rtsKey('Blue Team!','Bois précieux'),'rts_Blue_Team_Bois_pr_cieux');
 const globals={};assert.equal(rts.rtsGain(globals,'player','gold',120),120);assert.equal(rts.rtsPay(globals,'player','gold',50),true);assert.equal(rts.rtsStock(globals,'player','gold'),70);
 assert.equal(rts.rtsPay(globals,'player','gold',71),false,'cannot go into debt');assert.equal(rts.rtsStock(globals,'player','gold'),70);assert.equal(rts.rtsStock(globals,'enemy','gold'),0,'teams are separate');
 assert.equal(rts.rtsGain(globals,'player','gold',-999),0,'never negative');
 assert.deepEqual(rts.parseRtsResources('gold:200 ; wood : 75;bad;ore:-5;stone:x'),[{resource:'gold',amount:200},{resource:'wood',amount:75}]);assert.deepEqual(rts.parseRtsResources(null),[]);
 assert.equal(rts.rtsTeamOf({}),'player');assert.equal(rts.rtsTeamOf({ai:{enabled:true}}),'enemy');assert.equal(rts.rtsTeamOf({team:'blue'}),'blue');assert.equal(rts.rtsTeamOf({team:'blue',aiFaction:'red'}),'red');
});

test('harvest loop: a worker empties the gisement into its headquarters, trip after trip',()=>{
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:200 ; wood:10'}});
 const node=thing('Gold',600,30,{w:48,h:48,rtsResource:{...rts.defaultRtsResource(),amount:25,gatherAmount:10,gatherTime:.5}});
 const worker=thing('Worker',200,30,{rtsHarvester:{...rts.defaultRtsHarvester(),capacity:10,speed:240}});
 const g=game([hq,node,worker]);
 g.run(.1);assert.equal(g.stock('gold'),200,'starting stock granted once');assert.equal(g.stock('wood'),10);
 assert.equal(isRtsUnit(worker),true,'a harvester moves with the RTS orders without a Tactical Unit');
 assert.equal(rts.rtsHarvesterState(worker),'toNode');const x0=worker.x;g.run(1);assert.ok(worker.x>x0,'walking to the gisement');
 g.run(40);
 assert.equal(node.rtsResource.amount,0);assert.equal(node.enabled,false,'empty: disappears');
 assert.equal(g.stock('gold'),225,'everything gathered reached the stock, nothing more');assert.equal(worker.rtsHarvester.carrying,0);
 assert.equal(g.globals.rts_player_ready,1);g.run(1);assert.equal(g.stock('gold'),225,'the starting stock is not granted twice');
 assert.equal(g.globals.rts_player_supply,1);assert.equal(g.globals.rts_player_supplyCap,20);
});

test('harvesters respect the resource type, the depot filter, the team, and manual orders',()=>{
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:''}});
 const gold=thing('Gold',300,0,{rtsResource:{...rts.defaultRtsResource(),resource:'gold',amount:100,gatherTime:.2}});
 const wood=thing('Wood',-300,0,{rtsResource:{...rts.defaultRtsResource(),resource:'wood',amount:5000,gatherTime:.2}});
 const lumberjack=thing('Lumberjack',250,0,{rtsHarvester:{...rts.defaultRtsHarvester(),resource:'wood',speed:300,capacity:10}});
 const enemyHq=building('Enemy HQ',260,200,{team:'enemy',rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:''}});
 const g=game([hq,gold,wood,lumberjack,enemyHq]);g.run(30);
 assert.equal(gold.rtsResource.amount,100,'gold is right next to him but he only takes wood');assert.ok(wood.rtsResource.amount<5000);
 assert.ok(g.stock('wood')>0);assert.equal(g.stock('wood','enemy'),0,'never delivered to the nearer enemy headquarters');assert.equal(g.stock('gold'),0);
 // A manual order wins; automation resumes once it is done.
 lumberjack.rtsOrder={type:'move',x:lumberjack.x+16,y:lumberjack.y+500};const manual=lumberjack.rtsOrder,woodBefore=g.stock('wood')+lumberjack.rtsHarvester.carrying;
 g.run(.2);assert.equal(lumberjack.rtsOrder,manual,'not overwritten');assert.equal(rts.rtsHarvesterState(lumberjack),'idle');
 g.run(1);assert.equal(g.stock('wood')+lumberjack.rtsHarvester.carrying,woodBefore,'nothing is gathered while he obeys');
 g.run(14);assert.notEqual(lumberjack.rtsOrder,manual);assert.ok(g.stock('wood')+lumberjack.rtsHarvester.carrying>woodBefore,'back to work once the order is done');
 // No depot at all: the worker keeps its load instead of losing it.
 const lone=thing('Lone',0,0,{rtsHarvester:{...rts.defaultRtsHarvester(),speed:300,capacity:5}}),ore=thing('Ore',120,0,{rtsResource:{...rts.defaultRtsResource(),resource:'ore',amount:50,gatherAmount:5,gatherTime:.1}});
 const h=game([lone,ore]);h.run(8);assert.equal(lone.rtsHarvester.carrying,5);assert.equal(ore.rtsResource.amount,45);
});

test('production: pays, waits, spawns a copy of the template at the building and sends it to the rally point',()=>{
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:120'}});
 const template=thing('Modèle Soldat',-500,-500,{enabled:false,_runtime:'x',rtsOrder:{type:'hold'},prefabSourceId:'p1',tacticalUnit:defaultTacticalUnit(),stats:{maxHealth:80,health:80,maxStamina:100,stamina:100,staminaRegen:14}});
 const barracks=building('Barracks',300,0,{team:'player',rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,unitName:'Soldat',cost:50,buildTime:1,rallyX:200,rallyY:0,spawnOffsetX:0,spawnOffsetY:90,eventName:'unitReady'}});
 const entities=[hq,template,barracks],g=game(entities),snapshot=JSON.stringify(template);
 g.run(1);assert.equal(entities.length,3,'empty queue: nothing happens');assert.equal(g.stock('gold'),120);
 assert.equal(rts.rtsQueueUnits(barracks,2),2);assert.equal(barracks.rtsProduction.queue,2);
 g.run(.5);assert.equal(g.stock('gold'),70,'the first unit is paid when its production starts');assert.ok(rts.rtsProductionProgress(barracks)>.3);assert.equal(entities.length,3);
 g.run(.7);assert.equal(entities.length,4,'first unit out after the build time');
 const unit=entities[3];assert.match(unit.name,/^Soldat \d+$/);assert.equal(unit.enabled,true);assert.equal(unit.team,'player');assert.equal(unit._runtime,undefined);assert.equal(unit.prefabSourceId,undefined);
 assert.ok(new Set(entities.map(o=>o.id)).size===entities.length,'unique id');assert.deepEqual(unit.tacticalUnit,template.tacticalUnit);assert.notEqual(unit.tacticalUnit,template.tacticalUnit,'a copy, not a shared object');
 assert.equal(JSON.stringify(template),snapshot,'the template is untouched');
 g.run(3);assert.equal(entities.length,5);assert.equal(g.stock('gold'),20);assert.equal(barracks.rtsProduction.queue,0);assert.deepEqual(g.signals,[['unitReady',barracks.id],['unitReady',barracks.id]]);
 assert.ok(Math.abs(unit.x+unit.w/2-(barracks.x+48+200))<60,'walked to the rally point: '+unit.x);
 // Not enough gold: the queue waits, nothing is taken; gold arrives → production resumes.
 rts.rtsQueueUnits(barracks,1);g.run(3);assert.equal(entities.length,5);assert.equal(g.stock('gold'),20);assert.equal(barracks.rtsProduction.queue,1);
 rts.rtsGain(g.globals,'player','gold',30);g.run(1.2);assert.equal(entities.length,6);assert.equal(g.stock('gold'),0);
 // Queue limit, cancel with refund of the unit in progress.
 rts.rtsGain(g.globals,'player','gold',500);assert.equal(rts.rtsQueueUnits(barracks,99),5);assert.equal(rts.rtsQueueUnits(barracks,1),0,'full');
 g.run(.3);assert.equal(g.stock('gold'),450);assert.equal(rts.rtsCancelUnits(barracks,g.globals),5);assert.equal(g.stock('gold'),500,'refunded');assert.equal(barracks.rtsProduction.queue,0);
 g.run(2);assert.equal(entities.length,6);
});

test('production waits for room in the population, and a missing template does nothing',()=>{
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:500',supplyCap:1}});
 const template=thing('T',-400,0,{enabled:false,tacticalUnit:defaultTacticalUnit()}),soldier=thing('S',200,200,{tacticalUnit:defaultTacticalUnit()});
 const barracks=building('B',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:.5,queue:1}});
 const entities=[hq,template,soldier,barracks],g=game(entities);
 g.run(3);assert.equal(entities.length,4,'population 1 / 1: the building waits');assert.equal(g.stock('gold'),500,'and nothing is paid meanwhile');
 soldier.stats={maxHealth:100,health:0};g.run(1);assert.equal(entities.length,5,'a place freed: production goes on');
 const orphan=building('Orphan',900,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:9999,queue:3,autoTrain:true}});entities.push(orphan);g.run(2);assert.equal(entities.length,6);assert.equal(g.stock('gold'),450);
 const self=building('Self',1200,0,{rtsProduction:{...rts.defaultRtsProduction(),queue:1}});self.rtsProduction.unitSourceId=self.id;entities.push(self);g.run(2);assert.equal(entities.length,7,'a building cannot copy itself');
});

test('headquarters: defeat when mine falls, victory when the last enemy one falls',()=>{
 const mine=building('HQ',0,0,{rtsHeadquarters:rts.defaultRtsHeadquarters()}),one=building('E1',900,0,{team:'enemy',rtsHeadquarters:rts.defaultRtsHeadquarters()}),two=building('E2',900,400,{team:'enemy',rtsHeadquarters:rts.defaultRtsHeadquarters()});
 let g=game([mine,one,two]);g.run(.2);assert.deepEqual(g.phases,[]);
 one.stats.health=0;g.run(.2);assert.deepEqual(g.phases,[],'another enemy headquarters still stands');
 two.stats.health=0;g.run(.2);assert.deepEqual(g.phases.map(p=>p[0]),['won']);g.run(1);assert.equal(g.phases.length,1,'announced once');
 const a=building('HQ',0,0,{rtsHeadquarters:rts.defaultRtsHeadquarters()}),b=building('E',900,0,{team:'enemy',rtsHeadquarters:rts.defaultRtsHeadquarters()});
 g=game([a,b]);a.stats.health=0;g.run(.2);assert.deepEqual(g.phases.map(p=>p[0]),['lost']);
 // A deactivated headquarters is not a destroyed one; « none » never ends the game.
 const off=building('Off',0,0,{enabled:false,rtsHeadquarters:rts.defaultRtsHeadquarters()}),quiet=building('Q',500,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),whenDestroyed:'none'}});
 g=game([off,quiet]);quiet.stats.health=0;g.run(.5);assert.deepEqual(g.phases,[]);
 const removed=building('R',0,0,{team:'enemy',rtsHeadquarters:rts.defaultRtsHeadquarters()});g=game([removed]);removed._sequenceDestroyed=true;g.run(.2);assert.deepEqual(g.phases.map(p=>p[0]),['won'],'removed by a Blueprint counts as destroyed');
});

test('commander: trains when it can afford it and sends waves that really damage the other team',()=>{
 const myHq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:''}});
 const enemyHq=building('Enemy HQ',700,0,{team:'enemy',tags:['enemy'],rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:100'}});
 const template=thing('Enemy template',2000,2000,{enabled:false,team:'enemy',tags:['enemy'],tacticalUnit:{...defaultTacticalUnit(),speed:260,damage:40,attackInterval:.3}});
 const factory=building('Enemy barracks',700,300,{team:'enemy',tags:['enemy'],rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,cost:50,buildTime:.5,rallyX:-120,rallyY:0}});
 const grunt=thing('Grunt',600,150,{team:'enemy',tags:['enemy'],tacticalUnit:{...defaultTacticalUnit(),speed:260,damage:40,attackInterval:.3}});
 const brain=thing('Commander',700,-200,{team:'enemy',visible:false,rtsCommander:{...rts.defaultRtsCommander(),firstAttack:2,attackInterval:4,waveSize:5}});
 const entities=[myHq,enemyHq,template,factory,grunt,brain],g=game(entities);
 g.run(1.9);assert.equal(grunt.rtsOrder,undefined,'no attack before the first-attack delay');
 assert.ok(entities.length>6,'it started producing with its starting gold');assert.equal(g.stock('gold','enemy')<100,true);
 g.run(1.5);assert.deepEqual(grunt.rtsOrder,{type:'attack',targetId:myHq.id},'the wave targets the nearest asset of another team');
 g.run(25);assert.ok(healthOf(myHq)<300,'the headquarters took damage: '+healthOf(myHq));
 assert.equal(healthOf(enemyHq),300,'it never attacks its own side');
 g.run(40);assert.deepEqual(g.phases.map(p=>p[0]),['lost'],'left alone, the commander wins');
 // Target priority.
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:''}}),near=thing('Near soldier',420,0,{tacticalUnit:defaultTacticalUnit()});
 const raider=thing('Raider',500,0,{team:'enemy',tacticalUnit:defaultTacticalUnit()}),chief=thing('Chief',600,0,{team:'enemy',rtsCommander:{...rts.defaultRtsCommander(),firstAttack:0,target:'buildings',train:false}});
 const h=game([hq,near,raider,chief]);h.run(.2);assert.equal(raider.rtsOrder.targetId,hq.id,'buildings first, even with a unit closer');
 chief.rtsCommander.target='units';rts.resetRtsEconomy();delete raider.rtsOrder;h.run(.2);assert.equal(raider.rtsOrder.targetId,near.id);
});

test('minimap and HUD helpers',()=>{
 const hq=building('HQ',100,100,{rtsHeadquarters:rts.defaultRtsHeadquarters()}),foe=thing('Foe',900,500,{team:'enemy',tacticalUnit:defaultTacticalUnit()}),gold=thing('Gold',500,300,{rtsResource:rts.defaultRtsResource()}),rock=thing('Rock',300,300),dead=thing('Dead',400,400,{tacticalUnit:defaultTacticalUnit(),stats:{maxHealth:10,health:0}}),hidden=thing('Hidden',600,400,{team:'enemy',_fogHidden:true,tacticalUnit:defaultTacticalUnit()});
 const all=[hq,foe,gold,rock,dead,hidden],bounds=rts.rtsWorldBounds(all,{});
 assert.ok(bounds.x<100&&bounds.width>800);assert.deepEqual(rts.rtsWorldBounds(all,{worldWidth:2000,worldHeight:1000}),{x:0,y:0,width:2000,height:1000});
 assert.deepEqual(rts.rtsWorldBounds([],{}),{x:0,y:0,width:1024,height:1024});
 const dots=rts.rtsMinimapDots(all,{x:0,y:0,width:1000,height:1000},100,'player');
 assert.deepEqual(dots.map(d=>[d.id,d.shape,d.color]),[[hq.id,'square','#4ade80'],[foe.id,'dot','#f87171'],[gold.id,'dot','#f2c94c']],'scenery, dead units and fogged enemies are not drawn');
 assert.deepEqual([Math.round(dots[0].x),Math.round(dots[0].y)],[15,15]);
 assert.deepEqual(rtsStockLines({rts_player_gold:120.7,rts_player_wood:5,rts_player_ready:1,rts_player_supply:3,rts_player_supplyCap:20,rts_enemy_gold:999,score:4},'player'),[{resource:'gold',amount:120},{resource:'wood',amount:5}]);
 assert.equal(rtsPlayerTeam(all),'player');assert.equal(rtsPlayerTeam([{type:'player',team:'blue'}]),'blue');assert.equal(rtsHudActive(all),true);
});

test('editor: RTS objects, the starter kit and the wiring',async()=>{
 const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,sceneCreateItems}=await import('../js/core/editor-create-catalog.js');
 const kinds=sceneCreateItems.flatMap(group=>group.items.map(item=>item[0]));for(const kind of ['rts-kit','rts-hq','rts-barracks','rts-depot','rts-resource','rts-worker','rts-soldier','rts-commander','rts-minimap'])assert.ok(kinds.includes(kind),kind);
 // The creation commands record an undo step and notify the editor: a minimal document stands in for it.
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode},previousDocument=globalThis.document;
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null};
 try{
 for(const mode of ['2d','3d']){
  workspace.mode=mode;state.playing=false;state.entities=[{id:1,name:'Existing',x:0,y:0,w:10,h:10,legacyExtension:{keep:true}}];state.nextId=2;
  assert.ok(createSceneItem('rts-kit'));
  const made=state.entities.slice(1);assert.equal(state.entities[0].legacyExtension.keep,true,'existing objects untouched');
  assert.ok(new Set(state.entities.map(o=>o.id)).size===state.entities.length);assert.equal(state.nextId,Math.max(...state.entities.map(o=>o.id))+1);
  const count=key=>made.filter(o=>o[key]).length;
  // Two barracks standing plus the constructible barracks model; two workers on each side.
  assert.deepEqual([count('rtsHeadquarters'),count('rtsProduction'),count('rtsResource'),count('rtsHarvester'),count('rtsCommander'),count('rtsMinimap')],[2,3,2,4,1,1],mode);
  for(const factory of made.filter(o=>o.rtsProduction)){const template=made.find(o=>o.id===factory.rtsProduction.unitSourceId);assert.ok(template&&template.enabled===false&&template.tacticalUnit,'each barracks points at an inactive template');assert.equal(rts.rtsTeamOf(template),rts.rtsTeamOf(factory))}
  assert.ok(made.filter(o=>o.team==='enemy').every(o=>o.tags?.includes('enemy')),'enemy objects carry the tag the units auto-attack');
  assert.deepEqual(state.selected,made.map(o=>o.id));
  assert.ok(createSceneItem('rts-worker'));const worker=state.entities.at(-1);assert.ok(worker.rtsHarvester);assert.equal(worker.team,'player');
 }
 }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode;globalThis.document=previousDocument}
 const menu=read('js/ui/unity-menubar.js');assert.match(menu,/sub\('RTS',\[/);assert.match(menu,/createItem\('Kit de départ RTS \(jouable\)','rts-kit'\)/);
 assert.match(read('js/core/logic-sequences.js'),/updateRtsEconomy\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase\}\)/);
 assert.match(read('js/core/logic-sequences.js'),/export function resetSequences\(\)\{resetRtsEconomy\(\);/,'every Play starts a fresh economy');
 for(const file of ['js/editor.js','js/runtime/bootstrap.js'])assert.match(read(file),/initRtsHudUi\(\)/,file);
 assert.match(read('js/ui/component-menu-tree.js'),/rtsProduction:\['Navigation','RTS'\]/);
});

test('orders: a unit walking around obstacles finishes its move and starts the queued one',()=>{
 // Regression: with a solid object in the scene the unit stopped a few pixels
 // short of the goal and kept the order for ever.
 const wall=thing('Wall',300,300,{w:64,h:64,solid2d:true,collider2d:{enabled:true}}),unit=thing('Scout',0,0,{tacticalUnit:{...defaultTacticalUnit(),speed:200,autoAttack:false}});
 const entities=[wall,unit];unit.rtsOrder={type:'move',x:120.3,y:19.7};unit.rtsQueue=[{type:'move',x:240,y:16}];
 for(let t=0;t<6;t+=.05)updateRtsOrders(entities,.05,true,{mode:'2d'});
 assert.equal(unit.rtsOrder,undefined,'both orders done');assert.equal(unit.rtsQueue,undefined);
 assert.ok(Math.abs(unit.x+16-240)<4&&Math.abs(unit.y+16-16)<4,'arrived at the queued waypoint: '+unit.x+','+unit.y);
 // An inactive unit (a production template) neither moves nor fights.
 const template=thing('Template',0,0,{enabled:false,tacticalUnit:defaultTacticalUnit(),rtsOrder:{type:'move',x:500,y:0}}),foe=thing('Foe',60,0,{tags:['enemy'],team:'enemy',stats:{maxHealth:50,health:50}}),before=JSON.stringify(template);
 for(let t=0;t<2;t+=.05)updateRtsOrders([template,foe],.05,true,{mode:'2d'});
 assert.equal(JSON.stringify(template),before);assert.equal(healthOf(foe),50);
});

// ---- Scripts (WarScript, JavaScript, TypeScript) and Blueprint / nodes ----
test('script API: RTS.* acts on the object that carries the script and on its team',async()=>{
 const {createScriptApi}=await import('../js/core/war-script-runtime.js'),{rtsScriptMethods}=await import('../js/core/rts-script-api.js'),{warScriptCalls}=await import('../script-editor/warscript.js');
 for(const method of rtsScriptMethods)assert.ok(warScriptCalls.includes('RTS.'+method),'WarScript accepts RTS.'+method);
 for(const call of ['Particles.Play','Particles.Stop','Particles.Emit'])assert.ok(warScriptCalls.includes(call),call);
 rts.resetRtsEconomy();
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),supplyCap:7}}),template=thing('T',-300,0,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const barracks=building('Barracks',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id}}),soldier=thing('Soldier',100,100,{team:'player',tacticalUnit:defaultTacticalUnit()}),ally=thing('Ally',160,100,{team:'player',tacticalUnit:defaultTacticalUnit()});
 const foe=thing('Foe',500,100,{team:'enemy',tags:['enemy'],tacticalUnit:defaultTacticalUnit()}),rock=thing('Rock',0,300);
 const entities=[hq,template,barracks,soldier,ally,foe,rock],globals={rts_player_gold:120},ctx={mode:'2d',playing:true,entities,globals},clock={delta:.05,elapsed:1};
 const on=entity=>createScriptApi(entity,ctx,clock,{enabled:true}).call;
 // Economy.
 assert.equal(on(soldier)('RTS.Team',[]),'player');assert.equal(on(foe)('RTS.Team',[]),'enemy');
 assert.equal(on(barracks)('RTS.Stock',['gold']),120);on(barracks)('RTS.AddResource',['gold',30]);assert.equal(globals.rts_player_gold,150);
 assert.equal(on(barracks)('RTS.Pay',['gold',100]),true);assert.equal(on(barracks)('RTS.Pay',['gold',100]),false,'not enough: nothing taken');assert.equal(globals.rts_player_gold,50);
 assert.equal(on(foe)('RTS.Stock',['gold']),0,'the enemy script reads its own team');
 assert.equal(on(soldier)('RTS.Supply',[]),2);assert.equal(on(soldier)('RTS.SupplyCap',[]),7);
 // Production.
 assert.equal(on(barracks)('RTS.Train',[]),1);assert.equal(on(barracks)('RTS.Train',[3]),3);assert.equal(on(barracks)('RTS.Queue',[]),4);assert.equal(on(barracks)('RTS.Progress',[]),0);
 assert.equal(on(barracks)('RTS.CancelTraining',[]),4);assert.equal(barracks.rtsProduction.queue,0);
 assert.throws(()=>on(soldier)('RTS.Train',[]),/Production d’unités/);assert.throws(()=>on(barracks)('RTS.Train',[0]),/entre 1 et 50/);
 // Orders.
 on(soldier)('RTS.MoveTo',[400,200]);assert.equal(soldier.rtsOrder.type,'move');assert.deepEqual([soldier.rtsOrder.x,soldier.rtsOrder.y],[400,200]);
 on(soldier)('RTS.AttackMoveTo',[10,20]);assert.equal(soldier.rtsOrder.type,'attackMove');
 on(soldier)('RTS.Attack',[foe.id]);assert.deepEqual(soldier.rtsOrder,{type:'attack',targetId:foe.id});
 assert.throws(()=>on(soldier)('RTS.Attack',[ally.id]),/cible refusée/,'never on its own team');assert.throws(()=>on(soldier)('RTS.Attack',[9999]),/introuvable/);
 on(soldier)('RTS.Follow',[ally.id]);assert.deepEqual(soldier.rtsOrder,{type:'follow',targetId:ally.id});on(soldier)('RTS.Hold',[]);assert.equal(soldier.rtsOrder.type,'hold');
 on(soldier)('RTS.Stop',[]);assert.equal(soldier.rtsOrder,undefined);
 assert.throws(()=>on(rock)('RTS.MoveTo',[1,2]),/n’est pas une unité/);
 // Wrong arguments are refused with a clear message, never executed.
 assert.throws(()=>on(barracks)('RTS.Stock',['bad name!']),/nom de ressource/);assert.throws(()=>on(barracks)('RTS.AddResource',['gold','10']),/quantité/);assert.throws(()=>on(barracks)('RTS.Pay',['gold',-5]),/coût/);
 assert.throws(()=>on(soldier)('RTS.MoveTo',[NaN,0]),/x attendu/);assert.throws(()=>on(soldier)('RTS.Explode',[]),/inconnue/);assert.throws(()=>on(soldier)('RTS.Team',[1]),/aucun argument/);
});

test('scripts for real: a WarScript trains units, a JavaScript script reads the stock and orders its unit',async()=>{
 const {compileWarScript}=await import('../script-editor/warscript.js'),{WarScriptRuntime}=await import('../js/core/war-script-runtime.js'),{WebScriptRuntime}=await import('../js/core/web-script-runtime.js'),{validateScriptReply}=await import('../js/core/web-script-sandbox.js');
 const source='void Start(){ RTS.AddResource("gold", 40); }\nvoid Update(){ if (RTS.Stock("gold") >= 50 && RTS.Queue() == 0) { RTS.Train(1); } }';
 assert.equal(compileWarScript(source).ok,true,JSON.stringify(compileWarScript(source).errors||''));
 rts.resetRtsEconomy();
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:''}}),template=thing('T',-300,0,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 const barracks=building('Barracks',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:.2},warScripts:[{scriptId:'auto',name:'Auto.wls',source,enabled:true}]});
 const entities=[hq,template,barracks],globals={rts_player_gold:20},signals=[],ctx={mode:'2d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal:(n,id)=>signals.push([n,id]),log(){},allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1};
 const war=new WarScriptRuntime();
 for(let i=0;i<20;i++){war.update(.05,ctx);rts.updateRtsEconomy(.05,ctx,{globals})}
 war.stop();
 assert.equal(entities.length,4,'the script trained one unit: 20 + 40 gold pays for exactly one');assert.equal(globals.rts_player_gold,10);
 // JavaScript, direct runtime.
 const scout=thing('Scout',0,0,{team:'player',tacticalUnit:defaultTacticalUnit(),webScripts:[{scriptId:'js',language:'javascript',source:'export function Start(ctx){ if(ctx.RTS.Stock("gold")>=10&&ctx.RTS.Team()==="player") ctx.RTS.MoveTo(640,320); ctx.Set("seen",ctx.RTS.Supply()) }',enabled:true}]});
 scout.id=Math.max(...entities.map(o=>o.id))+1;nextId=scout.id+1; // the trained unit took the next id
 entities.push(scout);const web=new WebScriptRuntime({load:s=>import('data:text/javascript,'+encodeURIComponent(s))});await web.prepare(ctx);web.update(.05,ctx);web.stop();
 assert.deepEqual([scout.rtsOrder?.type,scout.rtsOrder?.x,scout.rtsOrder?.y],['move',640,320]);assert.equal(globals.seen,2,'RTS.Supply counted the trained unit and the scout');
 // Sandbox (untrusted scripts): only the named RTS commands pass.
 const reply={states:[],commands:[{index:0,op:'call',name:'RTS.Train',args:[1]},{index:0,op:'call',name:'RTS.MoveTo',args:[1,2]},{index:0,op:'call',name:'Particles.Emit',args:[10]}]};
 assert.equal(validateScriptReply(reply,[{}]),reply);
 for(const name of ['RTS.constructor','RTS.Stock','RTS.Team','Particles.Explode'])assert.throws(()=>validateScriptReply({states:[],commands:[{index:0,op:'call',name,args:[]}]},[{}]),/interdite|Capacité/,name+' is not a command');
 const worker=read('js/core/web-script-worker.js');assert.match(worker,/b\.RTS=Object\.fromEntries\(\['AddResource','Train','CancelTraining','MoveTo','AttackMoveTo','Attack','Follow','Hold','Stop','Research','Build'\]/);assert.match(worker,/Progress:\(\)=>Number\(e\.rtsProduction\?\.progress\)\|\|0/);
});

test('script API: Particles.Play / Stop / Emit',async()=>{
 const {createScriptApi}=await import('../js/core/war-script-runtime.js'),{fxRuntime,resetFxRuntime,tickFxRuntime}=await import('../js/core/fx-runtime.js'),{defaultParticleSystem}=await import('../js/core/particle-system.js');
 resetFxRuntime();
 const fountain=thing('Fountain',0,0,{particleSystem:{...defaultParticleSystem(),playOnAwake:false,rateOverTime:0,burstCount:4}}),plain=thing('Plain',0,0),entities=[fountain,plain],ctx={mode:'2d',playing:true,entities,globals:{}};
 const call=createScriptApi(fountain,ctx,{delta:.05,elapsed:0},{enabled:true}).call;
 tickFxRuntime(entities,.05,'2d');assert.equal(fxRuntime.particles.length,0,'Play On Awake off');
 call('Particles.Emit',[7]);tickFxRuntime(entities,.05,'2d');assert.equal(fxRuntime.particles.length,7);
 call('Particles.Play',[]);tickFxRuntime(entities,.05,'2d');assert.equal(fxRuntime.particles.length,11,'the burst fired');
 call('Particles.Stop',[]);fxRuntime.particles.length=0;for(let i=0;i<5;i++)tickFxRuntime(entities,.05,'2d');assert.equal(fxRuntime.particles.length,0);
 assert.throws(()=>call('Particles.Emit',[0]),/1 à 1600/);assert.throws(()=>call('Particles.Play',[1]),/aucun argument/);
 assert.throws(()=>createScriptApi(plain,ctx,{delta:.05,elapsed:0},{enabled:true}).call('Particles.Play',[]),/Particle System absent/);resetFxRuntime();
});

test('Blueprint and nodes: RTS instructions and conditions run in a real sequence',async()=>{
 const {updateSequences,resetSequences,sequenceRuntime,sequenceConditions}=await import('../js/core/logic-sequences.js'),catalog=await import('../js/core/blueprint-catalog.js');
 for(const id of ['rtsStockAtLeast','rtsSupplyAvailable']){assert.ok(sequenceConditions.includes(id),id);assert.ok(catalog.conditionLabels[id],id+' has a label');assert.ok(Array.isArray(catalog.conditionFields(id)))}
 for(const id of ['rtsTrain','rtsCancelTrain','rtsAddResource']){assert.match(catalog.labelFor(id),/^RTS · /);assert.equal(catalog.actionGroup(id),'RTS · Économie',id+' is listed in the node and Blueprint menus')}
 assert.deepEqual(catalog.actionFields('rtsAddResource').map(f=>f.key),['key','value']);
 resetSequences();
 const hq=building('HQ',0,0,{rtsHeadquarters:{...rts.defaultRtsHeadquarters(),startResources:'gold:100',supplyCap:3}}),template=thing('T',-300,0,{enabled:false,tacticalUnit:defaultTacticalUnit()});
 // « At start: +25 gold. Every 0.2 s: if the team has 50 gold and room for one unit, train one. »
 const barracks=building('Barracks',300,0,{rtsProduction:{...rts.defaultRtsProduction(),unitSourceId:template.id,buildTime:.3,cost:50},sequences:[
  {enabled:true,event:'start',instructions:[{type:'rtsAddResource',key:'gold',value:25}]},
  {enabled:true,event:'interval',interval:.2,conditions:[{type:'rtsStockAtLeast',key:'gold',value:50},{type:'rtsSupplyAvailable',value:1}],instructions:[{type:'rtsTrain',value:1}]}]});
 const entities=[hq,template,barracks],ctx={mode:'2d',playing:true,entities,keys:new Set(),pressedKeys:new Set(),player:null,allocateId:()=>Math.max(0,...entities.map(o=>o.id))+1};
 for(let i=0;i<120;i++)updateSequences(.05,ctx);
 const made=entities.length-3;
 assert.equal(sequenceRuntime.errors.length,0,JSON.stringify(sequenceRuntime.errors));
 assert.equal(made,2,'125 gold pays for two units, the third never starts: '+made);assert.equal(sequenceRuntime.globals.rts_player_gold,25);
 resetSequences();
});

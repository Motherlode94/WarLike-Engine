// Simulation extension: stock, machines (cycle, input, full warehouse, wear, breakdown),
// sales, the manager's gestures, the goal, the interface, the kit and the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as sim from '../js/core/simulation-factory.js';
import {componentChoices} from '../js/core/component-definitions.js';
import {genreKitHudModel} from '../js/runtime/ui/genre-kit-hud.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
let nextId=1;
const stock=(values={})=>({id:nextId++,name:'Entrepôt',type:'object',color:'#8a6f4a',simStock:{...sim.defaultSimStock(),...values}});
const machine=(name,values={})=>({id:nextId++,name,type:'object',color:'#4f9d73',simMachine:{...sim.defaultSimMachine(),...values}});
const market=(values={})=>({id:nextId++,name:'Vente',type:'object',simMarket:{...sim.defaultSimMarket(),...values}});
const run=(entities,seconds,{dt=.1,signals=[],phases=[]}={})=>{const globals={};for(let t=0;t<seconds-1e-9;t+=dt)sim.updateSimulationFactory(dt,{playing:true,entities},{globals,emitSignal:(name,id)=>signals.push([name,id]),setPhase:(phase,text)=>phases.push([phase,text])});return globals};

test('components in 2D and 3D, and a scene without them',()=>{
 for(const mode of ['2d','3d'])for(const id of ['simStock','simMachine','simMarket']){const d=componentChoices(mode).find(c=>c.id===id);assert.ok(d,mode+' '+id);assert.deepEqual(Object.keys(d.create()).filter(key=>!d.fieldLabels[key]),[],id+': every field is named')}
 const globals={};assert.equal(sim.updateSimulationFactory(.1,{playing:true,entities:[{id:1,name:'Sol'}]},{globals}),false);assert.deepEqual(globals,{});assert.equal(sim.simulationHud([{id:1}]),null);assert.deepEqual(genreKitHudModel([{id:1}]),[]);
 assert.equal(sim.updateSimulationFactory(.1,{playing:false,entities:[stock()]},{}),false);
 assert.deepEqual([...sim.parseStock('argent:60 ; Minerai : 10, lingot:-3 ; 9bad:4 ; outil')],[['argent',60],['minerai',10],['lingot',0],['outil',0]]);assert.equal(sim.goodName('Fer_2'),'fer_2');assert.equal(sim.goodName('a b'),'');
});

test('a source produces at each cycle; a machine consumes its input, waits for it, and holds its goods while the warehouse is full',()=>{
 sim.resetSimulationFactory();
 const mine=machine('Mine',{output:'minerai',cycleTime:2,wearPerCycle:0}),forge=machine('Fonderie',{input:'minerai',inputAmount:2,output:'lingot',cycleTime:1,wearPerCycle:0}),scene=[stock({start:'argent:0',capacity:3,goalAmount:0}),mine,forge];
 let g=run(scene,1.9);assert.equal(g.sim_minerai,undefined,'nothing before the end of the first cycle');assert.equal(sim.machineStatus(forge),'entrée');
 g=run(scene,2.2);assert.equal(g.sim_minerai,0,'two cycles of the mine, taken by the foundry as soon as there are two');assert.equal(g.sim_lingot,undefined);assert.equal(sim.machineStatus(forge),'marche');
 g=run(scene,1.2);assert.equal(g.sim_lingot,1,'two ores became one ingot');assert.ok(g.sim_minerai<=1);
 // The signal of a cycle.
 sim.resetSimulationFactory();const signals=[],bell=machine('Mine',{cycleTime:1,wearPerCycle:0,eventName:'cycle_fini'});run([stock({goalAmount:0}),bell],2.05,{signals});assert.deepEqual(signals,[['cycle_fini',bell.id],['cycle_fini',bell.id]]);
 // Full warehouse: the goods stay in the machine, then leave as soon as there is room.
 sim.resetSimulationFactory();const fast=machine('Mine',{cycleTime:1,wearPerCycle:0}),full=[stock({start:'argent:0',capacity:2,goalAmount:0}),fast];g=run(full,5);assert.equal(g.sim_minerai,2);assert.equal(sim.machineStatus(fast),'plein');assert.equal(g.sim_running,0);
 sim.simulationSession().stock.set('minerai',0);g=run(full,.1);assert.equal(g.sim_minerai,1,'delivered at once');assert.equal(sim.machineStatus(fast),'marche');
 // Money has no limit.
 sim.resetSimulationFactory();g=run([stock({start:'argent:0 ; outil:40',capacity:5,goalAmount:0}),market({price:10,interval:.1})],3);assert.ok(g.sim_money>50);
});

test('wear and breakdown; stop, repair and upgrade cost what they say and do what they say',()=>{
 sim.resetSimulationFactory();
 const mine=machine('Mine',{cycleTime:1,wearPerCycle:25,repairCost:15,upgradeCost:40,maxLevel:3}),scene=[stock({start:'argent:100',goalAmount:0}),mine];
 let g=run(scene,4.05);assert.equal(g.sim_minerai,4);assert.equal(sim.machineStatus(mine),'panne');assert.equal(g.sim_broken,1);assert.equal(mine.color,'#d64545','a broken machine turns red');
 g=run(scene,3);assert.equal(g.sim_minerai,4,'a broken machine produces nothing');
 assert.equal(sim.simToggle(mine),true);assert.equal(sim.machineStatus(mine),'panne','still broken, whatever the switch');sim.simToggle(mine);
 assert.equal(sim.simRepair(mine,scene),true);g=run(scene,1.05);assert.equal(g.sim_money,85);assert.equal(g.sim_minerai,5);assert.equal(mine.color,'#4f9d73','back to its own colour');
 // Nothing to repair, or not enough money.
 sim.resetSimulationFactory();const poor=machine('Mine',{cycleTime:1,wearPerCycle:50}),s2=[stock({start:'argent:5',goalAmount:0}),poor];assert.equal(sim.simRepair(poor,s2),false,'no wear yet');run(s2,2.05);assert.equal(sim.simRepair(poor,s2),false,'too expensive');assert.equal(sim.simUpgrade(poor,s2),false);
 // Stop and start.
 sim.resetSimulationFactory();const m3=machine('Mine',{cycleTime:1,wearPerCycle:0}),s3=[stock({start:'argent:500',goalAmount:0}),m3];run(s3,1.05);sim.simToggle(m3);let g3=run(s3,3);assert.equal(g3.sim_minerai,1);assert.equal(sim.machineStatus(m3),'arrêt');assert.equal(m3.color,'#6b7280');sim.simToggle(m3);g3=run(s3,1.05);assert.equal(g3.sim_minerai,2);
 // Upgrade: 40 then 80, each level 20 % faster, up to the maximum.
 assert.equal(sim.upgradeCost(m3),40);assert.equal(sim.simUpgrade(m3,s3),true);assert.ok(Math.abs(sim.machineCycle(m3)-.8)<1e-9);assert.equal(sim.upgradeCost(m3),80);assert.equal(sim.simUpgrade(m3,s3),true);assert.ok(Math.abs(sim.machineCycle(m3)-.64)<1e-9);
 m3.simMachine.maxLevel=3;assert.equal(sim.simUpgrade(m3,s3),false,'maximum level');g3=run(s3,.1);assert.equal(g3.sim_money,500-40-80);
 // `showState` off: the machine keeps its colour.
 sim.resetSimulationFactory();const plain=machine('Mine',{cycleTime:1,wearPerCycle:100,showState:false});run([stock({goalAmount:0}),plain],2);assert.equal(plain.color,'#4f9d73');
 // The scene keeps its settings: progress is on `_sim`, the stock in the session.
 assert.deepEqual(mine.simMachine,{...sim.defaultSimMachine(),cycleTime:1,wearPerCycle:25,repairCost:15,upgradeCost:40,maxLevel:3});
});

test('the chain of the kit: mine → foundry → tools → sales, a breakdown on the way, the goal',()=>{
 sim.resetSimulationFactory();
 const mine=machine('Mine',{output:'minerai',cycleTime:3}),forge=machine('Fonderie',{input:'minerai',inputAmount:2,output:'lingot',cycleTime:4}),tools=machine('Outils',{input:'lingot',inputAmount:2,output:'outil',cycleTime:5}),warehouse=stock({eventName:'objectif'}),scene=[warehouse,mine,forge,tools,market()];
 const signals=[],phases=[];let g=run(scene,60,{signals,phases});assert.ok(g.sim_money>=180&&g.sim_money<=260,'about four tools sold in a minute: '+g.sim_money);assert.equal(g.sim_goal,0);
 // Left alone, the mine breaks down after 25 cycles and the chain dries up.
 g=run(scene,60,{signals,phases});assert.equal(sim.machineStatus(mine),'panne');const stuck=run(scene,30,{signals,phases}).sim_money;assert.equal(run(scene,20,{signals,phases}).sim_money,stuck,'no more sales');assert.deepEqual(phases,[]);
 // Repaired, it reaches the goal: won once, with the signal.
 assert.ok(sim.simRepair(mine,scene));g=run(scene,90,{signals,phases});assert.equal(g.sim_goal,1);assert.ok(g.sim_money>=400);assert.deepEqual(phases,[['won','Objectif atteint : 400 argent.']]);assert.deepEqual(signals,[['objectif',warehouse.id]]);
 // The interface.
 const hud=sim.simulationHud(scene);assert.equal(hud.machines.length,3);assert.deepEqual(hud.machines.map(m=>m.recipe),['1 minerai','2 minerai → 1 lingot','2 lingot → 1 outil']);assert.ok(hud.goal.target===400&&hud.won);
 const strip=genreKitHudModel(scene);assert.deepEqual(strip.slice(0,3).map(i=>i.label),['Argent','Objectif','Stock']);
});

test('starter kit and wiring',async()=>{
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},appendChild(){},setAttribute(){},replaceChildren(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]}),previous=globalThis.document;
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null,addEventListener(){}};
 try{
  const {state}=await import('../js/core/state.js'),{workspace}=await import('../js/core/workspaces.js'),{createSceneItem,simCreateKinds}=await import('../js/core/editor-create-catalog.js');
  const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing,mode:workspace.mode};
  try{
   for(const mode of ['2d','3d']){
    workspace.mode=mode;state.playing=false;state.entities=[];state.nextId=1;const made=createSceneItem('sim-kit');assert.ok(made.length>=8,mode);
    assert.equal(state.entities.filter(o=>o.simStock).length,1);assert.deepEqual(state.entities.filter(o=>o.simMachine).map(o=>o.name),['Mine','Fonderie','Atelier d’outils']);assert.equal(state.entities.filter(o=>o.simMarket).length,1);
    sim.resetSimulationFactory();const phases=[];let g={};for(let t=0;t<200&&!phases.length;t+=.1){sim.updateSimulationFactory(.1,{playing:true,entities:state.entities},{globals:g,setPhase:(p,x)=>phases.push([p,x])});const mine=state.entities.find(o=>o.name==='Mine');if(sim.machineStatus(mine)==='panne')sim.simRepair(mine,state.entities)}
    assert.equal(phases.length,1,mode+': the kit can be won by keeping the mine repaired');
    state.entities=[];state.nextId=1;for(const kind of simCreateKinds.slice(1))assert.ok(createSceneItem(kind),mode+' '+kind);assert.deepEqual(state.entities.map(o=>[!!o.simMachine,!!o.simStock,!!o.simMarket]),[[true,false,false],[false,true,false],[false,false,true]]);
   }
   state.playing=true;assert.equal(createSceneItem('sim-kit'),false,'not while the game runs');
  }finally{Object.assign(state,{entities:saved.entities,selected:saved.selected,nextId:saved.nextId,playing:saved.playing});workspace.mode=saved.mode}
 }finally{globalThis.document=previous}
 const seq=read('js/core/logic-sequences.js');assert.match(seq,/updateSimulationFactory\(dt,ctx,\{globals:rt\.globals,emitSignal:emitSequenceSignal,setPhase:setGamePhase\}\)/);assert.match(seq,/resetRtsEconomy\(\);resetFpsExtension\(\);[^\n]*resetSimulationFactory\(\);/);
 assert.ok(read('js/core/player-modules.js').includes('"js/core/simulation-factory.js"'),'shipped with exported games');
 assert.match(read('js/runtime/ui/genre-kit-hud.js'),/button\[data-sim\]/);
 // A managed scene has no character: the 2D game leaves the character's status box out, as it does for an RTS.
 assert.match(read('js/core/gameplay.js'),/const commandOnly=!playerEntity\(\)&&state\.entities\.some\(o=>o\.rtsHeadquarters\|\|o\.rtsProduction\|\|o\.rtsHarvester\|\|o\.rtsMinimap\|\|o\.simStock\|\|o\.simMachine\|\|o\.simMarket\);/);assert.match(read('js/editor.js'),/'Simulation • Le panneau à droite arrête, répare et améliore les machines/);
});

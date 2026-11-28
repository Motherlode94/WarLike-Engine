import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultAi,defaultStats,updateAi,attack3d,findPlayerActor} from '../js/core/gameplay-components.js';
import {selectHostileTarget} from '../js/core/ai-perception.js';
const actor=(id,x,team,extra={})=>({id,x,y:0,w:20,h:64,depth3d:20,elevation3d:0,type:'character',team,stats:defaultStats(),...extra});
const scene=()=>{
 const p=actor(1,200,'blue',{type:'player'}),guard=actor(2,0,'red',{ai:{...defaultAi(),speed:0,patrolRadius:0,pathfinding:false,requireLineOfSight:true,memoryDuration:.5,searchDuration:.2}}),foe=actor(3,40,'blue'),ally=actor(4,20,'red');
 return {p,guard,foe,ally,entities:[p,guard,foe,ally]};
};
for(const mode of ['2d','3d']){
 test(mode+': native AI attacks the nearest hostile NPC and protects its own faction',()=>{
  const s=scene();updateAi(s.entities,s.p,.1,{mode});
  assert.equal(s.guard.ai.targetId,s.foe.id);assert.equal(s.foe.stats.health,92);
  assert.equal(s.p.stats.health,100);assert.equal(s.ally.stats.health,100);
 });
 test(mode+': explicit missing, dead or friendly Blueprint target never falls back',()=>{
  for(const targetId of [999,3,4]){
   const s=scene();s.guard.aiTargetId=targetId;if(targetId===3)s.foe.stats.health=0;
   updateAi(s.entities,s.p,.1,{mode});assert.equal(s.guard.ai.targetId,null);assert.equal(s.p.stats.health,100);
  }
 });
 test(mode+': target lock is stable, then switches when target becomes inactive',()=>{
  const s=scene();updateAi(s.entities,s.p,.1,{mode});
  s.p.x=25;updateAi(s.entities,s.p,.1,{mode});assert.equal(s.guard.ai.targetId,s.foe.id,'A detected target is retained');
  s.foe.enabled=false;updateAi(s.entities,s.p,.1,{mode});assert.equal(s.guard.ai.targetId,s.p.id);
 });
 test(mode+': disabled actors and hidden/destroyed targets cannot participate',()=>{
  for(const flag of ['enabled','sequenceEnabled','_sequenceDestroyed','_hiddenInVehicle','_hiddenInHouse','_modeEliminated']){
   const s=scene();s.foe[flag]=flag==='enabled'||flag==='sequenceEnabled'?false:true;
   updateAi(s.entities,s.p,.1,{mode});assert.equal(s.guard.ai.targetId,s.p.id);assert.equal(s.foe.stats.health,100);
   s.guard[flag]=s.foe[flag];s.guard.ai.cooldown=0;const before={x:s.guard.x,y:s.guard.y};updateAi(s.entities,s.p,.1,{mode});
   assert.equal(s.guard.ai.targetId,null);assert.equal(s.p.stats.health,100);assert.equal(s.guard.x,before.x);assert.equal(s.guard.y,before.y);
  }
 });
}
test('a lost target is investigated without tracking it through a wall, then another visible foe is acquired',()=>{
 const s=scene();s.p.x=2000;updateAi(s.entities,s.p,.1,{mode:'3d'});
 const wall={id:10,type:'mesh3d',x:30,y:-50,w:5,h:120,depth3d:120};s.entities.push(wall);s.foe.x=100;
 updateAi(s.entities,s.p,.1,{mode:'3d'});assert.equal(s.guard.ai.state,'investigate');assert.equal(s.guard.ai.lastKnownX,40);
 const alternate=actor(5,-100,'blue');s.entities.push(alternate);updateAi(s.entities,s.p,.1,{mode:'3d'});
 assert.equal(s.guard.ai.targetId,5);assert.equal(s.guard.ai.lastKnownX,-100);
});
test('automatic acquisition observes 3D altitude while explicit 2D ignores legacy height metadata',()=>{
 for(const mode of ['2d','3d']){
  const s=scene();s.foe.elevation3d=100;s.p.x=400;
  updateAi(s.entities,s.p,.1,{mode});assert.equal(s.guard.ai.targetId,mode==='3d'?s.p.id:s.foe.id);
 }
});
test('zero attack range cannot damage even a target at the same position',()=>{
 const s=scene();s.foe.x=0;s.guard.ai.attackRange=0;updateAi(s.entities,s.p,.1,{mode:'3d'});
 assert.equal(s.foe.stats.health,100);assert.notEqual(s.guard.ai.state,'attack');
});
test('melee ignores inactive victims and an inactive attacker cannot hit',()=>{
 const s=scene();s.p.x=-10;s.p.rotation=0;s.guard.enabled=false;
 assert.equal(attack3d(s.p,s.entities,{arc:Math.PI,range:100}),null);
 s.guard.enabled=true;s.p.enabled=false;assert.equal(attack3d(s.p,s.entities,{arc:Math.PI,range:100}),null);
});
test('selection helper rejects inactive actors and targets',()=>{
 const s=scene();s.foe.enabled=false;
 assert.equal(selectHostileTarget(s.guard,s.entities,s.p),s.p);
 s.guard.enabled=false;assert.equal(selectHostileTarget(s.guard,s.entities,s.p),null);
});

test('player identity survives NPC-first ordering, death and entering a vehicle',()=>{
 const s=scene(),entities=[s.guard,s.foe,s.p];
 assert.equal(findPlayerActor(entities),s.p);s.p.stats.health=0;assert.equal(findPlayerActor(entities),s.p);
 s.p._hiddenInVehicle=true;assert.equal(findPlayerActor(entities),s.p);s.p._modeEliminated=true;assert.equal(findPlayerActor(entities),s.p);
 s.p.enabled=false;assert.notEqual(findPlayerActor(entities),s.p);
});
test('NPC-only factions can fight without promoting an AI actor to player',()=>{
 const s=scene(),entities=[s.guard,s.foe,s.ally];s.foe.ai={...defaultAi(),speed:0,patrolRadius:0};s.ally.ai={...defaultAi(),speed:0,patrolRadius:0};
 assert.equal(findPlayerActor(entities),null);updateAi(entities,null,.1,{mode:'3d'});
 assert.equal(s.guard.ai.targetId,s.foe.id);assert(s.foe.stats.health<100);
});
test('plain character models stay inert while authored 2D controllers grant player input',()=>{
 const npc={type:'character',ai:defaultAi()},legacy={type:'character'},controlled={type:'object',controller2d:{}};
 assert.equal(findPlayerActor([npc,legacy]),null);assert.equal(findPlayerActor([npc,legacy,controlled],{mode:'2d'}),controlled);
});

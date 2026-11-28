import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {horror,resetHorror,updateHorror,updateHorrorPerception} from '../js/core/horror-survival.js';
import {infectedVariantPreset} from '../js/core/horror-infection-variants.js';
import {defaultStats} from '../js/core/gameplay-components.js';
import {createRapierScene,activateRapierQueries3d,stepRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
await RAPIER.init();
const setup=(distance=20)=>{
 resetHorror();horror.enabled=true;
 const player={id:1,type:'player',x:distance,y:0,w:32,h:64,depth3d:32,elevation3d:0,stats:defaultStats()};
 const enemy={id:2,type:'mesh3d',x:0,y:0,w:32,h:64,depth3d:32,elevation3d:0,stats:defaultStats(),...infectedVariantPreset('ordinary')};
 enemy.horrorAiConfig.chaseSpeed=enemy.horrorAiConfig.searchSpeed=0;
 return {player,enemy,entities:[player,enemy]};
};
const tick=(s,frames=30,mode='3d',keys=new Set())=>{for(let i=0;i<frames;i++)updateHorrorPerception(.1,s.player,s.entities,keys,{mode})};
const wall=(extra={})=>({id:3,type:'mesh3d',x:50,y:-10,w:12,h:100,depth3d:60,elevation3d:0,...extra});
test('same-floor attack hits, but another floor is out of hearing, vision and melee range',()=>{
 const s=setup();tick(s);assert.equal(s.player.stats.health,92);
 const upper=setup();upper.player.elevation3d=100;tick(upper);
 assert.equal(upper.player.stats.health,100);assert.equal(upper.enemy.horrorAI.awareness,0);
});
test('configured zero range disables attacks; extended range is used for windup and impact',()=>{
 const zero=setup(0);zero.enemy.horrorCombat.attackRange=0;tick(zero);
 assert.equal(zero.player.stats.health,100);assert.equal(zero.enemy.horrorAI.pendingAttack,undefined);
 const extended=setup(100);extended.enemy.horrorCombat.attackRange=200;tick(extended);
 assert.equal(extended.player.stats.health,92);
});
test('impact rechecks current elevation, cover and authored range',()=>{
 for(const change of [s=>s.player.elevation3d=100,s=>s.enemy.horrorCombat.attackRange=0,s=>s.entities.push(wall({x:35,w:4}))]){
  const s=setup(45);while(!s.enemy.horrorAI.pendingAttack)tick(s,1);change(s);tick(s,8);
  assert.equal(s.player.stats.health,100);assert.equal(s.enemy.horrorAI.lastAttackResult,'miss');
 }
});
test('inactive creatures cannot perceive, move or deal a queued hit after reactivation',()=>{
 for(const flag of ['enabled','sequenceEnabled','_sequenceDestroyed','_hiddenInVehicle','_hiddenInHouse','_modeEliminated']){
  const s=setup();while(!s.enemy.horrorAI.pendingAttack)tick(s,1);
  s.enemy[flag]=flag==='enabled'||flag==='sequenceEnabled'?false:true;
  const position=[s.enemy.x,s.enemy.y],awareness=s.enemy.horrorAI.awareness;tick(s);
  assert.deepEqual([s.enemy.x,s.enemy.y],position);assert.equal(s.enemy.horrorAI.awareness,awareness);
  assert.equal(s.player.stats.health,100);assert.equal(s.enemy.horrorAI.pendingAttack,false);
  delete s.enemy[flag];tick(s,1);assert.equal(s.player.stats.health,100,'No stale windup survives disable');
 }
});
test('3D sight uses obstacle height, depth and active state',()=>{
 for(const [obstacle,visible] of [[wall(),false],[wall({elevation3d:100}),true],[wall({enabled:false}),true],[wall({sequenceEnabled:false}),true],[wall({y:50,depth3d:5}),true]]){
  const s=setup(100);s.entities.push(obstacle);tick(s,15,'3d',new Set(['control']));
  assert.equal(s.enemy.horrorAI.awareness>0,visible,JSON.stringify(obstacle));
 }
});
test('hiding and fear sources respect altitude and active state',()=>{
 const s=setup();s.entities.push({id:4,x:s.player.x,y:0,elevation3d:100,horrorHideConfig:{enabled:true,radius:90}});
 tick(s,1,'3d',new Set(['control']));assert.equal(horror.noise,.08);
 for(const extra of [{elevation3d:100},{enabled:false}]){
  const source={id:5,x:s.player.x,y:0,horrorFearConfig:{enabled:true,radius:170,strength:30},...extra};
  updateHorror(.1,s.player,[s.player,source],new Set(),{mode:'3d'});assert.equal(horror.threat,0);
 }
});
test('legacy 2D depth metadata and elevation do not change explicit 2D combat',()=>{
 const s=setup();s.player.elevation3d=100;tick(s,30,'2d');assert.equal(s.player.stats.health,92);
});
test('3D movement sweeps against thin walls while elevated obstacles leave the route open',()=>{
 for(const [elevation,blocked] of [[0,true],[100,false]]){
  const s=setup(300);s.enemy.horrorAiConfig.chaseSpeed=s.enemy.horrorAiConfig.searchSpeed=2000;
  s.enemy.horrorAI.awareness=1;s.entities.push(wall({x:80,w:1,elevation3d:elevation}));tick(s,1,'3d',new Set(['shift']));
  assert.equal(s.enemy.x+s.enemy.w<=80.01,blocked,JSON.stringify(s.enemy));
 }
});
test('live Rapier queries handle elevated cover and stop Horror movement at real colliders',()=>{
 for(const elevated of [false,true]){
  const s=setup(300);s.enemy.horrorAiConfig.chaseSpeed=s.enemy.horrorAiConfig.searchSpeed=2000;
  s.enemy.horrorAI.awareness=1;s.entities.push(wall({x:80,w:1,elevation3d:elevated?100:0}));
  const scene=createRapierScene(RAPIER,s.entities);activateRapierQueries3d(scene);stepRapierScene(scene,1/60);
  try{tick(s,1,'3d',new Set(['shift']));assert.equal(s.enemy.x+s.enemy.w<=80.1,!elevated,JSON.stringify(s.enemy))}finally{disposeRapierScene(scene)}
 }
 const s=setup(100);s.entities.push(wall({elevation3d:100}));const scene=createRapierScene(RAPIER,s.entities);activateRapierQueries3d(scene);stepRapierScene(scene,1/60);
 try{tick(s,15,'3d',new Set(['control']));assert.ok(s.enemy.horrorAI.awareness>0)}finally{disposeRapierScene(scene)}
});

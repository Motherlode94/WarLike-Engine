import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultParticleSystem,particleSystemSettings,spawnParticle,applyParticleMotionModules,moveLocalParticle,parseParticleKeys} from '../js/core/particle-system.js';
const cfg=x=>particleSystemSettings({...defaultParticleSystem(),startSpeed:0,startLifetime:2,...x}),pose={x:0,y:0,z:100,rotation:0},rng=()=>.5;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('signed velocity curves add only the change in contribution',()=>{
 assert.deepEqual(parseParticleKeys('0:-20;1:30',{min:-4000,max:4000}),[{time:0,value:-20},{time:1,value:30}]);
 const p=spawnParticle(cfg({velocityXKeys:'0:10;1:50',velocityYKeys:'0:-20;1:20'}),pose,'2d',rng);near(p.vx,10);near(p.vy,-20);
 p.age=1;applyParticleMotionModules(p,.1);near(p.vx,30);near(p.vy,0);applyParticleMotionModules(p,.1);near(p.vx,30);
 p.vx=-5;p.age=1.5;applyParticleMotionModules(p,.1);near(p.vx,5);
});
test('directional, radial and tangential force; limit velocity',()=>{
 let p=spawnParticle(cfg({forceX:100,forceY:-40,forceZ:500}),pose,'2d',rng);applyParticleMotionModules(p,.1);assert.deepEqual([p.vx,p.vy,p.vz],[10,-4,0]);
 p=spawnParticle(cfg({forceZ:100}),pose,'3d',rng);applyParticleMotionModules(p,.1);near(p.vz,10);
 p=spawnParticle(cfg({radialForce:-100,orbitalForce:50}),pose,'2d',rng);p.x=10;applyParticleMotionModules(p,.1);near(p.vx,-10);near(p.vy,5);
 p=spawnParticle(cfg({forceX:1000,velocityLimit:20}),pose,'3d',rng);applyParticleMotionModules(p,.1);near(Math.hypot(p.vx,p.vy,p.vz),20);
});
test('local axes and moving local emitter preserve velocity contribution',()=>{
 let p=spawnParticle(cfg({motionSpace:'local',forceX:100,velocityXKeys:'0:20;1:40'}),{...pose,rotation:90},'2d',rng);near(p.vx,0);near(p.vy,20);applyParticleMotionModules(p,.1);near(p.vy,30);
 p=spawnParticle(cfg({simulationSpace:'local',motionSpace:'local',velocityXKeys:'0:20;1:40'}),{...pose,z:0},'2d',rng,1);
 moveLocalParticle(p,{...pose,z:0},{...pose,x:20,z:0,rotation:90});near(p.motionCenter.x,20);near(p.vy,20);p.age=1;applyParticleMotionModules(p,.1);near(p.vx,0);near(p.vy,30);
});

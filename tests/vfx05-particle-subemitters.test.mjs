import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultParticleSystem,queueParticleSubEmission} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
const obj=(id,cfg)=>({id,x:0,y:0,w:0,h:0,particleSystem:{...defaultParticleSystem(),rateOverTime:0,startSpeed:0,playOnAwake:false,...cfg}});
test('sub emitter spawns at source event, uses target settings and capacity, no recursion',()=>{
 resetFxRuntime();try{const source=obj(1,{playOnAwake:true,burstCount:1,targetId:2,subOnBirth:true,subOnDeath:true,subCount:3,startLifetime:.05}),target=obj(2,{targetId:1,subOnBirth:true,subOnDeath:true,subCount:64,startLifetime:2,maxParticles:4});target.x=999;
 tickFxRuntime([source,target],.05,'2d');assert.equal(fxRuntime.particles.length,4);assert.deepEqual(fxRuntime.particles.filter(p=>p.ownerId===2).map(p=>[p.x,p.subGenerated,p.anchorId]),[[0,true,null],[0,true,null],[0,true,null]]);
 tickFxRuntime([source,target],.05,'2d');assert.equal(fxRuntime.particles.filter(p=>p.ownerId===2).length,4);assert.equal(fxRuntime.particles.filter(p=>p.ownerId===1).length,0);
 }finally{resetFxRuntime()}
});
test('sub emission probability, scene ownership and shared budget',()=>{
 resetFxRuntime();try{const source=obj(1,{playOnAwake:true,burstCount:100,targetId:2,subOnBirth:true,subCount:64}),target=obj(2,{maxParticles:1600});
 target._sceneKey='other';tickFxRuntime([source,target],.05,'2d');assert.equal(fxRuntime.particles.length,100);
 resetFxRuntime();delete target._sceneKey;source.particleSystem.subProbability=0;tickFxRuntime([source,target],.05,'2d');assert.equal(fxRuntime.particles.length,100);
 resetFxRuntime();source.particleSystem.subProbability=1;tickFxRuntime([source,target],.05,'2d');assert.equal(fxRuntime.particles.filter(p=>p.ownerId===2).length,256);
 }finally{resetFxRuntime()}
});
test('collision event retains contact location and optional inherited velocity',()=>{
 const queue=[],p={particleSystem:true,targetId:2,ownerId:1,subOnCollision:true,subProbability:1,subCount:2,subInheritVelocity:.5,x:1,y:2,z:3,vx:4,vy:6,vz:8};
 assert.equal(queueParticleSubEmission(queue,p,'collision',{x:7,y:8,z:9}),true);
 assert.deepEqual(queue[0],{sourceId:1,targetId:2,count:2,point:{x:7,y:8,z:9},velocity:[2,3,4]});
 assert.equal(queueParticleSubEmission(queue,{...p,subGenerated:true},'collision'),false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {sweepParticleBox,advanceParticleCollision,particleSystemSettings,defaultParticleSystem} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
const box={x:10,y:-100,w:1,h:200,z:0,d:200};
const near=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' != '+b);
const particle=extra=>({x:0,y:0,z:0,vx:200,vy:20,vz:0,mode:'2d',age:0,life:5,collisionMode:'bounce',collisionBounce:.5,collisionFriction:.25,ownerId:1,...extra});
test('swept particle contacts prevent tunnelling and respect padding',()=>{
 const from={x:0,y:0,z:0},to={x:30,y:0,z:0};
 const hit=sweepParticleBox(from,to,box,'2d');assert.deepEqual([hit.axis,hit.sign],['x',-1]);near(hit.fraction,1/3);
 near(sweepParticleBox(from,to,box,'2d',2).point.x,8);
 assert.equal(sweepParticleBox({...from,y:101},{...to,y:101},box,'2d'),null);
 assert.equal(sweepParticleBox({x:10,y:0,z:0},from,box,'2d'),null);
});
test('bounce, slide, kill, friction, lifetime and owner exclusion',()=>{
 const c=[{id:2,box}];let p=particle({});assert.equal(advanceParticleCollision(p,.1,c).length,1);near(p.vx,-100);near(p.vy,15);near(p.x,5);near(p.y,1.75);
 p=particle({collisionMode:'slide'});advanceParticleCollision(p,.1,c);near(p.vx,0);near(p.x,10);
 p=particle({collisionMode:'kill'});advanceParticleCollision(p,.1,c);assert.equal(p.age,p.life);near(p.x,10);
 p=particle({collisionLifetimeLoss:.2});advanceParticleCollision(p,.1,c);near(p.age,1);
 p=particle({ownerId:2});assert.equal(advanceParticleCollision(p,.1,c).length,0);near(p.x,20);
 p=particle({x:10.5});advanceParticleCollision(p,.1,c);assert.ok(Number.isFinite(p.x)&&(p.x<10||p.x>11));
 assert.equal(particleSystemSettings({collision:true}).collisionMode,'kill');
});
test('optional 3D zero-height plane bounces, nearest collider wins',()=>{
 let p=particle({mode:'3d',z:5,vx:0,vy:0,vz:-100,collisionGround:true});assert.equal(advanceParticleCollision(p,.1,[]).length,1);near(p.vz,50);near(p.z,2.5);
 p=particle({});const contacts=advanceParticleCollision(p,.1,[{id:3,box:{...box,x:15}},{id:2,box}]);assert.equal(contacts[0].colliderId,2);
});
test('runtime advances bounce instead of deleting the particle',()=>{
 resetFxRuntime();try{
 const emitter={id:1,x:0,y:0,w:0,h:0,particleSystem:{...defaultParticleSystem(),rateOverTime:0,burstCount:1,startSpeed:200,direction:0,angle:0,collision:true,collisionMode:'bounce',collisionBounce:1,collisionFriction:0}};
 const wall={id:2,type:'object',x:10,y:-100,w:1,h:200,solid:true,collider2d:{enabled:true,shape:'box',isTrigger:false}};
 tickFxRuntime([emitter,wall],.05,'2d');tickFxRuntime([emitter,wall],.1,'2d');
 assert.equal(fxRuntime.particles.length,1);assert.ok(fxRuntime.particles[0].vx<0);
 }finally{resetFxRuntime()}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultParticleSystem,particleSystemSettings,spawnParticle,rotateParticleVector,moveLocalParticle,parseParticleKeys,sampleParticleKeys,updateParticleAppearance,applyParticleMotionModules} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
const config=extra=>particleSystemSettings({...defaultParticleSystem(),...extra});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('particle emitter uses full XYZ orientation matching the renderer',()=>{
 const pose={x:0,y:0,z:100},rng=()=>.5;
 const yaw=spawnParticle(config({axis:'forward',angle:0,startSpeed:100}),{...pose,rotation:90},'3d',rng);near(yaw.vx,-100);near(yaw.vy,0);near(yaw.vz,0);
 const pitch=spawnParticle(config({axis:'up',angle:0,startSpeed:100}),{...pose,rotationX3d:90},'3d',rng);near(pitch.vy,100);near(pitch.vz,0);
 const roll=spawnParticle(config({axis:'up',angle:0,startSpeed:100}),{...pose,rotationZ3d:90},'3d',rng);near(roll.vx,-100);near(roll.vz,0);
 const v=[3,4,5],rot={rotation:37,rotationX3d:21,rotationZ3d:63};rotateParticleVector(rotateParticleVector(v,rot,'3d'),rot,'3d',true).forEach((x,i)=>near(x,v[i]));
});
test('local particle position, velocity and trail follow the rotated emitter',()=>{
 const p={x:10,y:0,z:0,vx:1,vy:0,vz:0,mode:'2d',trail:[{x:5,y:0,z:0}]};moveLocalParticle(p,{x:0,y:0,z:0,rotation:0},{x:20,y:10,z:0,rotation:90});
 near(p.x,20);near(p.y,20);near(p.vx,0);near(p.vy,1);near(p.trail[0].y,15);
});
test('new local particles are not translated twice',()=>{
 resetFxRuntime();try{const emitter={id:1,x:0,y:0,w:0,h:0,particleSystem:{...defaultParticleSystem(),simulationSpace:'local',rateOverTime:0,rateOverDistance:.1,burstCount:1,startSpeed:0,shape:'cone',radius:0}};
 tickFxRuntime([emitter],.05,'2d');emitter.x=100;tickFxRuntime([emitter],.05,'2d');assert.equal(fxRuntime.particles.length,11);for(const p of fxRuntime.particles)near(p.x,100);
 }finally{resetFxRuntime()}
});
test('custom curves, gradient, angular velocity and bounded noise',()=>{
 assert.deepEqual(parseParticleKeys('1:2;0:0;.5:1;.5:2;bad'),[{time:0,value:0},{time:.5,value:2},{time:1,value:2}]);
 assert.equal(sampleParticleKeys(parseParticleKeys('0:#ff0000;1:#0000ff',{color:true}),.5,'#fff'),'#800080');
 const p=spawnParticle(config({sizeKeys:'0:1;1:2',alphaKeys:'0:1;1:0',colorKeys:'0:#ff0000;1:#0000ff',startSize:8,startLifetime:2,startRotation:15,angularVelocity:45,noiseStrength:10,velocityLimit:20,trails:true,blendMode:'alpha',renderShape:'square'}),{x:0,y:0,z:100},'3d',()=>.5);
 p.age=1;updateParticleAppearance(p);assert.deepEqual([p.renderSize,p.renderAlpha,p.renderColor,p.blendMode,p.renderShape],[12,.5,'#800080','alpha','square']);near(p.renderRotation,Math.PI/3);applyParticleMotionModules(p,.1);assert.ok(Math.hypot(p.vx,p.vy,p.vz)<=20.00000001);
});

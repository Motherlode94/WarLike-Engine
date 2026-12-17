import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultParticleSystem,particleSystemSettings,particleSystemEmission,stopParticleSystem,emitParticles,particleCommand} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
const config=extra=>particleSystemSettings({...defaultParticleSystem(),rateOverTime:0,maxParticles:1600,...extra});
const clock=()=>({time:0,accumulator:0,cycle:-1,distance:0});
test('bursts across multiple short cycles are not dropped or repeated',()=>{
 const s=config({duration:.05,bursts:'0:2;.04:3'}),t=clock();
 assert.equal(particleSystemEmission(s,t,.1),12);
 assert.equal(particleSystemEmission(s,t,.025),0);
 assert.equal(particleSystemEmission(s,t,.025),5);
});
test('delay and final partial frame use active elapsed time only',()=>{
 const s=config({duration:.15,startDelay:.075,looping:false,rateOverTime:100,bursts:'0:2;.14:3'}),t=clock();
 assert.equal(particleSystemEmission(s,t,.1),4);
 assert.equal(particleSystemEmission(s,t,.1),10);
 assert.equal(particleSystemEmission(s,t,.1),6);
 assert.equal(particleSystemEmission(s,t,.1),0);
});
test('timed bursts remain stable over variable steps',()=>{
 const s=config({duration:.1,bursts:'0:2;.09:3'}),t=clock();
 assert.equal(particleSystemEmission(s,t,.095),5);
 assert.equal(particleSystemEmission(s,t,.015),2);
 assert.equal(particleSystemEmission(s,t,.08),3);
 assert.equal(particleSystemEmission(s,t,.01),2);
});
test('runtime reset clears pending commands and reinitializes the same object timeline',()=>{
 const o={id:1,x:0,y:0,w:16,h:16,particleSystem:{...defaultParticleSystem(),burstCount:3,rateOverTime:0}};
 resetFxRuntime();tickFxRuntime([o],.05,'2d');assert.equal(fxRuntime.particles.length,3);
 stopParticleSystem(o);emitParticles(o,7);assert.ok(particleCommand(o));
 resetFxRuntime();assert.equal(particleCommand(o),null);
 tickFxRuntime([o],.05,'2d');assert.equal(fxRuntime.particles.length,3);
 resetFxRuntime();
});

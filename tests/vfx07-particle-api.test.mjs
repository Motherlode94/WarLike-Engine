import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultParticleSystem,callParticleSystem} from '../js/core/particle-system.js';
import {fxRuntime,resetFxRuntime,tickFxRuntime} from '../js/core/fx-runtime.js';
test('particle commands pause/resume, clear, stop, manual emit and expose runtime state',()=>{
 resetFxRuntime();try{const o={id:1,x:0,y:0,w:0,h:0,particleSystem:{...defaultParticleSystem(),rateOverTime:0,burstCount:2,startLifetime:2,startSpeed:10,playOnAwake:false}},authored=JSON.stringify(o),tick=()=>tickFxRuntime([o],.05,'2d'),call=(method,args=[])=>callParticleSystem(o,method,args);
 assert.equal(call('IsStopped'),true);call('Play');tick();assert.equal(call('GetParticleCount'),2);call('Pause');const before=JSON.stringify(fxRuntime.particles);tick();assert.equal(JSON.stringify(fxRuntime.particles),before);assert.equal(call('IsPaused'),true);call('Play');tick();assert.equal(call('GetParticleCount'),2);assert.equal(call('IsPlaying'),true);call('Clear');assert.equal(call('GetParticleCount'),0);tick();assert.equal(fxRuntime.particles.length,0);call('Stop');call('Emit',[3]);tick();assert.equal(call('GetParticleCount'),3);assert.equal(call('IsStopped'),true);assert.equal(JSON.stringify(o),authored);
 assert.throws(()=>call('Emit',[1601]));assert.throws(()=>call('Pause',[1]));assert.throws(()=>callParticleSystem({},'Play'));
 }finally{resetFxRuntime()}
});

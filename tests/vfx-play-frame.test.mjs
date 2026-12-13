import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {workspace} from '../js/core/workspaces.js';
import {gameProject,restoreGameProject} from '../js/core/game-project.js';
import {resetGameSession,setGamePhase} from '../js/core/game-session.js';
import {defaultParticleSystem} from '../js/core/particle-system.js';
import {fxRuntime,emitFx} from '../js/core/fx-runtime.js';
import {gameTime} from '../js/core/game-time.js';
import {startRuntimeSession,stopRuntimeSession,runRuntimeFrame} from '../js/core/runtime-session.js';
globalThis.document??={dispatchEvent(){}};
test('shared Play frame advances particle systems and one-shot effects once in both modes, pauses and resets',()=>{
 const oldMode=workspace.mode,oldEntities=state.entities,oldProject=structuredClone(gameProject),oldPlaying=state.playing;
 try{for(const mode of ['2d','3d']){
  restoreGameProject({runtimeBackend:'web'});workspace.mode=mode;resetGameSession();
  state.entities=[{id:1,x:0,y:0,w:64,h:64,depth3d:64,particleSystem:{...defaultParticleSystem(),rateOverTime:30,burstCount:0,startLifetime:2,startSpeed:0}}];state.playing=true;startRuntimeSession();
  setGamePhase('playing');
  emitFx('energy',{x:0,y:0,z:0},{mode,count:1,lifetime:1});
  const p=fxRuntime.particles[0];
  runRuntimeFrame(.1);assert.ok(Math.abs(fxRuntime.clock-.1)<1e-8);assert.ok(Math.abs(p.age-.1)<1e-8);
  assert.equal(fxRuntime.particles.filter(p=>p.ownerId===1).length,3);
  setGamePhase('paused');runRuntimeFrame(.1);assert.equal(p.age,.1);
  setGamePhase('playing');gameTime.scale=0;runRuntimeFrame(.1);assert.equal(p.age,.1);
  gameTime.scale=1;runRuntimeFrame(.1);assert.ok(Math.abs(p.age-.2)<1e-8);
  stopRuntimeSession();assert.equal(fxRuntime.particles.length,0);assert.equal(fxRuntime.clock,0);
 }}finally{stopRuntimeSession();state.entities=oldEntities;state.playing=oldPlaying;workspace.mode=oldMode;restoreGameProject(oldProject);resetGameSession()}
});

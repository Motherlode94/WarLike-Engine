import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {restoreGameProject} from '../js/core/game-project.js';
import {resetGameSession} from '../js/core/game-session.js';
import {sequenceRuntime} from '../js/core/logic-sequences.js';
import {webScriptRuntime} from '../js/core/web-script-runtime.js';
import {startRuntimeSession,stopRuntimeSession,runRuntimeFrame,runtimeSession} from '../js/core/runtime-session.js';
globalThis.document??={dispatchEvent(){}};
globalThis.CustomEvent??=class extends Event{constructor(type,options){super(type);this.detail=options?.detail}};
test('accepted frames preserve a later tap for the next Worker frame and keep LateUpdate input immutable',async()=>{
 stopRuntimeSession();restoreGameProject({runtimeBackend:'web'});resetGameSession();sequenceRuntime.globals={};
 state.entities=[{id:10,type:'player',x:0,y:0,w:24,h:64,warScripts:[{scriptId:'input-observer',name:'Input.wls',source:'Update(){ if(Input.GetKeyDown("f")){Set("f",Get("f")+1);} if(Input.GetKeyDown("v")){Set("v",Get("v")+1);} } LateUpdate(){ if(Input.GetKeyDown("f")){Set("lateF",Get("lateF")+1);} }'}]}];state.playing=true;state.keys.clear();state.keyPresses.clear();startRuntimeSession();runRuntimeFrame(.02,{canRun:()=>true});
 let release;const samples=[];
 webScriptRuntime.sandbox={active:true,entries:[],stop(){},phase(type,dt,ctx){this.ctx=ctx;this.dt=dt;if(type==='late')return Promise.resolve({dt});samples.push([...ctx.pressedKeys]);return new Promise(resolve=>release=()=>resolve({dt}))}};
 try{
  const liveKeys=state.keys,livePresses=state.keyPresses;liveKeys.add('f');livePresses.add('f');
  runRuntimeFrame(.05,{canRun:()=>true,update(){assert.deepEqual([...state.keyPresses],['f']);state.keyPresses.clear();state.entities=state.entities.filter(()=>true)}});
  liveKeys.delete('f');livePresses.add('v');release();await runtimeSession.completion;
  assert.equal(state.keys,liveKeys);assert.equal(state.keyPresses,livePresses);assert.deepEqual([...livePresses],['v']);assert.equal(sequenceRuntime.globals.f,1);assert.equal(sequenceRuntime.globals.v,undefined);assert.equal(sequenceRuntime.globals.lateF,1);
  runRuntimeFrame(.05,{canRun:()=>true,update(){assert.deepEqual([...state.keyPresses],['v']);state.keyPresses.clear()}});release();await runtimeSession.completion;
  assert.deepEqual(samples,[['f'],['v']]);assert.equal(sequenceRuntime.globals.v,1);assert.equal(livePresses.size,0);
 }finally{stopRuntimeSession();state.playing=false;state.keys.clear();state.keyPresses.clear()}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {stepAnimator,resetAnimators} from '../js/core/animator-graph.js';
import * as api from '../js/core/animator-api.js';
const state=(id,duration=1)=>({id,name:id,clip:id,duration,loop:true});
const layer=(name)=>({name,clip:'idle',weight:1,stateMachine:{entry:'idle',states:[state('idle'),state('aim',2),state('only-'+name)],transitions:[]}});
const graph=()=>({entry:'walk',states:[state('walk'),state('aim')],transitions:[],layers:[layer('Upper'),layer('Hands'),{name:'Clip',clip:'wave',weight:1}]});
const actor=()=>({animatorGraph:graph()});
test('explicit layer Play uses the target graph and time, not a duplicate base state',()=>{
 resetAnimators();const o=actor();stepAnimator(o,.1);
 api.callAnimator(o,'Play',['aim',1,.5]);const f=stepAnimator(o,.01);
 assert.equal(f.stateId,'walk');assert.equal(f.layers[0].frame.stateId,'aim');assert.ok(Math.abs(f.layers[0].frame.stateTime-1.01)<1e-8);assert.equal(f.layers[1].frame.stateId,'idle');
});
test('fixed time crossfade by hash reports transition only on the chosen layer',()=>{
 resetAnimators();const o=actor();stepAnimator(o,.1);
 api.callAnimator(o,'CrossFadeInFixedTime',[api.stringToHash('Hands.aim'),.5,2,.4]);stepAnimator(o,.1);
 assert.equal(api.animatorStateInfoUnity(o,'current',2).stateId,'idle');assert.equal(api.animatorStateInfoUnity(o,'next',2).stateId,'aim');assert.equal(api.animatorTransitionInfoUnity(o,2).duration,.5);assert.equal(api.animatorTransitionInfoUnity(o,0).duration,0);assert.equal(api.animatorStateInfoUnity(o,'current',1).stateId,'idle');
});
test('automatic layer resolution, legacy base overload and invalid targets',()=>{
 resetAnimators();const o=actor();api.callAnimator(o,'Play',['only-Upper',-1,0]);let f=stepAnimator(o,.1);assert.equal(f.layers[0].frame.stateId,'only-Upper');assert.equal(f.stateId,'walk');
 api.callAnimator(o,'Play',['aim',.5]);f=stepAnimator(o,.1);assert.equal(f.stateId,'aim');assert.equal(f.layers[0].frame.stateId,'only-Upper');
 assert.equal(api.playAnimator(o,'aim',{layer:3}),false);assert.equal(api.playAnimator(o,'aim',{layer:8}),false);assert.throws(()=>api.callAnimator(o,'Play',['only-Hands',1,0]));
});
test('pending layer commands are instance-local and discarded by controller replacement',()=>{
 resetAnimators();const a=actor(),b={animatorGraph:a.animatorGraph};api.playAnimator(a,'aim',{layer:1});assert.equal(stepAnimator(b,.1).layers[0].frame.stateId,'idle');assert.equal(stepAnimator(a,.1).layers[0].frame.stateId,'aim');
 api.playAnimator(a,'only-Hands',{layer:2});api.rebindAnimator(a);const f=stepAnimator(a,.1);assert.equal(f.layers[0].frame.stateId,'idle');assert.equal(f.layers[1].frame.stateId,'idle');
});
test('disabled layer keeps pending command until enabled, no duplicate enter after first sample',()=>{
 resetAnimators();const o=actor(),events=[];o.animatorGraph.layers[0].enabled=false;api.playAnimator(o,'aim',{layer:1});assert.equal(stepAnimator(o,.1).layers[0].frame,null);o.animatorGraph.layers[0].enabled=true;const opts={onEvent:e=>events.push(e.value)};stepAnimator(o,.1,opts);stepAnimator(o,.1,opts);assert.equal(o._animatorFrame.layers[0].frame.stateId,'aim');assert.equal(events.filter(e=>e==='animation:layer:1:aim:enter').length,1);
});

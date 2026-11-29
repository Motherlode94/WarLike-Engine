// Unity Animation State properties (manual: class-State) and Animator script API.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultAnimatorGraph,inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,getAnimatorParameter,animatorStateInfo,animatorIsName,setAnimatorSpeed,crossFadeAnimator} from '../js/core/animator-graph.js';
import {warScriptCalls} from '../script-editor/warscript.js';

const graph=(state={})=>({enabled:true,entry:'spin',states:[{id:'spin',name:'Spin',clip:'spin',loop:true,speed:1,duration:2,...state},{id:'rest',name:'Rest',clip:'idle',loop:true,speed:1,duration:1}],transitions:[],layers:[],parameters:[{name:'rate',type:'float',default:1},{name:'scrub',type:'float',default:0},{name:'open',type:'bool',default:false},{name:'count',type:'int',default:3}]});
const actor=g=>({id:1,x:0,y:0,elevation3d:0,animatorGraph:g});
const run=(o,frames,dt=.05)=>{let f;for(let i=0;i<frames;i++)f=stepAnimator(o,dt,{mode:'3d'});return f};

test('existing graphs behave exactly as before (no new field required)',()=>{
 resetAnimators();const g=defaultAnimatorGraph();assert.deepEqual(inspectAnimatorGraph(g),[]);
 const o=actor(graph());const f=run(o,10);
 assert.ok(Math.abs(f.time-.5)<1e-9);assert.ok(Math.abs(f.normalizedTime-.25)<1e-9);assert.equal(f.speed,1);
});

test('Speed · Parameter multiplies the state speed',()=>{
 resetAnimators();const o=actor(graph({speedParameter:'rate'}));
 setAnimatorParameter(o,'rate',2);assert.ok(Math.abs(run(o,10).time-1)<1e-9,'twice as fast');
 setAnimatorParameter(o,'rate',0);const frozen=run(o,10).time;assert.ok(Math.abs(frozen-1)<1e-9,'a multiplier of 0 pauses the state');
});

test('Motion Time · Parameter drives the pose; Cycle Offset shifts state time only',()=>{
 resetAnimators();const o=actor(graph({timeParameter:'scrub',cycleOffset:.5}));
 setAnimatorParameter(o,'scrub',.25);let f=run(o,7);
 assert.ok(Math.abs(f.time-.5)<1e-9,'25 % of a 2 s state');assert.ok(Math.abs(f.normalizedTime-.25)<1e-9);assert.equal(f.delta,0,'no playback delta while scrubbed');
 setAnimatorParameter(o,'scrub',5);assert.ok(Math.abs(run(o,1).normalizedTime-1)<1e-9,'clamped to the end');
 resetAnimators();const shifted=actor(graph({cycleOffset:.5}));f=run(shifted,10);
 assert.ok(Math.abs(f.time-1.5)<1e-9,'0.5 s played + half a cycle');assert.ok(Math.abs(f.stateTime-.5)<1e-9,'state clock untouched');
 resetAnimators();const byParameter=actor(graph({cycleOffsetParameter:'scrub'}));setAnimatorParameter(byParameter,'scrub',.25);
 assert.ok(Math.abs(run(byParameter,10).time-1)<1e-9);
});

test('Animator.speed scales the controller and 0 freezes it',()=>{
 resetAnimators();const o=actor(graph());assert.equal(setAnimatorSpeed(o,2),true);
 assert.ok(Math.abs(run(o,10).time-1)<1e-9);
 setAnimatorSpeed(o,0);assert.ok(Math.abs(run(o,10).time-1)<1e-9);
 assert.equal(setAnimatorSpeed(o,-1),false);assert.equal(setAnimatorSpeed(o,11),false);assert.equal(o.animatorGraph.speed,0);
});

test('script API: parameters, state info, IsName, CrossFade',()=>{
 resetAnimators();const o=actor(graph());
 assert.equal(animatorStateInfo(o),null,'no frame yet');
 assert.equal(getAnimatorParameter(o,'count'),3,'declared default');assert.equal(getAnimatorParameter(o,'open'),false);
 setAnimatorParameter(o,'open',true);assert.equal(getAnimatorParameter(o,'open'),true);
 run(o,2);assert.equal(animatorIsName(o,'Spin'),true);assert.equal(animatorIsName(o,'spin'),true);assert.equal(animatorIsName(o,'Rest'),false);
 assert.equal(crossFadeAnimator(o,'Missing'),false);assert.equal(crossFadeAnimator(o,'Rest',.5),true);
 const during=run(o,2);assert.equal(during.stateId,'rest');assert.equal(animatorStateInfo(o).inTransition,true,'blending for 0.5 s');
 const after=run(o,12);assert.equal(animatorStateInfo(o).inTransition,false);assert.ok(after.blend>=1);
 assert.equal(getAnimatorParameter(o,'__proto__'),undefined);
});

test('invalid new fields are reported, never silently dropped',()=>{
 assert.ok(inspectAnimatorGraph(graph({cycleOffset:2})).length);assert.ok(inspectAnimatorGraph(graph({speedParameter:'bad name!'})).length);
 assert.ok(inspectAnimatorGraph({...graph(),speed:99}).length);
 assert.deepEqual(inspectAnimatorGraph(graph({speedParameter:'rate',timeParameter:'scrub',cycleOffset:.3,cycleOffsetParameter:'scrub'})),[]);
 for(const call of ['Animator.CrossFade','Animator.GetFloat','Animator.GetBool','Animator.GetInteger','Animator.IsName','Animator.GetNormalizedTime','Animator.IsInTransition','Animator.SetSpeed','Animator.GetSpeed'])assert.ok(warScriptCalls.includes(call),call);
});

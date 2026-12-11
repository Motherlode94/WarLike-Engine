// Unity Animator API (animator-api.js) on the WarLike state machine — 2D, 2.5D and 3D alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import {stepAnimator,resetAnimators,getAnimatorParameter} from '../js/core/animator-graph.js';
import * as api from '../js/core/animator-api.js';
import {stepEntityAnimations} from '../js/core/animation-runtime.js';

const graph=()=>({enabled:true,entry:'idle',parameters:[{name:'speed',type:'float',default:0},{name:'jump',type:'trigger',default:false}],
 states:[{id:'idle',name:'Idle',clip:'idle',loop:true,speed:1,duration:1,tag:'Ground'},{id:'run',name:'Run',clip:'run',loop:true,speed:1,duration:2},{id:'attack',name:'Attack',clip:'attack',loop:false,speed:1,duration:.5}],
 transitions:[{from:'idle',to:'run',conditions:[{parameter:'speed',operator:'>',value:.5}],blend:.2}],
 layers:[{name:'UpperBody',clip:'wave',weight:.5}]});
const actor=(mode='3d')=>({id:1,x:0,y:0,elevation3d:0,mode,animatorGraph:graph()});
const run=(o,frames,dt=.05)=>{for(let i=0;i<frames;i++)stepAnimator(o,dt,{mode:'3d'})};

test('StringToHash is stable, signed 32-bit, and states answer to name, full path and hash',()=>{
 assert.equal(api.stringToHash('Idle'),api.stringToHash('Idle'));
 assert.notEqual(api.stringToHash('Idle'),api.stringToHash('Run'));
 const h=api.stringToHash('Idle');assert.ok(Number.isInteger(h)&&h>=0&&h<1e8,'fits the script data bound: '+h);
 const o=actor();resetAnimators();
 assert.equal(api.animatorStateFor(o,'Base Layer.Run').id,'run');
 assert.equal(api.animatorStateFor(o,api.stringToHash('Run')).id,'run');
 assert.equal(api.animatorStateFor(o,api.stringToHash('Base Layer.Run')).id,'run');
 assert.ok(api.animatorHasState(o,0,api.stringToHash('Attack')));
 assert.ok(!api.animatorHasState(o,0,api.stringToHash('Fly')));
});

test('Play with a normalized time, PlayInFixedTime in seconds, and Play by hash',()=>{
 for(const mode of ['2d','2.5d','3d']){
  resetAnimators();const o=actor(mode);run(o,1);
  assert.ok(api.playAnimator(o,'Run',{time:.5}));run(o,1,.001);
  assert.equal(o._animatorFrame.stateId,'run');assert.ok(Math.abs(o._animatorFrame.normalizedTime-.5)<.01,mode);
  assert.ok(api.playAnimator(o,'Run',{time:.5,fixed:true}));run(o,1,.001);
  assert.ok(Math.abs(o._animatorFrame.normalizedTime-.25)<.01,'0.5 s of a 2 s clip');
  assert.ok(api.playAnimator(o,api.stringToHash('Attack')));run(o,1,.001);
  assert.equal(o._animatorFrame.stateId,'attack');
  assert.equal(api.playAnimator(o,'Run',{layer:2}),false,'only the state machine layer plays states');
 }
});

test('during a cross-fade, current is the source, next the destination, and the transition reports its progress',()=>{
 resetAnimators();const o=actor();run(o,4);
 assert.deepEqual(api.animatorStateInfoUnity(o,'next').stateId,'','no next state outside a transition');
 assert.equal(api.animatorTransitionInfoUnity(o).duration,0);
 assert.ok(api.crossFadeAnimatorUnity(o,'Run',.5,{fixed:true}));run(o,2);
 const current=api.animatorStateInfoUnity(o,'current'),next=api.animatorStateInfoUnity(o,'next');
 assert.equal(current.stateId,'idle');assert.equal(next.stateId,'run');
 assert.ok(api.stateInfoIsName(current,'Idle')&&api.stateInfoIsName(current,'Base Layer.Idle'));
 assert.ok(api.stateInfoIsTag(current,'Ground'));
 assert.equal(current.shortNameHash,api.stringToHash('Idle'));assert.equal(next.fullPathHash,api.stringToHash('Base Layer.Run'));
 const t=api.animatorTransitionInfoUnity(o);assert.ok(t.normalizedTime>0&&t.normalizedTime<1);
 run(o,20);assert.equal(api.animatorStateInfoUnity(o,'current').stateId,'run');assert.equal(api.animatorStateInfoUnity(o,'next').stateId,'');
});

test('CrossFade takes a duration normalized to the current state, CrossFadeInFixedTime takes seconds',()=>{
 resetAnimators();const o=actor();run(o,2);
 api.crossFadeAnimatorUnity(o,'Run',.5);// half of Idle (1 s) = 0.5 s
 assert.equal(o._animatorForced.fade,.5);
 api.crossFadeAnimatorUnity(o,'Run',.5,{fixed:true,offset:1});
 assert.equal(o._animatorForced.fade,.5);assert.equal(o._animatorForced.offset,.5,'1 s into a 2 s clip');
});

test('SetFloat with damping eases towards the value; parameters by hash',()=>{
 resetAnimators();const o=actor();run(o,1);
 for(let i=0;i<3;i++)api.setAnimatorFloat(o,'speed',1,.3,.05);
 const v=api.getAnimatorValue(o,'speed');assert.ok(v>0&&v<1,'damped '+v);
 for(let i=0;i<200;i++)api.setAnimatorFloat(o,'speed',1,.3,.05);
 assert.ok(Math.abs(api.getAnimatorValue(o,'speed')-1)<1e-3);
 assert.ok(api.setAnimatorFloat(o,api.stringToHash('speed'),0));assert.equal(api.getAnimatorValue(o,'speed'),0);
 assert.ok(api.setAnimatorTriggerBy(o,api.stringToHash('jump')));
});

test('layers: count, names, indices and weights (the base layer always weighs 1)',()=>{
 const o=actor();
 assert.equal(api.animatorLayerCount(o),2);
 assert.equal(api.animatorLayerName(o,0),'Base Layer');assert.equal(api.animatorLayerName(o,1),'UpperBody');
 assert.equal(api.animatorLayerIndex(o,'UpperBody'),1);assert.equal(api.animatorLayerIndex(o,'Legs'),-1);
 assert.equal(api.getAnimatorLayerWeight(o,0),1);assert.equal(api.getAnimatorLayerWeight(o,1),.5);
 assert.ok(api.setAnimatorLayerWeight(o,1,2));assert.equal(api.getAnimatorLayerWeight(o,1),1);
 assert.equal(api.setAnimatorLayerWeight(o,4,.3),false);
});

test('Rebind restarts the state machine from its entry state with default parameters',()=>{
 resetAnimators();const o=actor();run(o,1);api.setAnimatorFloat(o,'speed',1);run(o,20);
 assert.equal(o._animatorFrame.stateId,'run');
 assert.ok(api.rebindAnimator(o));run(o,1);
 assert.equal(o._animatorFrame.stateId,'idle');assert.equal(api.getAnimatorValue(o,'speed'),0);
});

test('a state change sends one exit and one enter signal, in the engine naming (no duplicates)',()=>{
 resetAnimators();const o=actor(),events=[];
 const step=()=>stepEntityAnimations([o],.05,{onEvent:e=>{if(e.type==='signal'&&/^animation:[^:]+:(enter|exit)$/.test(e.value))events.push(e.value)}});
 step();step();events.length=0;// the first state's own enter belongs to the graph start (AN.02)
 api.playAnimator(o,'Attack');step();step();
 assert.deepEqual(events,['animation:idle:exit','animation:attack:enter']);
 for(let i=0;i<20;i++)step();events.length=0;
 api.playAnimator(o,'Run');for(let i=0;i<10;i++)step();
 assert.deepEqual(events,['animation:attack:exit','animation:run:enter'],'one exit and one enter per change');
});

test('transition info reports the real duration, AnyState and the transition name',()=>{
 resetAnimators();const o=actor();
 o.animatorGraph.transitions.push({from:'*',to:'attack',name:'Hit',conditions:[{parameter:'jump',operator:'trigger'}],blend:.4});
 run(o,2);api.setAnimatorTriggerBy(o,'jump');run(o,2);
 const t=api.animatorTransitionInfoUnity(o);
 assert.equal(t.duration,.4);assert.equal(t.anyState,true);assert.equal(t.userNameHash,api.stringToHash('Hit'));
 run(o,20);assert.equal(api.animatorTransitionInfoUnity(o).duration,0,'no transition: empty info');
 resetAnimators();const w=actor();run(w,2);api.setAnimatorFloat(w,'speed',1);run(w,2);
 const walk=api.animatorTransitionInfoUnity(w);assert.equal(walk.duration,.2);assert.equal(walk.anyState,false);
});

test('sub-machines (AN.02): full paths, path hashes and two states with the same name',()=>{
 resetAnimators();
 const o={id:9,x:0,y:0,elevation3d:0,animatorGraph:{enabled:true,entry:'@locomotion',parameters:[{name:'speed',type:'float',default:0}],
  machines:[{id:'locomotion',name:'Locomotion',entry:'@ground'},{id:'ground',name:'Ground',parentId:'locomotion',entry:'idle'},{id:'air',name:'Air',parentId:'locomotion',entry:'fall'}],
  states:[{id:'idle',name:'Idle',clip:'idle',duration:1,machineId:'ground'},{id:'run',name:'Run',clip:'run',duration:1,machineId:'ground'},
   {id:'fall',name:'Fall',clip:'fall',duration:1,machineId:'air'},{id:'airRun',name:'Run',clip:'airrun',duration:1,machineId:'air'}],transitions:[]}};
 run(o,1);
 assert.equal(api.animatorStatePath(o.animatorGraph,o.animatorGraph.states[1]),'Base Layer.Locomotion.Ground.Run');
 assert.equal(api.animatorStateFor(o,'Base Layer.Locomotion.Air.Run').id,'airRun','the path picks the right « Run »');
 assert.equal(api.animatorStateFor(o,api.stringToHash('Base Layer.Locomotion.Ground.Run')).id,'run');
 assert.equal(api.animatorStateFor(o,'Base Layer.locomotion.air.airRun').id,'airRun','paths by ids work too');
 assert.ok(api.animatorHasState(o,0,api.stringToHash('Base Layer.Locomotion.Air.Fall')));
 const info=api.animatorStateInfoUnity(o);
 assert.equal(info.fullPath,'Base Layer.Locomotion.Ground.Idle');
 assert.equal(info.fullPathHash,api.stringToHash('Base Layer.Locomotion.Ground.Idle'));
 assert.ok(api.stateInfoIsName(info,'Base Layer.Locomotion.Ground.Idle')&&api.stateInfoIsName(info,'Idle'));
 assert.ok(!api.stateInfoIsName(info,'Base Layer.Idle'),'a nested state is not at the root');
 assert.ok(api.playAnimator(o,'Base Layer.Locomotion.Air.Run'));run(o,1,.001);
 assert.equal(o._animatorFrame.stateId,'airRun');
});

test('layers before AN.03 report their clip; a layer carrying its own machine is read like the base layer',()=>{
 resetAnimators();const o=actor();run(o,2);
 const clipLayer=api.animatorStateInfoUnity(o,'current',1);
 assert.equal(clipLayer.name,'wave');assert.equal(clipLayer.fullPath,'UpperBody.wave');
 assert.equal(api.animatorLayerMachine(o,1).graph,null,'no machine on this layer yet');
 // Shape AN.03 will produce: a machine on the layer and its frame next to the layer's sample.
 o.animatorGraph.layers[0]={name:'UpperBody',weight:1,states:[{id:'aim',name:'Aim',clip:'aim',duration:1}],transitions:[]};
 o._animatorFrame.layers=[{frame:{stateId:'aim',stateTime:.5,speed:1,inTransition:false,previous:null}}];
 const layered=api.animatorStateInfoUnity(o,'current',1);
 assert.equal(layered.fullPath,'UpperBody.Aim');assert.equal(layered.normalizedTime,.5);
 assert.equal(api.animatorStateFor(o,'UpperBody.Aim',1).id,'aim');
 assert.ok(api.animatorHasState(o,1,api.stringToHash('UpperBody.Aim')));
});

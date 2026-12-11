import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAnimatorGraph,stepAnimator,animatorPoseOptions,animatorPosePhase,resetAnimators} from '../js/core/animator-graph.js';
import {sampleRigPose} from '../js/core/gltf-animation.js';
const state=(id,duration,loop=true)=>({id,name:id,clip:id,duration,loop});
const controller=()=>({entry:'walk',states:[state('walk',2)],parameters:[{name:'aim',type:'bool',default:false}],transitions:[],layers:[{name:'Upper',clip:'wave',weight:1,syncPhase:true,bones:['arm'],stateMachine:{entry:'wave',states:[state('wave',1),state('aim',3)],transitions:[{from:'wave',to:'aim',conditions:[{parameter:'aim',operator:'==',value:true}],blend:.4}]}}]});
const rig={nodes:['leg','arm'].map(name=>({name,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]})),parents:[-1,-1],skins:[]};
const clip=(name,node,duration)=>({name,duration,channels:[{node,path:'translation',times:[0,duration],values:[0,0,0,10,0,0],components:3,interpolation:'LINEAR'}]});
const clips=[clip('walk',0,2),clip('wave',1,4),clip('aim',1,6)];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
test('independent layer pose follows base phase at the real GLB clip duration, without changing its local state clock',()=>{
 resetAnimators();const graph=controller(),o={animatorGraph:JSON.parse(JSON.stringify(graph))};assert.deepEqual(inspectAnimatorGraph(o.animatorGraph),[]);
 const frame=stepAnimator(o,.1),local=frame.layers[0].frame;
 near(local.stateTime,.1);near(frame.normalizedTime,.05);
 const opts=animatorPoseOptions(frame,clips);near(opts.layers[0].samples[0].time,.2);
 const pose=sampleRigPose(rig,null,0,opts);near(pose.nodes[0].translation[0],.5);near(pose.nodes[1].translation[0],.5);
 near(local.time,.1);near(local.normalizedTime,.1);
 o.animatorGraph.layers[0].syncPhase=false;
 const next=stepAnimator(o,.1),unsynced=animatorPoseOptions(next,clips);near(next.layers[0].frame.stateTime,.2);near(unsynced.layers[0].samples[0].time,.2);
});
test('crossfade aligns both sets of samples but retains independent transition progress',()=>{
 resetAnimators();const o={animatorGraph:controller()};stepAnimator(o,.1);o.animatorParameters={aim:true};
 const frame=stepAnimator(o,.1),layer=frame.layers[0].frame,opts=animatorPoseOptions(frame,clips).layers[0];
 assert.equal(layer.stateId,'aim');near(layer.blend,.25);near(opts.blend,.25);near(opts.samples[0].time,.6);near(opts.previous.samples[0].time,.4);
 near(layer.stateTime,.1);near(layer.previous.time,.2);
});
test('phase wraps only a looping base and holds the exact endpoint of a non-looping base',()=>{
 near(animatorPosePhase({normalizedTime:1.25,loop:true}),.25);near(animatorPosePhase({normalizedTime:1,loop:true}),0);near(animatorPosePhase({normalizedTime:1.25,loop:false}),1);
 resetAnimators();const g=controller();g.states[0].loop=false;g.states[0].duration=.1;
 const o={animatorGraph:g};const frame=stepAnimator(o,.1),opts=animatorPoseOptions(frame,clips);
 near(opts.layers[0].samples[0].time,4);assert.equal(opts.layers[0].samples[0].loop,false);
 near(sampleRigPose(rig,null,0,opts).nodes[1].translation[0],10);
});
test('legacy clip synchronization retains speed and offset; disabled machine remains excluded',()=>{
 resetAnimators();const g=controller();g.layers.push({clip:'wave',weight:.5,syncPhase:true,speed:2,offset:.25});g.layers[0].enabled=false;
 const f=stepAnimator({animatorGraph:g},.1);const opts=animatorPoseOptions(f,clips);
 assert.equal(opts.layers.length,1);near(opts.layers[0].time,1.4);
});
test('visual synchronization does not consume, skip or duplicate local animation events',()=>{
 resetAnimators();const g=controller();g.layers[0].stateMachine.states[0].events=[{time:.2,type:'signal',value:'wave-event'}];const o={animatorGraph:g},events=[];
 for(let i=0;i<4;i++)stepAnimator(o,.1,{onEvent:e=>events.push(e.value)});
 assert.equal(events.filter(e=>e==='wave-event').length,1);near(o._animatorFrame.layers[0].frame.stateTime,.4);
});

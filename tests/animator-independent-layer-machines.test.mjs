import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAnimatorGraph,stepAnimator,animatorPoseOptions} from '../js/core/animator-graph.js';
import {animatorLayerMachine} from '../js/core/animator-api.js';
const state=(id,clip=id)=>({id,name:id,clip,duration:1});
const graph=()=>({entry:'walk',states:[state('walk')],transitions:[],parameters:[{name:'aim',type:'bool',default:false},{name:'fire',type:'trigger',default:false}],layers:[{name:'Upper',clip:'idle',weight:1,stateMachine:{entry:'idle',states:[state('idle'),state('aim')],transitions:[{from:'idle',to:'aim',conditions:[{parameter:'aim',operator:'==',value:true}],blend:.2}]}}]});
test('layer has its own state and transition, base is unchanged',()=>{
 const g=graph(),o={animatorGraph:g};assert.deepEqual(inspectAnimatorGraph(g),[]);
 let f=stepAnimator(o,.1);assert.equal(f.stateId,'walk');assert.equal(f.layers[0].frame.stateId,'idle');
 o.animatorParameters={aim:true};f=stepAnimator(o,.1);assert.equal(f.stateId,'walk');assert.equal(f.layers[0].frame.stateId,'aim');assert.equal(f.layers[0].frame.blend,.5);
 assert.equal(animatorLayerMachine(o,1).frame.stateId,'aim');
 const clips=['walk','idle','aim'].map(name=>({name,duration:1,channels:[]})),pose=animatorPoseOptions(f,clips);assert.equal(pose.layers[0].samples[0].clip.name,'aim');assert.equal(pose.layers[0].previous.samples[0].clip.name,'idle');
});
test('layer clocks and instances are isolated; replacing controller resets layers',()=>{
 const g=graph(),a={animatorGraph:g,animatorParameters:{aim:true}},b={animatorGraph:g};
 stepAnimator(a,.1);stepAnimator(a,.1);assert.equal(stepAnimator(b,.1).layers[0].frame.stateId,'idle');
 assert.equal(a._animatorFrame.layers[0].frame.stateId,'aim');
 a.animatorParameters.aim=false;a.animatorGraph={...g};assert.equal(stepAnimator(a,.1).layers[0].frame.stateId,'idle');
});
test('legacy overlay does not acquire a machine, invalid nested layer fails validation',()=>{
 const g=graph();delete g.layers[0].stateMachine;assert.deepEqual(inspectAnimatorGraph(g),[]);
 assert.equal(stepAnimator({animatorGraph:g},.1).layers[0].frame,undefined);
 const bad=graph();bad.layers[0].stateMachine.layers=[{clip:'idle',weight:1}];assert.ok(inspectAnimatorGraph(bad).length);
});
test('shared Trigger is visible to both layers and consumed on the owner',()=>{
 const g=graph();g.layers[0].stateMachine.transitions[0].conditions=[{parameter:'fire',operator:'trigger'}];g.layers.push(structuredClone(g.layers[0]));const o={animatorGraph:g,animatorParameters:{fire:true}};
 const f=stepAnimator(o,.1);assert.equal(f.layers[0].frame.stateId,'aim');assert.equal(f.layers[1].frame.stateId,'aim');assert.equal(o.animatorParameters.fire,false);
});

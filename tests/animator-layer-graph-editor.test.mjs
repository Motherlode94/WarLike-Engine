import test from 'node:test';
import assert from 'node:assert/strict';
import {animatorLayerGraph,createAnimatorLayerMachine,animatorLayerName,uniqueAnimatorLayerName} from '../js/core/animator-advanced.js';
import {inspectAnimatorGraph,stepAnimator} from '../js/core/animator-graph.js';
const root=()=>({entry:'base',states:[{id:'base',name:'Base',clip:'walk',duration:1}],transitions:[],parameters:[{name:'aim',type:'bool',default:false}],layers:[]});
test('new layers start as independent empty machines with no fictitious clip',()=>{
 const g=root(),l={name:'Upper',clip:'',weight:1,stateMachine:createAnimatorLayerMachine()};g.layers.push(l);assert.deepEqual(inspectAnimatorGraph(g),[]);assert.equal(animatorLayerGraph(l),l.stateMachine);assert.equal(l.stateMachine.states[0].motionNone,true);assert.equal(l.stateMachine.states[0].clip,'');assert.equal(g.states.length,1);assert.equal(l.stateMachine.parameters,undefined);
});
test('conversion retains clip, loop and normalized offset without double layer speed',()=>{
 const g=root(),l={clip:'wave',weight:.5,speed:2,loop:false,offset:.25};g.layers.push(l);l.stateMachine=createAnimatorLayerMachine(l,2);assert.deepEqual(inspectAnimatorGraph(g),[]);assert.deepEqual([l.stateMachine.states[0].clip,l.stateMachine.states[0].duration,l.stateMachine.states[0].loop,l.stateMachine.states[0].cycleOffset,l.stateMachine.states[0].speed],['wave',2,false,.25,1]);assert.equal(l.speed,2);assert.throws(()=>createAnimatorLayerMachine(l));assert.equal(animatorLayerGraph({states:[],transitions:[]})?.states.length,0);
});
test('layer names are unique and Base Layer is reserved',()=>{const g=root();g.layers.push({name:'Upper'},{clip:'x'});assert.equal(animatorLayerName(g,-1),'Base Layer');assert.equal(animatorLayerName(g,1),'Layer 2');assert.equal(uniqueAnimatorLayerName(g,'upper'),false);assert.equal(uniqueAnimatorLayerName(g,'Upper',0),true);assert.equal(uniqueAnimatorLayerName(g,'Base Layer'),false);assert.equal(uniqueAnimatorLayerName(g,'Layer 2'),false);});
test('editing one graph cannot mutate another and survives serialized controller',()=>{
 const g=root(),a={clip:'idle',name:'Upper',weight:1},b={clip:'idle',name:'Hands',weight:1};a.stateMachine=createAnimatorLayerMachine(a);b.stateMachine=createAnimatorLayerMachine(b);g.layers.push(a,b);a.stateMachine.states.push({id:'aim',name:'Aim',clip:'aim',duration:1});a.stateMachine.transitions.push({from:'entry-state',to:'aim',conditions:[{parameter:'aim',operator:'==',value:true}],blend:0});const copy=JSON.parse(JSON.stringify(g));assert.deepEqual(inspectAnimatorGraph(copy),[]);const o={animatorGraph:copy,animatorParameters:{aim:true}};const f=stepAnimator(o,.1);assert.equal(f.stateId,'base');assert.equal(f.layers[0].frame.stateId,'aim');assert.equal(f.layers[1].frame.stateId,'entry-state');
});

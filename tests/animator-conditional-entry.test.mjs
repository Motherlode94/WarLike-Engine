import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAnimatorGraph,stepAnimator,setAnimatorParameter} from '../js/core/animator-graph.js';
import {resolveMachineState} from '../js/core/animator-advanced.js';
const eq=(parameter,value)=>({parameter,operator:'==',value});
const fixture=()=>({enabled:true,entry:'@outer',states:[
 {id:'idle',name:'Idle',clip:'idle',machineId:'outer'},
 {id:'walk',name:'Walk',clip:'walk',machineId:'inner'},
 {id:'run',name:'Run',clip:'run',machineId:'inner'},
 {id:'rest',name:'Rest',clip:'rest'}
],machines:[
 {id:'outer',entry:'idle',entryTransitions:[{to:'@inner',conditions:[eq('active',true)]}]},
 {id:'inner',parentId:'outer',entry:'walk',entryTransitions:[{to:'run',conditions:[eq('fast',true)]}]}
],transitions:[
 {from:'@outer',to:'rest',conditions:[eq('leave',true)],blend:0},
 {from:'rest',to:'@outer',conditions:[eq('leave',false)],blend:0}
],layers:[],parameters:['active','fast','leave'].map(name=>({name,type:'bool',default:false}))});
test('Entry chooses nested conditional leaf on initial activation, default remains stable',()=>{
 const g=fixture(),owner={animatorGraph:g,animatorParameters:{active:true,fast:true}},events=[];
 assert.deepEqual(inspectAnimatorGraph(g),[]);
 assert.equal(resolveMachineState(g,g.entry),'idle');
 assert.equal(stepAnimator(owner,.016,{onEvent:e=>events.push(e.value)}).stateId,'run');
 assert.ok(events.includes('animation:run:enter'));
 assert.ok(!events.includes('animation:idle:enter'));
 assert.equal(stepAnimator({animatorGraph:g},.016).stateId,'idle');
});
test('Entry is evaluated when entering the group, not continuously while inside',()=>{
 const owner={animatorGraph:fixture()};
 assert.equal(stepAnimator(owner,.016).stateId,'idle');
 setAnimatorParameter(owner,'active',true);
 assert.equal(stepAnimator(owner,.016).stateId,'idle');
 setAnimatorParameter(owner,'leave',true);
 assert.equal(stepAnimator(owner,.016).stateId,'rest');
 setAnimatorParameter(owner,'leave',false);
 assert.equal(stepAnimator(owner,.016).stateId,'walk');
});
test('Entry rule priority, conjunction and validation',()=>{
 const g=fixture();
 g.machines[0].entryTransitions.unshift({to:'idle',conditions:[eq('active',true),eq('fast',true)]});
 assert.equal(stepAnimator({animatorGraph:g,animatorParameters:{active:true,fast:true}},.016).stateId,'idle');
 assert.equal(stepAnimator({animatorGraph:g,animatorParameters:{active:true,fast:false}},.016).stateId,'walk');
 g.machines[0].entryTransitions[0].to='rest';
 assert.ok(inspectAnimatorGraph(g).some(s=>s.includes('Entry invalide')));
 g.machines[0].entryTransitions[0].to='idle';g.machines[0].entryTransitions[0].conditions=[{parameter:'active',operator:'trigger'}];
 assert.ok(inspectAnimatorGraph(g).some(s=>s.includes('Entry invalide')));
});
test('Old graph without Entry rules uses the unchanged default',()=>{
 const g=fixture();for(const m of g.machines)delete m.entryTransitions;
 assert.deepEqual(inspectAnimatorGraph(g),[]);
 assert.equal(stepAnimator({animatorGraph:g,animatorParameters:{active:true,fast:true}},.016).stateId,'idle');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAnimatorGraph,stepAnimator} from '../js/core/animator-graph.js';
import {machineExitTargets} from '../js/core/animator-advanced.js';
const eq=(parameter,value)=>({parameter,operator:'==',value});
const graph=()=>({enabled:true,entry:'@outer',states:[
 {id:'idle',clip:'idle',machineId:'inner',duration:1,loop:false},
 {id:'rest',clip:'idle',machineId:'outer'},
 {id:'walk',clip:'walk',machineId:'sibling'},
 {id:'root',clip:'idle'}
],machines:[{id:'outer',entry:'@inner'},{id:'inner',parentId:'outer',entry:'idle'},{id:'sibling',parentId:'outer',entry:'walk'}],transitions:[{from:'idle',to:'rest',exitMachineId:'inner',conditions:[eq('leave',true)],blend:0}],parameters:[{name:'leave',type:'bool',default:false}],layers:[]});
test('Exit targets only direct siblings in the parent and preserves real destination',()=>{
 const g=graph();assert.deepEqual(machineExitTargets(g,'inner').map(x=>x.value),['rest','@sibling']);assert.deepEqual(inspectAnimatorGraph(g),[]);
 const owner={animatorGraph:g,animatorParameters:{leave:true}},events=[];
 assert.equal(stepAnimator(owner,.016,{onEvent:e=>events.push(e.value)}).stateId,'rest');
 assert.ok(events.includes('animation:machine:inner:exit'));assert.ok(!events.includes('animation:machine:outer:exit'));
});
test('Exit can route into another machine and obeys exit time',()=>{
 const g=graph(),t=g.transitions[0];t.to='@sibling';t.hasExitTime=true;t.exitTime=.2;
 const owner={animatorGraph:g,animatorParameters:{leave:true}};
 assert.equal(stepAnimator(owner,.1).stateId,'idle');
 assert.equal(stepAnimator(owner,.1).stateId,'walk');
});
test('Exit rejects unrelated sources and internal or out-of-level targets',()=>{
 for(const patch of [{from:'root'},{to:'idle'},{to:'root'},{exitMachineId:'missing'},{from:'*'}]){
  const g=graph();Object.assign(g.transitions[0],patch);assert.ok(inspectAnimatorGraph(g).some(x=>x.includes('Exit invalide')));
 }
});
test('legacy transitions need no exit metadata',()=>{
 const g=graph();delete g.transitions[0].exitMachineId;assert.deepEqual(inspectAnimatorGraph(g),[]);
 assert.equal(stepAnimator({animatorGraph:g,animatorParameters:{leave:true}},.016).stateId,'rest');
});

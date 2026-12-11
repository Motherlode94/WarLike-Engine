import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectAnimatorGraph,stepAnimator} from '../js/core/animator-graph.js';
const eq=(parameter,value)=>({parameter,operator:'==',value});
const graph=()=>({enabled:true,entry:'outside',states:[
 {id:'outside',clip:'idle'},
 {id:'idle',clip:'idle',machineId:'parent'},
 {id:'walk',clip:'walk',machineId:'child'},
 {id:'alert',clip:'attack',machineId:'parent'},
 {id:'end',clip:'idle'}
],machines:[{id:'parent',entry:'idle'},{id:'child',parentId:'parent',entry:'walk'}],
 transitions:[{from:'*',scopeMachineId:'parent',to:'alert',conditions:[eq('alarm',true)],blend:0}],layers:[],parameters:[{name:'alarm',type:'bool',default:false}]});
test('scoped Any State cannot fire outside its group and includes nested descendants',()=>{
 const g=graph();assert.deepEqual(inspectAnimatorGraph(g),[]);
 for(const [entry,expected] of [['outside','outside'],['@parent','alert'],['@child','alert']]){
  const owner={animatorGraph:{...g,entry},animatorParameters:{alarm:true}};
  assert.equal(stepAnimator(owner,.016).stateId,expected);
 }
});
test('unscoped Any State retains legacy global behavior and authored priority',()=>{
 const g=graph();g.transitions.unshift({from:'*',to:'end',conditions:[eq('alarm',true)],blend:0});
 assert.equal(stepAnimator({animatorGraph:{...g,entry:'@child'},animatorParameters:{alarm:true}},.016).stateId,'end');
 g.transitions.reverse();
 assert.equal(stepAnimator({animatorGraph:{...g,entry:'@child'},animatorParameters:{alarm:true}},.016).stateId,'alert');
 assert.equal(stepAnimator({animatorGraph:g,animatorParameters:{alarm:true}},.016).stateId,'end');
});
test('invalid scopes are rejected before Play',()=>{
 const g=graph();g.transitions[0].scopeMachineId='missing';assert.ok(inspectAnimatorGraph(g).some(x=>x.includes('Portée Any State')));
 g.transitions[0].scopeMachineId='parent';g.transitions[0].from='outside';assert.ok(inspectAnimatorGraph(g).some(x=>x.includes('Portée Any State')));
});
test('scoped transition can leave its group and cannot trigger again outside',()=>{
 const g=graph();g.entry='@child';g.transitions[0].to='outside';const owner={animatorGraph:g,animatorParameters:{alarm:true}};assert.equal(stepAnimator(owner,.016).stateId,'outside');assert.equal(stepAnimator(owner,.016).stateId,'outside');
});

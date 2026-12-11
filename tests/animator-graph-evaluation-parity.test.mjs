import test from 'node:test';
import assert from 'node:assert/strict';
import {findAnimatorTransition,inspectAnimatorGraph,stepAnimator,defaultAnimatorGraph} from '../js/core/animator-graph.js';
import {machineAncestors} from '../js/core/animator-advanced.js';

function oldSelection(graph,stateId,sourceIds,accept){
 const fromMatches=(t,id)=>t.from===id||t.from?.startsWith('@')&&machineAncestors(graph,id).includes(t.from.slice(1));
 const activeMachines=machineAncestors(graph,stateId);
 const candidates=[...graph.transitions.filter(t=>t.from==='*'&&(!t.scopeMachineId||activeMachines.includes(t.scopeMachineId))),...sourceIds.flatMap(id=>graph.transitions.filter(t=>t.from!=='*'&&fromMatches(t,id)))];
 return candidates.find(accept);
}
function exerciseSelection(reference,optimized,check){
 let seed=0x9ca312fb,checks=0;
 const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
 for(let trial=0;trial<160;trial++){
  const graph={states:[{id:'a',machineId:'inner'},{id:'b',machineId:'outer'},{id:'c'}],machines:[{id:'inner',parentId:'outer'},{id:'outer'}],transitions:[]};
  const from=['*','a','b','c','@inner','@outer'],scope=[undefined,'inner','outer'];
  graph.transitions=Array.from({length:trial%97},(_,i)=>{const source=from[rnd(from.length)];return {from:source,to:['a','b','c'][rnd(3)],...(source==='*'?{scopeMachineId:scope[rnd(scope.length)]}:{}),ok:rnd(5)===0,i};});
  const selections=[[],['a'],['b'],['c'],['a','b'],['b','a'],['a','a'],['@inner'],['@outer'],['missing']];
  const compare=()=>{for(const current of ['a','b','c'])for(const sources of selections)for(const ordered of [false,true]){
   const limit=trial%97,accept=t=>t.ok&&(!ordered||t.from==='*'||graph.transitions.indexOf(t)<limit);
   const before=[],after=[];
   const expected=reference(graph,current,sources,t=>{before.push(t.i);return accept(t)});
   const actual=optimized(graph,current,sources,t=>{after.push(t.i);return accept(t)});
   check(expected,actual,before,after);checks++;
  }};
  compare();
  // Change ordering and membership in place; no stale index or ancestor cache.
  graph.transitions.reverse();graph.states[0].machineId=trial%2?'outer':undefined;
  compare();
 }
 return checks;
}
test('lazy transition traversal matches candidate construction and predicate order',()=>{
 const count=exerciseSelection(oldSelection,findAnimatorTransition,(a,b,aa,bb)=>{assert.equal(a,b);assert.deepEqual(aa,bb);});
 assert.equal(count,19200);
});
test('in-place invalid edit is not hidden by validation',()=>{
 const graph=defaultAnimatorGraph(),owner={animatorGraph:graph};
 assert.equal(inspectAnimatorGraph(graph).length,0);
 assert.ok(stepAnimator(owner,.016));
 const original=graph.transitions[0].to;
 graph.transitions[0].to='absent';
 assert.ok(inspectAnimatorGraph(graph).length);
 assert.equal(stepAnimator(owner,.016),null);
 graph.transitions[0].to=original;
 assert.ok(stepAnimator(owner,.016));
});
test('machine endpoint validation refreshes after in-place edits',()=>{
 const graph={entry:'a',states:[{id:'a',clip:'idle'},{id:'b',clip:'walk',machineId:'inner'}],machines:[{id:'inner',name:'Inner',parentId:null,entry:'b'}],parameters:[],layers:[],transitions:[{from:'a',to:'@inner',conditions:[]},{from:'a',to:'@inner',conditions:[{parameter:'speed',operator:'>',value:1}]}]};
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
 graph.machines[0].entry='missing';
 assert.ok(inspectAnimatorGraph(graph).includes('Transition vers un état absent.'));
 graph.machines[0].entry='b';
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
});

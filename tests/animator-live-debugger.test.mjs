import test from 'node:test';
import assert from 'node:assert/strict';
import {animatorDebugSnapshot} from '../js/ui/animator-advanced.js';
import {defaultAnimatorGraph,stepAnimator} from '../js/core/animator-graph.js';

test('debugger reads real evaluated weights and leaves owner untouched',()=>{
 const owner={animatorGraph:defaultAnimatorGraph(),animatorParameters:{speed:2.1}};
 stepAnimator(owner,.05,{parameters:{speed:2.1}});
 const before=JSON.stringify(owner),s=animatorDebugSnapshot(owner,true);
 assert.equal(s.mode,'play');assert.equal(s.layers[0].stateId,owner._animatorFrame.stateId);
 assert.deepEqual(s.layers[0].samples,owner._animatorFrame.samples.filter(x=>x.weight>0).map(x=>({clip:x.clip,weight:x.weight})));
 assert.equal(s.parameters.find(x=>x.name==='speed').value,2.1);
 assert.equal(JSON.stringify(owner),before);
 assert.equal(animatorDebugSnapshot(owner,false).layers[0].status,'no-frame');
});
test('source and destination contributions are weighted by the transition',()=>{
 const graph={enabled:true,parameters:[{name:'gain',type:'float',default:.8}],layers:[{name:'Overlay',clip:'walk',weight:.5,weightParameter:'gain'},{name:'Disabled',clip:'idle',enabled:false,weight:1}]};
 const owner={animatorGraph:graph,_animatorFrame:{stateId:'run',name:'Run',samples:[{clip:'run',weight:1}],previous:{state:{id:'walk',name:'Walk',clip:'walk'},parameters:{}},inTransition:true,blend:.25,transitionDuration:.5,transitionIndex:2,parameters:{gain:.4},layers:graph.layers}};
 const s=animatorDebugSnapshot(owner,true);
 assert.equal(s.layers[0].previous,'Walk');assert.equal(s.layers[0].transition.progress,.25);
 assert.equal(s.layers[0].previousSamples[0].weight,.75);assert.equal(s.layers[0].samples[0].weight,.25);
 assert.equal(s.layers[1].weight,.2);assert.equal(s.layers[1].status,'sampled');assert.equal(s.layers[2].status,'disabled');
 graph.enabled=false;assert.equal(animatorDebugSnapshot(owner,true).layers[0].status,'disabled');
});
test('independent machines, rest poses and interrupted transition composite are reported',()=>{
 const graph={parameters:[],layers:[{name:'Upper',weight:.5,stateMachine:{states:[]}}]};
 const frame={stateId:'idle',samples:[{rest:true,weight:1}],parameters:{},layers:[{...graph.layers[0],frame:{stateId:'cast',samples:[{clip:'cast',weight:1}],inTransition:true,blend:.5,previous:{state:{name:'Attack'},composite:[{clip:'attack',weight:.6},{clip:'reload',weight:.4}]}}}]};
 const s=animatorDebugSnapshot({animatorGraph:graph,_animatorFrame:frame},true);
 assert.equal(s.layers[0].samples[0].clip,'Pose de repos');assert.equal(s.layers[1].stateId,'cast');
 assert.deepEqual(s.layers[1].previousSamples.map(x=>x.weight),[.3,.2]);assert.equal(s.layers[1].samples[0].weight,.5);
});

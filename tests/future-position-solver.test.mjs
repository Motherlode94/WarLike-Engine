import test from 'node:test';
import assert from 'node:assert/strict';
import {planFuturePositions,defaultNavMeshAgent,agentState,setAgentDestination} from '../js/core/nav-mesh-agent.js';

const agent=(id,x,y)=>({id,x,y,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
test('FP.01 read-only plan preserves authored and live navigation state',()=>{
 const a=agent(1,0,0),b=agent(2,192,0),c=agent(3,384,0);c.navMeshAgent.enabled=false;
 const scene=[a,b,c];
 assert.ok(setAgentDestination(scene,a,{x:16,y:256},'3d'));
 const authored=structuredClone(scene),prior=structuredClone(agentState(a));
 const opts={shape:'line',spacing:10,forward:{x:1,y:0}};
 const plan=planFuturePositions(scene,[a,a,b,c],{x:192,y:640},'3d',opts);
 assert.deepEqual(scene,authored);assert.deepEqual(agentState(a),prior);
 assert.equal(plan.results.length,2);assert.deepEqual(plan.excluded,[3]);assert.equal(plan.spacing,80);assert.equal(plan.headingDegrees,-90,'forward +X is rotation -90 for a +Z model (REALISTIC.FIX.FACING)');
 assert.ok(plan.results.every(r=>r.accepted&&r.path.length&&r.elevation===null));
 assert.notDeepEqual(plan.results[0].destination,plan.results[1].destination);
 assert.deepEqual(planFuturePositions(scene,[a,b,c],{x:192,y:640},'3d',opts),plan);
});
test('FP.01 rejects a destination occupied by another active navigation object',()=>{
 const a=agent(1,0,0),b=agent(2,320,640),scene=[a,b];
 const before=structuredClone(scene);
 const plan=planFuturePositions(scene,[a],{x:336,y:656},'3d');
 assert.equal(plan.results[0].accepted,false);assert.equal(plan.results[0].attempts[0].reason,'occupied');assert.equal(plan.results[0].destination,null);
 assert.deepEqual(scene,before);
});
test('FP.01 supports 2D and explicit deterministic direction',()=>{
 const a=agent(1,0,0),b=agent(2,256,0);
 const plan=planFuturePositions([a,b],[a,b],{x:128,y:640},'2d',{shape:'column',forward:{x:0,y:0}});
 assert.deepEqual(plan.forward,{x:0,y:1});assert.equal(plan.headingDegrees,0);assert.ok(plan.results.every(r=>r.accepted));
 assert.equal(plan.slots[0].x,128);assert.equal(plan.slots[1].x,128);assert.ok(plan.slots[0].y>plan.slots[1].y);
});
test('FP.01 explicitly bounds work and rejects invalid input',()=>{
 const a=agent(1,0,0);
 assert.throws(()=>planFuturePositions([a],[a],{x:NaN,y:0},'3d'),RangeError);
 assert.throws(()=>planFuturePositions([a],[a],{x:0,y:0},'3d',{maxAttempts:9}),RangeError);
 const scene=Array.from({length:129},(_,i)=>agent(i,i*100,0));
 assert.throws(()=>planFuturePositions(scene,scene,{x:0,y:0},'3d'),RangeError);
 assert.deepEqual(planFuturePositions([a],[],{x:0,y:0},'3d').results,[]);
});

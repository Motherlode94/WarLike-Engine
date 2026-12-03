import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateAgentPath,setAgentDestination,agentState,agentPoint,defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';
const agent=()=>({id:1,x:0,y:0,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
test('AI.01 path query returns points and metric length without changing current order',()=>{
 const o=agent();setAgentDestination([o],o,{x:160,y:16},'3d');
 const before=JSON.stringify(agentState(o)),p=calculateAgentPath([o],o,{x:336,y:16},'3d');
 assert.equal(p.success,true);assert.ok(p.length>=5);assert.deepEqual(p.points.at(-1),{x:336,y:16});assert.equal(JSON.stringify(agentState(o)),before);
});
test('AI.01 zero-distance query is a successful empty path',()=>{
 const o=agent();assert.deepEqual(calculateAgentPath([o],o,agentPoint(o,'3d'),'3d'),{success:true,points:[],length:0});
});
test('AI.01 unreachable aquatic destination does not mutate prior order',()=>{
 const o=agent();o.navMeshAgent.travelMode='aquatic';
 const before=JSON.stringify(agentState(o)),p=calculateAgentPath([o],o,{x:336,y:16},'3d');
 assert.equal(p.success,false);assert.equal(JSON.stringify(agentState(o)),before);
});

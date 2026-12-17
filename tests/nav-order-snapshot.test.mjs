import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultNavMeshAgent,agentState,setAgentDestination,setAgentDestinations} from '../js/core/nav-mesh-agent.js';
const agent=(id,x,y)=>({id,x,y,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
for(const mode of ['2d','3d'])test('batch preserves independent path and state in '+mode,()=>{
 const scene=[agent(1,0,0),agent(2,256,0),agent(3,128,128)];
 const copy=structuredClone(scene);
 const orders=scene.map((agent,i)=>({agent,target:{x:agent.x+16,y:512+i*64}}));
 const expected=orders.map(({target},i)=>setAgentDestination(copy,copy[i],target,mode));
 assert.deepEqual(setAgentDestinations(scene,orders,mode),expected);
 assert.deepEqual(scene.map(agentState),copy.map(agentState));
});
test('new batch reads current obstacle positions',()=>{
 const scene=[agent(1,0,0),agent(2,128,128)];
 const target={x:256,y:256};
 setAgentDestinations(scene,[{agent:scene[0],target}],'3d');
 scene[1].x=0;scene[1].y=128;
 const copy=structuredClone(scene);
 const expected=setAgentDestination(copy,copy[0],target,'3d');
 assert.deepEqual(setAgentDestinations(scene,[{agent:scene[0],target}],'3d'),[expected]);
 assert.deepEqual(agentState(scene[0]).path,agentState(copy[0]).path);
});

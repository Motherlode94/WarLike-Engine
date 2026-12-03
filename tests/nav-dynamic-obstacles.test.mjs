import test from 'node:test';
import assert from 'node:assert/strict';
import {navDynamicClear,navDynamicObstacles,defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
const agent=(id,x,y)=>({id,x,y,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
test('NAV.06 swept clearance prevents tunnelling through moving obstacles',()=>{
 const r=[{x:64,y:-16,w:32,h:32}];
 assert.equal(navDynamicClear({x:0,y:0},{x:160,y:0},r,16),false);
 assert.equal(navDynamicClear({x:0,y:64},{x:160,y:64},r,16),true);
 assert.equal(navDynamicClear({x:70,y:0},{x:40,y:0},r,16),true);
});
test('NAV.06 excludes vertically separated agents',()=>{
 const a=agent(1,0,0),b=agent(2,64,0);b.elevation3d=4;
 assert.equal(navDynamicObstacles([a,b],a,'3d').length,0);
 b.elevation3d=0;assert.equal(navDynamicObstacles([a,b],a,'3d').length,1);
});
test('NAV.06 stops or replans when another agent enters its path',()=>{
 const a=agent(1,0,0),b=agent(2,96,200),entities=[a,b];
 assert.equal(setAgentDestination(entities,a,{x:400,y:16},'3d'),true);
 b.y=0;
 for(let i=0;i<15;i++){updateNavMeshAgents(entities,.05,'3d');assert.ok(a.x+48<=b.x+1e-6||a.y+48<=b.y+1e-6||a.y>=b.y+48-1e-6||a.x>=b.x+48-1e-6)}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createLake,lakeEntity,createWaterQuery} from '../js/core/gaia-water.js';
import {navDrySegment,defaultNavMeshAgent,setAgentDestination,agentState,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
const terrain=()=>({id:1,type:'terrain3d',solid3d:true,elevation3d:0,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:25,size:24,height:4,offsetX:0,offsetZ:0,heights:Array(625).fill(0)}});
const lake=(temperature=15,level=1)=>lakeEntity(2,createLake({x:0,z:0,level,radius:3,temperature}));
const a={x:-384,y:0},b={x:384,y:0};
test('NAV.05 rejects deep liquid water and accepts dry land, shallow water and ice',()=>{
 const t=terrain();
 assert.equal(navDrySegment(createWaterQuery([t,lake()]),[t],a,b),false);
 assert.equal(navDrySegment(createWaterQuery([t,lake(15,.1)]),[t],a,b),true);
 assert.equal(navDrySegment(createWaterQuery([t,lake(-5)]),[t],a,b),true);
 assert.equal(navDrySegment(createWaterQuery([t,lake()]),[t],a,{x:-320,y:0}),true);
});
test('NAV.05 ground agent plans a dry detour around a connected lake',()=>{
 const t=terrain(),l=lake(),o={id:3,x:a.x-16,y:-16,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()};
 const entities=[t,l,o],q=createWaterQuery(entities);
 assert.equal(setAgentDestination(entities,o,b,'3d'),true);
 let previous=a;for(const p of agentState(o).path){assert.ok(navDrySegment(q,[t],previous,p,32));previous=p}assert.deepEqual(previous,b);
});
test('NAV.05 frozen lake sets agent elevation to the ice surface',()=>{
 const t=terrain(),l=lake(-5),o={id:3,x:-16,y:-16,w:32,h:64,depth3d:32,elevation3d:1,navMeshAgent:defaultNavMeshAgent()};
 const entities=[t,l,o];assert.equal(setAgentDestination(entities,o,{x:64,y:0},'3d'),true);
 updateNavMeshAgents(entities,.1,'3d');assert.equal(o.elevation3d,1);
});

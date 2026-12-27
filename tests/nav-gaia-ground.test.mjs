import test from 'node:test';
import assert from 'node:assert/strict';
import {navGroundHeight,navTerrainSegment,defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
const terrain=(heights)=>({id:1,type:'terrain3d',elevation3d:0,solid3d:true,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:3,size:4,height:4,offsetX:0,offsetZ:0,heights}});
test('NAV.02 heightfield segments accept gentle slopes and reject cliffs',()=>{
 const a={x:-64,y:0},b={x:64,y:0};
 assert.equal(navTerrainSegment([terrain([0,.1,.2,0,.1,.2,0,.1,.2])],a,b),true);
 assert.equal(navTerrainSegment([terrain([0,.8,1,0,.8,1,0,.8,1])],a,b),false);
 assert.equal(navGroundHeight([terrain(Array(9).fill(.5))],a),2);
 assert.equal(navTerrainSegment([terrain(Array(9).fill(.5))],a,{x:200,y:0}),false);
});
test('NAV.02 agent follows gentle terrain elevation during motion',()=>{
 const t=terrain([0,.1,.2,0,.1,.2,0,.1,.2]);
 const o={id:2,x:-80,y:-16,w:32,h:64,depth3d:32,elevation3d:.2,rotation:-90,navMeshAgent:defaultNavMeshAgent()};
 const entities=[t,o];assert.equal(setAgentDestination(entities,o,{x:64,y:0},'3d'),true);
 for(let i=0;i<20;i++)updateNavMeshAgents(entities,.016,'3d');
 assert.ok(o.x>-80);assert.ok(o.elevation3d>.2);
});

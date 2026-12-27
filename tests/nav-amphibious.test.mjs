import test from 'node:test';
import assert from 'node:assert/strict';
import {createLake,lakeEntity,createWaterQuery} from '../js/core/gaia-water.js';
import {navMediumSegment,navSwimSurface,defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
const terrain=()=>({id:1,type:'terrain3d',solid3d:true,elevation3d:0,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:25,size:24,height:4,offsetX:0,offsetZ:0,heights:Array(625).fill(0)}});
const lake=(temperature=15)=>lakeEntity(2,createLake({x:0,z:0,level:1,radius:5,temperature}));
test('NAV.08 land and aquatic profiles enforce distinct media',()=>{
 const t=terrain(),q=createWaterQuery([t,lake()]),a={x:-64,y:0},b={x:64,y:0};
 assert.equal(navMediumSegment(q,[t],a,b,16,45,{travelMode:'land'}),false);
 assert.equal(navMediumSegment(q,[t],a,b,16,45,{travelMode:'amphibious'}),true);
 assert.equal(navMediumSegment(q,[t],a,b,16,45,{travelMode:'aquatic'}),true);
 assert.equal(navMediumSegment(q,[t],a,{x:512,y:0},16,45,{travelMode:'aquatic'}),false);
 assert.equal(navMediumSegment(null,[t],a,b,16,45,{travelMode:'aquatic'}),false);
});
test('NAV.08 frozen water cannot be navigated by aquatic agents',()=>{
 const t=terrain(),q=createWaterQuery([t,lake(-5)]),a={x:0,y:0};
 assert.equal(navSwimSurface(q,[t],a,{waterDraft:.3}),null);
 assert.equal(navMediumSegment(q,[t],a,a,16,45,{travelMode:'aquatic'}),false);
});
test('NAV.08 aquatic agent follows water surface at configured draft',()=>{
 const t=terrain(),l=lake(),o={id:3,x:-16,y:-16,w:32,h:64,depth3d:32,elevation3d:.7,rotation:-90,navMeshAgent:{...defaultNavMeshAgent(),travelMode:'aquatic',waterDraft:.3}};
 const entities=[t,l,o];assert.equal(setAgentDestination(entities,o,{x:128,y:0},'3d'),true);
 updateNavMeshAgents(entities,.1,'3d');assert.ok(o.x>-16);assert.ok(Math.abs(o.elevation3d-.7)<1e-6);
});

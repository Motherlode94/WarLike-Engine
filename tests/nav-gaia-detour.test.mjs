import test from 'node:test';
import assert from 'node:assert/strict';
import {findPath} from '../js/core/pathfinding.js';
import {navTerrainSegment,defaultNavMeshAgent,setAgentDestination,agentState} from '../js/core/nav-mesh-agent.js';
const terrain=()=>({id:1,type:'terrain3d',solid3d:true,elevation3d:0,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:9,size:8,height:8,offsetX:0,offsetZ:0,heights:Array.from({length:81},(_,i)=>i===40?1:0)}});
test('NAV.04 searches alternative edges around a forbidden strip',()=>{
 const a={x:32,y:32},b={x:224,y:32};
 const allowed=(p,q)=>!(Math.min(p.x,q.x)<128&&Math.max(p.x,q.x)>=128&&Math.max(p.y,q.y)<96);
 const path=findPath(a,b,[],{cellSize:32,edgeAllowed:allowed});
 assert.ok(path.length>0);let previous=a;for(const p of path){assert.ok(allowed(previous,p));previous=p}assert.deepEqual(path.at(-1),b);
});
test('NAV.04 agent finds a traversable detour around a steep Gaia peak',()=>{
 const t=terrain(),a={x:-128,y:0},b={x:128,y:0},o={id:2,x:a.x-16,y:-16,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()};
 assert.equal(navTerrainSegment([t],a,b),false);
 assert.equal(setAgentDestination([t,o],o,b,'3d'),true);
 let previous=a;for(const p of agentState(o).path){assert.ok(navTerrainSegment([t],previous,p));previous=p}assert.deepEqual(previous,b);
});
test('NAV.04 same cell cannot bypass edge restrictions',()=>{
 assert.deepEqual(findPath({x:1,y:1},{x:2,y:2},[],{edgeAllowed:()=>false}),[]);
});

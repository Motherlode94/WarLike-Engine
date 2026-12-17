import test from 'node:test';
import assert from 'node:assert/strict';
import {createNavDynamicIndex,navDynamicClear,navDynamicObstacles,defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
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

test('PERF.FIX.01 indexed swept queries preserve brute-force clearance',()=>{
 const a=agent(1,-120,-80),entities=[a,...Array.from({length:300},(_,i)=>agent(i+2,(i%20)*80-800,Math.floor(i/20)*96-600))];
 entities[10].elevation3d=5;
 entities[11].enabled=false;
 entities[12].w=100000;
 entities[12].depth3d=100000;
 const index=createNavDynamicIndex(entities,'3d');
 const check=()=>{
  for(let i=0;i<80;i++){
   const p={x:i*31-1200,y:i*17-700},b={x:p.x+123,y:p.y-75},pad=i%40;
   assert.equal(navDynamicClear(p,b,index.obstacles(a,p,b,pad),pad),navDynamicClear(p,b,navDynamicObstacles(entities,a,'3d'),pad));
  }
 };
 check();
 entities[13].x=-300;entities[13].y=-200;index.refresh(entities[13]);check();
 entities[13].enabled=false;index.refresh(entities[13]);check();
});
test('PERF.FIX.01 refresh removes stale cells and sees moved agents',()=>{
 const a=agent(1,0,0),b=agent(2,1000,1000),index=createNavDynamicIndex([a,b],'3d');
 const p={x:16,y:16},q={x:160,y:16};
 assert.equal(navDynamicClear(p,q,index.obstacles(a,p,q,8),8),true);
 b.x=64;b.y=0;index.refresh(b);
 assert.equal(navDynamicClear(p,q,index.obstacles(a,p,q,8),8),false);
 b.elevation3d=4;index.refresh(b);
 assert.equal(navDynamicClear(p,q,index.obstacles(a,p,q,8),8),true);
});

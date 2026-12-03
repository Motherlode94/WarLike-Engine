import test from 'node:test';
import assert from 'node:assert/strict';
import {formationSlots,setGroupDestination,defaultNavMeshAgent,agentState} from '../js/core/nav-mesh-agent.js';
const agent=(id,x,y)=>({id,x,y,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
test('NAV.09 line and column slots align relative to movement heading',()=>{
 const center={x:100,y:100},forward={x:0,y:1};
 assert.deepEqual(formationSlots(3,center,forward,'line',40),[{x:60,y:100},{x:100,y:100},{x:140,y:100}]);
 assert.deepEqual(formationSlots(3,center,forward,'column',40),[{x:100,y:140},{x:100,y:100},{x:100,y:60}]);
});
test('NAV.09 grid and wedge slots remain distinct and deterministic',()=>{
 for(const shape of ['grid','wedge']){
  const a=formationSlots(12,{x:0,y:0},{x:1,y:1},shape,96);
  assert.equal(new Set(a.map(p=>p.x+','+p.y)).size,12);
  assert.deepEqual(a,formationSlots(12,{x:0,y:0},{x:1,y:1},shape,96));
 }
});
test('NAV.09 group destinations are distinct, duplicates and inactive agents ignored',()=>{
 const a=agent(1,0,0),b=agent(2,128,0),c=agent(3,256,0);c.navMeshAgent.enabled=false;
 const results=setGroupDestination([a,b,c],[a,a,b,c],{x:128,y:640},'3d',{shape:'line'});
 assert.equal(results.length,2);assert.ok(results.every(r=>r.accepted));
 assert.notDeepEqual(agentState(a).destination,agentState(b).destination);
 assert.equal(agentState(c).destination,null);
});

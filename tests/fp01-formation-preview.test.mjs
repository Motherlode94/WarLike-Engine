// FP.01 — Formation Preview: planGroupDestination shows where a group order would send each member, without giving it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planGroupDestination,setGroupDestination,defaultNavMeshAgent,agentState} from '../js/core/nav-mesh-agent.js';
const agent=(id,x,y)=>({id,x,y,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
const wall=()=>({id:99,name:'Wall',x:300,y:200,w:64,h:400,depth3d:128,elevation3d:0,collider3d:{enabled:true,isTrigger:false},navMeshObstacle:{enabled:true,carve:true}});
const squad=()=>[agent(1,0,0),agent(2,96,0),agent(3,192,0),agent(4,0,96),agent(5,96,96)];

test('FP.01 the preview changes nothing: entities and agent states are left as they were',()=>{
 const group=squad(),scene=[...group,wall()],before=JSON.stringify(scene),states=group.map(o=>JSON.stringify(agentState(o)));
 const plan=planGroupDestination(scene,group,{x:640,y:320},'3d',{shape:'wedge'});
 assert.equal(plan.members.length,5);assert.ok(plan.members.every(m=>m.accepted&&m.path.length>0&&m.length>0));
 assert.equal(JSON.stringify(scene),before,'entities untouched');
 assert.deepEqual(group.map(o=>JSON.stringify(agentState(o))),states,'agent states untouched');
 assert.ok(group.every(o=>agentState(o).destination==null),'no order given');
});

test('FP.01 the preview is the order: same destinations and paths as setGroupDestination',()=>{
 for(const shape of ['grid','line','column','wedge']){
  const group=squad(),scene=[...group,wall()],center={x:640,y:320};
  const plan=planGroupDestination(scene,group,center,'3d',{shape,spacing:80});
  const results=setGroupDestination(scene,group,center,'3d',{shape,spacing:80});
  assert.deepEqual(results,plan.members.map(({id,accepted,destination})=>({id,accepted,destination})),shape);
  for(const m of plan.members){const s=agentState(group.find(o=>o.id===m.id));assert.deepEqual(s.destination,m.destination);assert.deepEqual(s.path,m.path,shape+' path '+m.id)}
  assert.equal(new Set(plan.members.map(m=>m.destination.x+','+m.destination.y)).size,5,'distinct slots');
 }
});

test('FP.01 options.forward sets the facing (e.g. from a drag); default: from the group towards the centre',()=>{
 const group=squad(),center={x:640,y:320};
 const auto=planGroupDestination(group,group,center,'3d',{shape:'line'});
 assert.ok(auto.forward.x>.8,'default faces the way the group travels');
 const north=planGroupDestination(group,group,center,'3d',{shape:'line',forward:{x:0,y:-5}});
 assert.deepEqual(north.forward,{x:0,y:-1});
 // A line facing north lies east-west: every slot on the centre's row.
 assert.ok(north.slots.every(p=>Math.abs(p.y-center.y)<1e-9),'line across the facing');
 const xs=north.slots.map(p=>p.x).sort((a,b)=>a-b);assert.ok(xs[4]-xs[0]>300,'spread laterally');
 // Ignored when unusable.
 assert.deepEqual(planGroupDestination(group,group,center,'3d',{shape:'line',forward:{x:0,y:0}}).forward,auto.forward);
 assert.deepEqual(planGroupDestination(group,group,center,'3d',{shape:'line',forward:{x:NaN,y:1}}).forward,auto.forward);
});

test('FP.01 invalid input gives an empty plan, never a throw',()=>{
 const group=squad();
 assert.deepEqual(planGroupDestination(group,[],{x:0,y:0},'3d').members,[]);
 assert.deepEqual(planGroupDestination(group,group,{x:NaN,y:0},'3d').members,[]);
 const off=agent(7,0,0);off.navMeshAgent.enabled=false;
 assert.deepEqual(planGroupDestination([off],[off],{x:300,y:0},'3d').members,[]);
});

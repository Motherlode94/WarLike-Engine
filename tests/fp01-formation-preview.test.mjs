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

// Checks merged from FP.01a (#733, Future Position Solver) into the single solver.
import {navGroundHeight} from '../js/core/nav-mesh-agent.js';
const terrain=(heights,{size=20,height=4}={})=>({id:900,type:'terrain3d',elevation3d:0,solid3d:true,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:3,size,height,offsetX:0,offsetZ:0,heights}});

test('FP.01 (#733) left-out members, repeatable plan, explicit 2D direction',()=>{
 const a=agent(1,0,0),b=agent(2,192,0),c=agent(3,384,0);c.navMeshAgent.enabled=false;const scene=[a,b,c];
 const opts={shape:'line',spacing:10,forward:{x:1,y:0}};
 const plan=planGroupDestination(scene,[a,a,b,c,{id:77}],{x:192,y:640},'3d',opts);
 assert.deepEqual(plan.excluded,[3,77]);assert.equal(plan.members.length,2);assert.equal(plan.spacing,80);assert.equal(plan.facing,-90,'forward +X is rotation -90 for a +Z model (REALISTIC.FIX.FACING)');
 assert.ok(plan.members.every(m=>m.accepted&&m.path.length&&m.elevation===null&&m.reason===null&&Number.isInteger(m.slotIndex)),'flat scene: no invented elevation');
 assert.deepEqual(planGroupDestination(scene,[a,b,c],{x:192,y:640},'3d',opts).members,plan.members,'deterministic');
 // 2D, explicit facing; a zero forward means "from the group" (Vector3.zero in Navigation.PreviewGroupDestination).
 const p2=planGroupDestination([a,b],[a,b],{x:128,y:640},'2d',{shape:'column',forward:{x:0,y:3}});
 assert.deepEqual(p2.forward,{x:0,y:1});assert.equal(p2.facing,0);assert.ok(p2.members.every(m=>m.accepted));
 assert.equal(p2.slots[0].x,128);assert.equal(p2.slots[1].x,128);assert.ok(p2.slots[0].y>p2.slots[1].y);
 const auto=planGroupDestination([a,b],[a,b],{x:128,y:640},'2d',{forward:{x:0,y:0}}),from=planGroupDestination([a,b],[a,b],{x:128,y:640},'2d');
 assert.deepEqual(auto.forward,from.forward);
});

test('FP.01 (#733) the arrival point is checked with the full radius: a body outside the group makes it "occupied"',()=>{
 const a=agent(1,0,0),other=agent(2,320,640),scene=[a,other],before=JSON.stringify(scene);
 const plan=planGroupDestination(scene,[a],{x:336,y:656},'3d',{maxAttempts:1});
 const m=plan.members[0];
 assert.equal(m.accepted,false);assert.deepEqual(m.attempts,[{slotIndex:0,reason:'occupied'}]);assert.equal(m.reason,'no-valid-slot');assert.equal(m.destination,null);
 assert.deepEqual(m.slot,{x:336,y:656},'still shown where it would have stood (red)');
 assert.equal(JSON.stringify(scene),before);
 // A member of the group standing there does not block it: they leave together.
 const together=planGroupDestination(scene,[a,other],{x:336,y:656},'3d',{shape:'line',spacing:96});
 assert.ok(together.members.every(q=>q.accepted),'group members never occupy each other\'s places');
});

test('FP.01 (#733) destination elevation from the relief (ground + Base Offset), not from the unit',()=>{
 const t=terrain([0,0,0,.25,.25,.25,.5,.5,.5]),a=agent(1,-64,-448);a.elevation3d=5;a.navMeshAgent.baseOffset=.1;
 const plan=planGroupDestination([t,a],[a],{x:0,y:400},'3d');
 const m=plan.members[0];assert.ok(m.accepted,JSON.stringify(m.attempts));
 const ground=navGroundHeight([t],m.destination);
 assert.ok(Math.abs(m.elevation-(ground+.1))<1e-6,'elevation = ground there + baseOffset: '+m.elevation+' vs '+ground);
 assert.notEqual(m.elevation,5,'not the unit\'s own height');
});

test('FP.01 (#733) a slope over the Slope Limit or the wrong medium is refused as "surface"; bounded attempts',()=>{
 const cliff=terrain([0,0,0,0,0,0,1,1,1],{size:4,height:40}),a=agent(1,-96,-96);
 const plan=planGroupDestination([cliff,a],[a],{x:0,y:96},'3d',{maxAttempts:1});
 assert.equal(plan.members[0].accepted,false);assert.equal(plan.members[0].attempts[0].reason,'surface');
 assert.equal(planGroupDestination([a],[a],{x:0,y:0},'3d',{maxAttempts:99}).members[0].attempts.length<=8,true);
});

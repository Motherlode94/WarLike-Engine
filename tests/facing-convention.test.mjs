import test from 'node:test';
import assert from 'node:assert/strict';
import {facingVector3d,yawDegreesForDirection3d} from '../js/core/look-direction.js';
import {defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents,planGroupDestination,applyGroupPlan,agentPoint} from '../js/core/nav-mesh-agent.js';
import {playerFacing3d} from '../js/core/player-look-rotation.js';
import {headingFromDirection} from '../js/core/cinematics.js';
import {lookAtPose,updateStandardComponents,resetStandardComponents} from '../js/core/unity-standard-components.js';
import {stepAnimator,resetAnimators} from '../js/core/animator-graph.js';

// REALISTIC.FIX.FACING — one convention everywhere: models face local +Z and
// the renderer turns yaw clockwise (rotation 0 -> +Z, 90 -> -X, -90 -> +X,
// 180 -> -Z). Every heading producer must agree with facingVector3d, or
// units walk backwards (scene CENDRE_01: 8 Realistic soldiers, no local
// compensation, NavMeshAgent updateRotation).

const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const wrap=deg=>((deg+180)%360+360)%360-180;
const soldier=(id,x=0,y=0,extra={})=>({id,name:'Soldat '+id,type:'mesh3d',x,y,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,navMeshAgent:{...defaultNavMeshAgent(),angularSpeed:720},...extra});
const drive=(entities,seconds=3)=>{for(let t=0;t<seconds;t+=1/30)updateNavMeshAgents(entities,1/30,'3d')};

test('yawDegreesForDirection3d is the exact inverse of the rendered forward',()=>{
 for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-3,2],[2,-5]]){
  const rotation=yawDegreesForDirection3d(dx,dz),forward=facingVector3d({rotation}),length=Math.hypot(dx,dz);
  assert.ok(near(forward.x,dx/length,1e-9)&&near(forward.y,dz/length,1e-9),`(${dx},${dz}) -> rotation ${rotation} -> forward (${forward.x},${forward.y})`);
 }
 assert.equal(yawDegreesForDirection3d(0,1),0);
 assert.equal(yawDegreesForDirection3d(1,0),-90);
 assert.equal(yawDegreesForDirection3d(0,-1),180,'canonical: -180 and 180 are one direction, reported as 180');
 assert.ok(Object.is(yawDegreesForDirection3d(0,1),0),'canonical: never -0');
 assert.equal(yawDegreesForDirection3d(-1,0),90);
});

test('NavMeshAgent faces its walking direction in the four directions',()=>{
 for(const [dx,dz] of [[0,640],[640,0],[0,-640],[-640,0]]){
  const unit=soldier(1),entities=[unit];
  assert.equal(setAgentDestination(entities,unit,{x:32+dx,y:32+dz},'3d'),true);
  drive(entities,1);
  const forward=facingVector3d(unit),length=Math.hypot(dx,dz);
  assert.ok(forward.x*dx/length+forward.y*dz/length>.99,`walking (${dx},${dz}) but facing (${forward.x},${forward.y}) at rotation ${unit.rotation}`);
 }
});

test('NavMeshAgent half-turn: reversing the order turns the unit around, never backwards',()=>{
 const unit=soldier(1),entities=[unit];
 setAgentDestination(entities,unit,{x:32+640,y:32},'3d');drive(entities,1);
 assert.ok(near(wrap(unit.rotation),-90,1),'facing +X first, rotation '+unit.rotation);
 const p=agentPoint(unit,'3d');
 setAgentDestination(entities,unit,{x:p.x-640,y:p.y},'3d');drive(entities,1.5);
 assert.ok(near(wrap(unit.rotation),90,1),'after the half-turn the unit faces -X, rotation '+unit.rotation);
 const forward=facingVector3d(unit);
 assert.ok(forward.x<-.99,'rendered forward points along the new walk direction');
});

test('duplicated units keep the corrected facing',()=>{
 const unit=soldier(1),entities=[unit];
 setAgentDestination(entities,unit,{x:32+640,y:32},'3d');drive(entities,1);
 const copy=structuredClone(unit);copy.id=2;copy.x+=256;entities.push(copy);
 assert.equal(copy.rotation,unit.rotation,'duplication copies the rotation as authored');
 const p=agentPoint(copy,'3d');
 setAgentDestination(entities,copy,{x:p.x,y:p.y+640},'3d');drive(entities,1.5);
 assert.ok(near(wrap(copy.rotation),0,1),'the copy turns to face +Z, rotation '+copy.rotation);
});

test('formation plan facing and arrival facing use the rendered convention',()=>{
 const units=[soldier(1,0,0),soldier(2,192,0),soldier(3,0,192),soldier(4,192,192)];
 const plan=planGroupDestination(units,units,{x:96+640,y:96},'3d',{shape:'grid',spacing:128,forward:{x:1,y:0}});
 assert.equal(plan.facing,-90,'a formation ordered towards +X faces +X at rotation -90');
 const applied=applyGroupPlan(units,units,plan,'3d',{face:true});
 assert.ok(applied.every(r=>r.accepted));
 drive(units,6);
 for(const unit of units)assert.ok(near(wrap(unit.rotation),-90,2),`unit ${unit.id} arrived facing rotation ${unit.rotation}`);
});

test('playerFacing3d movement mode faces the movement, diagonals included',()=>{
 assert.equal(playerFacing3d({mode:'movement',right:1,forward:0}),270);
 assert.equal(playerFacing3d({mode:'movement',right:-1,forward:0}),90);
 assert.equal(playerFacing3d({mode:'movement',right:0,forward:1}),0);
 assert.equal(playerFacing3d({mode:'movement',right:0,forward:-1}),180);
 const diagonal=playerFacing3d({mode:'movement',right:1,forward:1});
 const forward=facingVector3d({rotation:diagonal});
 assert.ok(forward.x>.7&&forward.y>.7,'diagonal movement faces the diagonal');
});

test('cinematics and Look At pose share the +Z convention in 3D, 2D unchanged',()=>{
 assert.equal(headingFromDirection(0,1),0);
 assert.equal(headingFromDirection(1,0),-90);
 assert.equal(headingFromDirection(0,-1),180);
 assert.ok(Object.is(headingFromDirection(0,1),0),'cinematics heading is never -0');
 const turret={id:1,x:0,y:0,w:20,h:20,depth3d:20,elevation3d:0,rotation:0};
 const east={id:2,x:100,y:0,w:20,h:20,depth3d:20,elevation3d:0};
 assert.equal(Math.round(lookAtPose(turret,{weight:1,rotationOffset:0},east,{mode:'3d'}).rotation),-90);
 assert.equal(Math.round(lookAtPose(turret,{weight:1,rotationOffset:0},east,{mode:'2d'}).rotation),90,'2D sprite convention is untouched');
});

test('Aim Constraint points the chosen local axis at the target in 3D',()=>{
 resetStandardComponents();
 const box=(id,x,y,extra={})=>({id,name:'#'+id,x,y,w:20,h:20,depth3d:20,elevation3d:0,rotation:0,...extra});
 for(const [axis,expected] of [['forward',-90],['right',0],['back',90],['left',180]]){
  const o=box(1,0,0,{aimConstraint:{enabled:true,sourceId:2,weight:1,aimAxis:axis,rotationOffset:0,affectYaw:true,affectPitch:false,maxDegreesPerSecond:0}});
  const target=box(2,100,0);
  updateStandardComponents(.1,{playing:true,mode:'3d',entities:[o,target]});
  assert.ok(near(wrap(o.rotation),wrap(expected),1),`aim ${axis} at +X target: rotation ${o.rotation}, expected ${expected}`);
 }
});

test('Animator moveX/moveY: forward walk is moveY>0, voluntary backpedal stays moveY<0',()=>{
 resetAnimators();
 const graph={enabled:true,entry:'motion',parameters:[],transitions:[],states:[{id:'motion',clip:'Walk',duration:1}]};
 const owner={id:1,x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:-90,animatorGraph:graph};
 stepAnimator(owner,1/30,{mode:'3d'});
 owner.x+=64/30; // walking towards +X, facing +X (rotation -90)
 let frame=stepAnimator(owner,1/30,{mode:'3d'});
 assert.ok(frame.parameters.moveY>.99&&Math.abs(frame.parameters.moveX)<.01,`forward walk: moveX=${frame.parameters.moveX} moveY=${frame.parameters.moveY}`);
 owner.x-=64/30; // voluntary backpedal: same facing, movement reversed
 frame=stepAnimator(owner,1/30,{mode:'3d'});
 assert.ok(frame.parameters.moveY<-.99,'backpedal remains available as a deliberate behaviour');
 owner.y+=64/30; // strafe towards +Z while facing +X: local right is -Z, so this is left
 frame=stepAnimator(owner,1/30,{mode:'3d'});
 assert.ok(frame.parameters.moveX<-.99&&Math.abs(frame.parameters.moveY)<.01,`strafe: moveX=${frame.parameters.moveX} moveY=${frame.parameters.moveY}`);
});

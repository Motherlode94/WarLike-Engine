// CERT.04 — 14 m per agent. Measure completion independently from acceptance.
import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {agentPoint,agentState,defaultNavMeshAgent,setGroupDestination,
  setAgentDestinations,updateNavMeshAgents,planGroupDestination} from '../js/core/nav-mesh-agent.js';

const mode='3d', dt=1/60, steps=600, px=64, distance=14*px;
const agent=(id,x,y)=>({id,type:'mesh3d',x:x-16,y:y-16,w:32,h:64,depth3d:32,
  elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
const point=o=>agentPoint(o,mode);
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const rows=n=>Array.from({length:n},(_,i)=>agent(i+1,128,128+i*128));
const report={node:process.version,cpu:cpus()[0].model,steps,dt,distanceMeters:14,cases:[]};

function run(name,units,targets,groups=false,extra=[],limit=steps) {
  const entities=[...units,...extra], starts=units.map(point);
  const t=performance.now();
  const accepted=[];
  if(groups) {
    for(let i=0;i<units.length;i+=50) {
      const group=units.slice(i,i+50);
      const center={x:targets[i].x,y:targets[i].y+64*(group.length-1)};
      const orders=setGroupDestination(entities,group,center,mode,{shape:'line',spacing:128});
      accepted.push(...orders.map(o=>o.accepted));
    }
  } else accepted.push(...setAgentDestinations(entities,units.map((agent,i)=>({agent,target:targets[i]})),mode));
  const orderMs=performance.now()-t;
  assert.equal(accepted.length,units.length);
  for(const [i,o] of units.entries()) {
    assert.equal(gap(starts[i],targets[i]),distance);
    if(accepted[i]) assert.ok(gap(agentState(o).destination,targets[i])<1e-6);
  }
  const times=[], first=units.map(()=>null);
  let at10s=0,minGap=Infinity,overlapSteps=0;
  for(let step=1;step<=limit;step++) {
    const start=performance.now();
    updateNavMeshAgents(entities,dt,mode);
    const elapsed=performance.now()-start;
    if(step>30 && step<=240) times.push(elapsed);
    for(let i=0;i<units.length;i++){
      const p=point(units[i]);
      assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(units[i].elevation3d));
      if(step===steps && gap(p,targets[i])<=2) at10s++;
      if(first[i]===null && gap(p,targets[i])<=2) first[i]=step;
    }
    if(units.length===2){
      const a=point(units[0]),b=point(units[1]);
      minGap=Math.min(minGap,gap(a,b));
      if(Math.abs(a.x-b.x)<32 && Math.abs(a.y-b.y)<32) overlapSteps++;
    }
  }
  times.sort((a,b)=>a-b);
  const residual=units.map((o,i)=>gap(point(o),targets[i])/px);
  const row={name,limit,at10s,n:units.length,accepted:accepted.filter(Boolean).length,
    arrived:residual.filter(d=>d<=2/px).length,failedFlag:units.filter(o=>agentState(o).failed).length,
    maxResidualM:Math.max(...residual),allFirstReachedStep:first.includes(null)?null:Math.max(...first),
    orderMs,medianMs:times[104],p95Ms:times[199]};
  if(units.length===2) Object.assign(row,{minCenterGapM:minGap/px,overlapSteps});
  report.cases.push(row);
}
for(const n of [20,50,100,250,500,1000]) {
  const units=rows(n);
  run('parallel',units,units.map(o=>({x:point(o).x+distance,y:point(o).y})),true);
}
for(const reverse of [false,true]) {
  for(const cross of [false,true]) {
    const units=[agent(1,128,640),cross?agent(2,576,192):agent(2,1024,640)];
    const targets=[{x:1024,y:640},cross?{x:576,y:1088}:{x:128,y:640}];
    if(reverse){units.reverse();targets.reverse()}
    run((cross?'cross':'swap')+(reverse?'-reversed':''),units,targets);
  }
}
run('detour',[agent(1,128,640)],[{x:1024,y:640}],false,
  [{id:2,type:'mesh3d',solid3d:true,x:544,y:512,w:64,h:128,depth3d:256,elevation3d:0}]);
for(const offset of [0,16,64,128]){
  for(const reverse of [false,true]){
    const units=[agent(1,256,640),agent(2,1024,640+offset)];
    const targets=[{x:1152,y:640},{x:128,y:640+offset}];
    if(reverse){units.reverse();targets.reverse()}
    run('head-on-'+offset+(reverse?'-reversed':''),units,targets,false,[],3600);
  }
}
for(const reverse of [false,true]){
  const units=[agent(1,128,640),agent(2,896,640)];
  const targets=[{x:1024,y:640},{x:0,y:640}];
  if(reverse){units.reverse();targets.reverse()}
  run('head-on-origin'+(reverse?'-reversed':''),units,targets,false,[],3600);
}
const members=rows(129);
const plan=planGroupDestination(members,members,{x:1024,y:128+64*128},mode,{shape:'line',spacing:128});
report.singleOrder={requested:members.length,planned:plan.members.length,excluded:plan.excluded};
console.log(JSON.stringify(report,null,2));
assert.ok(report.cases.every(c=>c.accepted===c.n && !c.overlapSteps));
assert.ok(report.cases.filter(c=>c.name==='parallel').every(c=>c.accepted===c.n&&c.arrived===c.n));

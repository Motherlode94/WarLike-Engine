import {writeFile,mkdir} from 'node:fs/promises';
import {defaultNavMeshAgent,setAgentDestination,updateNavMeshAgents,agentState,agentPoint} from '../js/core/nav-mesh-agent.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
import {cpus,platform,arch} from 'node:os';
const budgets=[20,50,100,250,500,1000],dt=1/60,stepsPerLeg=360;
const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
const angle=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
const out='.validation-tools/perf-rts';
await mkdir(out,{recursive:true});
const report={schema:'warlike.perf-rts.vehicles.v1',version:ENGINE_VERSION,environment:{node:process.version,cpu:cpus()[0]?.model,logicalCpus:cpus().length,platform:platform(),arch:arch()},dt,stepsPerLeg,cases:[],limitations:['Vehicle-sized NavMeshAgents, not wheel or tracked physics.','Return orders are direction changes, not a reverse-gear simulation.','Angular speed is not a mechanical turning-radius constraint.','No GLB rendering, terrain, or editor/browser parity.','Isolated lanes measure locomotion; traffic and obstacles need a separate scenario.']};
for(const count of budgets){
 try{
  const vehicles=Array.from({length:count},(_,i)=>({id:i+1,name:'Vehicle QA '+(i+1),type:'mesh3d',x:(i%32)*2048,y:Math.floor(i/32)*2048,w:160,h:144,depth3d:320,elevation3d:0,rotation:0,navMeshAgent:{...defaultNavMeshAgent(),speed:8,acceleration:3,angularSpeed:60,radius:2.5,height:2.25}}));
  const origins=vehicles.map(o=>agentPoint(o,'3d')),times=[],orders=[],legs=[];
  let invalid=0,positionViolations=0,yawViolations=0,maxStepM=0,maxYawDeg=0,maxSpeedMps=0;
  // Separate lanes: advance 12m, turn 90 degrees, then return along X.
  for(const [dx,dz] of [[0,768],[512,768],[0,768]]){
   const start=performance.now();let accepted=0;
   vehicles.forEach((o,i)=>{if(setAgentDestination(vehicles,o,{x:origins[i].x+dx,y:origins[i].y+dz},'3d'))accepted++});
   orders.push({accepted,ms:performance.now()-start});
   const before=vehicles.map(o=>agentPoint(o,'3d'));
   for(let frame=0;frame<stepsPerLeg;frame++){
    const prev=vehicles.map(o=>({p:agentPoint(o,'3d'),yaw:o.rotation}));
    const t=performance.now();updateNavMeshAgents(vehicles,dt,'3d');times.push(performance.now()-t);
    vehicles.forEach((o,i)=>{
     const p=agentPoint(o,'3d'),s=agentState(o),v=Math.hypot(s.vx,s.vy)/64,d=Math.hypot(p.x-prev[i].p.x,p.y-prev[i].p.y)/64,yaw=angle(o.rotation,prev[i].yaw);
     if(![p.x,p.y,o.elevation3d,o.rotation,v,d,yaw].every(Number.isFinite)){invalid++;return}
     maxStepM=Math.max(maxStepM,d);maxYawDeg=Math.max(maxYawDeg,yaw);maxSpeedMps=Math.max(maxSpeedMps,v);
     // A corner snap may add up to half a frame of movement, or two scene pixels.
     if(d>o.navMeshAgent.speed*dt+Math.max(2/64,o.navMeshAgent.speed*dt*.5)+1e-6)positionViolations++;
     if(yaw>o.navMeshAgent.angularSpeed*dt+1e-6)yawViolations++;
    });
   }
   const moved=vehicles.filter((o,i)=>Math.hypot(agentPoint(o,'3d').x-before[i].x,agentPoint(o,'3d').y-before[i].y)>1).length;
   const arrived=vehicles.filter((o,i)=>{const p=agentPoint(o,'3d');return Math.hypot(p.x-origins[i].x-dx,p.y-origins[i].y-dz)<=2}).length;
   legs.push({dx,dz,moved,arrived});
  }
  report.cases.push({count,orders,legs,invalid,positionViolations,yawViolations,maxStepM,maxYawDeg,maxSpeedMps,updateMs:{p50:q(times,.5),p95:q(times,.95),max:Math.max(...times)},passed:invalid===0&&positionViolations===0&&yawViolations===0&&orders.every(o=>o.accepted===count)&&legs.every(l=>l.moved===count&&l.arrived===count)});
 }catch(error){report.cases.push({count,passed:false,error:String(error)})}
 await writeFile(out+'/vehicles.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.cases.at(-1)));
}
report.passed=report.cases.length===budgets.length&&report.cases.every(c=>c.passed);
await writeFile(out+'/vehicles.json',JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;

import {writeFile,mkdir} from 'node:fs/promises';
import {defaultNavMeshAgent,setGroupDestination,updateNavMeshAgents,agentState,agentPoint} from '../js/core/nav-mesh-agent.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
const budgets=[20,50,100,250,500,1000],steps=600,dt=1/60;
const quantile=(a,q)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*q)-1];
const report={schema:'warlike.perf-rts.navigation.v1',version:ENGINE_VERSION,steps,dt,cases:[],limitations:['Flat synthetic scene; no animation, vehicle dynamics or GPU rendering.','Native group planner limited to 128 members; workload uses groups of at most 50.','No claim of a single 1000-member formation.']};
for(const count of budgets){
 const units=Array.from({length:count},(_,i)=>({id:i+1,name:'Agent '+(i+1),type:'mesh3d',x:(i%10)*128,y:Math.floor(i/10)*128,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()}));
 const starts=units.map(o=>agentPoint(o,'3d')),orders=[],orderTimes=[];
 for(let i=0;i<count;i+=50){
  const group=units.slice(i,i+50),center={x:2500,y:Math.floor(i/50)*1000+256};
  const t=performance.now();orders.push(...setGroupDestination(units,group,center,'3d',{shape:'grid',spacing:128}));orderTimes.push(performance.now()-t);
 }
 const costs=[];
 for(let i=0;i<steps;i++){const t=performance.now();updateNavMeshAgents(units,dt,'3d');costs.push(performance.now()-t)}
 const invalid=units.filter(o=>![o.x,o.y,o.elevation3d].every(Number.isFinite)).length;
 const accepted=orders.filter(o=>o.accepted).length;
 const moved=units.filter((o,i)=>Math.hypot(agentPoint(o,'3d').x-starts[i].x,agentPoint(o,'3d').y-starts[i].y)>1).length;
 const arrived=units.filter(o=>{const s=agentState(o),p=agentPoint(o,'3d');return s.destination&&Math.hypot(p.x-s.destination.x,p.y-s.destination.y)<=2}).length;
 report.cases.push({count,accepted,moved,arrived,invalid,orderMs:{total:orderTimes.reduce((a,b)=>a+b,0),p95:quantile(orderTimes,.95)},updateMs:{p50:quantile(costs,.5),p95:quantile(costs,.95),max:Math.max(...costs)},passed:invalid===0&&accepted===count&&moved===count});
 console.log(JSON.stringify(report.cases.at(-1)));
}
report.passed=report.cases.every(c=>c.passed);
await mkdir('.validation-tools/perf-rts',{recursive:true});
await writeFile('.validation-tools/perf-rts/navigation.json',JSON.stringify(report,null,2));
if(!report.passed)process.exitCode=1;

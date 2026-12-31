// Deterministic NavMesh scale bench: 50/100/200/300 units crossing a field
// of carved obstacles (the existing navigation bench is flat and obstacle
// free, and never measures the 200/300 tiers Hardi asked for). Workload is
// fully seeded: same layout, same orders, fixed dt; only time is measured.
// No absolute millisecond gate here: shared runners are too noisy. The
// report carries p50/p95/max, the 300/100 scaling ratio (linear = 3,
// quadratic = 9) and a position checksum so correctness is comparable.
import {writeFile,mkdir} from 'node:fs/promises';
import {defaultNavMeshAgent,setGroupDestination,updateNavMeshAgents,agentState,agentPoint} from '../js/core/nav-mesh-agent.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';

export const SCALE_TIERS=[50,100,200,300];
const quantile=(a,q)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.ceil(a.length*q)-1)]:0;
const median=a=>quantile(a,.5);

// Seeded layout: two staggered walls with gaps plus scattered blocks, all
// carved NavMesh obstacles between the start grid and the destinations.
export function scaleScene(count){
 const units=Array.from({length:count},(_,i)=>({id:i+1,name:'Agent '+(i+1),type:'mesh3d',x:(i%10)*96,y:Math.floor(i/10)*96,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()}));
 const obstacles=[];
 let id=100000;
 const wall=(x,gaps)=>{for(let y=-512;y<6144;y+=256){if(gaps.some(g=>Math.abs(y-g)<384))continue;obstacles.push({id:id++,name:'Wall',type:'mesh3d',x,y,w:64,h:256,depth3d:256,elevation3d:0,navMeshObstacle:{enabled:true,carve:true}})}};
 wall(1200,[768,3072]);
 wall(2200,[1536,3840]);
 let seed=1234567;const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 for(let i=0;i<120;i++){const band=i%2?2400:1400;obstacles.push({id:id++,name:'Block',type:'mesh3d',x:band+Math.floor(rand()*7)*96,y:576+(i%6)*576+Math.floor(rand()*2)*96,w:96,h:96,depth3d:96,elevation3d:0,navMeshObstacle:{enabled:true,carve:true}})}
 return {units,entities:[...units,...obstacles],obstacleCount:obstacles.length};
}

export function runScaleCase(count,{steps=600,dt=1/60}={}){
 const {units,entities,obstacleCount}=scaleScene(count);
 const starts=units.map(o=>agentPoint(o,'3d')),orders=[],orderTimes=[];
 for(let i=0;i<count;i+=50){
  const group=units.slice(i,i+50),center={x:3400,y:Math.floor(i/50)*768+192};
  const t=performance.now();orders.push(...setGroupDestination(entities,group,center,'3d',{shape:'grid',spacing:96}));orderTimes.push(performance.now()-t);
 }
 const costs=[];let repaths=0;const lastPath=new Map(units.map(o=>[o,agentState(o)?.path]));
 for(let i=0;i<steps;i++){
  const t=performance.now();updateNavMeshAgents(entities,dt,'3d');costs.push(performance.now()-t);
  for(const o of units){const path=agentState(o)?.path;if(path&&path!==lastPath.get(o)){repaths++;lastPath.set(o,path)}}
 }
 const invalid=units.filter(o=>![o.x,o.y,o.elevation3d].every(Number.isFinite)).length;
 const accepted=orders.filter(o=>o.accepted).length;
 const moved=units.filter((o,i)=>Math.hypot(agentPoint(o,'3d').x-starts[i].x,agentPoint(o,'3d').y-starts[i].y)>1).length;
 const arrived=units.filter(o=>{const s=agentState(o),p=agentPoint(o,'3d');return s.destination&&Math.hypot(p.x-s.destination.x,p.y-s.destination.y)<=2}).length;
 const checksum=units.reduce((sum,o)=>{const p=agentPoint(o,'3d');return (sum+Math.round(p.x*10)*31+Math.round(p.y*10))>>>0},0);
 return {count,obstacles:obstacleCount,steps,accepted,moved,arrived,invalid,repaths,checksum,
  orderMs:{total:orderTimes.reduce((a,b)=>a+b,0),p95:quantile(orderTimes,.95)},
  updateMs:{p50:quantile(costs,.5),p95:quantile(costs,.95),max:Math.max(...costs),over8ms:costs.filter(c=>c>8).length,over16ms:costs.filter(c=>c>16.67).length},
  passed:invalid===0&&accepted===count&&moved===count};
}

export function scalingRatio(cases){
 const at=n=>cases.find(c=>c.count===n)?.updateMs.p95;
 const a=at(100),b=at(300);
 return a>0&&b>0?b/a:null;
}

if(import.meta.url===new URL(process.argv[1],'file://').href||process.argv[1]?.endsWith('perf-rts-scale.mjs')){
 const repetitions=Math.max(1,Number(process.argv.find(a=>a.startsWith('--repetitions='))?.split('=')[1])||3);
 const cases=[];
 for(const count of SCALE_TIERS){
  const runs=Array.from({length:repetitions},()=>runScaleCase(count));
  const best=runs[0];
  cases.push({...best,repetitions,updateMs:{...best.updateMs,p95:median(runs.map(r=>r.updateMs.p95)),p50:median(runs.map(r=>r.updateMs.p50))},orderMs:{total:median(runs.map(r=>r.orderMs.total)),p95:median(runs.map(r=>r.orderMs.p95))},checksumStable:runs.every(r=>r.checksum===best.checksum)});
  console.log(JSON.stringify(cases.at(-1)));
 }
 const report={schema:'warlike.perf-rts.scale.v1',version:ENGINE_VERSION,tiers:SCALE_TIERS,repetitions,scalingRatioP95_300over100:scalingRatio(cases),cases,
  limitations:['Synthetic carved-obstacle field; no animation, scripts RTS, vehicle dynamics or GPU rendering.','Native WASM pathfinding is not initialised in Node: this measures the JS fallback, pinned for reproducibility.','Times are report-only; no absolute gate on shared runners. Linear scaling ratio = 3, quadratic = 9.'],
  passed:cases.every(c=>c.passed&&c.checksumStable)};
 console.log(JSON.stringify({scalingRatioP95_300over100:report.scalingRatioP95_300over100,passed:report.passed}));
 await mkdir('.validation-tools/perf-rts',{recursive:true});
 await writeFile('.validation-tools/perf-rts/scale.json',JSON.stringify(report,null,2));
 if(!report.passed)process.exitCode=1;
}

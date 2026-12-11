// CPU-only Animator benchmark. No renderer, GPU, physics, or assets are loaded.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {cpus,platform,arch} from 'node:os';
import {pathToFileURL} from 'node:url';
import {stepAnimator,inspectAnimatorGraph,resetAnimators} from '../js/core/animator-graph.js';

export const scenarios=['blend1d','blend2d','graph32','layers4'];
const dt=1/60;
const state=(id,clip)=>({id,name:id,clip,duration:.4,speed:1,loop:true,events:[{time:.25,type:'signal',value:'bench-marker'}]});
const condition=(parameter,value)=>({parameter,operator:'==',value});
export function createBenchmarkGraph(scenario){
 if(!scenarios.includes(scenario))throw Error('Unknown scenario: '+scenario);
 const idle=state('idle','idle'),active=state('active','walk');
 idle.blend=[{clip:'idle',threshold:0},{clip:'walk',threshold:2},{clip:'run',threshold:4}];idle.parameter='speed';
 if(scenario!=='blend1d'){
  delete idle.blend;delete idle.parameter;
  idle.blend2d=Array.from({length:16},(_,i)=>({clip:'motion-'+i,x:i%4-1.5,y:Math.floor(i/4)-1.5}));idle.parameterX='moveX';idle.parameterY='moveY';
 }
 const graph={enabled:true,entry:'idle',states:[idle,active],transitions:[
  {from:'idle',to:'active',conditions:[condition('phase',true)],blend:.12},
  {from:'active',to:'idle',conditions:[condition('phase',false)],blend:.12}
 ],parameters:[{name:'phase',type:'bool',default:false},{name:'blocked',type:'bool',default:false}],layers:[]};
 if(scenario==='graph32'||scenario==='layers4'){
  graph.states.push(...Array.from({length:30},(_,i)=>state('extra-'+i,'clip-'+i)));
  // Force the rejected Any State path before the two real transitions.
  graph.transitions.unshift(...Array.from({length:94},(_,i)=>({from:'*',to:'extra-'+(i%30),conditions:[condition('blocked',true)],blend:.1})));
 }
 if(scenario==='layers4'){
  for(let i=0;i<4;i++){
   const machine=structuredClone(graph);delete machine.parameters;delete machine.layers;
   graph.layers.push({name:'Layer '+(i+1),clip:'idle',mode:'override',weight:.25,speed:1,stateMachine:machine});
  }
 }
 return graph;
}
const quantile=(values,p)=>values[Math.max(0,Math.ceil(values.length*p)-1)];
const memory=()=>{const {heapUsed,rss,external}=process.memoryUsage();return {heapUsed,rss,external}};
const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]]));
export function benchmarkAnimator({scenario,count,frames=120,warmup=30}){
 assert.ok(scenarios.includes(scenario));assert.ok(Number.isInteger(count)&&count>=1&&count<=1000);
 assert.ok(Number.isInteger(frames)&&frames>=1&&frames<=600);
 assert.ok(Number.isInteger(warmup)&&warmup>=0&&warmup<=120);
 resetAnimators();globalThis.gc?.();const before=memory();
 const graph=createBenchmarkGraph(scenario);assert.deepEqual(inspectAnimatorGraph(graph),[]);
 // Shared authored configuration, isolated per-owner state and parameters.
 const owners=Array.from({length:count},(_,i)=>({id:i,x:0,y:0,elevation3d:0,animatorGraph:graph,animatorParameters:{}}));
 let events=0,transitions=0,samples=0,steps=0,layerFrames=0,checksum=0;
 const options={mode:'3d',onEvent:()=>{events++}};
 const runFrame=t=>{
  const phase=Math.floor(t/20)%2===1;
  for(let i=0;i<owners.length;i++){
   const owner=owners[i],p=owner.animatorParameters,angle=(t+i%13)*.09;
   p.phase=phase;p.speed=2+Math.sin(angle)*1.8;p.moveX=Math.cos(angle)*1.4;p.moveY=Math.sin(angle)*1.4;
   const f=stepAnimator(owner,dt,options);
   assert.ok(f,'Animator must produce a frame');
   steps++;if(f.inTransition)transitions++;samples+=f.samples.length;
   checksum+=f.normalizedTime+f.samples.reduce((sum,s)=>sum+s.weight,0);
   for(const l of f.layers||[]){if(l.frame){layerFrames++;if(l.frame.inTransition)transitions++;samples+=l.frame.samples.length;checksum+=l.frame.normalizedTime;}}
  }
 };
 try{
  for(let t=0;t<warmup;t++)runFrame(t);
  events=transitions=samples=steps=layerFrames=checksum=0;
  globalThis.gc?.();const warm=memory(),cpu=process.cpuUsage(),started=performance.now(),times=[];
  for(let t=warmup;t<warmup+frames;t++){const start=performance.now();runFrame(t);times.push(performance.now()-start);}
  const elapsedMs=performance.now()-started,cpuTime=process.cpuUsage(cpu);
  const post=memory();globalThis.gc?.();const retained=memory();times.sort((a,b)=>a-b);
  assert.equal(steps,count*frames);assert.equal(layerFrames,scenario==='layers4'?4*steps:0);assert.ok(Number.isFinite(checksum));
  return {scenario,count,frames,warmup,dt,steps,layerFrames,samples,transitionFrames:transitions,events,checksum,
   wallMs:{total:elapsedMs,mean:elapsedMs/frames,p50:quantile(times,.5),p95:quantile(times,.95),max:times.at(-1),perOwnerStep:elapsedMs/steps},
   cpuMs:{user:cpuTime.user/1000,system:cpuTime.system/1000,total:(cpuTime.user+cpuTime.system)/1000},
   memoryBytes:{before,warm,post,retained,retainedDelta:delta(before,retained),measuredIntervalDelta:delta(warm,post)},
   forcedGc:typeof globalThis.gc==='function'};
 }finally{resetAnimators();}
}
function cli(){
 const args=process.argv.slice(2),read=(key,fallback)=>{const a=args.find(x=>x.startsWith('--'+key+'='));return a?a.slice(key.length+3):fallback;};
 const counts=String(read('counts','1,50,100,250,500')).split(',').map(Number),frames=Number(read('frames','120')),warmup=Number(read('warmup','30'));
 const cases=String(read('scenarios',scenarios.join(','))).split(',');
 const report={schema:1,environment:{node:process.version,platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,forcedGc:typeof globalThis.gc==='function'},results:[]};
 for(const scenario of cases)for(const count of counts)report.results.push(benchmarkAnimator({scenario,count,frames,warmup}));
 console.log(JSON.stringify(report,null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)cli();

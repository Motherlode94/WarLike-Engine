import assert from 'node:assert/strict';
import {writeFile,mkdir,rm} from 'node:fs/promises';
import {createProductionValidationScene} from '../js/core/production-validation-scene.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
import {exportScene,serve,launch,play,until,inspectBenchmarkGpu} from './ws-export-browser.mjs';
const budgets=[20,50,100,250,500,1000],out=process.env.WARLIKE_PERF_GPU==='hardware'?'.validation-tools/perf-rts-hardware':'.validation-tools/perf-rts';
const hardware=process.env.WARLIKE_PERF_GPU==='hardware';
await mkdir(out,{recursive:true});
const template=createProductionValidationScene().entities.find(o=>o.model3dId==='quaternius-ual1-mannequin');
assert.ok(template);
const report={schema:'warlike.perf-rts.animation.v1',version:ENGINE_VERSION,renderer:hardware?'Chromium hardware requested':'Chromium SwiftShader',hardwareRequested:hardware,cases:[],limitations:['Shared GLB asset; no navigation or dynamic bodies.','Exported player only; editor Play comparison is separate.','GPU identity recorded per case; JS heap is not VRAM.','Frame visibility includes shadow passes. No LOD or transition performance certification.']};
const browser=await launch({hardware});
report.browserVersion=browser.version();
try{
 for(const count of budgets){
  let folder,server,context,page,profiling=false,stage='setup',orderEvidence=null;const errors=[];
  try{
   const side=Math.ceil(Math.sqrt(count)),spacing=128,span=side*spacing;
   const entities=Array.from({length:count},(_,i)=>({...structuredClone(template),id:i+1,name:'UAL '+(i+1),x:(i%side)*spacing,y:Math.floor(i/side)*spacing}));
   entities.push({id:count+1,name:'QA camera',type:'object',x:span/2,y:span/2,elevation3d:span/64+8,w:16,h:16,depth3d:16,rotation:0,rotationX3d:90,collision3d:false,sceneCamera3d:{enabled:true,mode:'fixed',orientation:'unity',projection:'orthographic',orthographicSize:span/128+2,nearClip:.1,farClip:200}});
   folder=await exportScene({entities,mode:'3d',id:'perf-anim-'+count,title:'PERF.RTS.02 '+count});
   const served=await serve(folder);server=served.server;
   context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1});
   stage='boot';page=await play(context,served.origin,{errors});
   stage='gpu-verification';
   const gpu=await inspectBenchmarkGpu(page);report.gpuChecks??=[];report.gpuChecks.push({count,...gpu});
   if(hardware)assert.ok(gpu.verified,'Physical GPU not identified: '+JSON.stringify(gpu));
   await page.evaluate(async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');view3d.dynamicResolution=false;view3d.renderScale=1;});
   const inspect=async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {animationGeometry}=await globalThis.__WARLIKE_IMPORT__('js/core/skeletal-animation.js');const {renderedRecently}=await globalThis.__WARLIKE_IMPORT__('js/core/render-visibility.js');const units=state.entities.filter(o=>o.model3dId==='quaternius-ual1-mannequin');return {count:units.length,loaded:units.filter(o=>!!animationGeometry(o)).length,animated:units.filter(o=>Number.isFinite(o._animatorFrame?.normalizedTime)).length,visible:units.filter(renderedRecently).length,time:units.map(o=>o._animatorFrame?.normalizedTime??null)}};
   stage='asset-readiness';
   await until(page,async expected=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {animationGeometry}=await globalThis.__WARLIKE_IMPORT__('js/core/skeletal-animation.js');const units=state.entities.filter(o=>o.model3dId==='quaternius-ual1-mannequin');return units.length===expected&&units.every(o=>animationGeometry(o)&&Number.isFinite(o._animatorFrame?.normalizedTime))},count,{timeout:240000});
   const before=await page.evaluate(inspect);
   stage='profiling';
   await page.evaluate(async()=>{const {startProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');startProfiler()});profiling=true;
   await until(page,async()=>{const {runtimeProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const r=runtimeProfiler.report();return r.frames>=30&&r.stages.animation?.calls>0&&r.samples.some(s=>s.drawCalls>0)},null,{timeout:300000});
   stage='collect';
   const after=await page.evaluate(inspect);
   const result=await page.evaluate(async()=>{const {runtimeProfiler,stopProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const {samples,...summary}=runtimeProfiler.report();stopProfiler();const c=document.querySelector('#canvas3d');return {...summary,canvas:[c.width,c.height],drawCallsMax:Math.max(...samples.map(s=>s.drawCalls)),trianglesMax:Math.max(...samples.map(s=>s.triangles))}});
   const advanced=after.time.filter((v,i)=>Number.isFinite(v)&&v!==before.time[i]).length;
   assert.deepEqual(errors,[]);assert.equal(after.loaded,count);assert.equal(after.animated,count);assert.equal(advanced,count);assert.ok(after.visible>0&&result.trianglesMax>0);assert.deepEqual(result.canvas,[1920,1080]);
   report.cases.push({count,passed:true,loaded:after.loaded,animated:after.animated,visible:after.visible,advanced,...result});
  }catch(error){
   // A partial sample is evidence, never a successful 30-frame benchmark.
   let partial=null,partialError=null;
   if(page&&profiling&&!page.isClosed()){
    let timer;
    try{
     partial=await Promise.race([page.evaluate(async()=>{const {runtimeProfiler,stopProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const {samples,...summary}=runtimeProfiler.report();stopProfiler();return {...summary,drawCallsMax:samples.length?Math.max(...samples.map(s=>s.drawCalls)):null,trianglesMax:samples.length?Math.max(...samples.map(s=>s.triangles)):null}}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Partial profile unavailable within 45s')),45000)})]);
    }catch(captureError){partialError=String(captureError)}finally{clearTimeout(timer)}
   }
   report.cases.push({count,passed:false,stage,error:String(error),errors,...(orderEvidence||{}),partial,partialError});
  }
  finally{await writeFile(out+'/animation.json',JSON.stringify(report,null,2));await context?.close();server?.closeAllConnections();server?.close();if(folder)await rm(folder,{recursive:true,force:true})}
 }
}finally{await browser.close()}
report.passed=report.cases.length===budgets.length&&report.cases.every(c=>c.passed);
await writeFile(out+'/animation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;

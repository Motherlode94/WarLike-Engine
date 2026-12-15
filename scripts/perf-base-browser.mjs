import assert from 'node:assert/strict';
import {writeFile,mkdir,rm} from 'node:fs/promises';
import {createPhysicsValidationScene} from '../js/core/physics-validation-scene.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
const budgets=[20,50,100,250,500,1000],out='.validation-tools/perf-base';
await mkdir(out,{recursive:true});
const report={schema:'warlike.perf-base.browser.v1',version:ENGINE_VERSION,renderer:'Chromium SwiftShader software GPU',cases:[],limitations:['Synthetic physics bodies, not animated RTS units or collective navigation.','Software GPU; no hardware GPU/VRAM claim.','JS heap if available, not total browser memory.']};
const browser=await launch();
try{
 for(const bodies of budgets){
  let folder,server,context;
  const errors=[];
  try{
   const {entities}=createPhysicsValidationScene({bodies});
   folder=await exportScene({entities,mode:'3d',id:'perf-'+bodies,title:'PERF.BASE '+bodies,project:{physics3d:'rapier'}});
   const served=await serve(folder);server=served.server;
   context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1});
   const page=await play(context,served.origin,{errors});
   await page.evaluate(async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');view3d.dynamicResolution=false;view3d.renderScale=1;});
   await page.waitForTimeout(1000);
   await page.evaluate(async()=>{const {startProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');startProfiler()});
   await until(page,async()=>{const {runtimeProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const r=runtimeProfiler.report();return r.frames>=60&&r.stages.physics3d?.calls>0&&r.samples.some(s=>s.drawCalls>0)},null,{timeout:240000});
   const result=await page.evaluate(async()=>{const {runtimeProfiler,stopProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const r=runtimeProfiler.report();stopProfiler();const c=document.querySelector('#canvas3d');const {samples,...summary}=r;return {...summary,canvas:[c.width,c.height],heapBytes:samples.at(-1)?.heapBytes??null,drawCallsMax:Math.max(...samples.map(s=>s.drawCalls)),trianglesMax:Math.max(...samples.map(s=>s.triangles))}});
   assert.deepEqual(errors,[]);
   assert.ok(result.averageFps>0&&result.drawCallsMax>0);
   report.cases.push({bodies,passed:true,...result});
  }catch(error){report.cases.push({bodies,passed:false,error:String(error),errors});}
  finally{await context?.close();server?.closeAllConnections();server?.close();if(folder)await rm(folder,{recursive:true,force:true});await writeFile(out+'/browser.json',JSON.stringify(report,null,2));}
 }
}finally{await browser.close()}
report.passed=report.cases.length===budgets.length&&report.cases.every(c=>c.passed);
await writeFile(out+'/browser.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;

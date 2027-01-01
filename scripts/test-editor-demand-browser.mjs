// Run with WARLIKE_CHROMIUM=/path/to/chromium node scripts/test-editor-demand-browser.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';

const browser=await launch();
const {server,origin}=await serve(path.resolve(import.meta.dirname,'..'));
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.draws={};
  for(const [proto,method,id] of [
   [WebGLRenderingContext.prototype,'clear','canvas3d'],
   [WebGL2RenderingContext.prototype,'clear','canvas3d'],
   [CanvasRenderingContext2D.prototype,'clearRect','canvas']
  ]){
   const original=proto[method];
   proto[method]=function(...args){
    if(this.canvas.id===id)draws[id]=(draws[id]||0)+1;
    return original.apply(this,args);
   };
  }
 });
 await page.goto(origin);
 await page.waitForSelector('#hubOverlay');
 assert.equal(await page.locator('#hubOverlay').evaluate(el=>getComputedStyle(el).backdropFilter),'none');
 for(const mode of ['3d','2d']){
  const id=mode==='3d'?'canvas3d':'canvas';
  const count=()=>page.evaluate(id=>draws[id]||0,id);
  const wake=async before=>page.waitForFunction(([id,before])=>draws[id]>before,[id,before],{timeout:8000});
  const idle=async()=>{
   await page.waitForTimeout(1400);
   const before=await count();
   await page.waitForTimeout(800);
   assert.equal(await count(),before,mode+' idle');
  };
  await page.evaluate(async mode=>{
   const {createProject}=await import('/js/core/project-hub.js');
   const {state,notify}=await import('/js/core/state.js');
   createProject('Demand '+mode,mode);
   if(mode==='3d')state.entities=(await import('/js/core/clean-starter-scene.js')).createCleanStarterScene3d();
   notify();
  },mode);
  await idle();
  const closed=await count();
  await page.click('#hubClose');
  await wake(closed);
  await idle();
  const resting=await count();
  await page.locator('#'+id).hover();
  await page.mouse.wheel(0,-120);
  await wake(resting);
  await idle();
  const changed=await count();
  await page.evaluate(async()=> (await import('/js/core/state.js')).notify());
  await wake(changed);
  if(mode==='3d'){
   await page.click('#play');
   await page.waitForFunction(async()=> (await import('/js/core/state.js')).state.playing);
   await page.waitForTimeout(900);
   await wake(await count());
   await page.click('#play');
   await page.waitForFunction(async()=> !(await import('/js/core/state.js')).state.playing);
   await idle();
  }
  await page.click('#hubOpen');
  await page.waitForSelector('#hubOverlay');
  await idle();
  console.log(mode,'OK');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}

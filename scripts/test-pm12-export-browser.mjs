import assert from 'node:assert/strict';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';
const output='.validation-tools/pm12-export';
await mkdir(output,{recursive:true});
const report={result:'FAIL',checks:[],errors:[]};
let browser;
try{
 browser=await launch();
 for(const mode of ['2d','3d']){
  const source=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int count;
 public bool ready;
 void Start(){
  GameObject[] found = Placement.ObjectsInRadius(new Vector3(0.5f,-1f,0.5f),2f);
  count = found.Length;
  ready = true;
 }
}`;
  const near={id:1,name:'Near',type:'object',...(mode==='3d'?{assetId:'primitive-cube'}:{}),x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0};
  const entities=[near,{...near,id:2,name:'Far',x:640},{...near,id:3,name:'Probe',visible:false,warScripts:[{scriptId:'probe',name:'Probe.wls',source,enabled:true,values:{},unityAxes:true}]}];
  const folder=await exportScene({entities,mode,id:'pm12-'+mode,project:{scripts:[{id:'probe',name:'Probe.wls',language:'warscript',source,revision:1}]}});
  const {server,origin}=await serve(folder);
  const context=await browser.newContext();
  try{
   const page=await context.newPage();
   page.on('pageerror',e=>report.errors.push(e.message));
   await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'Jouer',exact:true}).click();
   // This fixture always contains a script: wait for explicit authorization.
   // Trust may be requested after startup; handle it while polling the actual session.
   const deadline=Date.now()+120000;
   let startup;
   do {
    if(await page.locator('#scriptTrustAllow').isVisible())await page.locator('#scriptTrustAllow').click();
    startup=await page.evaluate(async()=>{const {runtimeSession}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js');const {gameSession}=await globalThis.__WARLIKE_IMPORT__('js/core/game-session.js');const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return {phase:runtimeSession.phase,error:runtimeSession.error,notice:gameSession.notice,playing:state.playing}});
    if(startup.error||(!startup.playing&&startup.notice))throw Error('Startup '+mode+': '+JSON.stringify(startup));
    if(startup.phase==='ready')break;
    await page.waitForTimeout(100);
   }while(Date.now()<deadline);
   assert.equal(startup.phase,'ready',JSON.stringify(startup));
   await until(page,async()=>{
    const {runtimeSession}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js');
    if(runtimeSession.error)throw Error(runtimeSession.error);
    return runtimeSession.phase==='ready';
   },null,{timeout:120000});
   const result=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const f=state.entities.find(o=>o.id===3)?.warScripts?.[0]?.runtime?.fields;return f?.ready?f:null},null,{timeout:60000});
   assert.equal(result.count,1,mode+' placement query in standalone export');
   report.checks.push(mode+' standalone export: placement query returned exactly one object');
   await page.screenshot({path:output+'/'+mode+'.png'});
  }finally{await context.close();server.closeAllConnections();await new Promise(r=>server.close(r));await rm(folder,{recursive:true,force:true})}
 }
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(e){report.error=String(e.stack||e);process.exitCode=1}
finally{await browser?.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))}

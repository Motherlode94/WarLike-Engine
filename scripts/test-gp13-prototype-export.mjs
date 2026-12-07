import assert from 'node:assert/strict';
import {readFile,rm,mkdir,writeFile} from 'node:fs/promises';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';
const output='.validation-tools/gp13-prototypes';
await mkdir(output,{recursive:true});
const report={result:'FAIL',checks:[],errors:[]};
let browser,server,folder;
try{
 const mission=await readFile(new URL('../examples/gameplay/2d/PlatformerMission.wls',import.meta.url),'utf8');
 const driver=`using UnityEngine;
 public class TestMissionDriver : MonoBehaviour {
 public GameObject manager;
 public bool lockedExit;
 public bool unlockedExit;
 void Start(){
  PlatformerMission m=manager.GetComponent<PlatformerMission>();
  m.Finish(); lockedExit=!m.completed;
  m.Collect(); m.Finish(); unlockedExit=m.completed;
 }
 }`;
 const entities=[{id:1,name:'Mission',type:'object',x:0,y:0,w:16,h:16,warScripts:[{scriptId:'mission',name:'PlatformerMission.wls',enabled:true,unityAxes:true,values:{requiredCollectibles:1}}]},
 {id:2,name:'Driver',type:'object',x:40,y:0,w:16,h:16,warScripts:[{scriptId:'driver',name:'TestMissionDriver.wls',enabled:true,unityAxes:true,values:{manager:1}}]}];
 folder=await exportScene({entities,mode:'2d',id:'gp13-prototypes',project:{scripts:[{id:'mission',name:'PlatformerMission.wls',language:'warscript',source:mission,revision:1},{id:'driver',name:'TestMissionDriver.wls',language:'warscript',source:driver,revision:1}]}});
 const served=await serve(folder);server=served.server;browser=await launch();
 const context=await browser.newContext(),page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===served.origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(served.origin+'/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Jouer',exact:true}).click();
 const deadline=Date.now()+120000;let ready=false;
 while(Date.now()<deadline){
  if(await page.locator('#scriptTrustAllow').isVisible())await page.locator('#scriptTrustAllow').click();
  ready=await page.evaluate(async()=>{const {runtimeSession}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-session.js');if(runtimeSession.error)throw Error(runtimeSession.error);return runtimeSession.phase==='ready'});
  if(ready)break;await page.waitForTimeout(100);
 }
 assert.equal(ready,true);
 const result=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const m=state.entities.find(o=>o.id===1)?.warScripts?.[0]?.runtime?.fields;const d=state.entities.find(o=>o.id===2)?.warScripts?.[0]?.runtime?.fields;return d?.unlockedExit?{collected:m.collected,completed:m.completed,locked:d.lockedExit}:null},null,{timeout:30000});
 assert.deepEqual(result,{collected:1,completed:true,locked:true});
 assert.deepEqual(report.errors,[]);report.checks.push('Actual PlatformerMission script executes in offline exported Web player');report.result='PASS';
 await page.screenshot({path:output+'/export.png'});
}catch(error){report.errors.push(String(error.stack||error));throw error}
finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r))}if(folder)await rm(folder,{recursive:true,force:true});await writeFile(output+'/report.json',JSON.stringify(report,null,2))}

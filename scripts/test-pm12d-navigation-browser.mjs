import assert from 'node:assert/strict';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {exportScene,serve,launch,until} from './ws-export-browser.mjs';
const output='.validation-tools/pm12d-navigation';
await mkdir(output,{recursive:true});
const report={result:'FAIL',checks:[],errors:[]};
let browser;
try{
 browser=await launch();
 for(const mode of ['3d']){
  const source=`using UnityEngine;
public class GroupProbe : MonoBehaviour {
 public int accepted;
 public bool ready;
 void Start(){
  GameObject[] members = GameObject.FindGameObjectsWithTag("Travel");
  accepted = Navigation.SetGroupDestination(members,new Vector3(8f,0f,5f),"line",2f);
  ready = true;
 }
}`;
  const units=[1,2].map((id,i)=>({id,name:'Agent'+id,type:'object',assetId:'primitive-capsule',tags:['Travel'],x:i*192,y:0,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:{enabled:true,speed:4,acceleration:12,angularSpeed:360,radius:.25,height:1,stoppingDistance:.15,autoBraking:true}}));
  const entities=[...units,{id:3,name:'Manager',type:'object',x:0,y:0,w:16,h:16,visible:false,warScripts:[{scriptId:'probe',name:'GroupProbe.wls',source,enabled:true,values:{},unityAxes:true}]}];
  const folder=await exportScene({entities,mode,id:'pm12d-navigation',project:{scripts:[{id:'probe',name:'GroupProbe.wls',language:'warscript',source,revision:1}]}});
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
   assert.equal(result.accepted,2,'both group members accepted');
   const positions=async()=>{
    const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');
    const {agentState}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');
    return [1,2].map(id=>{
     const o=state.entities.find(e=>e.id===id),a=agentState(o);
     return {x:(o.x+o.w/2)/64,z:(o.y+o.depth3d/2)/64,goal:a.destination?{x:a.destination.x/64,z:a.destination.y/64}:null,speed:Math.hypot(a.vx,a.vy)/64,path:a.path.length,failed:a.failed};
    });
   };
   const assigned=await page.evaluate(positions);
   assert.ok(assigned.every(a=>a.goal&&!a.failed),'each agent has an assigned destination');
   assert.ok(Math.abs(Math.hypot(assigned[0].goal.x-assigned[1].goal.x,assigned[0].goal.z-assigned[1].goal.z)-2)<.01,'assigned line spacing is 2 m');
   const arrived=await until(page,new Function('return ('+positions.toString()+')().then(p=>p.every(a=>a.goal&&!a.failed&&a.path===0&&a.speed<.02&&Math.hypot(a.x-a.goal.x,a.z-a.goal.z)<.25)?p:null)'),null,{timeout:60000});
   assert.ok(Math.abs((arrived[0].x+arrived[1].x)/2-8)<.35);
   assert.ok(Math.abs((arrived[0].z+arrived[1].z)/2-5)<.35);
   assert.ok(Math.hypot(arrived[0].x-arrived[1].x,arrived[0].z-arrived[1].z)>1.5);
   await page.waitForTimeout(1000);
   const settled=await page.evaluate(positions);
   for(let i=0;i<2;i++){
    assert.deepEqual(settled[i].goal,assigned[i].goal,'assigned slot unchanged');
    assert.ok(settled[i].speed<.02&&Math.hypot(settled[i].x-arrived[i].x,settled[i].z-arrived[i].z)<.05,'agent remains stopped at its assigned slot');
   }
   report.checks.push('3D standalone: two agents accept a line formation and settle at distinct slots');
   await page.screenshot({path:output+'/'+mode+'.png'});
  }finally{await context.close();server.closeAllConnections();await new Promise(r=>server.close(r));await rm(folder,{recursive:true,force:true})}
 }
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(e){report.error=String(e.stack||e);process.exitCode=1}
finally{await browser?.close();await writeFile(output+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))}

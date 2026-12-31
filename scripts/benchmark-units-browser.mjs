// Performance of the editor and of Play as a scene grows: 50, 100, 200 and 300 animated 3D units in squads, each with a
// NavMeshAgent and four WarScripts that read each other every frame. Reports milliseconds of CPU per action and per
// image, stage by stage; the time of the graphics card is not measured (a CI machine draws in software).
// WARLIKE_UNITS=50,100 limits the sizes. WARLIKE_CHROMIUM: browser. Report: .validation-tools/benchmark-units/report.json
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/benchmark-units');await mkdir(out,{recursive:true});
const sizes=(process.env.WARLIKE_UNITS||'50,100,200,300').split(',').map(Number);
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const scripts={
 UnitHealth:'public class UnitHealth : MonoBehaviour { public float life = 100f; public bool Alive(){ return life > 0f; } void Update(){ life = Mathf.Min(100f, life + Time.deltaTime); } }',
 UnitTeam:'public class UnitTeam : MonoBehaviour { public int team = 0; public bool Enemy(int other){ return other != team; } }',
 UnitMove:'using UnityEngine.AI; public class UnitMove : MonoBehaviour { public float range = 12f; private NavMeshAgent agent; private Vector3 home; private float next = 0f; void Start(){ agent = GetComponent<NavMeshAgent>(); home = transform.position; next = Random.Range(0f, 4f); } void Update(){ next -= Time.deltaTime; if (next > 0f) return; next = 4f; agent.SetDestination(home + new Vector3(Random.Range(-range, range), 0f, Random.Range(-range, range))); } }',
 UnitSight:'public class UnitSight : MonoBehaviour { public GameObject target; public float distance = 0f; private float next = 0f; void Start(){ next = Random.Range(0f, 1f); } void Update(){ if (target != null) distance = Vector3.Distance(transform.position, target.transform.position); next -= Time.deltaTime; if (next > 0f) return; next = 1f; UnitTeam mine = GetComponent<UnitTeam>(); float best = 9999f; foreach (GameObject unit in GameObject.FindGameObjectsWithTag("Unit")) { UnitTeam other = unit.GetComponent<UnitTeam>(); if (other == null || !mine.Enemy(other.team)) continue; UnitHealth health = unit.GetComponent<UnitHealth>(); if (health == null || !health.Alive()) continue; float d = Vector3.Distance(transform.position, unit.transform.position); if (d < best) { best = d; target = unit; } } } }'};
const server=await serve(root),browser=await launch(),report={test:'benchmark-units',sizes:{}};
try{
 for(const units of sizes){
  const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();page.setDefaultTimeout(60000);page.on('dialog',d=>d.accept());const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await run(page,`return (await ${L('core/project-hub.js')}).createProject('Benchmark','3d')`);await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
  await run(page,`const [{state,notify},{gameProject},h,{updateEditorEntityHierarchy3d},{focusScene3d}]=await Promise.all([${L('core/state.js')},${L('core/game-project.js')},${L('core/history.js')},${L('core/scene-graph-v2.js')},${L('core/viewport-3d-shared.js')}]);
   const names=Object.keys(arg.scripts);gameProject.scripts=names.map(n=>({id:'bench-'+n,name:n+'.wls',language:'warscript',source:'using UnityEngine; '+arg.scripts[n],revision:1,updatedAt:0}));
   const list=[{id:1,name:'Ground',type:'mesh3d',assetId:'primitive-platform',shape:'box',meshShape:'slab',x:-9600,y:-9600,elevation3d:-.25,w:19200,h:16,depth3d:19200,rotation:0,color:'#6d7f6a',collision3d:true,solid3d:true,collider3d:{enabled:true,shape:'box'},parentId:null}];let id=2;
   const models=['rifleman','light','heavy','officer','scout','medic','engineer','support'];let squad=null;
   for(let k=0;k<arg.units;k++){const s=Math.floor(k/10),col=s%6,row=Math.floor(s/6),team=s%2;
    if(k%10===0){squad=id++;list.push({id:squad,name:'Squad '+(s+1),type:'object',x:(col*14-35)*64,y:(row*14-28)*64,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,visible:false,collision3d:false,parentId:null})}
    const model='warlike-military-'+(team?'steppe':'fluvia')+'-'+models[k%8];
    list.push({id:id++,name:'Unit '+(k+1),type:'mesh3d',assetId:model,model3dId:model,meshShape:'glb',x:(col*14-35+(k%5)*2.4)*64,y:(row*14-28+Math.floor(k%10/5)*2.4)*64,elevation3d:0,w:120,h:118,depth3d:28,rotation:0,color:'#ffffff',collision3d:false,tags:['Unit'],parentId:squad,
     navMeshAgent:{enabled:true,speed:3.5,angularSpeed:240,acceleration:8,stoppingDistance:.2,radius:.4,height:1.8,updateRotation:true,travelMode:'land'},
     scripts:names.map(n=>'bench-'+n),warScripts:names.map(n=>({scriptId:'bench-'+n,name:n+'.wls',enabled:true,unityAxes:true,values:n==='UnitTeam'?{team}:{}}))})}
   state.entities=list;state.nextId=id;state.selected=[];updateEditorEntityHierarchy3d(state.entities);focusScene3d();h.resetHistory();h.record('Base');notify()`,{units,scripts});
  await page.waitForTimeout(Math.min(12000,5000+units*25));
  const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
  const actions=await run(page,`const [{state,notify},h,hub]=await Promise.all([${L('core/state.js')},${L('core/history.js')},${L('core/project-hub.js')}]);const ids=state.entities.filter(o=>o.warScripts).map(o=>o.id);
   const time=async(f,n=7)=>{const a=[];for(let k=0;k<n;k++){const t=performance.now();f(k);a.push(performance.now()-t);await new Promise(r=>setTimeout(r,30))}return a.slice(1)};
   return {select:await time(k=>{state.selected=[ids[k]];notify()}),edit:await time(k=>{state.entities.find(o=>o.id===ids[k]).x+=1;h.record('Edit '+k);notify()}),undo:await time(()=>h.undo(),5),save:await time(()=>hub.saveProject(),5)}`);
  const cdp=await context.newCDPSession(page);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});
  // CPU time spent inside a function (and what it calls), per image.
  const profile=async(ms,names)=>{await cdp.send('Profiler.start');const images=await page.evaluate(ms=>new Promise(done=>{let n=0;const t=performance.now(),f=()=>{n++;performance.now()-t<ms?requestAnimationFrame(f):done(n)};requestAnimationFrame(f)}),ms);const {profile:p}=await cdp.send('Profiler.stop');
   const node=new Map(p.nodes.map(n=>[n.id,n])),parent=new Map();for(const n of p.nodes)for(const c of n.children||[])parent.set(c,n.id);const sum={};p.samples.forEach((id,k)=>{const seen=new Set();for(let x=id;x!==undefined;x=parent.get(x)){const f=node.get(x).callFrame.functionName;if(!seen.has(f)){seen.add(f);sum[f]=(sum[f]||0)+p.timeDeltas[k]/1000}}});
   return {images,...Object.fromEntries(Object.entries(names).map(([label,f])=>[label,+((sum[f]||0)/images).toFixed(2)])),top:Object.entries(sum).filter(([k])=>!['(root)','(program)','(idle)',''].includes(k)).sort((a,b)=>b[1]-a[1]).slice(0,45).map(([k,v])=>k+' '+(v/images).toFixed(1))}};
  await page.evaluate(()=>{globalThis.__move=setInterval(()=>window.dispatchEvent(new PointerEvent('pointermove')),200)});// the Scene view at full rate
  const scene=await profile(4000,{render:'renderFrame3d',gizmos:'redraw'});
  const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize/1048576};
  const before=await heap(),play=async()=>{const t=Date.now();await page.locator('#play').click();const trust=page.locator('#scriptTrustAllow');if(await trust.isVisible({timeout:1200}).catch(()=>false))await trust.click();await until(page,new Function(`return ${L('core/game-session.js')}.then(m=>m.gameSession.elapsed>.5)`),null,{timeout:120000});return Date.now()-t};
  await play();await page.waitForTimeout(1500);
  const game=await profile(6000,{scripts:'update',frame:'runRuntimeFrame',paths:'setAgentDestination',agents:'updateNavMeshAgents',animation:'stepEntityAnimations',poses:'deformGlbParts',hierarchy:'syncTransformHierarchy3d',physics:'step',render:'renderFrame3d',garbage:'(garbage collector)'});
  // The game at 60 images per second, whatever the speed of this machine: 30 images of exactly 1/60 s, one by one.
  const at60=await run(page,`const [{gameSession,setGamePhase,requestGameStep},p]=await Promise.all([${L('core/game-session.js')},${L('core/runtime-profiler.js')}]);
   setGamePhase('paused');await new Promise(r=>setTimeout(r,300));p.startProfiler();const first=gameSession.elapsed,wait=()=>new Promise(r=>requestAnimationFrame(r));
   for(let k=0;k<30;k++){requestGameStep();await wait();await wait()}
   const frames=p.runtimeProfiler.recent(400).filter(f=>f.stages?.warscript),names=[...new Set(frames.flatMap(f=>Object.keys(f.stages)))],q=(a,v)=>[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*v))]||0;p.stopProfiler();setGamePhase('playing');
   const stage=n=>frames.map(f=>f.stages[n]?.exclusiveMs||0),total=frames.map(f=>Object.entries(f.stages).reduce((s,[,v])=>s+v.exclusiveMs,0));
   return {images:frames.length,seconds:+(gameSession.elapsed-first).toFixed(2),total:[q(total,.5),q(total,.95)].map(v=>+v.toFixed(1)),...Object.fromEntries(names.map(n=>[n,[q(stage(n),.5),q(stage(n),.95)].map(v=>+v.toFixed(1))]).filter(([,v])=>v[1]>=.1))}`);
  const failed=await run(page,`const {state}=await ${L('core/state.js')};return [...new Set(state.entities.flatMap(o=>(o.warScripts||[]).map(w=>w.runtime?.error).filter(Boolean)))].slice(0,3)`);
  const stop=()=>page.locator('#play').click();await stop();await page.waitForTimeout(1200);await play();await stop();await page.waitForTimeout(1200);const middle=await heap();await play();await stop();await page.waitForTimeout(1200);const after=await heap();
  const row=report.sizes[units]={actionsMs:Object.fromEntries(Object.entries(actions).map(([k,v])=>[k,+median(v).toFixed(1)])),sceneViewMsPerImage:scene,playMsPerImage:game,playAt60MedianAnd95th:at60,heapMb:{edit:+before.toFixed(0),afterTwoPlays:+middle.toFixed(0),afterThreePlays:+after.toFixed(0)},scriptErrors:failed,pageErrors:errors.slice(0,3)};
  const {top:a,...sceneRow}=scene,{top:b,...playRow}=game;console.log(units+' units',JSON.stringify({...row,sceneViewMsPerImage:sceneRow,playMsPerImage:playRow}));if(process.env.WARLIKE_TOP){console.log(' scene',a.join(' | '));console.log(' play',b.join(' | '))}
  await context.close();
 }
}finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1));await browser.close();server.server.closeAllConnections();server.server.close()}

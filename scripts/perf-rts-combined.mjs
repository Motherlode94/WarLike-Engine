import assert from 'node:assert/strict';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {gaiaWorldToEntities,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {fillTerrainScatter,scatterInstances,scatterColliders} from '../js/core/gaia-scatter.js';
import {defaultNavMeshAgent,agentPoint,navObstacles,navDynamicClear} from '../js/core/nav-mesh-agent.js';
import {createProductionValidationScene} from '../js/core/production-validation-scene.js';
import {ENGINE_VERSION} from '../js/core/engine-version.js';
import {exportScene,serve,launch,play,until,inspectBenchmarkGpu} from './ws-export-browser.mjs';
const workloads=[[1,20],[1,50],[1,100],[2,250],[4,500],[8,1000]],out=process.env.WARLIKE_PERF_GPU==='hardware'?'.validation-tools/perf-rts-hardware':'.validation-tools/perf-rts';
const hardware=process.env.WARLIKE_PERF_GPU==='hardware';
await mkdir(out,{recursive:true});
const template=createProductionValidationScene().entities.find(o=>o.model3dId==='quaternius-ual1-mannequin');
assert.ok(template);
const report={schema:'warlike.perf-rts.combined.v1',version:ENGINE_VERSION,renderer:hardware?'Chromium hardware requested':'Chromium SwiftShader',hardwareRequested:hardware,cases:[],limitations:['Synthetic buildings and vehicle proxies; no production game or vehicle mechanical simulation.','Units concentrated in a local test zone; total map coverage is not simultaneous visibility.','No streaming or mobile certification; hardware GPU requires verified renderer evidence.','Navigation orders injected through existing native API for QA only.']};
const browser=await launch({hardware});
report.browserVersion=browser.version();
try{
 for(const [km,count] of workloads){
  let folder,server,context,page,profiling=false,stage='setup',orderEvidence=null,placementEvidence=null;const errors=[];
  try{
   const side=Math.ceil(km*1000/2048),size=km*1000/side,resolution=129,tiles=[];
   for(let z=0;z<side;z++)for(let x=0;x<side;x++){
    const heights=Array.from({length:resolution**2},(_,i)=>.25+.03*Math.sin((x*size+(i%resolution)*size/(resolution-1))/170)*Math.cos((z*size+Math.floor(i/resolution)*size/(resolution-1))/210));
    tiles.push({tileX:x,tileZ:z,collision:{schema:'warlike.terrain.heightfield.v1',resolution,size,height:40,offsetX:(x+.5)*size,offsetZ:(z+.5)*size,heights}});
   }
   const terrain=gaiaWorldToEntities({schema:'warlike.gaia.world.v1',tiles}),entities=[...terrain];
   const ground=(x,z)=>{for(const t of terrain){const h=heightfieldAt3d(t.terrainHeightfield,x,z);if(h!==null)return h}throw Error('Outside terrain')};
   const add=o=>{entities.push({...o,id:entities.length+1})};
   for(const t of terrain){
    const f=t.terrainHeightfield;
    // Keep the central QA movement zone free of building footprints.
    for(let i=0;i<32;i++){
     const x=f.offsetX-size*.4+(i%8)*size*.1,z=f.offsetZ-size*.4+Math.floor(i/8)*size*.1;
     if(Math.abs(x-300)<180&&Math.abs(z-300)<180)continue;
     add({name:'QA building',type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:x*64,y:z*64,w:512,h:512,depth3d:512,elevation3d:ground(x+4,z+4),collision3d:true,solid3d:true,color:'#968b79'});
    }
    fillTerrainScatter(t,{kind:'tree',density:1});
   }
   const grid=Math.ceil(Math.sqrt(count)),spacing=8;
   // Keep the original vegetation distribution; adjust only conflicting QA spawn corridors.
   const scatterRects=terrain.flatMap(t=>scatterColliders(scatterInstances(t,entities)).map(c=>({id:t.id,x:(c.x-c.radius)*64,y:(c.z-c.radius)*64,w:c.radius*128,h:c.radius*128})));
   let adjustedSpawns=0;
   for(let i=0;i<count;i++){
    const x=300+(i%grid-grid/2)*spacing,z=300+(Math.floor(i/grid)-grid/2)*spacing,vehicle=i%5===0;
    const unit={...(!vehicle?structuredClone(template):{type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',w:128,h:96,depth3d:256,color:'#708365'}),name:'QA unit '+i,hierarchyGroup:'PERF units',x:x*64,y:z*64,elevation3d:ground(x,z),collision3d:false,navMeshAgent:{...defaultNavMeshAgent(),speed:vehicle?6:3.5,radius:vehicle?1.5:.4,acceleration:vehicle?3:8}};
    const pad=unit.navMeshAgent.radius*64;
    const rects=navObstacles(entities,unit,'3d',scatterRects);
    const clear=(dx,dz)=>{
     unit.x=(x+dx)*64;unit.y=(z+dz)*64;
     const a=agentPoint(unit,'3d'),b={x:a.x,y:a.y+128};
     const overlaps=p=>rects.some(r=>p.x>=r.x-pad&&p.x<=r.x+r.w+pad&&p.y>=r.y-pad&&p.y<=r.y+r.h+pad);
     return !overlaps(a)&&!overlaps(b)&&navDynamicClear(a,b,rects,pad);
    };
    // Small deterministic offsets within the original eight-metre formation spacing.
    const offsets=[[0,0],[1,0],[-1,0],[2,0],[-2,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1],[2,1],[-2,1],[2,-1],[-2,-1]];
    const selected=offsets.find(([dx,dz])=>clear(dx,dz));
    assert.ok(selected,'No clear QA spawn corridor for unit '+i);
    if(selected[0]||selected[1])adjustedSpawns++;
    const p=agentPoint(unit,'3d');unit.elevation3d=ground(p.x/64,p.y/64);
    add(unit);
   }
   placementEvidence={adjustedSpawns,scatterColliders:scatterRects.length};
   add({name:'QA camera',type:'object',x:300*64,y:300*64,elevation3d:350,w:16,h:16,depth3d:16,rotation:0,rotationX3d:90,collision3d:false,sceneCamera3d:{enabled:true,mode:'fixed',orientation:'unity',projection:'orthographic',orthographicSize:grid*spacing/2+20,nearClip:.1,farClip:1000}});
   folder=await exportScene({entities,mode:'3d',id:'perf-combined-'+count,title:'PERF.RTS.05 '+count});
   const served=await serve(folder);server=served.server;
   context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1});
   stage='boot';page=await play(context,served.origin,{errors});
   stage='gpu-verification';
   const gpu=await inspectBenchmarkGpu(page);report.gpuChecks??=[];report.gpuChecks.push({count,...gpu});
   if(hardware)assert.ok(gpu.verified,'Physical GPU not identified: '+JSON.stringify(gpu));
   await page.evaluate(async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');view3d.dynamicResolution=false;view3d.renderScale=1});
   stage='asset-readiness';
   await until(page,async expected=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {animationGeometry}=await globalThis.__WARLIKE_IMPORT__('js/core/skeletal-animation.js');const units=state.entities.filter(o=>o.name?.startsWith('QA unit '));return units.length===expected&&units.filter(o=>o.model3dId).every(o=>animationGeometry(o)&&Number.isFinite(o._animatorFrame?.normalizedTime))},count,{timeout:240000});
   stage='orders';
   const order=await page.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {setAgentDestinations,agentPoint,navObstacles,navDynamicObstacles}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');const units=state.entities.filter(o=>o.name?.startsWith('QA unit '));const starts=units.map(o=>({id:o.id,...agentPoint(o,'3d')}));const t=performance.now();let accepted=0;const refused=[];const orders=units.map((agent,i)=>({agent,target:{x:starts[i].x,y:starts[i].y+128}}));const outcomes=setAgentDestinations(state.entities,orders,'3d');for(let i=0;i<units.length;i++){if(outcomes[i])accepted++;else refused.push({id:units[i].id,start:starts[i],target:orders[i].target})}const orderMs=performance.now()-t;
    const {createEnvironmentQuery}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');
    const env=createEnvironmentQuery(state.entities);
    for(const entry of refused){const o=units.find(u=>u.id===entry.id),radius=Math.max(0,Number(o.navMeshAgent.radius)||0)*64;
     const overlap=(r,p)=>p.x>=r.x-radius&&p.x<=r.x+r.w+radius&&p.y>=r.y-radius&&p.y<=r.y+r.h+radius;
     const staticRects=navObstacles(state.entities,o,'3d'),dynamicRects=navDynamicObstacles(state.entities,o,'3d');
     entry.staticAtStart=staticRects.filter(r=>overlap(r,entry.start));entry.staticAtTarget=staticRects.filter(r=>overlap(r,entry.target));
     entry.dynamicAtStart=dynamicRects.filter(r=>overlap(r,entry.start));entry.dynamicAtTarget=dynamicRects.filter(r=>overlap(r,entry.target));
     const metres=p=>({x:p.x/64,z:p.y/64});entry.startSurface=env.sample(metres(entry.start));entry.targetSurface=env.sample(metres(entry.target));entry.directSurfaceAllowed=env.segment(metres(entry.start),metres(entry.target),{radius:radius/64,slopeLimit:o.characterController?.slopeLimit??45,travelMode:o.navMeshAgent.travelMode??'land',waterDraft:o.navMeshAgent.waterDraft??.3});
    }return {starts,accepted,orderMs,refused}});
   orderEvidence={accepted:order.accepted,orderMs:order.orderMs,refused:order.refused};
   stage='profiling';
   await page.evaluate(async()=>{const {startProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');startProfiler()});profiling=true;
   await until(page,async()=>{const {runtimeProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const r=runtimeProfiler.report();return r.frames>=30&&r.stages.animation?.calls>0&&r.samples.some(s=>s.drawCalls>0)},null,{timeout:300000});
   stage='collect';
   const result=await page.evaluate(async starts=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {agentPoint}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');const {runtimeProfiler,stopProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const {renderedRecently}=await globalThis.__WARLIKE_IMPORT__('js/core/render-visibility.js');const units=state.entities.filter(o=>o.name?.startsWith('QA unit ')),byId=new Map(starts.map(o=>[o.id,o]));const moved=units.filter(o=>{const p=agentPoint(o,'3d'),s=byId.get(o.id);return Math.hypot(p.x-s.x,p.y-s.y)>1}).length;const invalid=units.filter(o=>![o.x,o.y,o.elevation3d].every(Number.isFinite)).length;const {samples,...profile}=runtimeProfiler.report();stopProfiler();const c=document.querySelector('#canvas3d');return {moved,invalid,visible:units.filter(renderedRecently).length,canvas:[c.width,c.height],...profile,drawCallsMax:Math.max(...samples.map(s=>s.drawCalls)),trianglesMax:Math.max(...samples.map(s=>s.triangles))}},order.starts);
   const row={areaKm2:km*km,count,tiles:terrain.length,entities:entities.length,accepted:order.accepted,orderMs:order.orderMs,refused:order.refused,...placementEvidence,...result,errors};
   row.passed=errors.length===0&&row.accepted===count&&row.moved===count&&row.invalid===0&&row.visible>0&&row.trianglesMax>0&&row.canvas[0]===1920&&row.canvas[1]===1080;
   report.cases.push(row);
  }catch(error){
   // A partial sample is evidence, never a successful 30-frame benchmark.
   let partial=null,partialError=null;
   if(page&&profiling&&!page.isClosed()){
    let timer;
    try{
     partial=await Promise.race([page.evaluate(async()=>{const {runtimeProfiler,stopProfiler}=await globalThis.__WARLIKE_IMPORT__('js/core/runtime-profiler.js');const {samples,...summary}=runtimeProfiler.report();stopProfiler();return {...summary,drawCallsMax:samples.length?Math.max(...samples.map(s=>s.drawCalls)):null,trianglesMax:samples.length?Math.max(...samples.map(s=>s.triangles)):null}}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Partial profile unavailable within 45s')),45000)})]);
    }catch(captureError){partialError=String(captureError)}finally{clearTimeout(timer)}
   }
   report.cases.push({areaKm2:km*km,count,passed:false,stage,error:String(error),errors,...(orderEvidence||{}),...(placementEvidence||{}),partial,partialError});
  }
  finally{await writeFile(out+'/combined.json',JSON.stringify(report,null,2));await context?.close();server?.closeAllConnections();server?.close();if(folder)await rm(folder,{recursive:true,force:true});console.log(JSON.stringify(report.cases.at(-1)))}
 }
}finally{await browser.close()}
report.passed=report.cases.length===workloads.length&&report.cases.every(c=>c.passed);
await writeFile(out+'/combined.json',JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;

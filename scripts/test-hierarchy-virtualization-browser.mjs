// ED.UI.01: full editor, real Chromium, identical before/after scene and viewport.
// Baseline overlays ONLY the changed tracked presentation files from the pinned
// commit. All other engine code, browser flags and test inputs are identical.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),output=path.resolve(root,process.env.ED_UI_OUTPUT||'docs/validation/ed-ui01');
const baseline=process.env.ED_UI_BASELINE_REF||'a8d8e14d53ae29f74ae8536c973428853ad16981';
const reportName=process.env.ED_UI_REPORT||(process.env.ED_UI_SKIP_BENCH?'acceptance-report.json':'browser-report.json');
const counts=(process.env.ED_UI_COUNTS||'100,500,1000,5000,10000').split(',').map(Number);
const beforeFiles=new Map(['js/ui/hierarchy-view.js','css/editor-hierarchy.css'].map(file=>[file,execFileSync('git',['show',baseline+':'+file],{cwd:root})]));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2'};
async function serve(before=false){
 const server=createServer(async(req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://local').pathname),rel=name==='/'?'index.html':name.slice(1),file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  try{const data=before&&beforeFiles.has(rel)?beforeFiles.get(rel):await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(data)}catch{res.writeHead(404).end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const rounded=x=>Math.round(x*100)/100;
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)];
await mkdir(output,{recursive:true});
const report={baseline,environment:{browser:null,viewport:{width:1440,height:900},renderer:'SwiftShader, headless Linux; no CPU throttling',memory:'CDP JS heap after GC and DOM counters; excludes process/GPU memory',latency:'synchronous click handler plus next two requestAnimationFrame callbacks',scroll:'2 seconds of frame-driven scroll, p95 frame interval and intervals >25 ms',repetitions:{construction:3,selection:5}},benchmarks:[],checks:[],errors:[]};
const check=(name,value)=>{assert.ok(value,name);report.checks.push(name);console.log('PASS '+name)};
let browser;const servers=[];
async function open(origin,mode='2d'){
 const context=await browser.newContext({viewport:report.environment.viewport}),page=await context.newPage();
 console.log('OPEN '+origin+' '+mode);
 page.setDefaultTimeout(45000);page.on('pageerror',error=>report.errors.push(error.message));
 page.on('console',message=>{if(message.type()==='error'&&!message.text().includes('Failed to load resource'))console.log('BROWSER '+message.text().slice(0,350))});
 page.on('response',response=>{if(response.status()>=400&&/\.m?js(?:\?|$)/.test(response.url()))console.log('MODULE '+response.status()+' '+response.url())});
 page.on('dialog',dialog=>dialog.dismiss());
 await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===origin||['data:','blob:'].includes(url.protocol)?route.continue():route.abort()});
 await page.goto(origin,{waitUntil:'load',timeout:45000});console.log('LOADED');await page.locator('body.reference-engine').waitFor();console.log('EDITOR READY');
 await page.evaluate(async mode=>{const {createProject}=await import('/js/core/project-hub.js');createProject('ED.UI.01 '+mode,mode)},mode);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 return {page,context};
}
async function install(page,count){
 return page.evaluate(async count=>{
  const {state,notify}=await import('/js/core/state.js'),{resetHistory,record}=await import('/js/core/history.js'),{defaultSceneCamera2d}=await import('/js/core/scene-camera-2d.js');
  state.entities=Array.from({length:count},(_,i)=>({id:i+1,name:'Object '+String(i+1).padStart(5,'0'),type:'object',x:(i%100)*40,y:Math.floor(i/100)*40,w:24,h:24,color:'#8195ef',rotation:0,solid2d:false,collision3d:false}));
  state.entities[0].camera2d=defaultSceneCamera2d();state.nextId=count+1;state.selected=[];state.camera={x:0,y:0,zoom:1};
  resetHistory();record('Benchmark scene');notify();document.getElementById('objects').scrollTop=0;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return JSON.stringify(state.entities);
 },count);
}
async function frameSample(page,scroll=false,duration=2000){
 return page.evaluate(({scroll,duration})=>new Promise(resolve=>{
  const root=document.getElementById('objects'),frames=[];let start=null,previous=null;
  const frame=now=>{if(start===null)start=now;if(previous!==null)frames.push(now-previous);previous=now;
   if(scroll)root.scrollTop=(root.scrollHeight-root.clientHeight)*Math.min(1,(now-start)/duration);
   if(now-start<duration){requestAnimationFrame(frame);return}
   const sorted=frames.slice().sort((a,b)=>a-b),elapsed=now-start;
   resolve({fps:frames.length*1000/elapsed,p95FrameMs:sorted[Math.floor(sorted.length*.95)],longFramePercent:frames.filter(x=>x>25).length*100/frames.length,frames:frames.length});
  };requestAnimationFrame(frame);
 }),{scroll,duration});
}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu'],timeout:30000});report.environment.browser=browser.version();
 if(!process.env.ED_UI_SKIP_BENCH){
  for(const variant of (process.env.ED_UI_VARIANTS||'before,after').split(',')){
   const served=await serve(variant==='before');servers.push(served.server);
   for(const count of counts){
    console.log('MEASURE '+variant+' '+count);
    const {page,context}=await open(served.origin);await install(page,count);
    if(process.env.ED_UI_PLAY_ONLY){
     await page.evaluate(async()=>(await import('/js/core/play-session.js')).togglePlay());
     await frameSample(page,false,2000);const samples=[];for(let i=0;i<3;i++)samples.push(await frameSample(page,false,5000));
     report.benchmarks.push({variant,count,samples,medianFps:median(samples.map(sample=>sample.fps))});
     await writeFile(path.join(output,reportName),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report.benchmarks.at(-1)));await context.close();continue;
    }
    const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
    const construction=await page.evaluate(async()=>{
     const {renderSceneHierarchy}=await import('/js/ui/hierarchy-view.js'),times=[];
     for(let i=0;i<3;i++){const start=performance.now();renderSceneHierarchy();const js=performance.now()-start;document.getElementById('objects').getBoundingClientRect();times.push({js,total:performance.now()-start})}
     return times;
    });
    await cdp.send('HeapProfiler.collectGarbage');
    const metrics=(await cdp.send('Performance.getMetrics')).metrics,dom=await cdp.send('Memory.getDOMCounters');
    const counts=await page.evaluate(()=>({hierarchyNodes:document.getElementById('objects').querySelectorAll('*').length,documentNodes:document.querySelectorAll('*').length,mountedRows:document.querySelectorAll('.unity-hierarchy-row').length}));
    const scrolling=await frameSample(page,true);
    await page.evaluate(()=>{document.activeElement?.blur();document.getElementById('objects').scrollTop=0});
    await page.waitForFunction(()=>document.querySelector('.unity-hierarchy-row[data-object-id="2"]'));
    const selection=[];
    for(let i=0;i<5;i++)selection.push(await page.evaluate(async id=>{
     const start=performance.now();document.querySelector('[data-object-id="'+id+'"] .hierarchy-object-label').click();const sync=performance.now()-start;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return {sync,paint:performance.now()-start};
    },i%2+2));
    await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');state.selected=[];notify();(await import('/js/core/play-session.js')).togglePlay()});
    check(variant+' '+count+': actual Play active',await page.evaluate(async()=>(await import('/js/core/state.js')).state.playing));
    const play=await frameSample(page);
    await page.evaluate(async()=>(await import('/js/core/play-session.js')).togglePlay());
    const result={variant,count,...counts,domNodesIncludingDetached:dom.nodes,jsHeapMiB:rounded(metrics.find(x=>x.name==='JSHeapUsedSize').value/1048576),constructionJsMs:rounded(median(construction.map(x=>x.js))),constructionWithLayoutMs:rounded(median(construction.map(x=>x.total))),selectionSyncMs:rounded(median(selection.map(x=>x.sync))),selectionToPaintMs:rounded(median(selection.map(x=>x.paint))),scroll:scrolling,play,raw:{construction,selection}};
    report.benchmarks.push(result);console.log(JSON.stringify(result));await writeFile(path.join(output,reportName),JSON.stringify(report,null,2)+'\n');await context.close();
   }
  }
 }
 const served=await serve();servers.push(served.server);
 if(!process.env.ED_UI_SKIP_ACCEPTANCE){
 if(!process.env.ED_UI_SKIP_MATRIX)for(const mode of (process.env.ED_UI_MODES||'2d,3d').split(','))for(const count of counts){
  const label=mode+' '+count,far=Math.min(count-1,901);
  const {page,context}=await open(served.origin,mode);await install(page,count);
  const rows=page.locator('#objects .unity-hierarchy-row');check(label+': bounded mounted rows',await rows.count()<=Math.min(count,100));
  const select=id=>page.locator('[data-object-id="'+id+'"] .hierarchy-object-label');
  await select(2).click();await select(4).click({modifiers:['Control']});
  check(label+': simple and Ctrl selection',JSON.stringify(await page.evaluate(async()=>(await import('/js/core/state.js')).state.selected))==='[2,4]');
  await select(2).click();await page.evaluate(far=>document.getElementById('objects').scrollTop=(far-1)*24,far);await select(far).waitFor();await select(far).click({modifiers:['Shift']});
  check(label+': Shift selects the entire logical range',await page.evaluate(async far=>{const ids=(await import('/js/core/state.js')).state.selected;return ids.length===far-1&&ids[0]===2&&ids.at(-1)===far},far));
  await select(far).click();await select(far).focus();await page.keyboard.press('End');
  check(label+': End reveals and focuses the last object',await page.evaluate(count=>document.activeElement.closest('[data-object-id]')?.dataset.objectId===String(count),count));
  await page.keyboard.press('Home');check(label+': Home reveals and focuses the first object',await page.evaluate(()=>document.activeElement.closest('[data-object-id]')?.dataset.objectId==='1'));
  await page.keyboard.press('ArrowDown');check(label+': keyboard crosses rows',await page.evaluate(()=>document.activeElement.closest('[data-object-id]')?.dataset.objectId==='2'));
  const search=page.locator('#hierarchySearch');await search.fill('Object '+String(count).padStart(5,'0'));
  check(label+': search reaches an unmounted object',await rows.count()===1&&await rows.first().getAttribute('data-object-id')===String(count));await search.fill('');
  await page.evaluate(()=>document.activeElement?.blur());await page.evaluate(()=>document.getElementById('objects').scrollTop=0);await select(2).waitFor();
  // Physical mouse drag: Chromium generates the native DataTransfer payload.
  const target=page.locator('[data-object-id="4"]');
  await select(2).dragTo(target,{targetPosition:{x:70,y:12}});
  check(label+': drag reparents a real entity',await page.evaluate(async()=>(await import('/js/core/state.js')).state.entities.find(o=>o.id===2).parentId===4));
  await page.locator('[data-object-id="4"] .hierarchy-tree-toggle').click();check(label+': fold hides descendants',await select(2).count()===0);
  await page.locator('[data-object-id="4"] .hierarchy-tree-toggle').click();check(label+': expand restores descendants',await select(2).count()===1);
  const operations=await page.evaluate(async()=>{
   const {state,notify}=await import('/js/core/state.js'),{addEntity,duplicateSelected,deleteSelected}=await import('/js/core/scene.js'),{undo,redo}=await import('/js/core/history.js');
   let capacityGuard=true;
   if(state.entities.length===10000){
    const snapshot=JSON.stringify({entities:state.entities,selected:state.selected,nextId:state.nextId});let rejected=false;
    try{addEntity()}catch(error){rejected=/10 000/.test(error.message)}
    capacityGuard=rejected&&JSON.stringify({entities:state.entities,selected:state.selected,nextId:state.nextId})===snapshot;
    state.selected=state.entities.slice(-2).map(o=>o.id);deleteSelected();
   }
   const count=state.entities.length;addEntity();const created=state.selected.at(-1);duplicateSelected();const copied=state.selected.at(-1);
   const duplicated=state.entities.length===count+2&&copied!==created;deleteSelected();const deleted=!state.entities.some(o=>o.id===copied);undo();const undone=state.entities.some(o=>o.id===copied);redo();const redone=!state.entities.some(o=>o.id===copied);notify();return {capacityGuard,duplicated,deleted,undone,redone};
  });check(label+': create, duplicate, delete, Undo/Redo',Object.values(operations).every(Boolean));
  const snapshot=await page.evaluate(async()=>{
   const {state}=await import('/js/core/state.js'),{saveProject,hub}=await import('/js/core/project-hub.js');return {saved:saveProject(),scene:JSON.stringify(state.entities),projectId:hub.projectId};
  });check(label+': save succeeded',snapshot.saved);
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await page.evaluate(async id=>(await import('/js/core/project-hub.js')).openProject(id),snapshot.projectId);
  if(await page.locator('#hubClose').isVisible())await page.locator('#hubClose').click();
  check(label+': reload and reopen preserve all authored entity fields',await page.evaluate(async expected=>JSON.stringify((await import('/js/core/state.js')).state.entities)===expected,snapshot.scene));
  const isolation=await page.evaluate(async()=>{
   const {state}=await import('/js/core/state.js'),{togglePlay}=await import('/js/core/play-session.js'),{setPlayView,setGamePreview}=await import('/js/core/play-view.js');
   const authored=JSON.stringify(state.entities),original=state.entities[0];setGamePreview(true);const preview=!state.playing;setGamePreview(false);
   togglePlay();const cloned=state.entities[0]!==original;state.entities[1].name='Runtime only';setPlayView('scene');const inScene=state.playing;setPlayView('game');const inGame=state.playing;togglePlay();
   return {preview,cloned,inScene,inGame,restored:JSON.stringify(state.entities)===authored};
  });check(label+': Game preview, Play clones, view switching and Stop isolation',Object.values(isolation).every(Boolean));
  await page.screenshot({path:path.join(output,mode+'-'+count+'-hierarchy.png')});await context.close();
 }
 for(const [mode,fixture] of [['2d','phase2-physics-2d.scene.json'],['3d','phase1-transform-gizmos.scene.json']]){
  const {page,context}=await open(served.origin,mode),raw=await readFile(path.join(root,'tests/fixtures',fixture),'utf8');
  await install(page,1000);
  const grouped=await page.evaluate(async()=>{const {state,notify}=await import('/js/core/state.js');for(const object of state.entities)object.hierarchyGroup='Certification Group';notify();return JSON.stringify(state.entities)});
  await page.locator('#hierarchySearch').fill('Object');
  const foldsBefore=await page.evaluate(()=>localStorage.getItem('warlike.hierarchy.folds.v1'));
  await page.getByRole('button',{name:'Replier le groupe Certification Group',exact:true}).click();
  check(mode+': filter expansion does not overwrite group fold preferences',await page.evaluate(expected=>localStorage.getItem('warlike.hierarchy.folds.v1')===expected,foldsBefore));
  await page.locator('#hierarchySearch').fill('');await page.getByRole('button',{name:'Replier le groupe Certification Group',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#objects .unity-hierarchy-row').length===0);
  check(mode+': a collapsed large group does not mount hidden object rows',await page.locator('#objects *').count()<50);
  await page.locator('.unity-hierarchy-group-title').click();await page.locator('#objects .unity-hierarchy-row').first().waitFor();
  check(mode+': group collapse and expand preserve scene data',await page.evaluate(async expected=>JSON.stringify((await import('/js/core/state.js')).state.entities)===expected,grouped));
  await page.locator('#hierarchySearch').fill('Object 01000');
  check(mode+': filtering a large scene to one result keeps bounded DOM',await page.locator('#objects .unity-hierarchy-row').count()===1&&await page.locator('#objects *').count()<60);
  await page.locator('#hierarchySearch').fill('');
  const preserved=await page.evaluate(async raw=>{
   const {importScene}=await import('/js/core/scene.js'),{state}=await import('/js/core/state.js'),{renderSceneHierarchy}=await import('/js/ui/hierarchy-view.js');
   await importScene(new File([raw],'legacy.json',{type:'application/json'}));
   if((await import('/js/core/workspaces.js')).workspace.mode==='3d'){
    const {getModelGeometry}=await import('/js/assets/real-models-3d.js');await Promise.all(['kaykit-city-builder-bits-box-a','kaykit-city-builder-bits-box-b'].map(getModelGeometry));
   }
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const before=JSON.stringify(state.entities);for(let i=0;i<5;i++)renderSceneHierarchy();return {before,unchanged:JSON.stringify(state.entities)===before};
  },raw);check(mode+': existing fixture unchanged by repeated hierarchy renders',preserved.unchanged);
  const download=page.waitForEvent('download');await page.evaluate(async()=>(await import('/js/core/scene.js')).exportScene());
  const exported=JSON.parse(await readFile(await (await download).path(),'utf8'));
  report.compatibility??={};report.compatibility[mode]={before:JSON.parse(preserved.before),exported:exported.entities};
  check(mode+': actual JSON export preserves every normalized entity field',JSON.stringify(exported.entities)===preserved.before);
  const reimported=await page.evaluate(async raw=>{const {importScene}=await import('/js/core/scene.js'),{state}=await import('/js/core/state.js');await importScene(new File([raw],'reopened.json',{type:'application/json'}));return JSON.parse(JSON.stringify(state.entities.map(o=>({id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,parentId:o.parentId,assetId:o.assetId}))))},JSON.stringify(exported));
  assert.deepEqual(reimported,exported.entities.map(o=>({id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,...(o.parentId===undefined?{}:{parentId:o.parentId}),...(o.assetId===undefined?{}:{assetId:o.assetId})})));
  check(mode+': exported legacy fixture reopens with the same IDs, Transform and asset paths',true);await context.close();
 }
 }
 check('no uncaught browser errors',report.errors.length===0);report.status='PASS';
}catch(error){report.status='FAIL';report.failure=error.stack;throw error}
finally{await writeFile(path.join(output,reportName),JSON.stringify(report,null,2)+'\n');await browser?.close();for(const server of servers)server.close()}

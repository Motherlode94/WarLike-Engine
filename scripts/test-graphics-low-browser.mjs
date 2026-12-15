// « Bas » 3D graphics level, in a real browser (Chromium):
//  - reached from the menu Window › Rendering › Qualité graphique, chosen without reloading;
//  - no dynamic 3D shadows (fewer draw calls: the shadow pass is gone), image drawn at the chosen resolution;
//  - the scene stays readable: textures and colours kept (same average colour of a textured model);
//  - physics unchanged: the same Rigidbody drop lands at the same place in « Élevé » and « Bas »;
//  - remembered by the browser after a reload, no project data touched;
//  - an exported game honours it too.
// Measured (Play, same scene, profiler of the engine): frame time, draw calls and triangles, « Élevé » vs « Bas ».
import assert from 'node:assert/strict';
import {readObservedPhysicsClock} from './physics-observation.mjs';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/graphics-low');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'graphics-low-browser',result:'FAIL',checks,errors,measures:{}};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // A 3D scene: ground, a textured model, a Rigidbody crate above the ground, the sun casting shadows.
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Qualité Bas','3d');const {state,notify}=await ${L('core/state.js')};
  const {createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')},{prefab3d}=await ${L('assets/catalog-3d.js')},{defaultRigidbody3d}=await ${L('core/physics-3d.js')};
  state.entities=createCleanStarterScene3d();state.nextId=4;
  const model=prefab3d('free-prototype-kit-animal-bison',state.nextId++,-96,-96);Object.assign(model,{name:'Bison',w:192,h:160,depth3d:120,elevation3d:.26});
  const crate=prefab3d('primitive-cube',state.nextId++,160,-32);Object.assign(crate,{name:'Caisse',w:64,h:64,depth3d:64,elevation3d:4,collision3d:true,rigidbody3d:defaultRigidbody3d()});
  state.entities.push(model,crate);notify()`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[0,0,0],yaw:.4,pitch:.7,radius:14});view3d.dynamicResolution=false;view3d.renderScale=1;const {editorPacing}=await ${L('core/frame-pacing.js')};editorPacing.enabled=false`);
 // The project bodies must stay byte-identical; in the hub index only the autosave timestamp « updated » may move (Play/Stop autosaves).
 const projectData=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('warlike.hub.project')).sort().map(k=>[k,k==='warlike.hub.projects.v1'?JSON.stringify(JSON.parse(localStorage.getItem(k)).map(({updated,...p})=>p)):localStorage.getItem(k)]));
 await inPage(page,`(await ${L('core/project-hub.js')}).saveProject()`);
 // The editor autosaves on its own schedule: wait until the stored project holds the scene and stays unchanged,
 // so the comparison below sees only what changing the level writes.
 let projectBefore=await projectData();
 for(let i=0;i<30;i++){await page.waitForTimeout(500);const now=await projectData();if(JSON.stringify(now)===JSON.stringify(projectBefore)&&JSON.stringify(now).includes('Caisse'))break;projectBefore=now}
 assert.ok(JSON.stringify(projectBefore).includes('Caisse'),'the stored project holds the scene before the comparison');
 // ---- Window › Rendering › Qualité graphique ------------------------------------------------------------------------
 await page.locator('#studioMenus>details>summary').filter({hasText:/^Window$/}).click();
 await page.locator('.unity-menu-item').filter({has:page.locator('.unity-menu-label',{hasText:/^Rendering$/})}).hover();
 await page.locator('.unity-menu-item').filter({has:page.locator('.unity-menu-label',{hasText:/^Qualité graphique$/})}).click();
 const dialog=page.locator('#graphicsQualityWindow');await dialog.waitFor();
 const level=dialog.locator('#render3dLevel');
 assert.deepEqual(await level.locator('option').evaluateAll(o=>o.map(x=>x.value)),['auto','low','legacy','high','ultra']);
 checks.push('Window › Rendering › Qualité graphique opens the « Rendu » panel; levels: Auto, Bas, Classique, Élevé, Ultra');
 // ---- Measure, « Élevé » then « Bas » ----------------------------------------------------------------------------------
 const canvasSize=()=>page.evaluate(()=>{const c=document.getElementById('canvas3d');return {w:c.width,h:c.height,cw:c.clientWidth,ch:c.clientHeight,dpr:devicePixelRatio}});
 const colourOf=async world=>inPage(page,`const {view3d,sceneCamera3d}=await ${L('core/viewport-3d-shared.js')},{project3d}=await ${L('core/viewport-3d-picking.js')};
  const c=document.getElementById('canvas3d'),r=c.getBoundingClientRect(),q=project3d(arg,sceneCamera3d(view3d.target,view3d.yaw,view3d.pitch,view3d.radius),r.width,r.height);
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const g=document.createElement('canvas');g.width=c.width;g.height=c.height;const x=g.getContext('2d');x.drawImage(c,0,0);
  const sx=Math.round(q.x/r.width*c.width),sy=Math.round(q.y/r.height*c.height),k=Math.max(2,Math.round(c.width/120)),d=x.getImageData(sx-k,sy-k,k*2,k*2).data;let s=[0,0,0];
  for(let i=0;i<d.length;i+=4){s[0]+=d[i];s[1]+=d[i+1];s[2]+=d[i+2]}return s.map(v=>Math.round(v/(d.length/4)))`,world);
 const measure=async name=>{
  await page.waitForTimeout(400);
  const look=await colourOf([0,.9,0]);
  await inPage(page,`(await ${L('core/runtime-profiler.js')}).startProfiler()`);
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
  // Compare settled rigidbodies after actual physics time, not GPU-dependent wall time.
  const start=await readObservedPhysicsClock(page),deadline=Date.now()+120000;
  let previous=null,stable=0,lastFrame=start.frames,settled=false;
  while(Date.now()<deadline){
   const clock=await readObservedPhysicsClock(page);
   if(clock.frames>lastFrame){
    const pose=await inPage(page,`const {state}=await ${L('core/state.js')};const e=state.entities.find(e=>e.name==='Caisse');return [e.x,e.elevation3d,e.y]`);
    stable=previous&&pose.every((v,i)=>Math.abs(v-previous[i])<0.0005)?stable+1:0;
    previous=pose;lastFrame=clock.frames;
    if(clock.seconds-start.seconds>=4&&stable>=5&&pose[1]<1){settled=true;break}
   }
   await page.waitForTimeout(100);
  }
  assert.ok(settled,name+' crate did not settle after observed physics steps: '+JSON.stringify(previous));
  const result=await inPage(page,`const {runtimeProfiler,stopProfiler}=await ${L('core/runtime-profiler.js')},{state}=await ${L('core/state.js')};const r=runtimeProfiler.report();stopProfiler();
   const crate=state.entities.find(e=>e.name==='Caisse');return {frameMs:r.frameMs.p50,fps:r.averageFps,drawCalls:r.last?.drawCalls,triangles:r.last?.triangles,crate:[crate.x,crate.elevation3d,crate.y]}`);
  const size=await canvasSize();
  const scale=name==='low'?.75:1;
  assert.ok(Math.abs(size.w-Math.round(size.cw*size.dpr*scale))<=1&&Math.abs(size.h-Math.round(size.ch*size.dpr*scale))<=1,name+' fixed render scale: '+JSON.stringify(size));
  await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
  return {...result,look,canvas:[size.w,size.h],view:[size.cw,size.ch]};
 };
 await level.selectOption('high');const high=await measure('high');
 await level.selectOption('low');
 const lowResolution=dialog.locator('#render3dLowResolution');await lowResolution.waitFor();
 assert.equal(await lowResolution.inputValue(),'0.75');
 await page.waitForFunction(()=>{const c=document.getElementById('canvas3d');return Math.abs(c.width-Math.round(c.clientWidth*devicePixelRatio*.75))<=1},null,{timeout:15000}).catch(()=>{});let size=await canvasSize();
 assert.ok(Math.abs(size.w-Math.round(size.cw*size.dpr*.75))<=1,'« Bas » draws at 75 % without reloading: '+JSON.stringify(size));
 await lowResolution.selectOption('0.5');await page.waitForFunction(()=>{const c=document.getElementById('canvas3d');return Math.abs(c.width-Math.round(c.clientWidth*devicePixelRatio*.5))<=1},null,{timeout:15000}).catch(()=>{});size=await canvasSize();
 assert.ok(Math.abs(size.w-Math.round(size.cw*size.dpr*.5))<=1,'resolution 50 %: '+JSON.stringify(size));
 await lowResolution.selectOption('0.75');
 const low=await measure('low');
 report.measures={high,low};
 assert.ok(low.drawCalls<high.drawCalls,'no shadow pass at « Bas »: '+high.drawCalls+' → '+low.drawCalls+' draw calls');
 assert.ok(low.canvas[0]<high.canvas[0],'smaller image at « Bas »');
 const gap=Math.max(...high.look.map((v,i)=>Math.abs(v-low.look[i])));
 assert.ok(gap<40,'the textured model keeps its look: '+JSON.stringify([high.look,low.look]));
 assert.deepEqual(low.crate.map(v=>+v.toFixed(2)),high.crate.map(v=>+v.toFixed(2)),'physics unchanged: the crate lands at the same place');
 checks.push(`measured in Play (software GPU of the CI, same scene): « Élevé » ${high.frameMs?.toFixed(1)} ms / ${high.drawCalls} draw calls / ${high.triangles} triangles / ${high.canvas.join('×')} px → « Bas » ${low.frameMs?.toFixed(1)} ms / ${low.drawCalls} draw calls / ${low.triangles} triangles / ${low.canvas.join('×')} px`);
 checks.push(`readability: textured model colour ${high.look} vs ${low.look} (largest channel gap ${gap}); physics: crate at ${low.crate.map(v=>v.toFixed(2)).join(', ')} in both`);
 await page.screenshot({path:path.join(output,'low.png')});
 // ---- Remembered after a reload, project untouched ---------------------------------------------------------------
 assert.deepEqual(await projectData(),projectBefore,'changing the level never writes the project');
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const kept=await inPage(page,`const {renderQuality}=await ${L('core/render-quality.js')};return [renderQuality.graphics3d,renderQuality.lowResolution3d,document.getElementById('render3dLevel').value]`);
 assert.deepEqual(kept,['low',.75,'low'],'remembered after a reload');
 checks.push('« Bas » and its resolution remembered after a reload; project data unchanged by the level change');
 // ---- Exported game ----------------------------------------------------------------------------------------------
 const entities=await inPage(page,`const {listProjects,openProject}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Qualité Bas').id);const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const folder=await exportScene({entities,mode:'3d',id:'graphics-low',title:'Qualité Bas'});game=await serve(folder);
 const gamePage=await context.newPage();await gamePage.goto(game.origin+'/');await gamePage.evaluate(()=>localStorage.setItem('warlike.render.quality.v1',JSON.stringify({graphics3d:'low',lowResolution3d:.5})));await gamePage.close();
 const gameErrors=[],played=await play(context,game.origin,{errors:gameErrors});
 const gameSize=await until(played,async()=>{const c=document.getElementById('canvas3d');const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing&&c&&c.width>1&&{w:c.width,cw:c.clientWidth,dpr:devicePixelRatio}});
 assert.ok(Math.abs(gameSize.w-Math.round(gameSize.cw*gameSize.dpr*.5))<=2||gameSize.w<gameSize.cw*gameSize.dpr*.55,'exported game draws at « Bas » 50 %: '+JSON.stringify(gameSize));
 assert.deepEqual(gameErrors,[]);
 checks.push(`exported game honours « Bas » 50 %: ${gameSize.w} px drawn for ${gameSize.cw} px`);
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}

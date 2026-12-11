// Performance counter of the Scene and Game views, in a real browser (Chromium):
//  - Affichage › Statistiques shows a small read-only box: FPS, frame time, triangles, draw calls, visible objects;
//  - the numbers are those the engine measures (runtime profiler, culling of the renderer);
//  - it follows the Game view in Play, and the Play profile (F7) never receives editor frames;
//  - turned off, it disappears and stops its editor capture; the choice is remembered after a reload;
//  - a 2D project shows FPS and « — » for what is not measured; no project data is written;
//  - an exported game has no counter.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/perf-counter');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'perf-counter-browser',result:'FAIL',checks,errors};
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
const parse=text=>{const n=s=>s==='—'?null:Number(s.replace(/\s| | /g,'').replace(',','.'));const m=text.match(/^([\d.,—]+) FPS · ([\d.—]+) ms.*\n([\d\s  —]+) tris · ([\d\s  —]+) draw calls\n([\d\s  —]+) \/ ([\d\s  —]+) objets visibles$/);
 assert.ok(m,'counter text: '+JSON.stringify(text));return {fps:n(m[1]),ms:n(m[2]),triangles:n(m[3]),drawCalls:n(m[4]),visible:n(m[5]),objects:n(m[6]),idle:/repos/.test(text)}};
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Compteur','3d');const {state,notify}=await ${L('core/state.js')};
  const {createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')},{prefab3d}=await ${L('assets/catalog-3d.js')};
  state.entities=createCleanStarterScene3d();state.nextId=4;
  for(let i=0;i<6;i++){const c=prefab3d('primitive-cube',state.nextId++,i*160-400,-64);c.name='Cube '+i;state.entities.push(c)}notify()`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[0,0,0],yaw:.4,pitch:.6,radius:22})`);
 await inPage(page,`(await ${L('core/project-hub.js')}).saveProject()`);
 const projectData=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('warlike.hub.project.')).sort().map(k=>[k,localStorage.getItem(k)]));
 const counter=page.locator('#perfCounter');
 assert.equal(await counter.isHidden(),true,'off by default');
 // ---- Affichage › Statistiques ------------------------------------------------------------------------------------
 const options=page.locator('details.reference-scene-menu');await options.locator('summary').click();
 await options.locator('#perfCounterToggle').check();await options.locator('summary').click();
 await counter.waitFor();
 const read=async()=>parse(await counter.innerText());
 const settle=async test=>{let value;await until(page,async()=>true);for(let i=0;i<40;i++){value=await read();if(test(value))return value;await page.waitForTimeout(250)}return value};
 const truth=()=>inPage(page,`const {runtimeProfiler}=await ${L('core/runtime-profiler.js')},{view3d}=await ${L('core/viewport-3d-shared.js')};const f=runtimeProfiler.recent(1)[0];const c=view3d.lastCullStats;return {drawCalls:f?.drawCalls,triangles:f?.triangles,phase:f?.phase,objects:c?.objects,visible:c&&c.objects-c.culled}`);
 // Busy editor (pointer over the view): full rate.
 const box=await page.locator('#canvas3d').boundingBox();
 let scene=await settle(v=>v.fps>0&&v.drawCalls>0);
 for(let i=0;i<6;i++){await page.mouse.move(box.x+300+i*20,box.y+300);await page.waitForTimeout(150)}
 scene=await settle(v=>v.fps>0&&v.drawCalls>0&&!v.idle);
 const sceneTruth=await truth();
 assert.ok(!scene.idle,'a busy editor is not marked « repos », even on a slow GPU: '+JSON.stringify(scene));
 assert.ok(scene.fps>0&&scene.ms>0,'FPS and frame time shown: '+JSON.stringify(scene));
 assert.ok(scene.triangles>0&&scene.drawCalls>0,'triangles and draw calls shown');
 assert.equal(sceneTruth.phase,'editor','editor frames are recorded as « editor »');
 assert.ok(Math.abs(scene.drawCalls-sceneTruth.drawCalls)<=sceneTruth.drawCalls*.25,'draw calls are those of the engine: '+JSON.stringify([scene,sceneTruth]));
 assert.equal(scene.objects,sceneTruth.objects,'objects counted by the renderer');
 checks.push(`Scene view: ${scene.fps} FPS · ${scene.ms} ms · ${scene.triangles} tris · ${scene.drawCalls} draw calls · ${scene.visible}/${scene.objects} visible (engine: ${sceneTruth.drawCalls} draw calls, ${sceneTruth.visible}/${sceneTruth.objects})`);
 // Looking away: frustum culling removes objects from the visible count.
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[300,0,300],yaw:.4,pitch:.6,radius:6})`);
 for(let i=0;i<4;i++){await page.mouse.move(box.x+320+i*20,box.y+320);await page.waitForTimeout(150)}
 const away=await settle(v=>v.visible<scene.visible);
 assert.ok(away.visible<scene.visible,'visible objects follow the camera: '+JSON.stringify([scene.visible,away.visible]));
 checks.push(`camera moved away from the objects: ${away.visible}/${away.objects} visible objects`);
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[0,0,0],yaw:.4,pitch:.6,radius:22})`);
 // Idle editor: the counter says the view is throttled on purpose.
 await page.mouse.move(5,5);
 const idle=await settle(v=>v.idle);
 assert.ok(idle.idle&&idle.ms>=90,'idle editor marked « repos »: '+JSON.stringify(idle));
 checks.push(`editor at rest: ${idle.fps} FPS · ${idle.ms} ms marked « repos » (intended throttling of the idle editor)`);
 await page.screenshot({path:path.join(output,'scene.png')});
 // ---- Game view in Play ---------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 await page.locator('#gameTab').click().catch(()=>{});
 await page.waitForTimeout(2500);
 const inPlay=await settle(v=>v.fps>0&&!v.idle&&v.drawCalls>0);
 assert.ok(await counter.isVisible(),'shown in the Game view');
 assert.ok(inPlay.fps>0&&inPlay.drawCalls>0&&!inPlay.idle,'measured in Play: '+JSON.stringify(inPlay));
 const playReport=await inPage(page,`const {runtimeProfiler}=await ${L('core/runtime-profiler.js')};const r=runtimeProfiler.report();return {frames:r.frames,phases:[...new Set(runtimeProfiler.recent(600).map(f=>f.phase))]}`);
 assert.ok(playReport.frames>0&&!playReport.phases.includes('editor'),'the Play profile holds Play frames only: '+JSON.stringify(playReport));
 checks.push(`Game view in Play: ${inPlay.fps} FPS · ${inPlay.ms} ms · ${inPlay.triangles} tris · ${inPlay.drawCalls} draw calls · ${inPlay.visible}/${inPlay.objects} visible; Play profile: ${playReport.frames} frames, phases ${playReport.phases}`);
 await page.screenshot({path:path.join(output,'game.png')});
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 const after=await settle(v=>v.fps>0);assert.ok(after.fps>0,'still measuring after Stop');
 // ---- Off, then remembered ----------------------------------------------------------------------------------------
 // The editor autosaves the scene on its own schedule (after the scene edit and after Stop): wait until the stored
 // project holds the scene and stays unchanged, so the comparison below sees only what toggling the counter writes.
 await inPage(page,`(await ${L('core/project-hub.js')}).saveProject()`);
 let projectBefore=await projectData();
 for(let i=0;i<30;i++){await page.waitForTimeout(500);const now=await projectData();if(JSON.stringify(now)===JSON.stringify(projectBefore)&&JSON.stringify(now).includes('Cube 5'))break;projectBefore=now}
 assert.ok(JSON.stringify(projectBefore).includes('Cube 5'),'the stored project holds the scene before the comparison');
 await options.locator('summary').click();await options.locator('#perfCounterToggle').uncheck();await options.locator('summary').click();
 await counter.waitFor({state:'hidden'});
 await page.waitForTimeout(400);
 assert.equal(await inPage(page,`return (await ${L('core/runtime-profiler.js')}).runtimeProfiler.enabled`),false,'off: no editor capture left running');
 await options.locator('summary').click();await options.locator('#perfCounterToggle').check();await options.locator('summary').click();
 await page.waitForTimeout(1500);
 assert.deepEqual(await projectData(),projectBefore,'the counter never writes the project');
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.locator('#perfCounter').waitFor();
 assert.equal(await page.locator('#perfCounterToggle').isChecked(),true,'remembered after a reload');
 checks.push('turned off: hidden and editor capture stopped; turned on again: remembered after a reload; project data unchanged');
 // ---- 2D project ----------------------------------------------------------------------------------------------------
 await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Compteur 2D','2d')`);
 await page.locator('#hubClose').click().catch(()=>{});
 const two=await (async()=>{let v;for(let i=0;i<40;i++){v=await parse(await page.locator('#perfCounter').innerText());if(v.fps>0&&v.drawCalls==null)return v;await page.waitForTimeout(250)}return v})();
 assert.ok(two.fps>0&&two.triangles==null&&two.drawCalls==null,'2D: FPS shown, unmeasured values as « — »: '+JSON.stringify(two));
 checks.push(`2D project: ${two.fps} FPS · ${two.ms} ms, triangles / draw calls / visible objects shown as « — » (not measured in 2D)`);
 // ---- Exported game: no counter ---------------------------------------------------------------------------------------
 const entities=await inPage(page,`const {listProjects,openProject}=await ${L('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Compteur').id);const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const folder=await exportScene({entities,mode:'3d',id:'perf-counter',title:'Compteur'});game=await serve(folder);
 const gameErrors=[],played=await play(context,game.origin,{errors:gameErrors});
 await until(played,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing});
 assert.equal(await played.locator('#perfCounter').count(),0,'no counter in an exported game');
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game: no counter, no error');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}

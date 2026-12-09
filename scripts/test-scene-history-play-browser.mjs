// Structural priority 2 (ARCHITECTURE.md): one scene document across the Inspector, the history,
// Play / Stop and the saved project — in a real browser, in 2D and in 3D.
//  1. A Transform value typed in the Inspector changes the scene and adds one history step.
//  2. Ctrl+Z restores it, Ctrl+Shift+Z and Ctrl+Y redo it.
//  3. Play runs the scene and changes it (the object falls); Stop brings back the exact edited scene,
//     the history is untouched (same steps, same current step) and Ctrl+Z still undoes the Inspector edit.
//  4. Saved, reloaded and reopened, the project holds the edited value: nothing from Play leaks in.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/scene-history-play');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');let body;
 try{body=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const inPage=(page,body,arg)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const scene=page=>inPage(page,`const {state}=await ${load('state.js')};return structuredClone(state.entities)`);
const steps=page=>page.locator('#history button').evaluateAll(b=>({count:b.length,current:b.findIndex(x=>x.classList.contains('selected')),labels:b.map(x=>x.textContent.slice(2))}));
const box=page=>inPage(page,`const {state}=await ${load('state.js')};return structuredClone(state.entities.find(o=>o.id===70))`);
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 for(const mode of ['2d','3d']){
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  // A project with one dynamic box above the ground: Play makes it fall, so the scene changes while playing.
  const id=await inPage(page,`
   const [{createProject,saveProject},{state,notify},{record},{defaultRigidbody2d},{defaultRigidbody3d},{defaultCollider3d}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')},${load('physics-2d.js')},${load('physics-3d.js')},${load('collider-3d.js')}]);
   const id=createProject('Historique '+arg,arg);
   const physics=arg==='3d'?{collision3d:true,rigidbody3d:defaultRigidbody3d(),collider3d:defaultCollider3d(),elevation3d:3,depth3d:48}:{rigidbody2d:defaultRigidbody2d()};
   state.entities.push({id:70,name:'Caisse',type:'object',shape:'box',x:128,y:64,w:48,h:48,color:'#c08040',...physics});
   state.nextId=71;state.selected=[70];notify();record('Caisse');if(!saveProject())throw Error('save');return id;`,mode);
  await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
  await inPage(page,`const {state,notify}=await ${load('state.js')};state.selected=[70];notify()`);
  const field=page.locator('#properties input[aria-label="Position X"]').first();await field.waitFor();
  const start=await box(page),stepsAtStart=await steps(page);
  // 1. Inspector edit.
  await field.fill(String(Number(await field.inputValue())+3));await field.press('Enter');await field.evaluate(e=>e.blur());
  await waitForBrowserCondition(page,new Function(`return (async()=>(await ${load('state.js')}).state.entities.find(o=>o.id===70).x!==${start.x})()`));
  const edited=await box(page),stepsEdited=await steps(page);
  assert.equal(stepsEdited.count,stepsAtStart.count+1,mode+': the Inspector edit is one history step '+JSON.stringify(stepsEdited.labels));
  assert.equal(stepsEdited.current,stepsEdited.count-1);
  report.checks.push(mode+': Inspector Position X '+start.x+' → '+edited.x+', one history step');
  // 2. Undo / redo from the keyboard.
  await page.locator('#viewport').click({position:{x:5,y:5}}).catch(()=>{});await inPage(page,`document.activeElement?.blur?.()`);
  await page.keyboard.press('Control+z');assert.equal((await box(page)).x,start.x,mode+': Ctrl+Z');
  await page.keyboard.press('Control+Shift+z');assert.equal((await box(page)).x,edited.x,mode+': Ctrl+Shift+Z');
  await page.keyboard.press('Control+z');await page.keyboard.press('Control+y');assert.equal((await box(page)).x,edited.x,mode+': Ctrl+Y');
  const beforePlay=await scene(page),stepsBeforePlay=await steps(page);
  report.checks.push(mode+': Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y undo and redo the Inspector edit');
  // 3. Play changes the scene; Stop restores the edited scene and leaves the history alone.
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const o=state.entities.find(o=>o.id===70);return state.playing&&o&&(o.y!==${edited.y}||o.elevation3d!==${edited.elevation3d}||o.x!==${edited.x})})()`),{timeout:20000});
  await page.screenshot({path:path.join(output,mode+'-play.png')});
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
  assert.deepEqual(await scene(page),beforePlay,mode+': Stop restores the exact edited scene');
  assert.deepEqual(await steps(page),stepsBeforePlay,mode+': Play and Stop leave the history untouched');
  await page.keyboard.press('Control+z');assert.equal((await box(page)).x,start.x,mode+': after Stop, Ctrl+Z still undoes the Inspector edit');
  await page.keyboard.press('Control+Shift+z');assert.equal((await box(page)).x,edited.x);
  report.checks.push(mode+': Play moves the box; Stop restores the edited scene, same history, Undo still works');
  // 4. Save, reload, reopen.
  await inPage(page,`const {saveProject}=await ${load('project-hub.js')};if(!saveProject())throw Error('save')`);
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  const reopened=await inPage(page,`const [{openProject},{state}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);if(!openProject(arg))throw Error('reopen');return structuredClone(state.entities)`,id);
  assert.deepEqual(reopened,beforePlay,mode+': the saved project is the edited scene, nothing from Play');
  report.checks.push(mode+': save, reload and reopen give back the edited scene exactly');
  assert.deepEqual(errors,[],mode+': no JavaScript error');
  await context.close();
 }
 report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(e){report.errors.push({message:e.message,stack:e.stack});throw e}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));
}

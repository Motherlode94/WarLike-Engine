// ONBOARD.01 — a first Play on a scene without a camera, in a real browser, in 2D and in 3D.
//  1. A new blank project, Play: the Game view is black, says « Aucune caméra active », explains why and offers one button.
//  2. The button stops Play and adds a camera: one object, selected, one history step; nothing else in the scene changed.
//  3. Play again: the game has an image, the cover is gone; Stop keeps the camera; Ctrl+Z removes it and nothing else.
//  4. In Edit, on the Game tab, the same cover offers « Ajouter une caméra » without starting or stopping anything.
//  5. An exported game never gets the button: with __WARLIKE_BUILD__ the registered action is ignored.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/onboarding-no-camera');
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
const steps=page=>page.locator('#history button').evaluateAll(b=>({count:b.length,current:b.findIndex(x=>x.classList.contains('selected')),labels:b.map(x=>x.textContent.slice(2))}));
const snapshot=page=>inPage(page,`const {state}=await ${load('state.js')};return {playing:state.playing===true,entities:structuredClone(state.entities),selected:[...state.selected]}`);
const cover=page=>page.locator('.game-no-camera:visible');
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 for(const mode of ['2d','3d']){
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await inPage(page,`const [{createProject,saveProject},{state,notify},{record}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')}]);
   createProject('Premier jeu '+arg,arg);
   state.entities.push({id:70,name:'Caisse',type:'object',shape:'box',x:128,y:64,w:48,h:48,color:'#c08040'});state.nextId=71;state.selected=[70];notify();record('Caisse');if(!saveProject())throw Error('save')`,mode);
  await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
  const before=await snapshot(page),stepsBefore=await steps(page);
  assert.equal(before.entities.some(o=>o.sceneCamera3d||o.camera2d),false,mode+': the new project has no camera');
  // 1. First Play.
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return state.playing===true})()`));
  await cover(page).waitFor();
  const text=await cover(page).innerText();assert.match(text,/Aucune caméra active/);assert.match(text,/que si la scène contient une caméra/);
  const button=cover(page).getByRole('button');assert.equal(await button.count(),1);assert.equal(await button.innerText(),'■ Arrêter et ajouter une caméra');
  await page.screenshot({path:path.join(output,mode+'-1-play-without-camera.png')});
  report.checks.push(mode+': Play without a camera shows the message, the reason and one button');
  // 2. The button.
  await button.click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return state.playing!==true&&state.entities.some(o=>o.sceneCamera3d||o.camera2d)})()`));
  const after=await snapshot(page),stepsAfter=await steps(page),added=after.entities.filter(o=>!before.entities.some(b=>b.id===o.id));
  assert.equal(added.length,1,mode+': exactly one object added');assert.ok(mode==='3d'?added[0].sceneCamera3d:added[0].camera2d,mode+': it is a camera');
  assert.deepEqual(after.entities.filter(o=>o.id!==added[0].id),before.entities,mode+': the rest of the scene is untouched');
  assert.deepEqual(after.selected,[added[0].id],mode+': the camera is selected');
  assert.equal(stepsAfter.count,stepsBefore.count+1,mode+': one history step '+JSON.stringify(stepsAfter.labels));
  report.checks.push(mode+': the button stops Play and adds « '+added[0].name+' » in one history step');
  // 3. Play again, Stop, undo.
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return state.playing===true})()`));
  await page.waitForTimeout(600);assert.equal(await cover(page).count(),0,mode+': with the camera the game has an image');
  await page.screenshot({path:path.join(output,mode+'-2-play-with-camera.png')});
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return state.playing!==true})()`));
  assert.deepEqual((await snapshot(page)).entities,after.entities,mode+': Stop gives back the scene with its camera');
  await page.locator('#sceneTab').click();await page.locator('#viewport').click({position:{x:5,y:5}}).catch(()=>{});await inPage(page,`document.activeElement?.blur?.()`);
  await page.keyboard.press('Control+z');
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return !state.entities.some(o=>o.sceneCamera3d||o.camera2d)})()`));
  assert.deepEqual((await snapshot(page)).entities,before.entities,mode+': Ctrl+Z removes the camera and nothing else');
  report.checks.push(mode+': Play with the camera has an image; Stop keeps the camera; Ctrl+Z removes it');
  // 4. Edit, Game tab.
  await page.locator('#gameTab').click();await cover(page).waitFor();
  assert.equal(await cover(page).getByRole('button').innerText(),'＋ Ajouter une caméra');
  await cover(page).getByRole('button').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};return state.entities.some(o=>o.sceneCamera3d||o.camera2d)})()`));
  await page.waitForTimeout(500);assert.equal(await cover(page).count(),0,mode+': the Game tab shows the new camera');
  assert.equal((await snapshot(page)).playing,false,mode+': nothing was started');
  report.checks.push(mode+': in Edit the Game tab offers « Ajouter une caméra » and shows the camera at once');
  // 5. Never in an exported game.
  const inBuild=await inPage(page,`const m=await ${load('game-camera-source.js')};const had=!!m.noCameraAction();globalThis.__WARLIKE_BUILD__=true;const build=m.noCameraAction();delete globalThis.__WARLIKE_BUILD__;return {had,build}`);
  assert.deepEqual(inBuild,{had:true,build:null},mode+': the action is the editor\'s, an exported game ignores it');
  assert.deepEqual(errors,[],mode+': no JavaScript error');
  await context.close();
 }
 report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(e){report.errors.push({message:e.message,stack:e.stack});throw e}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();await new Promise(done=>server.close(done));
}

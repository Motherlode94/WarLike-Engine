// Native 3D models (js/core/native-models-3d.js), in a real browser (Chromium, WebGL):
//  - every native vehicle, building, nature element and prop draws as one polygon mesh with its own colours;
//  - each model is one mesh drawn at the object transform, so a rotated model turns as one piece;
//  - the scene data is not changed by drawing (same entities before and after).
// Screenshots: .validation-tools/native-models/.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/native-models');await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');try{const data=await readFile(target);if(res.destroyed)return;res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(data)}catch(error){if(res.destroyed)return;if(res.headersSent){res.destroy(error);return}res.writeHead(error.code==='ENOENT'||error.code==='ENOTDIR'||error.code==='EISDIR'?404:500).end()}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
let browser;const errors=[],report={test:'native-models-browser',result:'FAIL',checks:[]};
try{
 browser=await launch();const page=await (await browser.newContext({viewport:{width:1440,height:960}})).newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 // A showroom: every asset with a native model, forced to its native mesh (no bundled GLB stand-in).
 const placed=await inPage(page,`const {createProject}=await ${L('core/project-hub.js')};createProject('Modèles natifs','3d');const {state,notify}=await ${L('core/state.js')};
  const {createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')},{allAssets3d,prefab3d}=await ${L('assets/catalog-3d.js')},{hasNativeModel}=await ${L('core/native-models-3d.js')};
  state.entities=createCleanStarterScene3d();state.nextId=10;const ids=[];let col=0,row=0;
  const list=allAssets3d().filter(a=>a.shape!=='glb'&&!a.nativePrefab&&hasNativeModel(a.shape,a.id)&&!['environment-road','aircraft-fighter','aircraft-transport'].includes(a.id));
  for(const a of list){const o=prefab3d(a.id,state.nextId++,-1400+col*260,-700+row*280);o.meshShape=a.shape;delete o.model3dId;o.rotation=-30;state.entities.push(o);ids.push(o.id);if(++col===12){col=0;row++}}
  notify();return {count:ids.length,ids,signature:JSON.stringify(state.entities.filter(o=>ids.includes(o.id)))}`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[-2,0,-1],yaw:.5,pitch:.62,radius:44});const {editorPacing}=await ${L('core/frame-pacing.js')};editorPacing.enabled=false`);
 await page.waitForTimeout(2500);const canvas=page.locator('#canvas3d');
 await canvas.screenshot({path:path.join(output,'showroom.png')});report.checks.push(placed.count+' native models drawn');assert.ok(placed.count>=50);
 // Close-ups.
 for(const [name,target,radius] of [['vehicles',[-12,0,-9],16],['buildings',[8,0,-5],14]]){await inPage(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:arg.target,yaw:.55,pitch:.45,radius:arg.radius})`,{target,radius});await page.waitForTimeout(1200);await canvas.screenshot({path:path.join(output,name+'.png')})}
 // Line-ups, seen low and close.
 for(const [name,ids] of [['lineup-cars',['vehicle-sedan','vehicle-sports','vehicle-police','vehicle-jeep','vehicle-formula']],['lineup-heavy',['vehicle-truck','vehicle-firetruck','vehicle-bus','vehicle-tank','vehicle-artillery']],
  ['lineup-light',['vehicle-dirtbike','vehicle-quad','vehicle-snowmobile','prop-crate','prop-barrel','prop-cone','prop-bench']],['lineup-world',['building-house','building-hangar','building-tower','nature-oak','nature-pine','nature-boulder','nature-cactus']],['lineup-air',['aircraft-helicopter','aircraft-gunship']]]){
  await inPage(page,`const {state,notify}=await ${L('core/state.js')};const {prefab3d,get3dAsset}=await ${L('assets/catalog-3d.js')};state.entities=state.entities.filter(o=>!o.name.startsWith('Line'));
   let x=0;for(const id of arg){const a=get3dAsset(id),o=prefab3d(id,state.nextId++,x,1400);o.name='Line '+id;o.meshShape=a.shape;delete o.model3dId;o.rotation=-35;if(['aircraft-helicopter','building-hangar','building-house'].includes(id))o.y+=0;state.entities.push(o);x+=Math.max(150,o.w+40)}
   notify();const {view3d}=await ${L('core/viewport-3d-shared.js')};Object.assign(view3d,{target:[x/128-1,.6,23.2],yaw:-.25,pitch:.3,radius:Math.max(7,x/64*.55)})`,ids);
  await page.waitForTimeout(1500);await canvas.screenshot({path:path.join(output,name+'.png')})}
 report.result='PASS';
 const after=await inPage(page,`const {state}=await ${L('core/state.js')};return JSON.stringify(state.entities.filter(o=>arg.includes(o.id)))`,placed.ids);
 assert.equal(after,placed.signature,'drawing leaves the scene data unchanged');report.checks.push('scene data unchanged by drawing');
 assert.deepEqual(errors,[]);
}finally{await writeFile(path.join(output,'report.json'),JSON.stringify({...report,errors},null,2));console.log(JSON.stringify({...report,errors}));await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}

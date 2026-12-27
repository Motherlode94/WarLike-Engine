// Smoke test the actual Gaia brush controls and live terrain mesh in Chromium.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/gaia-terrain');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
let browser;const report={result:'FAIL',errors:[]};
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(async()=>{const {createProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'));createProject('Gaia brush P1','3d');const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const {createCleanStarterScene3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/clean-starter-scene.js'):import('/js/core/clean-starter-scene.js'));state.entities=createCleanStarterScene3d();state.nextId=4;notify();});
 await page.locator('#hubClose').click();
 await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 const tools=page.locator('.warlike-gaia-terrain-tools');
 await tools.waitFor({state:'visible'});
 assert.equal(await page.locator('#viewport .warlike-gaia-terrain-tools').count(),0,'no Gaia controls overlay the Scene');
 assert.equal(await page.locator('#properties .warlike-gaia-terrain-tools').count(),1);
 const snapshot=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return JSON.stringify(state.entities)});
 const initial=await snapshot();
 for(const category of ['Sculpture','Textures','Végétation','Eau','Routes','Terrain']){
  await tools.getByRole('button',{name:category,exact:true}).click();
  assert.equal(await tools.locator('[data-gaia-page]:not([hidden])').count(),1);
 }
 assert.equal(await snapshot(),initial,'opening and navigating Gaia never changes project data');
 // Below 1100 px the editor deliberately shows one dock at a time.
 // Follow the same navigation as a user instead of clicking a hidden dock.
 await page.setViewportSize({width:980,height:600});
 await page.locator('body.compact-workspace').waitFor({state:'attached'});
 const compactInspector=page.locator('#compactPanelNav button[data-compact-panel="inspector"]');
 const compactScene=page.locator('#compactPanelNav button[data-compact-panel="scene"]');
 await compactInspector.click();
 await tools.waitFor({state:'visible'});
 await tools.getByRole('button',{name:'Sculpture',exact:true}).click();
 const prepare=tools.getByRole('button',{name:'Préparer le terrain plat'});
 await prepare.scrollIntoViewIfNeeded();
 assert.ok(await prepare.isVisible(),'Gaia preparation is reachable in the compact Inspector');
 const brush=tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'});
 await brush.selectOption('raise');
 await compactScene.click();
 await tools.waitFor({state:'hidden'});
 await page.locator('#canvas3d').waitFor({state:'visible'});
 await compactInspector.click();
 await tools.waitFor({state:'visible'});
 assert.equal(await brush.inputValue(),'raise','switching compact docks preserves the active terrain tool');
 assert.equal(await snapshot(),initial,'compact navigation neither modifies nor resets scene data');
 await brush.selectOption('off');
 await page.setViewportSize({width:1440,height:960});
 await page.locator('body.compact-workspace').waitFor({state:'detached'});
 await tools.waitFor({state:'visible'});

 await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).selectOption('raise');
 const canvas=page.locator('#canvas3d'),rect=await canvas.boundingBox();
 assert(rect&&rect.width>300);
 await page.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.53);
 const data=await page.evaluate(async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));
  const o=state.entities.find(e=>e.name==='Terrain');
  return {revision:o.terrainRevision3d,heights:o.terrainHeightfield?.heights,paint:o.terrainHeightfield?.paint,glError:document.querySelector('#canvas3d')?.getContext('webgl')?.getError()};
 });
 assert(data.heights?.some(h=>h>0),'Gaia Raise brush must update saved heightfield');
 assert(data.revision>0);
 assert.equal(data.glError,0);
 // A fresh flat terrain can be prepared and then excavated. Reopen the
 // original scene first: preparation must not flatten existing hills.
 await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).selectOption('off');
 await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const t=state.entities.find(e=>e.name==='Terrain');delete t.terrainHeightfield;t.terrainRevision3d=(t.terrainRevision3d||0)+1;notify()});
 await tools.getByRole('button',{name:'Préparer le terrain plat'}).click();
 const raised=JSON.parse(await snapshot()).find(e=>e.name==='Terrain').terrainHeightfield;
 assert.ok(raised.heights.every(h=>Math.abs(h*raised.height-4)<1e-8),'flat terrain has four metres available');
 await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).selectOption('lower');
 await page.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.53);
 const dug=JSON.parse(await snapshot()).find(e=>e.name==='Terrain').terrainHeightfield;
 assert.ok(dug.heights.some(h=>h<raised.heights[0]),'lower really excavates the prepared terrain');
 await tools.getByRole('button',{name:'Textures',exact:true}).click();
 assert.equal(await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).inputValue(),'off','switching tools cancels the previous brush');

 assert.deepEqual(report.errors,[]);
 await page.screenshot({path:path.join(output,'terrain-brush-raised.png')});
 report.result='PASS';report.revision=data.revision;report.maxHeight=Math.max(...data.heights);
}finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
}

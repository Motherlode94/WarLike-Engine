// Procedural 3D models, in a real browser (Chromium), on the seven criteria of a finished feature:
//  creation from the editor (Project › Créer un asset › Modèle procédural 3D) · settings (recipe parameters, live
//  preview) · manual work in the Scene View (the placed object moves like any GameObject; its recipe reopens from
//  the selection) · Play and Stop · save, page reload and reopen (the model comes back from the local library) ·
//  Web export (the model travels in the project's assets) · real browser.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/procedural-models');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'procedural-models-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(100)}}
const generated=page=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>String(e.model3dId||'').startsWith('local-'));return o?JSON.parse(JSON.stringify(o)):null`);

let browser;
try{
 browser=await launch();
 const page=await (await browser.newContext({viewport:{width:1440,height:960}})).newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 const origin='http://127.0.0.1:'+server.address().port;
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const projectId=await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js')]);
  const id=createProject('Modèles procéduraux','3d');state.entities=createCleanStarterScene3d();state.nextId=Math.max(...state.entities.map(o=>o.id))+1;state.selected=[];notify();return id`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();

 // 1. Creation from the editor: Project › Créer un asset › Modèle procédural 3D.
 await page.locator('#warlikeProjectCreateTrigger').click();
 await page.locator('[data-create-kind="procedural-model"]').click();
 const win=page.locator('#proceduralModelWindow');await win.waitFor();
 await win.locator('select[aria-label="Recette"]').selectOption({label:'Clôture'});
 // 2. Settings: parameters change the model live.
 const info=win.locator('.procedural-info');
 await until(page,`return /triangles/.test(document.querySelector('#proceduralModelWindow .procedural-info')?.textContent||'')`);
 const before=await info.textContent();
 const posts=win.locator('input[type=number][aria-label="Poteaux"]');await posts.fill('11');await posts.dispatchEvent('change');
 const length=win.locator('input[type=number][aria-label="Longueur (m)"]');await length.fill('9');await length.dispatchEvent('change');
 const after=await info.textContent();
 assert.notEqual(after,before,'the preview follows the parameters');assert.match(after,/9\.\d+ × /,'9 m long: '+after);
 await page.screenshot({path:path.join(output,'window.png')});
 await win.locator('.procedural-name').fill('Clôture du test');
 await win.locator('[data-procedural-action="place"]').click();
 const placed=await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>String(e.model3dId||'').startsWith('local-'));return o?JSON.parse(JSON.stringify(o)):null`);
 assert.ok(Math.abs(placed.w/64-9.12)<0.05,'real width in metres: '+placed.w/64);
 const prefab=await run(page,`const {readPrefabs}=await L('core/prefab-library.js');return readPrefabs().find(p=>p.name==='Clôture du test')?.components?.model3dId||null`);
 assert.equal(prefab,placed.model3dId,'a prefab of the model is in the project');
 // The engine loads and draws the generated GLB like any model.
 await until(page,`const [{view3d},{state}]=await Promise.all([L('core/viewport-3d.js'),L('core/state.js')]);const o=state.entities.find(e=>e.id===arg);return !!view3d.placementGeometryFor?.(o)`,placed.id,60000);
 checks.push('Created from Project › Créer un asset; « Clôture » with 11 posts and 9 m; model '+placed.model3dId+' placed at its real size ('+(placed.w/64).toFixed(2)+' m) and a prefab saved');

 // 3. Scene: an ordinary GameObject (Inspector Transform), and its recipe reopens from the selection.
 await run(page,`const {state,notify}=await L('core/state.js');state.selected=[arg];notify()`,placed.id);
 const posX=page.locator('#properties input[aria-label="Position X"]');await posX.fill('3');await posX.press('Enter');
 await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg);return Math.abs((o.x+o.w/2)/64-3)<0.01`,placed.id);
 await win.locator('select[aria-label="Recette"]').selectOption({label:'Colonne'});
 await win.locator('button',{hasText:'Recette du modèle sélectionné'}).click();
 await until(page,`return document.querySelector('#proceduralModelWindow input[type=number][aria-label="Poteaux"]')?.value==='11'`);
 await page.screenshot({path:path.join(output,'scene.png')});
 checks.push('Moved with the Inspector Transform; « Recette du modèle sélectionné » reopened the fence with its 11 posts');
 // The selected fence takes new values from the window (« Appliquer aux objets sélectionnés »).
 const h=win.locator('input[type=number][aria-label="Hauteur (m)"]');await h.fill('2');await h.dispatchEvent('change');
 await win.locator('[data-procedural-action="apply"]').click();
 const applied=await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg.id);return o.model3dId!==arg.model&&Math.abs(o.h/64-2)<0.05?JSON.parse(JSON.stringify(o)):null`,{id:placed.id,model:placed.model3dId});
 assert.equal(applied.proceduralModel.values.height,2);
 checks.push('« Appliquer aux objets sélectionnés »: height 2 m → new model '+applied.model3dId+', object '+(applied.h/64).toFixed(2)+' m high');
 await win.locator('button[aria-label="Fermer"]').click();
 // A script of the game changes the fence while it runs (WarScript Procedural.Set); Stop puts it back.
 const grow='using UnityEngine;\npublic class Grow : MonoBehaviour {\n    public float h;\n    void Start() { h = Procedural.Set(gameObject, "height", 3f); }\n}';
 await run(page,`const [{state,notify},{gameProject}]=await Promise.all([L('core/state.js'),L('core/game-project.js')]);
  gameProject.scripts=[...(gameProject.scripts||[]),{id:'grow',name:'Grow.wls',language:'warscript',source:arg.source,revision:1}];
  const o=state.entities.find(e=>e.id===arg.id);o.warScripts=[{scriptId:'grow',name:'Grow.wls',enabled:true,values:{},unityAxes:true}];notify()`,{id:placed.id,source:grow});

 // 4. Play and Stop.
 const authored=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
 await page.locator('#play').click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);await page.waitForTimeout(800);
 await page.screenshot({path:path.join(output,'play.png')});
 const inPlay=await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg);return Math.abs(o.h/64-3)<0.05?{model:o.model3dId,h:o.h/64}:null`,placed.id,30000);
 assert.notEqual(inPlay.model,applied.model3dId,'a model rebuilt in Play');
 await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`);
 assert.deepEqual(await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`),authored,'Stop restores the scene');
 checks.push('Play: the script made the fence 3 m high (new model '+inPlay.model+'); Stop restored the authored scene');

 // 5. Save, reload the page, reopen: the model comes back from the local library.
 await run(page,`const {saveProject}=await L('core/project-hub.js');if(!saveProject())throw Error('save')`);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`const {openProject}=await L('core/project-hub.js');openProject(arg)`,projectId);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const reopened=await generated(page);
 assert.equal(reopened?.model3dId,applied.model3dId,'the object is in the reopened scene');
 assert.equal(reopened.proceduralModel?.recipe?.name,'Clôture','its recipe is kept with the scene');
 // Scene JSON export / import keeps the recipe too (importScene).
 const imported=await run(page,`const [{state},{importScene}]=await Promise.all([L('core/state.js'),L('core/scene.js')]);const data=JSON.stringify({entities:state.entities,camera:state.camera});await importScene({text:async()=>data});return state.entities.find(o=>o.model3dId===arg)?.proceduralModel?.values?.height??null`,applied.model3dId);
 assert.equal(imported,2,'scene JSON import keeps proceduralModel');
 await until(page,`const {model3dById}=await L('assets/real-models-3d.js');return !!model3dById(arg)?.file`,applied.model3dId,30000);
 await until(page,`const [{view3d},{state}]=await Promise.all([L('core/viewport-3d.js'),L('core/state.js')]);const o=state.entities.find(e=>e.id===arg);return !!view3d.placementGeometryFor?.(o)`,placed.id,60000);
 checks.push('Saved, page reloaded, project reopened: the model is restored from the local library and drawn');

 // 6. Web export: the model travels with the project (portable assets) and the scene keeps it.
 const exported=await run(page,`const [{state},{gameProject},{prepareGameDefinition},{encodeProjectAssets}]=await Promise.all([L('core/state.js'),L('core/game-project.js'),L('core/game-build.js'),L('core/portable-assets.js')]);
  const d=await prepareGameDefinition({entities:state.entities,camera:state.camera,mode:'3d',project:gameProject});const s=d.project.scenes.find(x=>x.id===d.project.activeSceneId)||d.project.scenes[0];
  const assets=await encodeProjectAssets({entities:state.entities});return {inScene:s.entities.some(o=>o.model3dId===arg),asset:assets.find(a=>a.id===arg)?{url:assets.find(a=>a.id===arg).url,bytes:assets.find(a=>a.id===arg).data.length}:null}`,applied.model3dId);
 assert.ok(exported.inScene&&exported.asset?.bytes>1000,'exported with its GLB: '+JSON.stringify(exported));
 checks.push('Export: the scene keeps the object and the project assets carry its GLB ('+exported.asset.url+')');
 assert.deepEqual(errors,[],'no page error');
 report.result='PASS';
}catch(error){errors.push(String(error?.stack||error))}
finally{await browser?.close();server.closeAllConnections();server.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2))}
console.log(JSON.stringify(report,null,2));
if(report.result!=='PASS')process.exitCode=1;

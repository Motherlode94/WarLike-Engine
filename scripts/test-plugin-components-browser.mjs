// PLUG.01 — Components from community packs, in a real browser (Chromium), 3D and 2D:
//  - the pack (API 1.1, data only) is imported through Assets › Communauté · Plugins: the preview lists its component;
//  - installed, its component is in Add Component; added to a GameObject, edited in the Inspector, saved;
//  - reload: the project keeps the data; uninstalled: the component leaves Add Component, the object keeps its data
//    and the Inspector names the missing pack; reinstalled: the warning goes; the Web export carries the data.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/plugin-components');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'plugin-components-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch(error){console.error('[test server] 404 '+pathname+' ('+(error?.code||error)+')');res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}

const packFile=path.join(root,'tests/fixtures/community/editor-notes.json');
const popup='body>.unity-component-popup:not([hidden])';
const note=page=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===50);return o&&{note:o.editorNote??null,plug:o.pluginComponents??null}`);
const warning=page=>page.locator('.inspector-object-issues').innerText().catch(()=>'');
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>localStorage.removeItem('warlike.community.packs.v1'));await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 for(const mode of ['3d','2d']){
  const projectId=await run(page,`const [{createProject,saveProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);const p=createProject('Plugin '+arg,arg);
   state.entities.push(arg==='3d'?{id:50,name:'Porte',type:'mesh3d',shape:'cube',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#888888'}:{id:50,name:'Porte',type:'object',x:100,y:100,w:48,h:48,color:'#888888'});
   state.selected=[50];notify();saveProject();return p?.id??p`,mode);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();

  // 1. Install through the Community manager (only once: the pack stays installed for the 2D pass).
  if(mode==='3d'){
   await page.evaluate(()=>document.getElementById('warlikeOpenCommunity').click());
   const manager=page.locator('#warlikeCommunityManager');await manager.waitFor({state:'visible'});
   await manager.locator('input[type=file]').setInputFiles(packFile);
   await page.waitForFunction(()=>/Composant Editor Note/.test(document.querySelector('#warlikeCommunityManager .warlike-community-preview pre')?.textContent||''));
   await manager.getByRole('button',{name:'Installer le pack validé'}).click();
   await page.waitForFunction(()=>/Editor Notes/.test(document.querySelector('#warlikeCommunityManager')?.textContent||''));
   await page.screenshot({path:path.join(output,'community-install.png')});
   await manager.getByRole('button',{name:'Fermer'}).first().click();
   checks.push('Assets › Communauté · Plugins: the API 1.1 pack previewed with its component « Editor Note », installed');
  }
  // 2. Add Component › Editor Note, edited in the Inspector.
  await page.locator('#objectComponentBrowser>summary').click();
  await page.locator(popup+' input[type=search]').fill('Editor Note');
  const option=page.locator(popup+' .component-browser-option').filter({hasText:'Editor Note'});
  assert.equal(await option.count(),1,mode+': Editor Note in Add Component');
  await option.first().click();
  const card=page.locator('[data-component-key="editorNote"]');await card.waitFor();
  await card.locator('input[aria-label="text"]').fill('Porte du niveau 2');await card.locator('input[aria-label="text"]').press('Enter');await card.locator('input[aria-label="text"]').dispatchEvent('change');
  await card.locator('select[aria-label="priority"]').selectOption('haute');
  let n=await note(page);
  assert.equal(n.note.text,'Porte du niveau 2',mode+': text edited');assert.equal(n.note.priority,'haute');
  assert.deepEqual(n.plug,{editorNote:{pack:'editor-notes',version:'1.0.0'}},mode+': the object remembers the pack');
  await page.screenshot({path:path.join(output,mode+'-inspector.png')});
  checks.push(mode+': Add Component › Editor Note; text and priority edited in the Inspector; the object remembers its pack');

  // 3. Saved, reloaded, reopened: the data is there.
  await run(page,`const {saveProject}=await L('core/project-hub.js');saveProject()`);
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  await run(page,`const {openProject}=await L('core/project-hub.js');if(!openProject(arg))throw Error('open failed')`,projectId);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  await run(page,`const {state,notify}=await L('core/state.js');state.selected=[50];notify()`);
  n=await note(page);assert.equal(n.note.text,'Porte du niveau 2',mode+': kept after reload');
  await card.waitFor();
  checks.push(mode+': saved, reloaded, reopened — the component and its values are there');

  // 4. Uninstalled: out of Add Component, data kept, the Inspector names the pack; reinstalled: the warning goes.
  await run(page,`const c=await L('core/community-plugins.js');c.uninstallCommunityPack('editor-notes');const {notify}=await L('core/state.js');notify()`);
  await page.waitForFunction(()=>/editor-notes/.test(document.querySelector('.inspector-object-issues')?.textContent||''));
  assert.match(await warning(page),/Composant de plugin « editorNote » : pack « editor-notes » 1\.0\.0 non installé — données conservées/);
  n=await note(page);assert.equal(n.note.text,'Porte du niveau 2',mode+': data kept without the pack');
  await page.locator('#objectComponentBrowser>summary').click();await page.locator(popup+' input[type=search]').fill('Editor Note');
  assert.equal(await page.locator(popup+' .component-browser-option').filter({hasText:'Editor Note'}).count(),0,mode+': out of Add Component');
  await page.keyboard.press('Escape');
  await page.screenshot({path:path.join(output,mode+'-missing-pack.png')});
  const pack=JSON.parse(await readFile(packFile,'utf8'));
  await run(page,`const c=await L('core/community-plugins.js');c.installCommunityPack(arg);const {notify}=await L('core/state.js');notify()`,pack);
  await page.waitForFunction(()=>!/editor-notes/.test(document.querySelector('.inspector-object-issues')?.textContent||''));
  await card.waitFor();
  checks.push(mode+': pack uninstalled — Editor Note leaves Add Component, the object keeps « Porte du niveau 2 », the Inspector names the missing pack; reinstalled — warning gone');

  // 5. The Web export carries the data.
  const exported=await run(page,`const [{state},{gameProject},{prepareGameDefinition}]=await Promise.all([L('core/state.js'),L('core/game-project.js'),L('core/game-build.js')]);
   const d=prepareGameDefinition({entities:state.entities,camera:state.camera,mode:arg,project:gameProject});const p=d.project||d;const sc=(p.scenes||[]).find(x=>x.id===p.activeSceneId)||(p.scenes||[])[0];return (sc?.entities||[]).find(e=>e.id===50)?.editorNote??null`,mode);
  assert.equal(exported?.text,'Porte du niveau 2',mode+': export carries the data '+JSON.stringify(exported));
  checks.push(mode+': the Web export carries the component data');
 }
 await run(page,`const c=await L('core/community-plugins.js');c.uninstallCommunityPack('editor-notes')`);
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

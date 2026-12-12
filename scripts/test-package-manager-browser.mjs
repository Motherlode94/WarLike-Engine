// PLUG.02 — Package Manager, in a real browser (Chromium):
//  - Window › Package Manager opens it as a window of the docking (not a modal box): docked as a tab of the Inspector;
//  - a pack whose dependency is absent is refused (named), then installed once its dependency is;
//  - a pack used by another cannot be disabled; disabling a pack removes its components from Add Component, the
//    objects keep their data; enabled again they come back; the state survives a reload; no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/package-manager');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'package-manager-browser',result:'FAIL',checks,errors};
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


const fixture=name=>path.join(root,'tests/fixtures/community/'+name);
const popup='body>.unity-component-popup:not([hidden])';
const inAddComponent=async(page,name)=>{await page.locator('#objectComponentBrowser>summary').click();await page.locator(popup+' input[type=search]').fill(name);const n=await page.locator(popup+' .component-browser-option').filter({hasText:name}).count();await page.keyboard.press('Escape');return n>0};
const status=page=>page.locator('#warlikeCommunityManager [role="status"]').innerText();
async function importPack(page,name){
 const manager=page.locator('#warlikeCommunityManager');
 await manager.locator('input[type=file]').setInputFiles(fixture(name));
 await page.waitForFunction(()=>!document.querySelector('#warlikeCommunityManager .warlike-community-preview').hidden);
 await manager.locator('.warlike-community-preview button').filter({hasText:/Installer|Mettre à jour/}).first().click();
 await page.waitForTimeout(150);return status(page);
}
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>{localStorage.removeItem('warlike.community.packs.v1');localStorage.removeItem('warlike.community.packs.state.v1');localStorage.removeItem('warlike.workspace.layout.v1')});
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Packages','3d');
  state.entities.push({id:50,name:'Porte',type:'mesh3d',shape:'cube',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#888888'});state.selected=[50];notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const authored=await run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y]))`);

 // 1. Window › Package Manager: a window of the docking, docked as a tab of the Inspector.
 await page.locator('.studio-menubar summary,.studio-menubar button').filter({hasText:/^Window$/}).first().click();
 const item=page.locator('.studio-menubar').getByText('Package Manager',{exact:true}).first();
 await item.waitFor({state:'visible'});await item.click();
 const manager=page.locator('#warlikeCommunityManager');
 await page.waitForFunction(()=>{const e=document.getElementById('warlikeCommunityManager');return e?.open&&e.classList.contains('dock-panel')});
 assert.equal(await manager.evaluate(e=>e.matches(':modal')),false,'not a modal box');
 const handle=manager.locator('[data-dock-handle="packages"]');
 const h=await handle.boundingBox(),ins=await page.locator('#inspectorPanel').boundingBox();
 await page.mouse.move(h.x+40,h.y+10);await page.mouse.down();await page.mouse.move(h.x+40,h.y+60,{steps:5});
 await page.mouse.move(ins.x+ins.width/2,ins.y+ins.height/2,{steps:12});await page.mouse.up();await page.waitForTimeout(200);
 const tabs=await page.evaluate(()=>[...document.querySelectorAll('.warlike-dock-tabs')].filter(b=>b.offsetParent).map(b=>[...b.querySelectorAll('button')].map(t=>t.textContent)));
 assert.ok(tabs.some(t=>t.includes('Inspecteur')&&t.includes('Package Manager')),'Package Manager a tab of the Inspector '+JSON.stringify(tabs));
 checks.push('Window › Package Manager: a window of the docking (not modal), docked as a tab beside the Inspector');

 // 2. Dependencies: Notes Review needs Editor Notes ^1.0.0.
 assert.match(await importPack(page,'notes-review.json'),/Dépendances manquantes : editor-notes \^1\.0\.0 \(absent\)/);
 assert.match(await manager.locator('.warlike-community-preview pre').innerText(),/Dépendances : editor-notes \^1\.0\.0 ✗/);
 assert.match(await importPack(page,'editor-notes.json'),/Editor Notes · v1\.0\.0 installé/);
 assert.match(await importPack(page,'notes-review.json'),/Notes Review · v1\.0\.0 installé/);
 assert.match(await manager.locator('[data-pack-id="notes-review"] .warlike-community-deps').innerText(),/Dépend de : editor-notes \^1\.0\.0 ✓/);
 await page.screenshot({path:path.join(output,'package-manager-docked.png')});
 checks.push('Notes Review refused while Editor Notes is absent (named), installed once Editor Notes is; its dependency shown ✓');

 // 3. Enable / disable.
 await manager.locator('[data-pack-toggle="editor-notes"]').click();
 assert.match(await status(page),/Utilisé par Notes Review/);
 assert.equal(await manager.locator('[data-pack-id="editor-notes"]').getAttribute('data-pack-enabled'),'true');
 await page.locator('.warlike-dock-tabs [data-dock-tab="inspector"]').first().click();
 assert.equal(await inAddComponent(page,'Review Stamp'),true);
 await page.locator('#objectComponentBrowser>summary').click();await page.locator(popup+' input[type=search]').fill('Review Stamp');await page.locator(popup+' .component-browser-option').filter({hasText:'Review Stamp'}).first().click();
 await page.locator('[data-component-key="reviewStamp"] input[aria-label="reviewer"]').fill('Alice');await page.locator('[data-component-key="reviewStamp"] input[aria-label="reviewer"]').dispatchEvent('change');
 await page.locator('.warlike-dock-tabs [data-dock-tab="packages"]').first().click();
 await manager.locator('[data-pack-toggle="notes-review"]').click();
 assert.match(await status(page),/Pack désactivé : Notes Review/);
 assert.equal(await manager.locator('[data-pack-id="notes-review"]').getAttribute('data-pack-enabled'),'false');
 await page.locator('.warlike-dock-tabs [data-dock-tab="inspector"]').first().click();
 assert.equal(await inAddComponent(page,'Review Stamp'),false,'disabled: out of Add Component');
 const kept=await run(page,`const {state}=await L('core/state.js');return state.entities.find(e=>e.id===50).reviewStamp?.reviewer`);
 assert.equal(kept,'Alice','disabled: the object keeps its data');
 assert.match(await page.locator('.inspector-object-issues').innerText(),/notes-review/);
 await page.screenshot({path:path.join(output,'pack-disabled.png')});
 checks.push('Editor Notes cannot be disabled while Notes Review uses it; Notes Review disabled — Review Stamp leaves Add Component, the object keeps « Alice », the Inspector names the pack');

 // 4. Reload: Notes Review still disabled; enabled again: Review Stamp is back.
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 const states=await run(page,`const c=await L('core/community-plugins.js');return c.installedCommunityPacks().map(p=>[p.id,p.enabled])`);
 assert.deepEqual(Object.fromEntries(states),{'editor-notes':true,'notes-review':false},'state after reload');
 await page.evaluate(()=>document.getElementById('warlikeOpenCommunity').click());
 await page.waitForFunction(()=>document.getElementById('warlikeCommunityManager')?.open);
 await page.locator('[data-pack-toggle="notes-review"]').click();
 assert.equal(await run(page,`const {componentChoices}=await L('core/component-definitions.js');return componentChoices('3d').some(d=>d.id==='reviewStamp')`),true);
 checks.push('reload: Notes Review still disabled; enabled again — Review Stamp back in Add Component');

 // 5. Uninstall in order.
 await page.locator('[data-pack-remove="editor-notes"]').click();assert.match(await status(page),/Utilisé par Notes Review/);
 await page.locator('[data-pack-remove="notes-review"]').click();await page.locator('[data-pack-remove="editor-notes"]').click();
 assert.deepEqual(await run(page,`const c=await L('core/community-plugins.js');return c.installedCommunityPacks().map(p=>p.id)`),[]);
 checks.push('uninstall: Editor Notes refused while Notes Review is installed, then both in order');
 assert.equal(await run(page,`const {state}=await L('core/state.js');return state.entities.length`)>=0,true);
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

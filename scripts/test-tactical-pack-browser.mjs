// Local Chromium checks of the real installed pack and legacy-format project data.
// This neither publishes files nor clears redistribution rights.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,exportScene,play,until} from './ws-export-browser.mjs';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/tactical-pack');
await mkdir(output,{recursive:true});
const installed=warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack');
assert.equal(installed.length,28,'Import real pack locally before running (23 GLBs + 5 composite variants)');
const {server,origin}=await serve(root),report={status:'FAIL',checks:[],errors:[]};let browser,exportedServer;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
 page.on('pageerror',e=>report.errors.push(e.message));
 await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===origin||['data:','blob:'].includes(u.protocol)?route.continue():route.abort()});
 await page.goto(origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const initial=await page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);
  const hub=await load('/js/core/project-hub.js'),{state,notify}=await load('/js/core/state.js');
  const id=hub.createProject('TP11 local native pack','3d');
  const {prefab3d}=await load('/js/assets/catalog-3d.js');
  const legacy=prefab3d('warlike-original-armored-supply-crate',71,120,240);
  legacy.customLegacyComponent={preserve:'exact'};legacy.rotation=23;state.entities=[legacy];state.nextId=72;hub.saveProject();
  const key='warlike.hub.project.'+id,saved=JSON.parse(localStorage.getItem(key));saved.version=3;localStorage.setItem(key,JSON.stringify(saved));
  hub.openProject(id);notify();return {id,legacy:structuredClone(state.entities[0])};
 });
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const folder=page.locator('#visualPackFolders [data-folder-id="warlike-all-3d"]');await folder.click();
 assert.equal(await page.locator('#visualPackSelect').inputValue(),'warlike-all-3d');
 assert.equal(await page.locator('#visualPackItems .free-asset-card').count(),warlikeOriginalModels3d.length);
 assert.equal(await folder.locator('small').textContent(),String(warlikeOriginalModels3d.length));
 report.checks.push('WarLike folder, count and cards include 28 Tactical Pack assets (23 GLBs + 5 composite variants) in a legacy-format project');
 const id='warlike-tactical-modern-infantry-soldier',card=page.locator('#visualPackItems [data-asset-id="'+id+'"]');
 await card.scrollIntoViewIfNeeded();
 await page.waitForFunction(id=>{const img=document.querySelector('#visualPackItems [data-asset-id="'+id+'"] img');return img?.complete&&img.naturalWidth>0&&img.src.startsWith('data:image/png')},id,{timeout:60000});
 await card.dblclick();
 await until(page,async id=>{const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);const {state}=await load('/js/core/state.js');return state.entities.some(e=>e.model3dId===id)},id);
 const stored=await page.evaluate(async({initial,id})=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);
  const hub=await load('/js/core/project-hub.js'),{state}=await load('/js/core/state.js');
  const model=state.entities.find(e=>e.model3dId===id),old=state.entities.find(e=>e.id===71);
  if(JSON.stringify(old)!==JSON.stringify(initial.legacy))throw Error('Legacy entity changed');
  hub.saveProject();const expected=structuredClone(state.entities);hub.createProject('TP12 other project','2d');hub.openProject(initial.id);
  return {expected,after:structuredClone(state.entities),model};
 },{initial,id});
 assert.deepEqual(stored.expected,stored.after);assert.equal(stored.model.animatorGraph.states.length,10);assert.equal(stored.model.collider3d.enabled,false);
 report.checks.push('Native humanoid template instantiated with its 10 Animator states; old entity unchanged; save, project switch and reopen preserve exact entities');
 await page.reload({waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.locator('.hub-project-card[data-project-id="'+initial.id+'"]').locator('.hub-project-open').click();
 const reopened=await page.evaluate(async()=>{const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);return structuredClone((await load('/js/core/state.js')).state.entities)});
 assert.deepEqual(reopened,stored.expected);report.checks.push('Refresh preserves native model, clips, transforms, IDs and unknown legacy component');
 await page.evaluate(async()=>{const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(p):import(p);(await load('/js/core/project-hub.js')).createProject('TP12 2D isolation','2d')});
 assert.equal(await folder.isVisible(),false);report.checks.push('2D project hides the 3D WarLike folder');
 // Use short-lived contexts so a software-rendering CI browser need not retain
 // the full editor and all 111 MB of source textures at once.
 await context.close();
 const thumbnails=[];
 for(let offset=0;offset<installed.length;offset+=3){
  const previewContext=await browser.newContext(),previewPage=await previewContext.newPage();
  await previewPage.route(origin+'/_tactical-preview',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Tactical preview validation</title>'}));
  await previewPage.goto(origin+'/_tactical-preview');
  const rows=await previewPage.evaluate(async ids=>{
   const {realModelThumbnail}=await import('/js/ui/real-model-thumbnail.js'),result=[];
   for(const id of ids){const data=await realModelThumbnail(id);if(!data.startsWith('data:image/png'))throw Error('Thumbnail unavailable: '+id);result.push({id,data})}return result;
  },installed.slice(offset,offset+3).map(a=>a.id));
  thumbnails.push(...rows);await previewContext.close();
 }
 assert.equal(thumbnails.length,28);report.checks.push('28 native thumbnails rendered from actual GLB geometry (variants share the Modern Infantry GLB)');
 const galleryContext=await browser.newContext({viewport:{width:1440,height:1000}}),gallery=await galleryContext.newPage();
 await gallery.setContent('<!doctype html><title>Tactical Pack actual geometry</title>');
 await gallery.evaluate(rows=>{document.body.style.cssText='background:#141c25;color:#ddd;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;font:12px sans-serif';for(const row of rows){const figure=document.createElement('figure'),img=new Image(),label=document.createElement('figcaption');img.src=row.data;img.width=160;label.textContent=row.id.replace('warlike-tactical-','');figure.style.margin='0';figure.append(img,label);document.body.append(figure)}},thumbnails);
 await gallery.screenshot({path:path.join(output,'actual-model-thumbnails.png'),fullPage:true});
 await galleryContext.close();
 const chosen=['modern-infantry-soldier','modern-battle-tank','modern-attack-helicopter','military-combat-bipedal-mecha'];
 const entities=chosen.map((s,i)=>prefab3d('warlike-tactical-'+s,i+1,i*220,0));
 const folderPath=await exportScene({entities,mode:'3d',id:'tp12-native',title:'TP12 Local Native Pack'});
 const game=await serve(folderPath);exportedServer=game.server;
 const gameJson=JSON.parse(await readFile(path.join(folderPath,'game.json'),'utf8'));
 assert.equal(gameJson.project.scenes[0].entities.length,4);
 const gamePage=await play(await browser.newContext(),game.origin,{errors:report.errors});
 await until(gamePage,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.length===4});
 const runtime=await gamePage.evaluate(async()=>{
  const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),{getModelGeometry}=await globalThis.__WARLIKE_IMPORT__('js/assets/real-models-3d.js');
  const rows=[];for(const e of state.entities){const g=await getModelGeometry(e.model3dId);rows.push({id:e.id,model:e.model3dId,parts:g.parts.length,clips:g.rig.animations.length})}return rows;
 });
 assert.equal(runtime.length,4);assert.ok(runtime.every(r=>r.parts>0&&r.clips>0));
 report.runtime=runtime;report.checks.push('Standalone Web export runs offline with four actual native prefabs (humanoid, ground, helicopter, Mecha)');
 assert.deepEqual(report.errors,[]);report.status='PASS';
}catch(error){report.error=String(error.stack||error);process.exitCode=1}
finally{await browser?.close();server.close();exportedServer?.close();await writeFile(path.join(output,'browser-report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2))}

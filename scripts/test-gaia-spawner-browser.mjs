// Gaia worlds and spawners in the real editor: GameObject > Gaia > a whole world, its models drawn, the Inspector rules,
// Undo / Redo, save and reopen, and Play (colliders of trunks and rocks). Screenshots in .validation-tools/gaia-spawner.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/gaia-spawner');await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'gaia-spawner-browser',result:'FAIL',checks:[],errors:[]};
const server=await serve(root),browser=await launch();
try{
 const page=await (await browser.newContext({viewport:{width:1360,height:860}})).newPage();page.setDefaultTimeout(45000);page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const project=await run(page,`return (await ${L('core/project-hub.js')}).createProject('Gaia','3d')`);await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const scene=()=>run(page,`const {state}=await ${L('core/state.js')};return state.entities.map(o=>({id:o.id,name:o.name,terrain:!!o.terrainHeightfield,lake:!!o.gaiaLake3d,spawner:o.gaiaSpawner3d?JSON.stringify(o.gaiaSpawner3d):null,parentId:o.parentId??null}))`);
 const stats=()=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')};return view3d.lastSpawnerStats||{}`);
 const drawn=async()=>Object.values(await stats()).reduce((n,s)=>n+s.drawn,0);
 const camera=(target,yaw,pitch,radius)=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')},{state,notify}=await ${L('core/state.js')};Object.assign(view3d,arg);state.selected=[];notify()`,{target,yaw,pitch,radius});
 const ground=(x,z)=>run(page,`const {state}=await ${L('core/state.js')},{heightfieldAt3d}=await ${L('core/gaia-terrain-physics.js')};return heightfieldAt3d(state.entities.find(o=>o.terrainHeightfield).terrainHeightfield,arg[0],arg[1])||0`,[x,z]);
 const menu=async(...labels)=>{await page.locator('.unity-menubar button, .unity-menubar summary, [role=menubar] [role=menuitem]').filter({hasText:/^GameObject/}).first().click();for(const [i,l] of labels.entries()){const item=page.locator('[role=menuitem]:visible').filter({hasText:l}).last();await item.hover();if(i===labels.length-1)await item.click();await page.waitForTimeout(150)}};
 const before=(await scene()).length;
 await menu('Gaia','Créer un monde complet','Vallée boisée');await page.waitForTimeout(500);
 let s=await scene();const spawners=s.filter(o=>o.spawner);assert.ok(s.some(o=>o.terrain),'a terrain');assert.equal(spawners.length,4,'four spawners');assert.ok(spawners.every(o=>s.find(p=>p.id===o.parentId)?.name.startsWith('Biome')),'under the biome group');report.checks.push('GameObject > Gaia creates terrain, '+(s.some(o=>o.lake)?'lake, ':'')+'biome group and spawners in one action');
 const y=await ground(0,0);await camera([0,y+3,0],.6,.32,70);await until(page,new Function(`return ${L('core/viewport-3d-shared.js')}.then(m=>Object.values(m.view3d.lastSpawnerStats||{}).reduce((n,s)=>n+s.drawn,0)>800)`),null,{timeout:60000});await page.waitForTimeout(3000);
 const canvas=page.locator('#canvas3d');await canvas.screenshot({path:path.join(out,'world-temperate.png')});report.checks.push(await drawn()+' models of the Library drawn');
 // One Undo step removes the whole world; Redo brings the same one back.
 await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('Control+z');await page.waitForTimeout(300);assert.equal((await scene()).length,before,'Ctrl+Z removes the world');await page.keyboard.press('Control+y');await page.waitForTimeout(300);assert.deepEqual(await scene(),s,'Ctrl+Y brings it back');report.checks.push('one Undo step, exact Redo');
 // Inspector: the slope rule and another draw.
 await run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[arg];notify()`,spawners[0].id);await page.locator('#properties [data-gaia="count"]').waitFor({state:'attached'});const card=page.locator('#properties details[data-component-key="gaiaSpawner3d"]'),openCard=async()=>{if(!(await card.evaluate(d=>d.open)))await card.locator(':scope>summary').click();await page.waitForTimeout(150)};report.card=await card.evaluate(d=>({open:d.open,hidden:d.hidden,display:getComputedStyle(d).display,parentDisplay:getComputedStyle(d.parentElement).display}));await openCard();const count=async()=>{const text=await page.locator('#properties [data-gaia="count"]').textContent(),digits=text.split('éléments')[0].replace(/\D/g,'');assert.ok(digits,'count: '+text);return Number(digits)};
 const all=await count();const density=page.getByLabel('Semeur Gaia · Densité (par 100 m²)');await density.fill('0.5');await density.press('Enter');await page.waitForTimeout(300);const fewer=await count();assert.ok(fewer<all*.6&&fewer>0,`density: ${all} then ${fewer}`);
 await openCard();await page.getByLabel('Semeur Gaia · Ajouter un modèle').fill('birch');await page.locator('.gaia-spawner-results button').first().click();await page.waitForTimeout(300);assert.match(await page.locator('#properties').textContent(),/Modèles \(6\)/i,'a sixth model');report.checks.push(`Inspector: density ${all} → ${fewer} trees, a model added by search`);
 await page.locator('#properties').screenshot({path:path.join(out,'inspector.png')});
 const kept=await scene();await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('save')`);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('open')`,project);assert.deepEqual(await scene(),kept,'saved and reopened');report.checks.push('saved and reopened identically');
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#play').click();await until(page,new Function(`return ${L('core/game-session.js')}.then(m=>m.gameSession.elapsed>.3)`),null,{timeout:90000});
 const colliders=await run(page,`const {activeRapierScene3d}=await ${L('core/rapier-physics-3d.js')},{natureColliders}=await ${L('core/gaia-spawner.js')},{state}=await ${L('core/state.js')};const s=activeRapierScene3d();return {nature:natureColliders(state.entities).length,terrain:s?.actors?.get?.(state.entities.find(o=>o.terrainHeightfield).id)?.extraColliders?.length??null}`);assert.ok(colliders.nature>100);if(colliders.terrain!==null)assert.ok(colliders.terrain>=Math.min(8000,colliders.nature),'trunks and rocks are colliders');report.checks.push('Play: '+colliders.nature+' trunks and rocks block ('+colliders.terrain+' Rapier colliders)');await page.locator('#play').click();await page.waitForTimeout(500);
 if(process.env.WARLIKE_GALLERY)for(const [label,id,pitch,radius] of [['Forêt de sapins','pine',.55,90],['Collines d’automne','autumn',.3,70],['Île tropicale','tropical',.35,110],['Désert','desert',.28,60],['Haute montagne','mountain',.3,150],['Grande prairie','meadow',.3,45]]){
  await run(page,`const {state,notify}=await ${L('core/state.js')};state.entities=[];state.selected=[];notify()`);await menu('Gaia','Créer un monde complet',label);await page.waitForTimeout(300);const h=await ground(0,0);await camera([0,h+8,0],.6,pitch,radius);await page.waitForTimeout(9000);await canvas.screenshot({path:path.join(out,'world-'+id+'.png')});
 }
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=String(error.stack||error).slice(0,900);process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));await browser.close();server.server.closeAllConnections();server.server.close()}

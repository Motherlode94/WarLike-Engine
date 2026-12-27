// Painting biomes in the real editor: a world, two more biomes added from the terrain's Inspector, strokes in the Scene
// view with the mouse, one Undo step per stroke, local redraw, custom biome, save and reopen.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {serve,launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/gaia-biomes');await mkdir(out,{recursive:true});
const L=m=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${m}'):import('/js/${m}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
const report={test:'gaia-biomes-browser',result:'FAIL',checks:[],errors:[]};
const server=await serve(root),browser=await launch();
try{
 const page=await (await browser.newContext({viewport:{width:1360,height:860}})).newPage();page.setDefaultTimeout(45000);page.on('pageerror',e=>report.errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto(server.origin,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const project=await run(page,`return (await ${L('core/project-hub.js')}).createProject('Biomes','3d')`);await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await run(page,`(await ${L('ui/gaia-spawner-inspector.js')}).createWorld('meadow')`);await page.waitForTimeout(500);
 const scene=()=>run(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`),terrain=async()=>(await scene()).find(o=>o.terrainHeightfield);
 const select=()=>run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[state.entities.find(o=>o.terrainHeightfield).id];notify()`);
 const camera=(pitch,radius)=>run(page,`const {view3d}=await ${L('core/viewport-3d-shared.js')},{notify}=await ${L('core/state.js')};Object.assign(view3d,arg);notify()`,{target:[0,4,0],yaw:0,pitch,radius});
 const card=page.locator('#properties details[data-component-key="gaiaBiomes3d"]'),open=async()=>{await card.waitFor({state:'attached'});if(!(await card.evaluate(d=>d.open)))await card.locator(':scope>summary').click();await page.waitForTimeout(150)};
 const cells=async code=>[...(await terrain()).gaiaBiomes3d.cells].filter(c=>c===code).length;
 const canvas=page.locator('#canvas3d'),box=await canvas.boundingBox(),stroke=async(points)=>{const at=([u,v])=>[box.x+box.width*u,box.y+box.height*v];await page.mouse.move(...at(points[0]));await page.waitForTimeout(120);await page.mouse.down();for(const p of points.slice(1)){await page.mouse.move(...at(p),{steps:6});await page.waitForTimeout(60)}await page.mouse.up();await page.waitForTimeout(500)};
 await camera(1.25,230);await select();await open();
 await page.getByLabel('Biomes · Ajouter').selectOption('pine');await page.waitForTimeout(400);await open();await page.getByLabel('Biomes · Rayon du pinceau (m)').fill('24');await page.getByLabel('Biomes · Rayon du pinceau (m)').press('Enter');
 const target=(await run(page,`return (await ${L('core/viewport-3d-shared.js')}).view3d.target`)).slice();
 await stroke([[.30,.25],[.35,.4],[.3,.5]]);const pines=await cells('A');assert.ok(pines>60,'pine cells: '+pines);assert.deepEqual(await run(page,`return (await ${L('core/viewport-3d-shared.js')}).view3d.target`),target,'the camera did not move');report.checks.push('a stroke paints '+pines+' cells of forest');
 const painted=await scene();await page.evaluate(()=>document.activeElement?.blur?.());await page.keyboard.press('Control+z');await page.waitForTimeout(300);assert.equal(await cells('A'),0,'Ctrl+Z removes the stroke, not the biome');assert.equal((await terrain()).gaiaBiomes3d.biomes.length,1);await page.keyboard.press('Control+y');await page.waitForTimeout(300);assert.deepEqual(await scene(),painted);report.checks.push('one Undo step per stroke');
 await select();await open();await page.getByLabel('Biomes · Ajouter').selectOption('desert');await page.waitForTimeout(400);await stroke([[.68,.22],[.72,.35],[.66,.5]]);assert.ok(await cells('B')>60);
 await open();await page.getByLabel('Biomes · Ajouter').selectOption('mountain');await page.waitForTimeout(400);await stroke([[.5,.16],[.52,.2]]);assert.ok(await cells('C')>20);assert.equal(await cells('A')>40,true);report.checks.push('three painted biomes on one meadow');
 const list=await run(page,`const {state}=await ${L('core/state.js')},{spawnerInstances}=await ${L('core/gaia-spawner.js')};return state.entities.filter(o=>o.gaiaSpawner3d).map(o=>[o.name,o.gaiaSpawner3d.biome||'',spawnerInstances(o,state.entities).total])`);for(const b of ['','biome-1','biome-2'])assert.ok(list.filter(l=>l[1]===b).reduce((n,l)=>n+l[2],0)>20,b+' '+JSON.stringify(list));report.checks.push('plants per biome: '+JSON.stringify(list.reduce((o,l)=>({...o,[l[1]||'base']:(o[l[1]||'base']||0)+l[2]}),{})));
 await open();await page.locator('#properties').screenshot({path:path.join(out,'inspector.png')});
 const before=await terrain();await page.getByRole('button',{name:'🎲 Autre tirage ici'}).click();await page.waitForTimeout(200);await stroke([[.3,.3],[.32,.35]]);const redrawn=await terrain();assert.notEqual(redrawn.gaiaBiomes3d.draws,before.gaiaBiomes3d.draws);assert.equal(redrawn.gaiaBiomes3d.cells,before.gaiaBiomes3d.cells);assert.deepEqual(redrawn.terrainHeightfield,before.terrainHeightfield);report.checks.push('local redraw leaves the relief, the ground and the map alone');
 await page.keyboard.press('Escape');await open();await page.getByLabel('Biomes · Ajouter').selectOption('custom');await page.waitForTimeout(300);assert.equal((await terrain()).gaiaBiomes3d.biomes.at(-1).name,'Mon biome');report.checks.push('custom biome');await page.keyboard.press('Escape');
 const kept=await scene();await run(page,`const {state,notify}=await ${L('core/state.js')};state.selected=[];notify()`);
 await page.waitForTimeout(8000);await canvas.screenshot({path:path.join(out,'map-from-above.png')});await camera(.42,150);await page.waitForTimeout(6000);await canvas.screenshot({path:path.join(out,'three-biomes.png')});
 await run(page,`if(!(await ${L('core/project-hub.js')}).saveProject())throw Error('save')`);await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await run(page,`if(!(await ${L('core/project-hub.js')}).openProject(arg))throw Error('open')`,project);assert.deepEqual(await scene(),kept);report.checks.push('saved and reopened identically');
 // Kept in the library, then planted in another project; a file does the same.
 await page.locator('#hubClose').click().catch(()=>{});await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await select();await open();const mineCard=page.locator('#properties details.gaia-biome').first();await mineCard.locator('summary').click();const download=page.waitForEvent('download');await mineCard.getByRole('button',{name:'⬇ Exporter'}).click();const file=path.join(out,'biome.json');await (await download).saveAs(file);
 await mineCard.getByRole('button',{name:'⭐ Garder dans mes biomes'}).click();await page.waitForTimeout(300);assert.match(await page.locator('[data-gaia="library"]').textContent(),/tous tes projets/);
 await run(page,`const {createProject}=await ${L('core/project-hub.js')},{state,notify}=await ${L('core/state.js')},{createGaiaWorld}=await ${L('core/gaia-world-presets.js')},{get3dAsset}=await ${L('assets/catalog-3d.js')};createProject('Autre projet','3d');const w=createGaiaWorld('meadow',{seed:3,firstId:1,assetFor:get3dAsset});state.entities=w.entities;state.nextId=w.nextId;state.selected=[w.terrain.id];notify()`);await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(500);
 await open();const mine=await page.getByLabel('Biomes · Ajouter').evaluate(s=>[...s.options].map(o=>o.value).find(v=>v.startsWith('mine:')));assert.ok(mine,'listed in the other project');await page.getByLabel('Biomes · Ajouter').selectOption(mine);await page.waitForTimeout(400);await open();await page.getByLabel('Biomes · Importer un fichier').setInputFiles(file);await page.waitForTimeout(500);
 const other=await run(page,`const {state}=await ${L('core/state.js')};const t=state.entities.find(o=>o.terrainHeightfield);return {names:t.gaiaBiomes3d.biomes.map(b=>b.name),spawners:t.gaiaBiomes3d.biomes.map(b=>state.entities.filter(o=>o.gaiaSpawner3d?.biome===b.id).length)}`);assert.equal(other.names.length,2);assert.ok(other.spawners.every(n=>n===other.spawners[0]&&n>0),JSON.stringify(other));report.checks.push('a biome reused in another project, from the library and from a file: '+other.names[0]);
 assert.deepEqual(report.errors,[]);report.result='PASS';
}catch(error){report.failure=String(error.stack||error).slice(0,900);process.exitCode=1}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));await browser.close();server.server.closeAllConnections();server.server.close()}

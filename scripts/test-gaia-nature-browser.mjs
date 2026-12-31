// Gaia nature in a real browser (Chromium):
//  1. 3D project, Terrain selected: the Gaia Inspector generates a valley relief (size and height typed in
//     the panel), paints the colours by slope and altitude, and fills trees. Undo brings the flat terrain back,
//     Redo the valley.
//  2. The Gaia tool « Végétation » paints grass with the mouse on the relief.
//  3. The renderer draws the scattered instances (GPU instancing, no WebGL error).
//  4. Save, reload the page, reopen the project: relief, look and scatter are identical.
//  5. Play draws the same vegetation and Stop restores the scene. The exported Web game draws it too.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/gaia-nature');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'gaia-nature-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const terrainState=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.name==='Terrain');const t=o?.terrainHeightfield;
 return {size:t?.size||null,height:t?.height||null,max:t?Math.max(...t.heights):0,sum:t?t.heights.reduce((a,b)=>a+b,0):0,rock:t?t.paint.filter(p=>p==='rock').length:0,look:o?.terrainNature3d||null,scatter:o?.terrainScatter3d?JSON.stringify(o.terrainScatter3d):null,id:o?.id}})()`);
const stats=new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};const gl=document.querySelector('#canvas3d')?.getContext('webgl');return {scatter:view3d.lastScatterStats||null,glError:gl?gl.getError():-1}})()`);
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const [{createProject,saveProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/clean-starter-scene.js')}]);
  createProject('Gaia nature','3d');state.entities=createCleanStarterScene3d();state.nextId=10;notify();saveProject();
  const {view3d}=await ${load('core/viewport-3d-shared.js')};Object.assign(view3d,{yaw:-.7,pitch:.45,radius:95,target:[0,8,0]});notify()})()`));
 await page.locator('#hubClose').click();
 await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 const tools=page.locator('.warlike-gaia-terrain-tools');await tools.waitFor({state:'visible'});
 // ---- 1. Relief, colours and trees from the panel ----------------------------------------------------
 const flat=await page.evaluate(terrainState);
 await tools.getByRole('button',{name:'Terrain',exact:true}).click();
 const panel=tools;await panel.waitFor({state:'visible'});
 await panel.getByLabel('Type',{exact:true}).selectOption('valley');
 await panel.getByLabel('Taille (m)').fill('80');
 await panel.getByLabel('Hauteur max (m)').fill('24');
 await panel.getByLabel('Graine').fill('7');
 await panel.getByRole('button',{name:'Générer le relief'}).click();
 await until(page,terrainState);
 const valley=await page.evaluate(terrainState);
 assert.equal(valley.size,80);assert.equal(valley.height,24);assert.equal(valley.max,1);assert(valley.rock>0,'steep slopes are painted rock');
 assert(valley.look?.enabled,'the nature look is on');
 assert.match(await panel.getByRole('status').textContent(),/Vallée.*80 m.*objet\(s\) reposé\(s\)/);
 checks.push('panel generates a valley of 80 m × 24 m, rock on '+valley.rock+' steep samples, objects kept on the ground');
 await tools.getByRole('button',{name:'Végétation',exact:true}).click();
 await panel.getByLabel('Élément',{exact:true}).selectOption('tree');
 await panel.getByLabel('Densité (1 à 9)').fill('4');
 await panel.getByRole('button',{name:'Remplir tout le terrain'}).click();
 const filled=await page.evaluate(terrainState);
 assert(JSON.parse(filled.scatter).layers.some(l=>l.kind==='tree'&&/4/.test(l.density)));
 await page.locator('.scene-tools, body').first().click({position:{x:5,y:5}}).catch(()=>{});
 await page.keyboard.press('Control+z');
 const undone=await page.evaluate(terrainState);
 assert.equal(undone.scatter===null||!/4/.test(JSON.parse(undone.scatter).layers.find(l=>l.kind==='tree')?.density||''),true,'Undo removes the trees');
 await page.keyboard.press('Control+z');
 const undoneRelief=await page.evaluate(terrainState);
 assert.notEqual(undoneRelief.sum,valley.sum,'second Undo restores the previous relief');
 await page.keyboard.press('Control+y');await page.keyboard.press('Control+y');
 const redone=await page.evaluate(terrainState);
 assert.equal(redone.sum,valley.sum);assert.equal(redone.scatter,filled.scatter);
 checks.push('Undo / Redo of the relief and of the trees');
 // ---- 2. Grass painted with the mouse ------------------------------------------------------------------
 if(!await tools.isVisible())await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 await tools.getByRole('button',{name:'Végétation',exact:true}).click();
 await panel.getByLabel('Élément',{exact:true}).selectOption('grass');
 await panel.getByLabel('Densité (1 à 9)').fill('7');
 await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).selectOption('scatter');
 await tools.getByLabel('Rayon de brosse en mètres').fill('12');
 const canvas=page.locator('#canvas3d'),rect=await canvas.boundingBox();
 await page.mouse.move(rect.x+rect.width*.45,rect.y+rect.height*.55);await page.mouse.down();
 await page.mouse.move(rect.x+rect.width*.55,rect.y+rect.height*.58,{steps:6});await page.mouse.up();
 const brushed=await page.evaluate(terrainState),grass=JSON.parse(brushed.scatter).layers.find(l=>l.kind==='grass');
 assert(grass&&/7/.test(grass.density),'the brush painted grass density');
 checks.push('Végétation brush painted '+[...grass.density].filter(c=>c==='7').length+' grass cells');
 await tools.getByRole('combobox',{name:'Outil de sculpture terrain 3D'}).selectOption('off');
 // ---- 3. Rendering -----------------------------------------------------------------------------------
 const drawn=await until(page,new Function(`return (${stats.toString()})().then(s=>s.scatter&&s.scatter.drawn>0?s:null)`),null,{timeout:120000});
 assert.equal(drawn.glError,0);
 checks.push('renderer draws '+drawn.scatter.drawn+' / '+drawn.scatter.total+' instances, WebGL error 0');
 await page.screenshot({path:path.join(output,'editor-valley.png'),timeout:180000});
 // ---- 4. Save, reload, reopen ------------------------------------------------------------------------
 const before=await page.evaluate(terrainState);
 await page.evaluate(new Function(`return (async()=>{const {saveProject}=await ${load('core/project-hub.js')};saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};const p=listProjects().find(p=>p.name==='Gaia nature');openProject(p.id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,new Function(`return (${terrainState.toString()})().then(s=>s.scatter?s:null)`));
 assert.deepEqual(reopened,before);
 checks.push('save, reload and reopen keep relief, look and scatter identical');
 // ---- 5. Play / Stop, then export ---------------------------------------------------------------------
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));
 const inPlay=await until(page,new Function(`return (${stats.toString()})().then(s=>s.scatter&&s.scatter.drawn>0?s:null)`),null,{timeout:120000});
 checks.push('Play draws '+inPlay.scatter.drawn+' instances');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 assert.deepEqual(await page.evaluate(terrainState),before);
 checks.push('Stop restores the terrain');
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const folder=await exportScene({entities,mode:'3d',id:'gaia-nature',title:'Gaia nature'});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await until(gamePage,async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');const s=view3d.lastScatterStats;return s&&s.drawn>0?s:null},null,{timeout:120000});
 assert.equal(exported.total,inPlay.scatter.total,'the exported game derives the same instances');
 await gamePage.screenshot({path:path.join(output,'exported-game.png'),timeout:180000});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game draws '+exported.drawn+' / '+exported.total+' instances');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}

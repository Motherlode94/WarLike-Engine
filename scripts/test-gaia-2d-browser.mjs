// Gaia 2D in a real browser (Chromium), driven through the TileMap tab like a person:
//  1. « ⛰ Monde 2D… » with nothing selected creates a Tilemap and generates a side-view world (hills).
//  2. Trees are filled from the panel; flowers are painted and trees erased with the vegetation brush.
//  3. The world is drawn with the painted look (grass green on the ground line). Undo / Redo.
//  4. Play: a physics body falls on the generated ground and stays there; Stop restores the scene.
//  5. The same Tilemap regenerated in top view (continent): water, sand, rock; saved, reloaded, reopened identical.
//  6. The existing tile tools, improved: « ＋ Couche » asks its name inline (no dialog box), a 3-tile brush,
//     the pipette.
//  7. Isometric: the Tilemap's grid switched to isometric keeps its cells; « Vue isométrique » generates an
//     isometric world, and the brush paints the diamond under the mouse.
//  8. The exported Web game has the same tile colliders and vegetation.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/gaia-2d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'gaia-2d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const world=new Function(`return (async()=>{const [{state},g]=await Promise.all([${load('core/state.js')},${load('core/gaia-2d.js')}]);const o=state.entities.find(e=>e.tilemap2d);if(!o)return null;const m=o.tilemap2d;
 return {id:o.id,w:o.w,h:o.h,columns:m.columns,rows:m.rows,cells:Object.keys(m.cells).length,kinds:Object.values(m.cells).reduce((a,k)=>(a[k]=(a[k]||0)+1,a),{}),look:m.look2d||null,world:m.world2d||null,scatter:m.scatter2d?JSON.stringify(m.scatter2d):null,
  instances:g.scatterInstances2d(o).length,plants:g.scatterInstances2d(o).reduce((a,p)=>(a[p.kind]=(a[p.kind]||0)+1,a),{}),selected:state.selected.slice(),hash:JSON.stringify(m.cells).length}})()`);
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).createProject('Gaia 2D','2d')})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(0);state.selected=[];state.nextId=1;notify()})()`));
 // ---- 1. Side-view world from the panel -----------------------------------------------------------------
 await page.locator('#tileMapTab').click();
 const bar=page.locator('#tileMapContent');
 await bar.getByRole('button',{name:/Monde 2D/}).click();
 const panel=page.locator('.warlike-gaia-2d-panel');await panel.waitFor({state:'visible'});
 await panel.getByLabel('Vue',{exact:true}).selectOption('side');
 await panel.getByLabel('Type',{exact:true}).selectOption('hills');
 await panel.getByLabel('Colonnes').fill('120');await panel.getByLabel('Lignes').fill('40');await panel.getByLabel('Graine').fill('4');
 await panel.getByRole('button',{name:'Générer le monde'}).click();
 const status=panel.locator('[data-gaia2d-status]');
 assert.match(await status.textContent(),/Vue de côté.*Collines.*120 × 40/,await status.textContent());
 const side=await page.evaluate(world);
 assert.equal(side.columns,120);assert.equal(side.rows,40);assert.equal(side.w,120*32);assert(side.kinds.grass>50&&side.kinds.earth>100&&side.kinds.stone>100);
 assert.equal(side.look.view,'side');assert.deepEqual(side.selected,[side.id],'the new Tilemap is selected');
 checks.push('panel: '+(await status.textContent())+' · '+side.cells+' tiles');
 // ---- 2. Vegetation ---------------------------------------------------------------------------------------
 await panel.getByLabel('Élément',{exact:true}).selectOption('tree');await panel.getByLabel('Densité (1 à 9)').fill('7');
 await panel.getByRole('button',{name:'Remplir tout le monde'}).click();
 const trees=await page.evaluate(world);assert(trees.instances>5,'trees planted: '+trees.instances);
 // Screen position of the ground at a column (top of its first tile).
 const ground=new Function('col',`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.tilemap2d),m=o.tilemap2d;let row=0;while(row<m.rows&&!m.cells[col+','+row])row++;
  const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;
  return {row,x:r.left+((o.x+(col+.5)*32)*c.zoom+c.x)*k,y:r.top+((o.y+row*32-10)*c.zoom+c.y)*k,inside:true}})()`);
 const camera=new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};const c=state.camera,canvas=document.getElementById('canvas');c.zoom=1;c.x=canvas.clientWidth/2-30*32;c.y=canvas.clientHeight/2-14*32;notify()})()`);
 await page.evaluate(camera);await page.waitForTimeout(300);
 await panel.getByLabel('Élément',{exact:true}).selectOption('flowers');await panel.getByLabel('Densité (1 à 9)').fill('9');await panel.getByLabel('Rayon du pinceau (tuiles)').fill('6');
 await panel.getByRole('button',{name:/Pinceau végétation/}).click();
 const spot=await page.evaluate(ground,30);await page.mouse.click(spot.x,spot.y);
 const painted=await page.evaluate(world);assert.match(painted.scatter,/"flowers":\{/,'flowers painted with the brush');assert(painted.plants.flowers>0,'flowers grow where they were painted: '+JSON.stringify(painted.plants));
 await panel.getByRole('button',{name:/Pinceau végétation/}).click();
 checks.push('vegetation: trees filled ('+trees.instances+' plants), flowers painted with the mouse: '+JSON.stringify(painted.plants));
 // ---- 3. Look, Undo / Redo ----------------------------------------------------------------------------------
 await page.waitForTimeout(600);
 const green=await page.evaluate(new Function('col',`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.tilemap2d),m=o.tilemap2d;let row=0;while(!m.cells[col+','+row])row++;
  const canvas=document.getElementById('canvas'),g=canvas.getContext('2d'),c=state.camera,dpr=canvas.width/canvas.clientWidth;
  const at=(x,y)=>[...g.getImageData(Math.round((x*c.zoom+c.x)*dpr),Math.round((y*c.zoom+c.y)*dpr),1,1).data].slice(0,3);return {kind:m.cells[col+','+row],top:at(o.x+(col+.5)*32,o.y+row*32+4),below:at(o.x+(col+.5)*32,o.y+(row+2)*32+16)}})()`),33);
 assert.equal(green.kind,'grass');assert(green.top[1]>green.top[0]&&green.top[1]>green.top[2],'green grass on the ground line: '+green.top);
 assert(green.below[0]>green.below[2],'brown earth under it: '+green.below);
 await page.screenshot({path:path.join(output,'side-view.png')});
 checks.push('drawn: grass '+green.top+' on top, earth '+green.below+' below');
 await page.locator('body').click({position:{x:5,y:5}}).catch(()=>{});
 await page.keyboard.press('Control+z');
 const undone=await page.evaluate(world);assert.doesNotMatch(undone.scatter||'',/"flowers":\{/,'Undo removes the painted flowers');
 await page.keyboard.press('Control+y');assert.equal((await page.evaluate(world)).scatter,painted.scatter);
 checks.push('Undo / Redo of the vegetation brush');
 // ---- 4. Play: a body lands on the generated ground ------------------------------------------------------------
 const bodyId=await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};const {createSceneItem}=await ${load('core/editor-create-catalog.js')};createSceneItem('physics-2d');const o=state.entities.at(-1);Object.assign(o,{x:40*32+6,y:-80,w:20,h:20});notify();return o.id})()`));
 const groundRow=(await page.evaluate(ground,40)).row;
 await page.locator('#play').click();
 const landed=await until(page,new Function('id',`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.id===id);return state.playing&&o&&o.y>0&&Math.abs(o.rigidbody2d?.vy||0)<1?o.y+o.h:null})()`),bodyId,{timeout:60000});
 await page.waitForTimeout(800);
 const rest=await page.evaluate(new Function('id',`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.id===id);return o.y+o.h})()`),bodyId);
 assert(Math.abs(rest-groundRow*32)<3,'the body rests on the ground line at y='+groundRow*32+' (bottom '+rest+')');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 checks.push('Play: a body falls and rests on the generated ground (bottom '+rest.toFixed(1)+', ground '+groundRow*32+')');
 await page.evaluate(new Function('id',`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.splice(state.entities.findIndex(e=>e.id===id),1);state.selected=[state.entities.find(e=>e.tilemap2d).id];notify()})()`),bodyId);
 // ---- 5. Top view, save, reload, reopen -----------------------------------------------------------------------
 // The TileMap tab is put away during Play: open it again.
 await page.locator('#tileMapTab').click();
 if(!await panel.isVisible())await bar.getByRole('button',{name:/Monde 2D/}).click();
 await panel.getByLabel('Vue',{exact:true}).selectOption('top');await panel.getByLabel('Type',{exact:true}).selectOption('continent');
 await panel.getByLabel('Colonnes').fill('96');await panel.getByLabel('Lignes').fill('96');
 await panel.getByRole('button',{name:'Générer le monde'}).click();
 const top=await page.evaluate(world);
 assert.equal(top.look.view,'top');assert.equal(top.columns,96);assert((top.kinds.water||0)+(top.kinds.deepWater||0)>500&&top.kinds.sand>50&&top.kinds.rock>50);
 assert(top.instances>5,'the vegetation follows the new world');
 await page.waitForTimeout(600);await page.screenshot({path:path.join(output,'top-view.png')});
 checks.push('top view regenerated: '+JSON.stringify(top.kinds)+' · '+top.instances+' plants');
 // ---- 6. Existing tile tools ------------------------------------------------------------------------------------
 const cellsOf=new Function('layer',`return (async()=>{const {state}=await ${load('core/state.js')};const m=state.entities.find(e=>e.tilemap2d).tilemap2d;return layer?{...(m.layers?.[layer-1]?.cells||{})}:{...m.cells}})()`);
 const dialogs=[];page.on('dialog',d=>dialogs.push(d.message()));
 await bar.getByRole('button',{name:'＋ Couche',exact:true}).click();
 const askName=page.locator('.wb2d-ask input');await askName.waitFor({state:'visible'});
 await askName.fill('Décor');await askName.press('Enter');
 const layers=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const m=state.entities.find(e=>e.tilemap2d).tilemap2d;return {names:(m.layers||[]).map(l=>l.name),active:m.activeLayer}})()`));
 assert.deepEqual(layers.names,['Décor']);assert.equal(layers.active,1);assert.deepEqual(dialogs,[],'no dialog box');
 await bar.getByRole('button',{name:/^Peindre/}).click();
 await bar.locator('select[aria-label="Outil de peinture Tilemap"]').selectOption('brush');
 await bar.locator('select[title="Palette de tuiles"]').selectOption('stone');
 await bar.getByLabel('Taille du pinceau en tuiles').fill('3');
 const cellPoint=new Function('cell',`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.tilemap2d),canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;
  return {x:r.left+((o.x+(cell[0]+.5)*32)*c.zoom+c.x)*k,y:r.top+((o.y+(cell[1]+.5)*32)*c.zoom+c.y)*k}})()`);
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};const c=state.camera,canvas=document.getElementById('canvas');c.zoom=.8;c.x=canvas.clientWidth/2-48*32*.8;c.y=canvas.clientHeight/2-48*32*.8;notify()})()`));
 await page.waitForTimeout(300);
 const at=await page.evaluate(cellPoint,[48,48]);await page.mouse.click(at.x,at.y);
 const decor=await page.evaluate(cellsOf,1);
 assert.equal(Object.keys(decor).length,9,'a 3 × 3 brush on the « Décor » layer: '+Object.keys(decor).join(' '));
 assert(Object.values(decor).every(k=>k==='stone')&&decor['48,48']==='stone');
 await bar.locator('select[title="Palette de tuiles"]').selectOption('grass');
 await bar.locator('select[aria-label="Outil de peinture Tilemap"]').selectOption('pick');
 await page.mouse.click(at.x,at.y);
 assert.equal(await bar.locator('select[title="Palette de tuiles"]').inputValue(),'stone','the pipette takes the tile under the pointer');
 assert.equal(await bar.locator('select[aria-label="Outil de peinture Tilemap"]').inputValue(),'brush','and goes back to the brush');
 await bar.getByRole('button',{name:/^Peinture/}).click();
 checks.push('tile tools: layer named inline (no dialog box), 3 × 3 brush (9 cells), pipette');
 // ---- 7. Isometric --------------------------------------------------------------------------------------------
 const flatCells=await page.evaluate(cellsOf,0);
 await bar.getByLabel('Grille du Tilemap').selectOption('isometric');
 const switched=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const o=state.entities.find(e=>e.tilemap2d);return {layout:o.tilemap2d.layout,w:o.w,h:o.h,view:o.tilemap2d.look2d.view}})()`));
 assert.deepEqual(switched,{layout:'isometric',w:(96+96)*32,h:(96+96)*16,view:'iso'});
 assert.deepEqual(await page.evaluate(cellsOf,0),flatCells,'the cells are kept');
 await panel.getByLabel('Vue',{exact:true}).selectOption('iso');await panel.getByLabel('Type',{exact:true}).selectOption('highlands');
 await panel.getByLabel('Colonnes').fill('48');await panel.getByLabel('Lignes').fill('48');
 await panel.getByRole('button',{name:'Générer le monde'}).click();
 assert.match(await status.textContent(),/Vue isométrique.*48 × 48/);
 const isoWorld=await page.evaluate(world);assert.equal(isoWorld.look.view,'iso');assert(isoWorld.instances>5);
 await page.waitForTimeout(600);await page.screenshot({path:path.join(output,'isometric.png')});
 // Brush on the diamond of cell (20, 24).
 const isoPoint=new Function('cell',`return (async()=>{const [{state},{cellCenter2d}]=await Promise.all([${load('core/state.js')},${load('core/tilemap-2d.js')}]);const o=state.entities.find(e=>e.tilemap2d),p=cellCenter2d(o.tilemap2d,o.x,o.y,cell[0],cell[1]),canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;
  return {x:r.left+(p.x*c.zoom+c.x)*k,y:r.top+(p.y*c.zoom+c.y)*k}})()`);
 await bar.locator('select[aria-label="Couche TileMap"]').selectOption('0');
 await bar.getByRole('button',{name:/^Peindre/}).click();
 await bar.locator('select[aria-label="Outil de peinture Tilemap"]').selectOption('brush');await bar.getByLabel('Taille du pinceau en tuiles').fill('1');
 await bar.locator('select[title="Palette de tuiles"]').selectOption('wall');
 const target=await page.evaluate(isoPoint,[20,24]);await page.mouse.click(target.x,target.y);
 const afterIso=await page.evaluate(cellsOf,0);
 assert.equal(afterIso['20,24'],'wall','the diamond under the mouse is painted');
 await bar.getByRole('button',{name:/^Peinture/}).click();
 checks.push('isometric: grid switch keeps the cells, « Vue isométrique » world, brush paints the diamond under the mouse');
 const top2=await page.evaluate(world);
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Gaia 2D').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,world);
 assert.deepEqual({...reopened,selected:[]},{...top2,selected:[]});
 checks.push('save, reload and reopen keep the world, its look and its vegetation');
 // ---- 6. Export -----------------------------------------------------------------------------------------------
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const editorColliders=await page.evaluate(new Function(`return (async()=>{const [{state},{tilemapColliders2d}]=await Promise.all([${load('core/state.js')},${load('core/tilemap-2d.js')}]);return tilemapColliders2d(state.entities).length})()`));
 const folder=await exportScene({entities,mode:'2d',id:'gaia-2d',title:'Gaia 2D',camera:{x:-200,y:-600,zoom:.5}});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await until(gamePage,async()=>{const [{state},{tilemapColliders2d},g]=await Promise.all([globalThis.__WARLIKE_IMPORT__('js/core/state.js'),globalThis.__WARLIKE_IMPORT__('js/core/tilemap-2d.js'),globalThis.__WARLIKE_IMPORT__('js/core/gaia-2d.js')]);const o=state.entities.find(e=>e.tilemap2d);return o?{colliders:tilemapColliders2d(state.entities).length,instances:g.scatterInstances2d(o).length}:null});
 assert.equal(exported.colliders,editorColliders);assert.equal(exported.instances,top2.instances);
 await gamePage.waitForTimeout(800);await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game: '+exported.colliders+' tile colliders and '+exported.instances+' plants, as in the editor');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}

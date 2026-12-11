// Gaia water in a real browser (Chromium):
//  1. 3D project: a valley is generated from the Nature panel.
//  2. « ＋ Rivière »: three clicks on the terrain, « Terminer la rivière »: a river entity is created and its bed
//     is carved into Gaia. Undo removes both, Redo brings them back.
//  3. « ＋ Lac »: a click in the valley fills the basin; changing « Niveau » in the toolbar raises the lake.
//  4. Under the lake surface the view turns underwater; « °C » 80 adds steam, -5 freezes the lake into ice.
//  5. The water shader draws both (no WebGL error); save, reload and reopen keep them identical.
//  6. Play draws them, Stop restores the scene, the exported Web game draws them too (the lake still frozen).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/gaia-water');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'gaia-water-browser',result:'FAIL',checks,errors};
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

const waterState=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const t=state.entities.find(e=>e.name==='Terrain');
 return {rivers:state.entities.filter(e=>e.gaiaRiver3d).map(e=>JSON.stringify(e.gaiaRiver3d)),lakes:state.entities.filter(e=>e.gaiaLake3d).map(e=>JSON.stringify(e.gaiaLake3d)),terrain:t?.terrainRevision3d||0,heights:t?.terrainHeightfield?t.terrainHeightfield.heights.reduce((a,b)=>a+b,0):0,sand:t?.terrainHeightfield?t.terrainHeightfield.paint.filter(p=>p==='sand').length:0,selected:state.selected.slice()}})()`);
const waterStats=new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};const gl=document.querySelector('#canvas3d')?.getContext('webgl');const s=view3d.lastWaterStats;return s&&Object.keys(s).length>=2?{stats:s,glError:gl?gl.getError():-1}:null})()`);
const resetStats=new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};view3d.lastWaterStats=null})()`);
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200));if(m.type()==='warning'&&/Eau|eau/.test(m.text()))errors.push('warning: '+m.text().slice(0,300))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const [{createProject,saveProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/clean-starter-scene.js')}]);
  createProject('Gaia eau','3d');state.entities=createCleanStarterScene3d();state.nextId=10;notify();saveProject();
  const {view3d}=await ${load('core/viewport-3d-shared.js')};Object.assign(view3d,{yaw:0,pitch:.75,radius:105,target:[0,4,0]});notify()})()`));
 await page.locator('#hubClose').click();
 await page.locator('#hubOverlay').waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Sélectionner Terrain',exact:true}).click();
 const tools=page.locator('.warlike-gaia-terrain-tools');await tools.waitFor({state:'visible'});
 // ---- 1. Valley -------------------------------------------------------------------------------------------
 await tools.getByRole('button',{name:/Nature/}).click();
 const panel=page.locator('.warlike-gaia-nature-panel');await panel.waitFor({state:'visible'});
 await panel.getByLabel('Type',{exact:true}).selectOption('valley');
 await panel.getByLabel('Taille (m)').fill('80');await panel.getByLabel('Hauteur max (m)').fill('20');await panel.getByLabel('Graine').fill('7');
 await panel.getByRole('button',{name:'Générer le relief'}).click();
 await tools.getByRole('button',{name:/Nature/}).click();
 const start=await page.evaluate(waterState);assert(start.terrain>0);
 // ---- 2. River traced with the mouse ------------------------------------------------------------------------
 const canvas=page.locator('#canvas3d'),rect=await canvas.boundingBox(),at=(x,y)=>[rect.x+rect.width*x,rect.y+rect.height*y];
 await tools.getByRole('button',{name:'＋ Rivière'}).click();
 // Screen positions of three points of the terrain, from the editor's own projection.
 const screenOf=new Function('points',`return (async()=>{const [{view3d},{project3d},{state},{heightfieldAt3d}]=await Promise.all([${load('core/viewport-3d-shared.js')},${load('core/viewport-3d-picking.js')},${load('core/state.js')},${load('core/gaia-terrain-physics.js')}]);
  const t=state.entities.find(e=>e.name==='Terrain').terrainHeightfield,r=document.querySelector('#canvas3d').getBoundingClientRect();
  return points.map(([x,z])=>{const p=project3d([x,heightfieldAt3d(t,x,z),z],view3d.lastCamera,r.width,r.height);return [r.left+p.x,r.top+p.y]})})()`);
 const clicks=await page.evaluate(screenOf,[[-28,-6],[0,4],[28,-6]]);
 for(const point of clicks)await page.mouse.click(...point);
 const status=tools.locator('[data-gaia-water-status]');
 assert.match(await status.textContent(),/3 point/);
 await tools.getByRole('button',{name:'Terminer la rivière'}).click();
 assert.match(await status.textContent(),/Rivière de \d+ m · \d+ points du lit creusés/,await status.textContent());
 const traced=await page.evaluate(waterState);
 assert.equal(traced.rivers.length,1);assert(traced.terrain>start.terrain,'the bed was carved');assert(traced.sand>start.sand,'sand on the bed');
 assert.equal(JSON.parse(traced.rivers[0]).points.length,3);
 checks.push('river traced with 3 clicks: '+(await status.textContent()));
 await page.keyboard.press('Escape');
 await page.locator('body').click({position:{x:5,y:5}}).catch(()=>{});
 await page.keyboard.press('Control+z');
 const undone=await page.evaluate(waterState);
 assert.equal(undone.rivers.length,0);assert.equal(undone.heights,start.heights,'Undo restores the ground');
 await page.keyboard.press('Control+y');
 const redone=await page.evaluate(waterState);
 assert.deepEqual(redone.rivers,traced.rivers);assert.equal(redone.heights,traced.heights);
 checks.push('Undo / Redo of the river and of its bed');
 // ---- 3. Lake ------------------------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.selected=[state.entities.find(e=>e.gaiaRiver3d).id];notify()})()`));
 await tools.getByRole('button',{name:'＋ Lac'}).click();
 await tools.getByLabel('Niveau / hauteur d’eau (m)').fill('4');
 await page.mouse.click(...(await page.evaluate(screenOf,[[0,-12]]))[0]);
 const lakeText=await status.textContent();
 assert.match(lakeText,/Lac de \d+ m²/,lakeText);
 const withLake=await page.evaluate(waterState),lake=JSON.parse(withLake.lakes[0]);
 checks.push(lakeText);
 const level=tools.getByLabel('Niveau / hauteur d’eau (m)');
 assert.equal(Number(await level.inputValue()),Math.round(lake.level*10)/10,'the toolbar shows the lake level');
 await level.fill(String(Math.round((lake.level+1.5)*10)/10));await level.press('Enter');await level.blur();
 const raised=JSON.parse((await page.evaluate(waterState)).lakes[0]);
 assert(Math.abs(raised.level-(lake.level+1.5))<.11,'level raised from the toolbar');
 checks.push('lake level raised to '+raised.level.toFixed(1)+' m: '+(await status.textContent()));
 // ---- 4. Underwater, steam and ice -----------------------------------------------------------------------------
 await page.evaluate(new Function('lake',`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};const {notify}=await ${load('core/state.js')};
  Object.assign(view3d,{yaw:.4,pitch:.05,radius:.6,target:[lake.x,lake.level-1.6,lake.z]});notify()})()`),raised);
 const under=await until(page,new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};return view3d.underwater})()`),null,{timeout:120000});
 assert(under.depth>.5&&under.depth<3,'camera '+under.depth.toFixed(2)+' m under the surface');
 await page.screenshot({path:path.join(output,'underwater.png'),timeout:180000});
 checks.push('underwater view '+under.depth.toFixed(2)+' m under the lake');
 await page.evaluate(new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};const {notify}=await ${load('core/state.js')};Object.assign(view3d,{yaw:0,pitch:.75,radius:105,target:[0,4,0]});notify()})()`));
 const degrees=tools.getByLabel('Température de l’eau (°C)');
 await degrees.fill('80');await degrees.press('Enter');await degrees.blur();
 assert.match(await status.textContent(),/vapeur/);
 await page.evaluate(resetStats);
 const steaming=await until(page,waterStats,null,{timeout:120000});
 assert(Object.values(steaming.stats).some(s=>s.steam>0),'steam drawn over the hot lake');
 await page.screenshot({path:path.join(output,'steam.png'),timeout:180000});
 // An object put into the water makes rings (editor view); it is kept for Play below.
 await page.evaluate(new Function('lake',`return (async()=>{const {state,notify}=await ${load('core/state.js')};
  state.entities.push({id:50,name:'Caisse',type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:lake.x*64-32,y:lake.z*64-32,w:64,h:64,depth3d:64,elevation3d:lake.level+3,color:'#a0703c',collision3d:true,rigidbody3d:{enabled:true,kinematic:false,mass:1,gravity:15,vx:0,vy:0,vz:0}});notify()})()`),raised);
 await page.waitForTimeout(800);
 await page.evaluate(new Function('lake',`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.find(e=>e.id===50).elevation3d=lake.level-.4;notify()})()`),raised);
 const rings=await until(page,new Function(`return (async()=>{const {view3d}=await ${load('core/viewport-3d-shared.js')};return view3d.waterRipples>0?view3d.waterRipples:0})()`),null,{timeout:120000});
 checks.push('a crate put into the hot lake makes '+rings+' ring(s)');
 await page.evaluate(new Function('lake',`return (async()=>{const {state,notify}=await ${load('core/state.js')};state.entities.find(e=>e.id===50).elevation3d=lake.level+3;notify()})()`),raised);
 await degrees.fill('-5');await degrees.press('Enter');await degrees.blur();
 assert.match(await status.textContent(),/gelé/);
 await page.evaluate(resetStats);
 const frozen=await until(page,waterStats,null,{timeout:120000});
 assert(Object.values(frozen.stats).some(s=>s.frozen),'the lake is drawn frozen');
 assert.equal(JSON.parse((await page.evaluate(waterState)).lakes[0]).temperature,-5);
 await page.screenshot({path:path.join(output,'frozen.png'),timeout:180000});
 checks.push('80 °C: steam; -5 °C: frozen lake ('+(await status.textContent())+')');
 // ---- 5. Rendering, save, reload ----------------------------------------------------------------------------
 await page.evaluate(resetStats);
 const drawn=await until(page,waterStats,null,{timeout:120000});
 assert.equal(drawn.glError,0);
 assert(Object.values(drawn.stats).every(s=>s.triangles>0));
 checks.push('water shader draws river and lake: '+JSON.stringify(drawn.stats));
 await page.screenshot({path:path.join(output,'editor-water.png'),timeout:180000});
 const before=await page.evaluate(waterState);
 await page.evaluate(new Function(`return (async()=>{const {saveProject}=await ${load('core/project-hub.js')};saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Gaia eau').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 const reopened=await until(page,new Function(`return (${waterState.toString()})().then(s=>s.rivers.length?s:null)`));
 assert.deepEqual({...reopened,selected:[]},{...before,selected:[]});
 checks.push('save, reload and reopen keep river, lake and carved ground identical');
 // ---- 6. Play / Stop, export ---------------------------------------------------------------------------------
 await page.evaluate(resetStats);
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));
 const inPlay=await until(page,waterStats,null,{timeout:120000});
 checks.push('Play draws '+Object.keys(inPlay.stats).length+' water bodies');
 // The crate dropped over the frozen lake lands on the ice instead of sinking to the bottom.
 // Software WebGL on a busy runner may advance much less simulation time than wall time.
 // Wait for actual physical settlement, not for an arbitrary rendering delay.
 // gameTime.frame advances in the Web Play loop; runtimeSession.frame is native bridge telemetry.
 const readCrate=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const {runtimeSession}=await ${load('core/runtime-session.js')};const {gameTime}=await ${load('core/game-time.js')};const o=state.entities.find(e=>e.id===50);if(!o||!state.playing)throw Error('Missing crate or stopped Play');if(runtimeSession.error)throw Error(runtimeSession.error);return {height:o.elevation3d,vy:o.rigidbody3d?.vy,frame:gameTime.frame}})()`);
 let sample,firstSettledFrame=null;
 const deadline=Date.now()+60000;
 do{
  sample=await page.evaluate(readCrate);
  const settled=Math.abs(sample.height-raised.level)<.35&&Number.isFinite(sample.vy)&&Math.abs(sample.vy)<3.2;
  if(settled){
   if(firstSettledFrame===null)firstSettledFrame=sample.frame;
   if(sample.frame-firstSettledFrame>=3)break;
  }else firstSettledFrame=null;
  await page.waitForTimeout(100);
 }while(Date.now()<deadline);
 const crate=sample.height;
 assert(firstSettledFrame!==null&&sample.frame-firstSettledFrame>=3&&Math.abs(crate-raised.level)<.35,'crate must settle on ice across simulation frames: '+JSON.stringify(sample)+' (lake level '+raised.level.toFixed(2)+')');
 checks.push('Play: the crate rests on the ice at '+crate.toFixed(2)+' m (level '+raised.level.toFixed(2)+' m)');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 assert.deepEqual({...(await page.evaluate(waterState)),selected:[]},{...before,selected:[]});
 checks.push('Stop restores the scene');
 const entities=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 const folder=await exportScene({entities,mode:'3d',id:'gaia-water',title:'Gaia eau'});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await until(gamePage,async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');const s=view3d.lastWaterStats;return s&&Object.keys(s).length>=2?s:null},null,{timeout:120000});
 assert.deepEqual(Object.values(exported).map(s=>s.triangles).sort(),Object.values(inPlay.stats).map(s=>s.triangles).sort(),'same water meshes in the exported game');
 assert(Object.values(exported).some(s=>s.frozen),'the exported lake is frozen too');
 await gamePage.screenshot({path:path.join(output,'exported-game.png'),timeout:180000});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported game draws the same river and lake');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}

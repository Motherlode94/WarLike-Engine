// Placement tool, in a real browser (Chromium), checked on the seven criteria of a finished feature:
//  creation from the editor · settings in the panel and the Inspector · manual work in the Scene View ·
//  Play and Stop · save and reopen · Web export · real browser.
//  3D   Project asset → click on the ground (grid), second click on the same spot refused (occupied), a painted
//       stroke with spacing, Shift + click erases, Ctrl+Z undoes a stroke, objects grouped under « Placement · … ».
//  2.5D Isometric map: each click puts the object's foot on the centre of a diamond; a taken diamond is refused.
//  2D   Plain 2D scene: the foot lands on the grid.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/placement-tool');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'placement-tool-browser',result:'FAIL',checks,errors};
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
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}
const entities=page=>run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
const placedOf=(list,group)=>list.filter(o=>o.parentId===group?.id);
const groupOf=list=>list.find(o=>o.placementGroup===true);

async function playStopSaveExport(page,mode,label){
 const authored=await entities(page);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
 await page.waitForTimeout(800);
 const inPlay=await run(page,`const {state}=await L('core/state.js');return state.entities.filter(o=>o.parentId!=null&&state.entities.find(g=>g.id===o.parentId)?.placementGroup).length`);
 await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`);
 assert.deepEqual(await entities(page),authored,label+': Stop restores the scene exactly');
 const reopened=await run(page,`const [{saveProject,openProject,hub},{state}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);if(!saveProject())throw Error('save');openProject(hub.projectId);return JSON.parse(JSON.stringify(state.entities))`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 assert.deepEqual(reopened.map(o=>[o.id,o.name,o.parentId??null,o.x,o.y]),authored.map(o=>[o.id,o.name,o.parentId??null,o.x,o.y]),label+': saved and reopened identically');
 const exported=await run(page,`const [{state},{gameProject},{prepareGameDefinition}]=await Promise.all([L('core/state.js'),L('core/game-project.js'),L('core/game-build.js')]);const d=await prepareGameDefinition({entities:state.entities,camera:state.camera,mode:arg,project:gameProject});const s=d.project.scenes.find(x=>x.id===d.project.activeSceneId)||d.project.scenes[0];return s.entities.map(o=>o.id)`,mode);
 const placed=placedOf(authored,groupOf(authored));
 assert.ok(placed.every(o=>exported.includes(o.id))&&exported.includes(groupOf(authored).id),label+': the export carries the placed objects');
 return {inPlay,placed:placed.length};
}

let browser;
try{
 browser=await launch();
 const page=await (await browser.newContext({viewport:{width:1440,height:960}})).newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();

 // ---- 3D ------------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js')]);
  createProject('Placement 3D','3d');
  // The strokes below are measured in pixels: they assume the Scene view this test was written with, not the home view of an empty project (SCENE.HOME.01).
  {const {view3d}=await L('core/viewport-3d-shared.js');view3d.target=[9,0,6];view3d.radius=25}
  state.entities=createCleanStarterScene3d();state.nextId=Math.max(...state.entities.map(o=>o.id))+1;state.selected=[];notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.locator('#sceneObjectBrushToggle').click();
 assert.equal(await page.locator('#placementPanel').isVisible(),true,'the panel opens');
 // Source: the cube of the Project window, chosen like a user.
 // A built-in (non-GLB) model, so the test does not wait for downloads: the first one the Project search shows.
 let asset3d=null;for(const term of ['crate','box','cube','barrel','wall']){await page.locator('#visualPackSearch').fill(term);await page.waitForTimeout(400);
  asset3d=await run(page,`const {get3dAsset}=await L('assets/catalog-3d.js');return [...document.querySelectorAll('.free-asset-preview[data-asset-id]')].map(b=>b.dataset.assetId).find(id=>get3dAsset(id))||null`);if(asset3d)break}
 assert.ok(asset3d,'a 3D model in Project');
 await page.locator(`.free-asset-preview[data-asset-id="${asset3d}"]`).first().click();
 // Its model is loaded (as when the user hovers the Scene with the brush).
 await until(page,`const [{view3d},{prefab3d}]=await Promise.all([L('core/viewport-3d.js'),L('assets/catalog-3d.js')]);return !!view3d.placementGeometryFor?.(prefab3d(arg,999,0,0))`,asset3d,90000);
 await until(page,`return document.querySelector('#placementPanel .placement-source')?.textContent.includes('Asset')`);
 // Settings in the panel: grid 1 m, no randomness, one per click.
 const set=async(key,value)=>{const input=page.locator(`#placementPanel [data-brush="${key}"]`);if(typeof value==='boolean'){if(await input.isChecked()!==value)await input.click()}else{await input.fill(String(value));await input.dispatchEvent('change')}};
 await set('grid',1);await set('spacing',0);await set('randomYaw',false);await set('scaleMin',1);await set('scaleMax',1);await set('avoidOverlap',true);await set('group',true);
 const canvas=page.locator('#canvas3d'),box=await canvas.boundingBox(),cx=box.x+box.width/2;
 // A point of the screen over the top of the ground (normal up), with room around it for the stroke.
 let cy=null;for(const f of [.5,.45,.55,.4,.6,.35]){const y=box.y+box.height*f;const up=await run(page,`const {view3d}=await L('core/viewport-3d.js');const h=view3d.surfaceAt?.(arg.x,arg.y);const h2=view3d.surfaceAt?.(arg.x+60,arg.y+60),h3=view3d.surfaceAt?.(arg.x+380,arg.y+60);return [h,h2,h3].every(x=>x&&x.normal[1]>.99)`,{x:cx,y});if(up){cy=y;break}}
 assert.ok(cy,'ground (top face) under the cursor');
 await page.mouse.move(cx,cy);await page.waitForTimeout(400);
 assert.ok(await run(page,`const {view3d}=await L('core/viewport-3d.js');return !!view3d.assetPlacementPreview`),'a ghost previews the object');
 await page.mouse.click(cx,cy);
 let list=await until(page,`const {state}=await L('core/state.js');const g=state.entities.find(o=>o.placementGroup);return g&&state.entities.some(o=>o.parentId===g.id)?JSON.parse(JSON.stringify(state.entities)):null`);
 let placed=placedOf(list,groupOf(list));
 assert.equal(placed.length,1,JSON.stringify(list.map(o=>[o.id,o.name,o.parentId,o.x,o.y,o.elevation3d])));
 const centre=o=>[(o.x+o.w/2)/64,(o.y+o.depth3d/2)/64];
 assert.ok(centre(placed[0]).every(v=>Math.abs(v-Math.round(v))<1e-6),'on the 1 m grid: '+centre(placed[0])+' '+JSON.stringify(placed[0]).slice(0,600));
 await page.mouse.click(cx,cy);await page.waitForTimeout(300);
 assert.equal(placedOf(await entities(page),groupOf(list)).length,1,'the same spot is refused (occupied)');
 assert.match(await page.locator('#placementPanel .placement-status').textContent(),/Occupé/);
 // Painting: spacing 1.5 m along a horizontal stroke.
 await set('spacing',1.5);
 await page.mouse.move(cx+60,cy+60);await page.mouse.down();
 for(let i=1;i<=12;i++)await page.mouse.move(cx+60+i*26,cy+60,{steps:2});await page.mouse.up();
 list=await entities(page);placed=placedOf(list,groupOf(list));
 assert.ok(placed.length>=4,'a stroke paints several objects: '+placed.length+' status='+await page.locator('#placementPanel .placement-status').textContent()+' total='+list.length+' '+JSON.stringify(list.slice(-4).map(o=>[o.id,o.name,o.parentId])));
 const {placementBlockedBy}=await import('../js/core/placement.js');
 for(const o of placed)assert.equal(placementBlockedBy(placed,o,{mode:'3d'}),null,'no painted object overlaps another');
 const afterStroke=placed.length;
 // Undo removes the whole stroke, redo brings it back.
 await page.keyboard.press('Control+z');await page.waitForTimeout(300);
 assert.equal(placedOf(await entities(page),groupOf(list)).length,1,'Ctrl+Z undoes the stroke');
 await page.keyboard.press('Control+y');await page.waitForTimeout(300);
 assert.equal(placedOf(await entities(page),groupOf(list)).length,afterStroke,'Ctrl+Y redoes it');
 // Erase with Shift + click on the first one.
 await set('eraseRadius',.6);
 await page.keyboard.down('Shift');await page.mouse.click(cx,cy);await page.keyboard.up('Shift');await page.waitForTimeout(300);
 list=await entities(page);placed=placedOf(list,groupOf(list));
 assert.equal(placed.length,afterStroke-1,'Shift + click erased the copy under the cursor');
 assert.ok(list.some(o=>o.name==='Main Camera'||o.sceneCamera3d),'the eraser leaves other objects alone');
 // A prefab whose root is an invisible container: painted, then erased through its visible child.
 const prefabId=await run(page,`const [{state},{savePrefabHierarchy},{prefab3d}]=await Promise.all([L('core/state.js'),L('core/prefab-library.js'),L('assets/catalog-3d.js')]);
  const root={id:9001,name:'Lot de caisses',type:'object',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,visible:false,collision3d:false};
  const child={...prefab3d('primitive-cube',9002,0,0),name:'Caisse du lot',parentId:9001,w:64,h:64,depth3d:64};
  return savePrefabHierarchy(root,[root,child],undefined,{mode:'3d'}).id`);
 await page.locator('#placementPanel select[aria-label="Prefab à placer"]').selectOption(prefabId);
 await set('spacing',0);
 const spot={x:cx+200,y:cy-40};
 await page.mouse.move(spot.x,spot.y);await page.mouse.click(spot.x,spot.y);
 const lot=await until(page,`const {state}=await L('core/state.js');const r=state.entities.find(o=>o.prefabSourceId===arg&&o.prefabInstanceRootId===o.id);return r?{root:r.id,members:state.entities.filter(o=>o.prefabInstanceRootId===r.id).length}:null`,prefabId);
 assert.equal(lot.members,2,'root and child placed');
 await set('eraseRadius',1.2);
 await page.keyboard.down('Shift');await page.mouse.click(spot.x,spot.y);await page.keyboard.up('Shift');
 await until(page,`const {state}=await L('core/state.js');return !state.entities.some(o=>o.prefabInstanceRootId===arg)`,lot.root,10000);
 checks.push('Prefab with an invisible root: painted, then Shift + click erased the whole instance through its visible child');
 // Inspector: a placed object is an ordinary GameObject with an editable Transform.
 await page.locator('#sceneObjectBrushToggle').click();
 await run(page,`const {state,notify}=await L('core/state.js');state.selected=[arg];notify()`,placed[0].id);
 assert.equal(await page.locator('#properties input[aria-label="Position X"]').isDisabled(),false);
 await page.screenshot({path:path.join(output,'3d.png')});
 let result=await playStopSaveExport(page,'3d','3D');
 checks.push(`3D: « ${asset3d} » from Project placed on the 1 m grid, same spot refused, stroke painted ${afterStroke-1} more without overlap, Ctrl+Z / Ctrl+Y, Shift+click erased one, Play (${result.inPlay} in Play) / Stop, save/reopen, export`);

 // ---- 2.5D (isometric) ------------------------------------------------------------------------------------------
 const cells={};for(let c=0;c<10;c++)for(let r=0;r<10;r++)cells[c+','+r]='grass';
 const map={id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:20*32,h:20*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:10,rows:10,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}};
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Placement 2.5D','2d');
  state.entities.splice(0,state.entities.length,arg);state.nextId=2;state.selected=[];const cv=document.getElementById('canvas');Object.assign(state.camera,{zoom:1.2,x:cv.clientWidth/2-10*32*1.2,y:cv.clientHeight/2-10*16*1.2});notify()`,map);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.locator('#sceneObjectBrushToggle').click();
 let asset2d=null;for(const term of ['crate','box','barrel','rock','tree','']){await page.locator('#visualPackSearch').fill(term);await page.waitForTimeout(400);
  asset2d=await run(page,`const {getAsset}=await L('assets/catalog.js');return [...document.querySelectorAll('.free-asset-preview[data-asset-id]')].map(b=>b.dataset.assetId).find(id=>{const a=getAsset(id);return a&&a.width>8&&a.height>8&&a.width<=96&&a.height<=96})||null`);if(asset2d)break}
 assert.ok(asset2d,'a 2D asset in Project');
 await page.locator(`.free-asset-preview[data-asset-id="${asset2d}"]`).first().click();
 await until(page,`return document.querySelector('#placementPanel .placement-source')?.textContent.includes('Asset')`);
 await set('spacing',0);await set('snapIso',true);
 const screenOf=await run(page,`const [{state},look]=await Promise.all([L('core/state.js'),L('core/gaia-2d-look.js')]);const cv=document.getElementById('canvas'),r=cv.getBoundingClientRect(),k=r.width/cv.clientWidth,c=state.camera;
  return [[3,4],[6,4]].map(([col,row])=>{const p=look.cellCenter2d(state.entities[0].tilemap2d,0,0,col,row);return {col,row,x:r.left+(p.x*c.zoom+c.x)*k+3,y:r.top+(p.y*c.zoom+c.y)*k+2}})`);
 for(const p of screenOf){await page.mouse.move(p.x,p.y);await page.mouse.click(p.x,p.y);await page.waitForTimeout(150)}
 await page.mouse.click(screenOf[0].x,screenOf[0].y);await page.waitForTimeout(200);
 const iso=await run(page,`const [{state},iso]=await Promise.all([L('core/state.js'),L('core/isometric-2d.js')]);const g=state.entities.find(o=>o.placementGroup);
  return state.entities.filter(o=>o.parentId===g?.id).map(o=>{const f=iso.foot2d(o),c=iso.isoCellAt2d(state.entities,f.x,f.y);return {cell:[c.col,c.row],foot:[f.x,f.y],centre:[c.center.x,c.center.y]}})`);
 assert.equal(iso.length,2,'two diamonds, the third click on a taken diamond is refused: '+JSON.stringify(iso));
 assert.deepEqual(iso.map(o=>o.cell),[[3,4],[6,4]]);
 for(const o of iso)assert.deepEqual(o.foot,o.centre,'the foot stands on the centre of its diamond');
 await page.screenshot({path:path.join(output,'25d.png')});
 await page.locator('#sceneObjectBrushToggle').click();
 result=await playStopSaveExport(page,'2d','2.5D');
 checks.push(`2.5D: « ${asset2d} » placed on diamonds 3,4 and 6,4 (foot on the centre), taken diamond refused, Play/Stop, save/reopen, export`);

 // ---- 2D ------------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Placement 2D','2d');state.entities.splice(0,state.entities.length);state.nextId=1;state.selected=[];Object.assign(state.camera,{x:100,y:80,zoom:1});notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.locator('#sceneObjectBrushToggle').click();
 await page.locator(`.free-asset-preview[data-asset-id="${asset2d}"]`).first().click();
 await until(page,`return document.querySelector('#placementPanel .placement-source')?.textContent.includes('Asset')`);
 await set('grid',32);
 const c2=await page.locator('#canvas').boundingBox();
 await page.mouse.move(c2.x+c2.width/2+7,c2.y+c2.height/2+5);await page.mouse.click(c2.x+c2.width/2+7,c2.y+c2.height/2+5);await page.waitForTimeout(200);
 const flat=await run(page,`const {state}=await L('core/state.js');const g=state.entities.find(o=>o.placementGroup);const o=state.entities.find(e=>e.parentId===g?.id);return o?[o.x+o.w/2,o.y+o.h]:null`);
 assert.ok(flat&&flat.every(v=>Math.abs(v%32)<1e-6||Math.abs(Math.abs(v%32)-32)<1e-6),'foot on the 32 px grid: '+flat);
 await page.screenshot({path:path.join(output,'2d.png')});
 await page.locator('#sceneObjectBrushToggle').click();
 await playStopSaveExport(page,'2d','2D');
 checks.push('2D: foot on the 32 px grid at '+flat+', Play/Stop, save/reopen, export');
 assert.deepEqual(errors,[],'no page error');
 report.result='PASS';
}catch(error){errors.push(String(error?.stack||error))}
finally{await browser?.close();server.closeAllConnections();server.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2))}
console.log(JSON.stringify(report,null,2));
if(report.result!=='PASS')process.exitCode=1;

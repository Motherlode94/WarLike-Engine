// FP.07 — The Placement Footprint gizmo (yellow outline of the selected object) and the editor brush are editor
// tools: drawn in the editor's Scene view only. In a real browser (Chromium), 2D, 2.5D isometric, 3D perspective and
// 3D isometric (orthographic game camera):
//  - Edit, Scene view: the outline is drawn;
//  - Edit, Game tab (preview through the game camera): no outline;
//  - Edit and Play with the detached Game view: outline in the Scene view, none in the Game view;
//  - Play, built-in Game view: no outline; Play, Scene view: outline;
//  - the player's own placement preview (FP.06, valid green) still shows in the Game view during Play;
//  - the exported game's player bundle carries no editor footprint gizmo.
// Measured as a difference (footprint on − footprint off) of yellow pixels, so other yellow (the 2.5D selection
// diamond, lighting) does not count.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/footprint-views');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'footprint-views-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}

// Pixels of a hue in an element, from a real screenshot (works for the 2D canvas, WebGL, and the Game window).
const HUES={yellow:'r>185&&g>145&&b<150&&r-b>70&&g-b>40',green:'g>150&&g-r>60&&g-b>25&&r<150'};
async function hue(page,selector,name){
 const b64=(await page.locator(selector).screenshot()).toString('base64');
 return page.evaluate(new Function('a',`return (async()=>{const img=new Image();img.src='data:image/png;base64,'+a.b64;await img.decode();
  const c=new OffscreenCanvas(img.width,img.height),x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,img.width,img.height).data;let n=0;
  for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(${HUES[name]})n++}return n})()`),{b64});
}
const settle=async page=>{await run(page,`const {notify}=await L('core/state.js');notify()`);await page.evaluate(()=>new Promise(r=>{let i=0;const f=()=>++i>=6?r():requestAnimationFrame(f);requestAnimationFrame(f)}));await page.waitForTimeout(350)};
const VIEWPORT='#viewport',GAME='#gameViewWindow canvas';
// Yellow pixels added by the footprint gizmo, per view.
async function footprintDelta(page,id,selectors){
 const set=on=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg.id);o.placementFootprint.enabled=arg.on;state.selected=[arg.id]`,{id,on});
 await set(true);await settle(page);const on={};for(const s of selectors)on[s]=await hue(page,s,'yellow');
 await set(false);await settle(page);const out={};for(const s of selectors)out[s]=on[s]-await hue(page,s,'yellow');
 await set(true);await settle(page);return out;
}
const SHOWN=60,NONE=15;
const button=page=>page.locator('#gameViewDetach');
const detached=async(page,open)=>{if((await button(page).getAttribute('aria-pressed')==='true')!==open){await page.locator('#gameDockMenu > summary').click();await button(page).click()}
 if(open){await page.locator('#gameViewWindow').waitFor({state:'visible'});await page.locator(GAME).waitFor({state:'visible'});await settle(page)}};
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}

async function scenario(page,label,id,mode,probe){
 const r={};
 await detached(page,false);
 r.editScene=(await footprintDelta(page,id,[VIEWPORT]))[VIEWPORT];
 await page.locator('#gameTab').click();
 r.editGameTab=(await footprintDelta(page,id,[VIEWPORT]))[VIEWPORT];
 await page.locator('#sceneTab').click();
 await detached(page,true);
 const e=await footprintDelta(page,id,[VIEWPORT,GAME]);r.editDetachedScene=e[VIEWPORT];r.editDetachedGame=e[GAME];
 await page.screenshot({path:path.join(output,label+'-edit-detached.png')});
 await startPlay(page);
 await page.locator(VIEWPORT).click({position:{x:30,y:30}});
 assert.equal(await run(page,`const {playView}=await L('core/play-view.js');return playView.mode`),'scene','Play: the Scene view has the focus');
 const p=await footprintDelta(page,id,[VIEWPORT,GAME]);r.playDetachedScene=p[VIEWPORT];r.playDetachedGame=p[GAME];
 // The player's placement preview (what a building game shows): drawn in the Game view.
 const before=await hue(page,GAME,'green');
 await run(page,`const [{state},pp]=await Promise.all([L('core/state.js'),L('core/placement-preview.js')]);const o=state.entities.find(e=>e.id===arg.id);
  const plan=pp.previewPlacement('fp07-views',state.entities,{...o,placementFootprint:undefined},arg.probe,arg.mode);if(!plan?.valid)throw Error('preview not valid '+JSON.stringify(plan))`,{id,probe,mode});
 await settle(page);r.playerPreviewGame=await hue(page,GAME,'green')-before;
 await page.screenshot({path:path.join(output,label+'-play-detached.png')});
 await run(page,`const pp=await L('core/placement-preview.js');pp.cancelPlacement('fp07-views')`);
 await detached(page,false);
 await page.locator('#gameTab').click();
 assert.equal(await run(page,`const {playView}=await L('core/play-view.js');return playView.mode`),'game');
 r.playGameView=(await footprintDelta(page,id,[VIEWPORT]))[VIEWPORT];
 await page.locator('#sceneTab').click();
 r.playSceneView=(await footprintDelta(page,id,[VIEWPORT]))[VIEWPORT];
 await stopPlay(page);
 const msg=label+' '+JSON.stringify(r);
 for(const k of ['editScene','editDetachedScene','playDetachedScene','playSceneView'])assert.ok(r[k]>SHOWN,msg+' — outline expected in the Scene view: '+k);
 for(const k of ['editGameTab','editDetachedGame','playDetachedGame','playGameView'])assert.ok(r[k]<NONE,msg+' — no outline expected in the Game view: '+k);
 assert.ok(r.playerPreviewGame>25,msg+' — the player placement preview shows in the Game view');
 checks.push(msg);
}

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 const closeHub=async()=>{if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click()};
 const FP=(shape,extra)=>({enabled:true,shape,width:0,depth:0,radius:0,points:'',offsetX:0,offsetZ:0,...extra});

 // ---- 2D: a round footprint (radius 90 px) under a small sprite -----------------------------------------------------
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Empreinte vues 2D','2d');
  state.entities.splice(0,state.entities.length,{id:2,name:'Tour',type:'object',x:300,y:220,w:64,h:64,color:'#3050a0',placementFootprint:arg});
  state.nextId=3;state.selected=[2];Object.assign(state.camera,{x:0,y:0,zoom:1});notify()`,FP('circle',{radius:90}));
 await closeHub(page);
 await scenario(page,'2d',2,'2d',{x:150,y:220});

 // ---- 2.5D isometric: a diamond footprint on an iso tile map ---------------------------------------------------------
 const cells={};for(let c=0;c<10;c++)for(let r=0;r<10;r++)cells[c+','+r]='grass';
 const map={id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:20*32,h:20*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:10,rows:10,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}};
 const iso=await run(page,`const [{createProject},{state,notify},iso,look]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/isometric-2d.js'),L('core/gaia-2d-look.js')]);
  createProject('Empreinte vues 2.5D','2d');const p=look.cellCenter2d(arg.map.tilemap2d,0,0,4,5);
  const hut={id:2,name:'Hutte',type:'object',x:p.x-16,y:p.y-40,w:32,h:40,color:'#3050a0',placementFootprint:arg.fp};
  state.entities.splice(0,state.entities.length,arg.map,hut);iso.placeOnIso2d(hut,state.entities);state.nextId=3;state.selected=[2];
  const cv=document.getElementById('canvas');Object.assign(state.camera,{zoom:1.2,x:cv.clientWidth/2-10*32*1.2,y:cv.clientHeight/2-10*16*1.2});notify();return {x:hut.x,y:hut.y}`,{map,fp:FP('diamond',{width:160})});
 await closeHub(page);
 await scenario(page,'iso',2,'2d',{x:iso.x-120,y:iso.y});

 // ---- 3D: perspective, then isometric (orthographic) game camera ----------------------------------------------------
 for(const [label,camera] of [['3d-perspective',null],['3d-isometric',{rotation:135,rotationX3d:35.26,projection:'orthographic',orthographicSize:7}]]){
  const at=await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d},cam3d]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js'),L('core/scene-camera-3d.js')]);
   createProject('Empreinte vues '+arg.label,'3d');state.entities=createCleanStarterScene3d();
   const cam=state.entities.find(o=>o.id===1);if(arg.camera){const {projection,orthographicSize,...pose}=arg.camera;Object.assign(cam,pose);cam.sceneCamera3d={...cam.sceneCamera3d,projection,orthographicSize}}
   const v=cam3d.sceneCameraView(cam3d.activeSceneCamera(state.entities),state.entities,{yaw:0,pitch:0});
   // Where the game camera's centre line meets the ground: the tower stands there, seen by the Game view.
   const t=v.forward[1]<-0.05?-v.eye[1]/v.forward[1]:10,g=[v.eye[0]+v.forward[0]*t,0,v.eye[2]+v.forward[2]*t];
   state.entities.push({id:40,name:'Tour',type:'mesh3d',shape:'cube',x:g[0]*64-24,y:g[2]*64-24,elevation3d:.25,w:48,h:48,depth3d:48,color:'#3050a0',visible:true,placementFootprint:arg.fp});
   state.nextId=41;state.selected=[40];notify();return g`,{label,camera,fp:FP('circle',{radius:1.6})});
  await closeHub(page);
  await until(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.enabled&&!!view3d.lastCamera`);
  // The editor camera looks at the tower from elsewhere.
  await run(page,`const {view3d}=await L('core/viewport-3d.js');Object.assign(view3d,{target:[arg[0],.25,arg[2]],yaw:.6,pitch:.95,radius:14})`,at);
  await scenario(page,label,40,'3d',{x:(at[0]+3.2)*64-24,y:at[2]*64-24,elevation3d:.25});
 }

 // ---- Exported game: the player bundle has no editor footprint gizmo --------------------------------------------------
 const bundle=await readFile(path.join(root,'js/runtime/player.bundle.js'),'utf8');
 assert.ok(!bundle.includes('editor-footprint')&&!bundle.includes('footprint-gizmo'),'exported game: no editor footprint gizmo in the player bundle');
 const modules=await readFile(path.join(root,'js/core/player-modules.js'),'utf8');
 assert.ok(!modules.includes('footprint-gizmo')&&modules.includes('placement-footprint.js'),'player: footprint shapes yes, editor gizmo no');
 checks.push('exported game: placement-footprint.js in the player, footprint-gizmo.js and its marker group absent');

 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

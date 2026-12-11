// Isometric and strategy cameras, lot B, in a real browser (Chromium):
//  ISO.01  3D « Caméra isométrique » from the Create menu: orthographic Play view at 30°; a red cube at the
//          origin is in the middle of the image.
//  ISO.08  3D « Caméra stratégie (RTS) »: in Play, D pans (the cube goes left on screen), the wheel zooms
//          (the cube grows), E turns by 90° (smoothly), R tilts. Stop restores the camera object.
//  ISO.08  2D « Caméra stratégie (RTS) » over an isometric map: arrows pan, the wheel zooms, the camera stays
//          over the map. Stop restores it.
//  ISO.13  the exported Web games: the same cameras, moved by the same keys.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/strategy-camera');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'strategy-camera-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const gameLoad=module=>`globalThis.__WARLIKE_IMPORT__('js/${module}')`;

// Red pixels of a canvas, read from a real screenshot (WebGL has no preserved buffer): count and centroid (0..1).
async function redBlob(page,selector){
 const box=await page.locator(selector).boundingBox();
 const png=await page.screenshot({clip:box,timeout:180000});
 return page.evaluate(async b64=>{
  const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob());
  const c=new OffscreenCanvas(bitmap.width,bitmap.height),g=c.getContext('2d');g.drawImage(bitmap,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let n=0,sx=0,sy=0;
  for(let i=0;i<d.length;i+=4)if(d[i]>150&&d[i+1]<80&&d[i+2]<80){const p=i/4;n++;sx+=p%c.width;sy+=Math.floor(p/c.width)}
  return {count:n,x:n?sx/n/c.width:null,y:n?sy/n/c.height:null};
 },png.toString('base64'));
}
const hold=async(page,key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key)};
const wheel=async(page,selector,dy)=>{const b=await page.locator(selector).boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);for(let i=0;i<4;i++){await page.mouse.wheel(0,dy/4);await page.waitForTimeout(60)}};
const rig3d=new Function('name',`return (async()=>{const {state}=await ${load('core/state.js')};const c=state.entities.find(o=>o.name.startsWith(name));const s=c?._strategy3d;return s?{pivot:s.pivot.map(v=>+v.toFixed(3)),yaw:+s.yaw.toFixed(2),pitch:+s.pitch.toFixed(2),zoom:+s.zoom.toFixed(3),saved:JSON.stringify(c)}:null})()`);

let browser,game,game2;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1280,height:860}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();

 // ---- 3D: isometric camera (ISO.01) -------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const [{createProject},{state,notify},{createCleanStarterScene3d},{createSceneItem}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/clean-starter-scene.js')},${load('core/editor-create-catalog.js')}]);
  createProject('Caméras stratégie','3d');state.entities=createCleanStarterScene3d();state.nextId=10;notify();
  createSceneItem('cube');const cube=state.entities.at(-1);Object.assign(cube,{name:'Cube rouge',x:-32,y:-32,w:64,h:64,depth3d:64,elevation3d:0,color:'#ff0000',colorCustomized:true});
  createSceneItem('iso-camera');state.selected=[];notify()})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const authored=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.stringify(state.entities)})()`));
 assert(!authored.includes('_strategy'),'no runtime state in the scene');
 const iso=await page.evaluate(new Function(`return (async()=>{const [{state},{activeSceneCamera,sceneCameraView}]=await Promise.all([${load('core/state.js')},${load('core/scene-camera-3d.js')}]);const c=activeSceneCamera(state.entities);const v=sceneCameraView(c,state.entities);return {name:c.name,projection:v.projection,pitch:Math.asin(-v.forward[1])*180/Math.PI}})()`));
 assert.equal(iso.projection,'orthographic');assert(Math.abs(iso.pitch-30)<.01,'dimetric 30°: '+iso.pitch);
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));
 await page.waitForTimeout(1500);
 const isoBlob=await redBlob(page,'#canvas3d');
 await page.screenshot({path:path.join(output,'iso-3d-play.png'),timeout:180000});
 assert(isoBlob.count>200&&Math.abs(isoBlob.x-.5)<.08&&Math.abs(isoBlob.y-.5)<.1,'the cube is in the middle of the isometric view: '+JSON.stringify(isoBlob));
 checks.push('ISO.01 3D: « Caméra isométrique » → orthographic Play view at 30°, cube centred ('+isoBlob.count+' red px)');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));

 // ---- 3D: strategy camera (ISO.08) --------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const [{state,notify},{createSceneItem}]=await Promise.all([${load('core/state.js')},${load('core/editor-create-catalog.js')}]);
  createSceneItem('strategy-camera');const c=state.entities.at(-1);c.sceneCamera3d.priority=20;state.selected=[c.id];notify()})()`));
 // The Inspector shows the rig's settings.
// (The Inspector window may be docked out of view: the field is driven as the user would, through its change event.)
 const distance=page.locator('[aria-label="Camera · Distance (m)"]');await distance.waitFor({state:'attached'});
 await distance.evaluate(input=>{input.value='20';input.dispatchEvent(new Event('change'))});
 const before3d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const c=state.entities.find(o=>o.name.startsWith('Strategy Camera'));return {strategy:c.sceneCamera3d.strategy,json:JSON.stringify(c)}})()`));
 assert.equal(before3d.strategy.zoom,20,'Inspector edit stored');
 await page.evaluate(()=>document.activeElement?.blur());
 // Scrolling in Edit mode (Scene view navigation) must not zoom the Play view.
 await wheel(page,'#canvas3d',-600);
 await page.locator('#play').click();
 if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));
 await page.locator('#canvas3d').click({position:{x:400,y:300}}).catch(()=>{});
 await page.waitForTimeout(1200);
 const hint3d=await page.locator('#gameHint').textContent();
 assert(/^Vue stratégie .*Molette : zoom.*Q \/ E : tourner.*R \/ F : incliner/.test(hint3d),'Play hint shows the strategy controls: '+hint3d);
 const a=await redBlob(page,'#canvas3d'),rigA=await page.evaluate(rig3d,'Strategy Camera');
 assert(a.count>50,'cube visible in strategy view: '+JSON.stringify(a));
 assert.equal(rigA.zoom,20,'Play starts at the saved distance despite the Edit-mode wheel');
 // Zoom first (the cube is centred), then pan.
 await wheel(page,'#canvas3d',-300);await page.waitForTimeout(400);
 const b=await redBlob(page,'#canvas3d'),rigB=await page.evaluate(rig3d,'Strategy Camera');
 assert(rigB.zoom<rigA.zoom&&b.count>a.count,'wheel zooms in: distance '+rigA.zoom+' → '+rigB.zoom+', cube '+a.count+' → '+b.count+' px');
 await hold(page,'d',500);await page.waitForTimeout(300);
 const c=await redBlob(page,'#canvas3d'),rigC=await page.evaluate(rig3d,'Strategy Camera');
 assert(c.count>0&&c.x<b.x-.03,'D pans right: the cube goes left on screen ('+b.x.toFixed(3)+' → '+c.x?.toFixed(3)+')');
 await page.keyboard.down('e');await page.waitForTimeout(150);await page.keyboard.up('e');await page.waitForTimeout(2500);
 const rigD=await page.evaluate(rig3d,'Strategy Camera');
 assert.equal(rigD.yaw,rigC.yaw+90,'E turns by the 90° step');
 await hold(page,'r',500);
 const rigE=await page.evaluate(rig3d,'Strategy Camera');assert(rigE.pitch>rigD.pitch,'R tilts: '+rigD.pitch+' → '+rigE.pitch);
 await page.screenshot({path:path.join(output,'strategy-3d-play.png'),timeout:180000});
 assert(!rigE.saved.includes('_strategy3d'),'the rig state is never saved');
 checks.push('ISO.08 3D: wheel zooms ('+rigA.zoom+' → '+rigB.zoom+' m, cube '+a.count+' → '+b.count+' px), D pans (cube x '+b.x.toFixed(2)+' → '+c.x.toFixed(2)+'), E turns 90° ('+rigC.yaw+' → '+rigD.yaw+'), R tilts ('+rigD.pitch+' → '+rigE.pitch+'°)');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 const after3d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.stringify(state.entities.find(o=>o.name.startsWith('Strategy Camera')))})()`));
 assert.equal(after3d,before3d.json,'Stop restores the camera object');
 checks.push('Stop restores the strategy camera');

 // ---- ISO.13 3D export --------------------------------------------------------------------------------------------
 const entities3d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 game=await serve(await exportScene({entities:entities3d,mode:'3d',id:'strategy-3d',title:'Stratégie 3D'}));
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 await until(gamePage,new Function(`return (async()=>(await ${gameLoad('core/game-session.js')}).gameIsRunning())()`),null,{timeout:120000});
 await gamePage.waitForTimeout(1500);
 const g0=await until(gamePage,new Function(`return (async()=>{const {state}=await ${gameLoad('core/state.js')};const c=state.entities.find(o=>o.name.startsWith('Strategy Camera'));return c?._strategy3d?{x:c._strategy3d.pivot[0],z:c._strategy3d.pivot[2],zoom:c._strategy3d.zoom}:null})()`));
 const gBlob0=await redBlob(gamePage,'#canvas3d');
 await gamePage.locator('#canvas3d').click({position:{x:300,y:200}}).catch(()=>{});
 // Software rendering in CI gives few frames per second: hold D until the camera has moved 1 m.
 const pivot3d=new Function(`return (async()=>{const {state}=await ${gameLoad('core/state.js')};const c=state.entities.find(o=>o.name.startsWith('Strategy Camera'));return Math.hypot(c._strategy3d.pivot[0],c._strategy3d.pivot[2])>1})()`);
 await gamePage.keyboard.down('d');try{await until(gamePage,pivot3d,null,{timeout:60000})}finally{await gamePage.keyboard.up('d')}
 await gamePage.waitForTimeout(800);
 const gBlob1=await redBlob(gamePage,'#canvas3d');
 const g1=await gamePage.evaluate(new Function(`return (async()=>{const {state}=await ${gameLoad('core/state.js')};const c=state.entities.find(o=>o.name.startsWith('Strategy Camera'));return {x:c._strategy3d.pivot[0],z:c._strategy3d.pivot[2],zoom:c._strategy3d.zoom}})()`));
 assert(Math.hypot(g1.x-g0.x,g1.z-g0.z)>1,'the exported camera pans: '+JSON.stringify([g0,g1]));
 assert(gBlob1.count>50&&gBlob1.x<gBlob0.x-.01,'exported: the cube goes left on screen ('+gBlob0.x?.toFixed(3)+' → '+gBlob1.x?.toFixed(3)+')');
 await gamePage.screenshot({path:path.join(output,'exported-3d.png'),timeout:180000});
 assert.deepEqual(gameErrors,[]);
 checks.push('exported 3D game: the strategy camera starts at distance '+g0.zoom+' m and D pans it');
 await gamePage.close();

 // ---- 2D: strategy camera over an isometric map (ISO.08) ----------------------------------------------------------
 const cells={};for(let col=0;col<16;col++)for(let row=0;row<16;row++)cells[col+','+row]=(col+row)%5?'grass':'sand';
 await page.evaluate(new Function('cells',`return (async()=>{const [{createProject},{state,notify},{createSceneItem}]=await Promise.all([${load('core/project-hub.js')},${load('core/state.js')},${load('core/editor-create-catalog.js')}]);
  createProject('Stratégie 2D','2d');state.entities.splice(0,state.entities.length,{id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:32*32,h:32*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:16,rows:16,cells,visible:true,layout:'isometric'}});state.nextId=10;
  createSceneItem('strategy-camera-2d');const c=state.entities.at(-1);Object.assign(c,{x:500,y:240});state.selected=[c.id];notify()})()`),cells);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.getByText('Stratégie · vitesse de déplacement').first().waitFor({state:'attached'});
 const before2d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.stringify(state.entities.find(o=>o.camera2d))})()`));
 await page.locator('#play').click();
 if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.playing})()`));
 await page.waitForTimeout(600);
 const cam2d=new Function(`return (async()=>{const {state}=await ${load('core/state.js')};const c=state.entities.find(o=>o.camera2d);return {view:{...state.camera},rig:c._strategy2d?{x:c._strategy2d.x,y:c._strategy2d.y,zoom:c._strategy2d.zoom}:null}})()`);
 assert(/^Vue stratégie 2D/.test(await page.locator('#gameHint').textContent()),'2D Play hint shows the strategy controls');
 const p0=await page.evaluate(cam2d);
 await hold(page,'ArrowRight',600);await page.waitForTimeout(200);
 const p1=await page.evaluate(cam2d);
 assert(p1.rig.x>p0.rig.x+20&&p1.view.x<p0.view.x-10,'arrow right pans: '+JSON.stringify([p0,p1]));
 await wheel(page,'#canvas',-600);await page.waitForTimeout(300);
 const p2=await page.evaluate(cam2d);assert(p2.rig.zoom>p1.rig.zoom&&p2.view.zoom>p1.view.zoom,'wheel zooms in: '+p1.view.zoom+' → '+p2.view.zoom);
 await hold(page,'ArrowRight',4000);
 const p3=await page.evaluate(cam2d);assert(p3.rig.x<=32*32+1e-6,'stays over the map: x '+p3.rig.x);
 await page.screenshot({path:path.join(output,'strategy-2d-play.png')});
 checks.push('ISO.08 2D: arrows pan ('+p0.rig.x.toFixed(0)+' → '+p1.rig.x.toFixed(0)+'), wheel zooms (×'+p1.rig.zoom.toFixed(2)+' → ×'+p2.rig.zoom.toFixed(2)+'), clamped over the map (x '+p3.rig.x.toFixed(0)+' ≤ 1024)');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return !state.playing})()`));
 assert.equal(await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.stringify(state.entities.find(o=>o.camera2d))})()`)),before2d,'Stop restores the Camera 2D');
 checks.push('Stop restores the Camera 2D');

 // ---- ISO.13 2D export --------------------------------------------------------------------------------------------
 const entities2d=await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return JSON.parse(JSON.stringify(state.entities))})()`));
 game2=await serve(await exportScene({entities:entities2d,mode:'2d',id:'strategy-2d',title:'Stratégie 2D'}));
 const gameErrors2=[],gamePage2=await play(context,game2.origin,{errors:gameErrors2});
 const gcam=new Function(`return (async()=>{const {state}=await ${gameLoad('core/state.js')};const c=state.entities.find(o=>o.camera2d);return c?._strategy2d?{x:c._strategy2d.x,viewX:state.camera.x}:null})()`);
 await until(gamePage2,new Function(`return (async()=>(await ${gameLoad('core/game-session.js')}).gameIsRunning())()`),null,{timeout:120000});
 const q0=await until(gamePage2,gcam);
 await gamePage2.locator('#canvas').click({position:{x:300,y:200}}).catch(()=>{});
 await gamePage2.keyboard.down('ArrowRight');try{await until(gamePage2,new Function('x0',`return (async()=>{const {state}=await ${gameLoad('core/state.js')};return state.entities.find(o=>o.camera2d)._strategy2d.x>x0+40})()`),q0.x,{timeout:60000})}finally{await gamePage2.keyboard.up('ArrowRight')}
 await gamePage2.waitForTimeout(300);
 const q1=await gamePage2.evaluate(gcam);
 assert(q1.x>q0.x+20&&q1.viewX<q0.viewX-10,'exported 2D camera pans: '+JSON.stringify([q0,q1]));
 await gamePage2.screenshot({path:path.join(output,'exported-2d.png')});
 assert.deepEqual(gameErrors2,[]);
 checks.push('exported 2D game: arrows pan the strategy camera ('+q0.x.toFixed(0)+' → '+q1.x.toFixed(0)+')');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();game2?.server.close();editorServer.closeAllConnections();editorServer.close();
}

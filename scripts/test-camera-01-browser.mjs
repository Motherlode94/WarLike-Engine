// FIX.CAMERA.01 — the Game view is fed only by a valid, active game camera (Unity), in real Chromium.
//   node scripts/test-camera-01-browser.mjs        (needs a locally built player: npm run build:runtime, not committed)
// Scene view: its own camera, always usable. Game view without an active camera: black + « Aucune caméra active »,
// the previous image is erased at once, and the image comes back by itself when a camera is created or re-enabled.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch,exportScene,serve,play,until as untilPage} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/camera-01');await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}const target=path.extname(file)?file:path.join(file,'index.html');let body;try{body=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body)});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=40000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,140));await page.waitForTimeout(80)}}
const checks=[],errors=[];const check=m=>{checks.push(m);console.log('✓ '+m)};
// Pixels of the Game window canvas by hue (the magenta box), and how much of it is lit at all.
const magenta=(page,sel='#gameViewWindow canvas')=>page.locator(sel).evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>150&&d[i+2]>150&&d[i+1]<110)n++;return n});
const lit=(page,sel='#gameViewWindow canvas')=>page.locator(sel).evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,t=0;for(let i=0;i<d.length;i+=16){t++;if(d[i]+d[i+1]+d[i+2]>30)n++}return n/t});
const waitMagenta=async(page,want,msg)=>{const end=Date.now()+30000;for(;;){const n=await magenta(page);if(want?n>40:n===0)return n;if(Date.now()>end)throw Error(msg+' (magenta='+n+')');await page.waitForTimeout(60)}};
const blue=(page,sel='#gameViewWindow canvas')=>page.locator(sel).evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+2]>120&&d[i+2]>d[i]*2.2)n++;return n});
const warning=page=>page.locator('#gameViewWindow .game-view-warning');
const camera3d=(id,extra={},lens={})=>({id,name:'Caméra '+id,type:'object',x:500,y:1100,w:24,h:24,depth3d:24,elevation3d:3,rotation:180,rotationX3d:8,visible:false,collision3d:false,sceneCamera3d:{...DEFAULT3,mode:'fixed',...lens},...extra});
const DEFAULT3={enabled:true,priority:0,mode:'fixed',targetId:0,distance:4.8,height:1.5,shoulderOffset:0,fieldOfView:60,nearClip:.3,farClip:1000,clearFlags:'skybox',depth:0,backgroundColor:'#314d79',viewportRect:{x:0,y:0,w:1,h:1},independent:false,orientation:'unity'};
const camera2d=(id,extra={})=>({id,name:'Caméra '+id,type:'object',x:130,y:130,w:32,h:24,visible:false,camera2d:{enabled:true,priority:0,mode:'fixed',targetId:0,sizeMode:'orthographic',orthographicSize:200,zoom:1,followSharpness:9,offsetX:0,offsetY:0,backgroundMode:'solid',backgroundColor:'#203040',backgroundBottomColor:'#203040',sortMode:'default'},...extra});
const box={id:1,name:'Caisse',type:'object',x:500,y:500,w:64,h:64,depth3d:64,elevation3d:0,color:'#ff00ff'};
const box2d={id:1,name:'Caisse',type:'object',x:100,y:100,w:60,h:60,color:'#ff00ff'};
const setScene=(page,mode,entities,policy)=>run(page,`const [{createProject},{state,notify},{gameProject}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js')]);
 createProject('Camera 01 '+arg.mode,arg.mode);if(arg.policy)gameProject.behaviorPolicy=arg.policy;state.entities.splice(0,state.entities.length,...arg.entities);state.nextId=Math.max(...arg.entities.map(e=>e.id))+1;state.selected=[];notify()`,{mode,entities,policy});
const mutate=(page,code)=>run(page,`const {state,notify}=await L('core/state.js');${code};notify()`);
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const openGameView=async()=>{if(await page.locator('#gameViewDetach').getAttribute('aria-pressed')!=='true'){await page.locator('#gameDockMenu > summary').click();await page.locator('#gameViewDetach').click()}await page.locator('#gameViewWindow canvas').waitFor({state:'visible'})};
 const closeGameView=async()=>{if(await page.locator('#gameViewDetach').getAttribute('aria-pressed')==='true'){await page.locator('#gameDockMenu > summary').click();await page.locator('#gameViewDetach').click()}};
 const startPlay=async()=>{await page.locator('#play').click();const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000)};
 const stopPlay=async()=>{await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)};

 // ======================= 3D, Edit: separate Game view ==========================================================
 await setScene(page,'3d',[box]);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await openGameView();
 await waitMagenta(page,false,'no camera: the Game view shows the scene');
 assert.ok(await lit(page)<.02,'black screen without a camera');
 assert.match(await warning(page).innerText(),/Aucune caméra active/);
 // The Scene view stays usable: the editor camera moves, the Game view stays black.
 await run(page,`const {view3d}=await L('core/viewport-3d-shared.js');Object.assign(view3d,{yaw:view3d.yaw+.9,pitch:.3,radius:12,target:[7.8,1,7.8]})`);await page.waitForTimeout(400);
 assert.equal(await magenta(page),0);assert.ok(await lit(page)<.02);
 const sceneMagenta=await magenta(page,'#canvas, #viewport canvas').catch(()=>-1);
 check('3D Edit : sans caméra la vue Jeu est noire avec « Aucune caméra active » ; déplacer la caméra de l’éditeur ne la change pas');
 // Create a camera: the image comes back by itself.
 await mutate(page,`state.entities.push(arg)`.replace('arg','JSON.parse('+JSON.stringify(JSON.stringify(camera3d(2)))+')'));
 await waitMagenta(page,true,'a created camera feeds the Game view');assert.equal(await warning(page).isHidden(),true);
 const baseline=await magenta(page);
 // Editor camera movement must not change the game image.
 await run(page,`const {view3d}=await L('core/viewport-3d-shared.js');Object.assign(view3d,{yaw:2.4,pitch:.9,radius:30,target:[0,0,0]})`);await page.waitForTimeout(500);
 assert.ok(Math.abs(await magenta(page)-baseline)<=baseline*.03,'the editor camera does not move the Game view');
 check('3D Edit : créer une caméra restaure le rendu ; la caméra de l’éditeur n’a aucune influence sur la vue Jeu');
 // Disable / enable the camera component, the object, then delete / recreate.
 await mutate(page,`state.entities.find(e=>e.id===2).sceneCamera3d.enabled=false`);await waitMagenta(page,false,'disabled camera component: residual image');assert.ok(await lit(page)<.02);
 await mutate(page,`state.entities.find(e=>e.id===2).sceneCamera3d.enabled=true`);await waitMagenta(page,true,'re-enabled component');
 await mutate(page,`state.entities.find(e=>e.id===2).enabled=false`);await waitMagenta(page,false,'disabled object: residual image');
 await mutate(page,`state.entities.find(e=>e.id===2).enabled=true`);await waitMagenta(page,true,'re-enabled object');
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===2),1)`);await waitMagenta(page,false,'deleted camera: residual image');assert.match(await warning(page).innerText(),/Aucune caméra active/);
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera3d(3)))));await waitMagenta(page,true,'recreated camera');
 check('3D Edit : désactiver (composant ou objet) ou supprimer la dernière caméra efface l’image aussitôt ; la réactiver ou en créer une la rétablit');
 // Several cameras and the Display list.
 const away=camera3d(4,{x:3000,y:3000},{priority:-5});
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(away))));
 await page.waitForTimeout(300);assert.ok(await magenta(page)>40,'highest priority camera keeps the image');
 await page.locator('#gameViewWindow select[data-setting="camera"]').selectOption('4');await page.waitForTimeout(500);assert.equal(await magenta(page),0,'Display: the chosen camera looks elsewhere');assert.equal(await warning(page).isHidden(),true,'a chosen camera is a camera');
 await mutate(page,`state.entities.find(e=>e.id===4).sceneCamera3d.enabled=false`);await waitMagenta(page,true,'the chosen camera was disabled: back to the active camera');
 await page.locator('#gameViewWindow select[data-setting="camera"]').selectOption('');
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===4),1)`);
 check('3D Edit : plusieurs caméras, menu Display (caméra choisie puis désactivée → retour à la caméra active)');
 // Lenses and rigs: perspective, orthographic, first / third person, RTS (isometric, strategy).
 for(const [name,lens,extra] of [['perspective',{},{}],['orthographique',{projection:'orthographic',orthographicSize:6},{}],['FPS',{mode:'firstPerson',targetId:1},{}],['TPS',{mode:'thirdPerson',targetId:1,distance:5,height:2},{}],['RTS isométrique',{mode:'isometric',targetId:1},{}],['RTS stratégie',{mode:'strategy',targetId:1},{}]]){
  await mutate(page,`state.entities=state.entities.filter(e=>e.id!==9);state.entities.push(JSON.parse(arg));state.entities.find(e=>e.id===3).sceneCamera3d.enabled=false`.replace('arg',JSON.stringify(JSON.stringify(camera3d(9,extra,lens)))));
  await until(page,`return true`);await page.waitForTimeout(500);
  const state=await run(page,`const m=await L('core/game-camera-source.js');return m.currentGameCameraSource()`);assert.equal(state,'scene',name+' is a game camera');assert.equal(await warning(page).isHidden(),true,name);
 }
 await mutate(page,`state.entities=state.entities.filter(e=>e.id!==9);state.entities.find(e=>e.id===3).sceneCamera3d.enabled=true`);
 check('3D : caméras perspective, orthographique, FPS, TPS et RTS (isométrique, stratégie) reconnues comme caméras de jeu');
 // The editor camera must not move an FPS / TPS game camera either.
 await mutate(page,`state.entities=state.entities.filter(e=>e.id!==3);state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera3d(8,{},{mode:'thirdPerson',targetId:1,distance:5,height:2})))));
 await waitMagenta(page,true,'third person camera');const tps=await magenta(page);
 await run(page,`const {view3d}=await L('core/viewport-3d-shared.js');Object.assign(view3d,{yaw:view3d.yaw+2,pitch:-.4})`);await page.waitForTimeout(500);
 assert.ok(Math.abs(await magenta(page)-tps)<=tps*.03,'the editor yaw/pitch do not turn a third-person game camera');
 check('3D Edit : l’orbite de l’éditeur ne tourne pas une caméra TPS de jeu');
 await mutate(page,`state.entities=state.entities.filter(e=>e.id!==8);state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera3d(3)))));
 await waitMagenta(page,true,'restored camera');

 // ======================= 3D, Play / Pause ======================================================================
 await startPlay();await waitMagenta(page,true,'Play with a camera');
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===3),1)`);await waitMagenta(page,false,'Play: deleted camera, residual image');assert.ok(await lit(page)<.02);
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera3d(5)))));await waitMagenta(page,true,'Play: new camera');
 await run(page,`const g=await L('core/game-session.js');g.setGamePhase('paused')`);await page.waitForTimeout(300);
 await mutate(page,`state.entities.find(e=>e.id===5).sceneCamera3d.enabled=false`);await waitMagenta(page,false,'Pause: disabled camera, residual image');
 await mutate(page,`state.entities.find(e=>e.id===5).sceneCamera3d.enabled=true`);await waitMagenta(page,true,'Pause: re-enabled camera');
 await run(page,`const g=await L('core/game-session.js');g.setGamePhase('playing')`);
 await stopPlay();
 check('3D Play et Pause : supprimer ou désactiver la dernière caméra efface l’image, la recréer la rétablit');
 // Neutral project with a Player and no camera in Play: nothing is invented.
 await setScene(page,'3d',[box,{id:2,name:'Joueur',type:'object',tags:['Player'],x:600,y:500,w:32,h:64,depth3d:32,elevation3d:0,color:'#4060ff'}]);await page.waitForTimeout(300);
 await startPlay();await page.waitForTimeout(800);assert.equal(await magenta(page),0);assert.ok(await lit(page)<.02,'neutral project, Player, no camera: black');
 await stopPlay();
 // Old project that explicitly uses the historical player follow keeps it.
 await setScene(page,'3d',[box,{id:2,name:'Joueur',type:'object',tags:['Player'],x:520,y:560,w:32,h:64,depth3d:32,elevation3d:0,color:'#4060ff'}],'legacy-v1');await page.waitForTimeout(300);
 await startPlay();{const end=Date.now()+30000;while(await lit(page)<.2){if(Date.now()>end)throw Error('legacy-v1: the player-follow camera shows nothing');await page.waitForTimeout(100)}}
 assert.equal(await warning(page).isHidden(),true);await stopPlay();
 check('3D : projet neutre avec joueur sans caméra = noir ; projet legacy-v1 garde le suivi historique du joueur');

 // ======================= 3D, Game tab (embedded) ==============================================================
 await closeGameView();
 await setScene(page,'3d',[box]);await page.waitForTimeout(300);
 await page.locator('#gameTab').click();await page.waitForTimeout(500);
 assert.equal(await page.locator('.game-no-camera:visible').count(),1,'embedded Game tab without camera is covered');
 assert.match(await page.locator('.game-no-camera:visible').innerText(),/Aucune caméra active/);
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera3d(2)))));await page.waitForTimeout(500);
 assert.equal(await page.locator('.game-no-camera:visible').count(),0,'a camera uncovers the embedded Game tab '+await run(page,`const m=await L('core/game-camera-source.js');return JSON.stringify([m.currentGameCameraSource(),m.embeddedGameImage(),[...document.querySelectorAll('.game-no-camera')].map(e=>[e.hidden,e.parentElement.id||e.parentElement.className,e.offsetParent!==null])])`));
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===2),1)`);await page.waitForTimeout(400);assert.equal(await page.locator('.game-no-camera:visible').count(),1,'deleted again: covered at once');
 await page.locator('#sceneTab').click();await page.waitForTimeout(400);assert.equal(await page.locator('.game-no-camera:visible').count(),0,'the Scene tab is never covered');
 check('3D : onglet Jeu intégré couvert sans caméra, découvert avec une caméra, onglet Scène jamais couvert');

 // ======================= 2D ===================================================================================
 await setScene(page,'2d',[box2d]);await openGameView();
 await waitMagenta(page,false,'2D: no camera, black');assert.ok(await lit(page)<.02);assert.match(await warning(page).innerText(),/Aucune caméra active/);
 await run(page,`const {state}=await L('core/state.js');Object.assign(state.camera,{x:-300,y:-200,zoom:2})`);await page.waitForTimeout(300);assert.equal(await magenta(page),0,'2D: the editor camera shows nothing in the Game view');
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera2d(2)))));await waitMagenta(page,true,'2D: Camera2D feeds the Game view');const c2d=await magenta(page);
 await run(page,`const {state}=await L('core/state.js');Object.assign(state.camera,{x:900,y:900,zoom:.5})`);await page.waitForTimeout(400);assert.ok(Math.abs(await magenta(page)-c2d)<=c2d*.03,'2D: the editor camera does not move the Game view');
 await mutate(page,`state.entities.find(e=>e.id===2).camera2d.enabled=false`);await waitMagenta(page,false,'2D: disabled camera, residual image');
 await mutate(page,`state.entities.find(e=>e.id===2).camera2d.enabled=true`);await waitMagenta(page,true,'2D: re-enabled');
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===2),1)`);await waitMagenta(page,false,'2D: deleted camera, residual image');
 await mutate(page,`state.entities.push(JSON.parse(arg))`.replace('arg',JSON.stringify(JSON.stringify(camera2d(3)))));await waitMagenta(page,true,'2D: recreated');
 await startPlay();await waitMagenta(page,true,'2D Play with a camera');
 await mutate(page,`state.entities.splice(state.entities.findIndex(e=>e.id===3),1)`);await waitMagenta(page,false,'2D Play: deleted camera, residual image');
 await stopPlay();
 check('2D : sans Camera2D la vue Jeu est noire, avec elle l’image revient, la caméra de l’éditeur ne la change pas, Edit et Play');
 await setScene(page,'2d',[box2d,{id:2,name:'Joueur',type:'object',tags:['Player'],x:140,y:140,w:32,h:32,color:'#4060ff'}]);await startPlay();await page.waitForTimeout(700);assert.ok(await lit(page)<.02,'2D neutral project with a Player and no camera: black');await stopPlay();
 await setScene(page,'2d',[box2d,{id:2,name:'Joueur',type:'object',tags:['Player'],x:140,y:140,w:32,h:32,color:'#4060ff'}],'legacy-v1');await startPlay();{const end=Date.now()+30000;while(await blue(page)<20){if(Date.now()>end)throw Error('2D legacy-v1: the player-follow camera shows nothing');await page.waitForTimeout(100)}}await stopPlay();
 check('2D : projet neutre avec joueur sans caméra = noir ; projet legacy-v1 garde le suivi du joueur');
 await page.screenshot({path:path.join(output,'camera-01-editor.png')});

 // ======================= Exported games ========================================================================
 const exp={server:null};
 for(const [mode,entities,withCamera] of [['3d',[box],false],['3d',[box,camera3d(2)],true],['2d',[box2d],false],['2d',[box2d,camera2d(2)],true]]){
  const folder=await exportScene({entities,mode,id:'camera01-'+mode+(withCamera?'-cam':''),title:'Camera 01',camera:{x:0,y:0,zoom:1}});
  const {server:s,origin}=await serve(folder);const exportErrors=[];
  try{const game=await play(context,origin,{errors:exportErrors});await game.waitForTimeout(1200);
   const covered=await game.locator('.game-no-camera:visible').count();assert.equal(covered,withCamera?0:1,mode+' export '+(withCamera?'with':'without')+' a camera: cover='+covered);
   if(!withCamera)assert.match(await game.locator('.game-no-camera:visible').innerText(),/Aucune caméra active/);
   assert.deepEqual(exportErrors,[]);await game.close()}finally{s.close()}
 }
 check('Jeux exportés 2D et 3D : écran noir « Aucune caméra active » sans caméra, image normale avec une caméra');
 assert.deepEqual(errors,[]);console.log('PASS: FIX.CAMERA.01 — '+checks.length+' vérifications');
}finally{await browser?.close();server.close()}

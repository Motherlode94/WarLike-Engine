// Separate Game view (Unity: Scene and Game visible at the same time), in a real browser (Chromium), 2D and 3D:
//  - the Game tab outside Play shows the scene through the game camera and never starts Play;
//  - off by default; « ⧉ Jeu séparé » shows the game through its cameras during Play, floating, docked
//    beside the Scene, or in a separate browser window, while the main viewport stays the Scene view;
//  - the game keeps running whichever view has the focus; clicking a view gives it the focus (keyboard);
//  - Stop gives back the authored scene; the window preference persists after reload; no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/game-view-detached');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'game-view-detached-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch(error){console.error('[test server] 404 '+pathname+' ('+(error?.code||error)+')');res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}
const counter=`using UnityEngine;
public class FrameCounter : MonoBehaviour {
    public int frames;
    void Update() { frames++; }
}`;
// The game advanced past `from` frames: polled (two 3D views in software rendering can take longer than a fixed wait).
const gameAdvances=async(page,id,from,timeout=20000)=>{const end=Date.now()+timeout;for(;;){if(await frames(page,id)>from)return true;if(Date.now()>end)return false;await page.waitForTimeout(100)}};
const frames=(page,id)=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg);return o?.warScripts?.[0]?.runtime?.fields?.frames??-1`,id);
const focus=page=>run(page,`const {playView}=await L('core/play-view.js');return playView.mode`);
// Fraction of pixels of the Game window canvas that are not black: the game image was copied there.
// By hue, not exact values: lighting and scaling shade the colours (blue player #4060ff, magenta crate #ff00ff).
const colourPixels=(page,selector,hue)=>page.locator(selector).evaluate((c,hue)=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(hue==='blue'?b>120&&b>r*2.2&&b>g*1.8:r>120&&b>120&&g<r*.45&&g<b*.45)n++}return n},hue);
const PLAYER='blue',CRATE='magenta';
const gameImage=page=>page.locator('#gameViewWindow canvas').evaluate(c=>{const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let lit=0,n=0;for(let i=0;i<d.length;i+=4*97){n++;if(d[i]+d[i+1]+d[i+2]>24)lit++}return {w:c.width,h:c.height,lit:lit/Math.max(1,n)}});
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y,o.elevation3d??0]))`);

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 page.on('response',r=>{if(r.status()>=400)errors.push('editor HTTP '+r.status()+': '+r.url().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();

 // Browser mode renders with the original canvases, including when a detached view is open.
 const browserSize=async(selector,width,height)=>{
  await page.setViewportSize({width,height});
  await until(page,`const c=document.querySelector('#gameBrowserView>#viewport>'+arg);
   if(!c||!c.getClientRects().length)return false;
   const r=c.getBoundingClientRect();
   return Math.abs(r.left)<1&&Math.abs(r.top)<1&&Math.abs(r.width-innerWidth)<1&&Math.abs(r.height-innerHeight)<1
    &&c.width>1&&c.height>1&&Math.abs(c.width/c.height-innerWidth/innerHeight)<.005`,selector,20000);
 };
 const viewAction=async id=>{
  await page.locator('#gameDockMenu > summary').click();
  await page.locator('#'+id).click();
 };

 // ---- Off by default ------------------------------------------------------------------------------------------------
 const button=page.locator('#gameViewDetach');
 // The Game tab's « ⋮ » menu (Unity's tab menu): opened, then the item.
 // « Ancrage ▾ » › Fenêtre flottante: the voluntary way to float the Game window (UI.DOCK.04).
 const layoutItem=layout=>({click:async()=>{await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-layout="'+layout+'"]').click()}});
 // A pointer drag (the docking follows pointer events), released on a point.
 const dragTo=async(from,to)=>{const a=await page.locator(from).boundingBox();await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(a.x+a.width/2,a.y+a.height/2+40,{steps:4});if(typeof to==='function')to=await to();await page.mouse.move(to.x,to.y,{steps:12});await page.mouse.up();await page.waitForTimeout(150)};
 const rectOf=selector=>page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}});
 const toggle=async()=>{await page.locator('#gameDockMenu > summary').click();await button.click()};
 assert.equal(await page.locator('.scene-tabs > .tab').count(),2,'Scene and Game are the only viewport tabs');
 assert.equal(await button.getAttribute('aria-pressed'),'false');
 assert.equal(await page.locator('#gameViewWindow').isHidden(),true);
 checks.push('off by default: Game window hidden, preference not set');

 // ---- 2D -----------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{gameProject}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js')]);
  createProject('Jeu séparé 2D','2d');gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg,revision:0,updatedAt:0}];
  state.entities.splice(0,state.entities.length,
   {id:1,name:'Joueur',type:'object',tags:['Player'],x:2000,y:0,w:32,h:32,color:'#4060ff',warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]},
   {id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'});
  state.nextId=3;state.selected=[2];Object.assign(state.camera,{x:40,y:30,zoom:1});notify()`,counter);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const authored2d=await snapshot(page);
 await toggle();
 // UI.DOCK.04: the Game view is a window of the workspace docking: first open, docked beside the Scene.
 assert.equal(await page.locator('#dockSplit-center > #gameViewWindow').count(),1,'first open: docked beside the Scene, not a floating window');
 {const sc=await rectOf('#scenePanel'),g=await rectOf('#gameViewWindow');assert.ok(g.left>=sc.right-1&&Math.abs(g.top-sc.top)<2,'Game on the right of the Scene '+JSON.stringify([sc,g]))}
 // The Game tab dragged to the left edge of the Scene: the Game goes to the left of the Scene.
 {const sc=await rectOf('#scenePanel');await dragTo('#gameViewTab',{x:sc.left+20,y:sc.top+sc.height/2})}
 {const sc=await rectOf('#scenePanel'),g=await rectOf('#gameViewWindow');assert.ok(g.right<=sc.left+1&&Math.abs(g.top-sc.top)<2,'Game on the left of the Scene '+JSON.stringify([sc,g]))}
 // Unity: one Game tab only. Docked, it lives in the Game area's own strip, no longer in the Scene strip.
 assert.equal(await page.locator('#gameTab').isHidden(),true,'docked: no second Jeu tab in the Scene strip');
 assert.equal(await page.locator('#gameViewTab').isVisible(),true,'docked: the Game area has its own Jeu tab');
 {const bar=await page.locator('#gameViewWindow .game-view-toolbar').evaluate(b=>({h:b.clientHeight,sh:b.scrollHeight,tops:[...new Set([...b.children].filter(c=>!c.hidden).map(c=>Math.round(c.getBoundingClientRect().top+c.getBoundingClientRect().height/2)))]}));assert.ok(bar.h<=28&&bar.tops.length===1,'Game view toolbar on one row '+JSON.stringify(bar))}
 await dragTo('#gameViewTab',async()=>{const t=await rectOf('#sceneTab');return {x:t.left+t.width/2,y:t.top+t.height/2}});
 assert.equal(await page.locator('#gameTab').isVisible(),true,'reunited: the Jeu tab is back in the Scene strip');
 assert.equal(await page.locator('#gameViewWindow').isHidden(),true);
 await layoutItem('floating').click();
 assert.equal(await button.getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#gameViewWindow').evaluate(p=>p.classList.contains('floating-panel')),true,'Fenêtre flottante: a floating window of the docking');
 await page.locator('#gameViewWindow').waitFor({state:'visible'});
 // Edit: without a Camera2D the Game view is black and says « Aucune caméra active » (FIX.CAMERA.01), never the editor camera.
 assert.equal(await page.locator('#gameViewWindow canvas').isVisible(),true,'Edit: the Game view draws');
 assert.match(await page.locator('#gameViewWindow .game-view-warning').innerText(),/Aucune caméra active/,'no camera warning');
 // PURITY.01: a newly authored scene has no implicit follow camera, even in the detached view.
 assert.equal(await run(page,`const {gameProject}=await L('core/game-project.js');return gameProject.behaviorPolicy`),'neutral-v1');
 await startPlay(page);
 const neutralStart=await frames(page,1);
 assert.ok(await gameAdvances(page,1,neutralStart),'neutral project still runs its scripts');
 assert.equal(await colourPixels(page,'#gameViewWindow canvas',CRATE),0,'neutral project without a camera: black Game view (FIX.CAMERA.01)');
 assert.equal(await colourPixels(page,'#gameViewWindow canvas',PLAYER),0,'Player tag alone never moves a neutral camera');
 await stopPlay(page);
 assert.equal(await snapshot(page),authored2d,'neutral Stop restores the authored scene');
 checks.push('neutral 2D project without a camera: black Game view, Player tag does not trigger follow, scripts run, Stop restores scene');
 // The original acceptance scenario exercises legacy saved projects without Camera2D.
 // Restore a project document without the policy field, not a change to the runtime default.
 await run(page,`const {gameProject,restoreGameProject}=await L('core/game-project.js');const old=structuredClone(gameProject);delete old.behaviorPolicy;restoreGameProject(old);if(gameProject.behaviorPolicy!=='legacy-v1')throw Error('Legacy policy not restored');if(gameProject.scripts.length!==1||gameProject.scripts[0].source!==old.scripts[0].source)throw Error('Legacy fixture script was lost on restore')`);
 await startPlay(page);
 assert.equal(await focus(page),'game','Play starts with the Game focused, as in Unity');
 await until(page,`const c=document.querySelector('#gameViewWindow canvas');return !c.hidden&&c.width>10`);
 // The Game window shows the player (followed by the game camera, far from the crate); the main viewport,
 // drawn through the editor camera, shows the crate and not the player.
 {const end=Date.now()+30000;while(await colourPixels(page,'#gameViewWindow canvas',PLAYER)<=20){if(Date.now()>end)throw Error('Game window never showed the player');await page.waitForTimeout(100)}}
 const img2d={gamePlayer:await colourPixels(page,'#gameViewWindow canvas',PLAYER),gameCrate:await colourPixels(page,'#gameViewWindow canvas',CRATE),scenePlayer:await colourPixels(page,'#canvas',PLAYER),sceneCrate:await colourPixels(page,'#canvas',CRATE)};
 assert.ok(img2d.gamePlayer>20&&img2d.gameCrate===0,'Game window: player, no crate '+JSON.stringify(img2d));
 assert.ok(img2d.sceneCrate>20&&img2d.scenePlayer===0,'Scene view: crate, no player '+JSON.stringify(img2d));
 // The main viewport draws the editor camera (where it was before Play), the game camera follows the player.
 const cams2d=await run(page,`const [{state},{camera2dViews}]=await Promise.all([L('core/state.js'),L('core/play-view.js')]);return {game:{...state.camera},editor:camera2dViews.editor&&{...camera2dViews.editor}}`);
 assert.ok(cams2d.editor,'the Scene pass has its editor camera');
 assert.ok(Math.abs(cams2d.editor.x-40)<1&&Math.abs(cams2d.editor.y-30)<1,'editor camera where it was before Play: '+JSON.stringify(cams2d.editor));
 const f0=await frames(page,1);assert.ok(await gameAdvances(page,1,f0),'game runs with the Game focused');
 // Clicking the main viewport gives the focus to the Scene; the game keeps running.
 await page.locator('#viewport').click({position:{x:200,y:200}});
 assert.equal(await focus(page),'scene');
 const f2=await frames(page,1);assert.ok(await gameAdvances(page,1,f2),'game runs with the Scene focused');
 await page.waitForTimeout(200);assert.ok(await colourPixels(page,'#gameViewWindow canvas',PLAYER)>20,'Game window still shows the game with the Scene focused');
 await page.locator('#gameViewWindow .game-view-body').click();
 assert.equal(await focus(page),'game','clicking the Game window gives it the focus');
 await page.screenshot({path:path.join(output,'game-view-2d-floating.png')});
 // 2D: a click on the player in the Game view, zoomed ×2, lands on the player's screen point in the game.
 await page.locator('#gameViewWindow input[data-setting="fit"]').uncheck();await page.locator('#gameViewWindow input[data-setting="scale"]').fill('2');
 await page.waitForTimeout(300);
 const where2d=await page.locator('#gameViewWindow canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let sx=0,sy=0,n=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const i=(y*c.width+x)*4,r=d[i],g=d[i+1],b=d[i+2];if(b>120&&b>r*2.2&&b>g*1.8){sx+=x;sy+=y;n++}}const r=c.getBoundingClientRect();return n?[r.left+sx/n*r.width/c.width,r.top+sy/n*r.height/c.height]:null});
 assert.ok(where2d,'player visible in the zoomed Game view');
 await page.mouse.click(where2d[0],where2d[1]);
 const hit2d=await run(page,`const [{state},{pointerState}]=await Promise.all([L('core/state.js'),L('core/pointer-state.js')]);const c=state.camera,p=state.entities.find(e=>e.id===1);
  const wx=(pointerState.screenX-c.x)/c.zoom,wy=(pointerState.screenY-c.y)/c.zoom;return {inside:wx>=p.x-2&&wx<=p.x+p.w+2&&wy>=p.y-2&&wy<=p.y+p.h+2,world:[wx,wy],player:[p.x,p.y]}`);
 assert.ok(hit2d.inside,'2D: the Game view click maps onto the player in the game: '+JSON.stringify(hit2d));
 await page.locator('#gameViewWindow input[data-setting="fit"]').check();
 const savedDock=await page.evaluate(()=>localStorage.getItem('warlike.gameView.detached.v1'));
 await viewAction('gameBrowserOpen');
 await browserSize('#canvas',1280,720);
 await browserSize('#canvas',1200,900);
 await page.mouse.click(900,225);
 const click=await run(page,`const {pointerState:p}=await L('core/pointer-state.js');return [p.screenX,p.screenY,p.screenWidth,p.screenHeight]`);
 assert.deepEqual(click,[900,225,1200,900],'resized canvas receives the actual game click');
 await browserSize('#canvas',1440,960);
 await page.keyboard.press('Escape');
 await page.locator('#scenePanel #viewport').waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>localStorage.getItem('warlike.gameView.detached.v1')),savedDock);
 assert.equal(await run(page,`const {state}=await L('core/state.js');return state.playing`),true);
 checks.push('Browser view: live 2D resize, game click, Escape restores the previous dock without stopping Play');
 // Docked: Scene on the left, Game on the right; the Scene viewport really shrinks (its canvas follows).
 const before=await page.locator('#viewport').evaluate(v=>v.getBoundingClientRect().width);
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-dock-edge="right"]').click();
 await until(page,`const v=document.querySelector('#viewport').getBoundingClientRect(),g=document.querySelector('#gameViewWindow').getBoundingClientRect();return g.left>=v.right-1&&g.width>100`);
 const docked=await page.evaluate(()=>{const v=document.querySelector('#viewport').getBoundingClientRect(),g=document.querySelector('#gameViewWindow').getBoundingClientRect(),c=document.querySelector('#canvas');return {view:v.width,game:g.width,top:Math.abs(document.querySelector('#scenePanel').getBoundingClientRect().top-g.top),canvas:c.clientWidth}});
 assert.ok(docked.view<before*0.7&&Math.abs(docked.canvas-docked.view)<4&&docked.top<2,'docked layout: '+JSON.stringify({before,...docked}));
 await page.waitForTimeout(300);
 assert.ok(await colourPixels(page,'#gameViewWindow canvas',PLAYER)>20,'docked Game view shows the game');
 assert.ok(await colourPixels(page,'#canvas',CRATE)>20,'docked Scene view shows the crate');
 await page.screenshot({path:path.join(output,'game-view-2d-docked.png')});
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-dock-edge="bottom"]').click();
 const stacked=await page.evaluate(()=>{const v=document.querySelector('#viewport').getBoundingClientRect(),g=document.querySelector('#gameViewWindow').getBoundingClientRect();return g.top>=v.bottom-1&&g.height>0});assert.ok(stacked,'vertical split occupies the central viewport row');
 await page.screenshot({path:path.join(output,'game-view-2d-stacked.png')});
 await layoutItem('floating').click();
 await until(page,`return Math.abs(document.querySelector('#viewport').getBoundingClientRect().width-arg)<4`,before);
 await stopPlay(page);
 assert.equal(await snapshot(page),authored2d,'Stop gives back the authored 2D scene');
 checks.push(`2D: Game window shows the player through the game camera (${img2d.gamePlayer} px, no crate), the Scene view the crate through the editor camera (${img2d.sceneCrate} px, no player), the game runs with either view focused, click moves the focus; docked beside the Scene (viewport ${Math.round(before)} → ${Math.round(docked.view)} px, Game ${Math.round(docked.game)} px) then floating again; Stop restores the scene`);

 await viewAction('gameBrowserAuto');
 await startPlay(page);
 await browserSize('#canvas',1440,960);
 await page.locator('#gameBrowserView button',{hasText:'Arrêter'}).click();
 await until(page,`const {state}=await L('core/state.js');return !state.playing&&!document.getElementById('gameBrowserView')`);
 await viewAction('gameBrowserAuto');
 assert.equal(await snapshot(page),authored2d,'Browser Play/Stop preserves the legacy scene');
 checks.push('Browser on Play can be enabled and disabled without changing the saved scene');

 // ---- 2.5D isometric: same two views; the editor selection diamond only in the Scene view ------------------------
 const cells={};for(let c=0;c<10;c++)for(let r=0;r<10;r++)cells[c+','+r]='grass';
 const map={id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:20*32,h:20*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:10,rows:10,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}};
 await run(page,`const [{createProject},{state,notify},{gameProject},iso,look]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js'),L('core/isometric-2d.js'),L('core/gaia-2d-look.js')]);
  createProject('Jeu séparé 2.5D','2d');gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg.counter}];
  const p=look.cellCenter2d(arg.map.tilemap2d,0,0,4,5);const hero={id:2,name:'Héros',type:'object',x:p.x-12,y:p.y-40,w:24,h:40,color:'#ff00ff',warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]};
  const {defaultSceneCamera2d}=await L('core/scene-camera-2d.js');const cam={id:3,name:'Caméra',type:'object',x:p.x,y:p.y,w:32,h:24,visible:false,camera2d:{...defaultSceneCamera2d(),targetId:2,orthographicSize:300}};
  state.entities.splice(0,state.entities.length,arg.map,hero,cam);iso.placeOnIso2d(hero,state.entities);state.nextId=4;state.selected=[2];
  const cv=document.getElementById('canvas');Object.assign(state.camera,{zoom:1.2,x:cv.clientWidth/2-10*32*1.2,y:cv.clientHeight/2-10*16*1.2});notify()`,{counter,map});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const yellowPixels=(selector)=>page.locator(selector).evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>150&&d[i+1]>120&&d[i+2]<140)n++;return n});
 const authoredIso=await snapshot(page);
 await page.waitForTimeout(400);
 assert.ok(await yellowPixels('#canvas')>10,'outside Play the selection diamond is drawn');
 await startPlay(page);
 await until(page,`const {state}=await L('core/state.js');return (state.entities.find(e=>e.id===2)?.warScripts?.[0]?.runtime?.fields?.frames||0)>3`);
 await page.locator('#viewport').click({position:{x:40,y:40}});assert.equal(await focus(page),'scene');
 await run(page,`const {state,notify}=await L('core/state.js');state.selected=[2];notify()`);
 await page.waitForTimeout(500);
 const isoImg={gameHero:await colourPixels(page,'#gameViewWindow canvas',CRATE),gameDiamond:await yellowPixels('#gameViewWindow canvas'),sceneHero:await colourPixels(page,'#canvas',CRATE),sceneDiamond:await yellowPixels('#canvas')};
 assert.ok(isoImg.gameHero>20&&isoImg.sceneHero>20,'2.5D: the hero in both views '+JSON.stringify(isoImg));
 assert.ok(isoImg.sceneDiamond>10&&isoImg.gameDiamond===0,'2.5D: the selection diamond in the Scene view only '+JSON.stringify(isoImg));
 const i0=await frames(page,2);assert.ok(await gameAdvances(page,2,i0),'2.5D game runs');
 await page.screenshot({path:path.join(output,'game-view-iso.png')});
 await stopPlay(page);
 assert.equal(await snapshot(page),authoredIso,'Stop gives back the authored 2.5D scene');
 checks.push(`2.5D isometric: hero drawn in both views (${isoImg.gameHero}/${isoImg.sceneHero} px), selection diamond in the Scene view only (${isoImg.sceneDiamond} px, Game 0), game running`);

 // ---- 3D -----------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d},{gameProject}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js'),L('core/game-project.js')]);
  createProject('Jeu séparé 3D','3d');state.entities=createCleanStarterScene3d();
  gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg}];
  state.entities.push({id:40,name:'Cube',type:'mesh3d',shape:'cube',x:0,y:0,elevation3d:0,w:64,h:64,depth3d:64,color:'#ff3030',visible:true,warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]});
  state.nextId=41;state.selected=[40];notify()`,counter);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await until(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.enabled&&!!view3d.lastCamera`);
 // A distinctive editor camera, far from the game camera.
 await run(page,`const {view3d}=await L('core/viewport-3d.js');Object.assign(view3d,{target:[40,3,-25],yaw:2.2,pitch:.9,radius:60})`);
 // Moving the orbit camera does not by itself ask for a new frame: ask for one, then wait until the frame drawn
 // really is the editor camera (60 m from its target), not an older image.
 await run(page,`const {notify}=await L('core/state.js');notify()`);
 const editorEye=await until(page,`const {view3d}=await L('core/viewport-3d.js');const e=view3d.lastCamera.eye,t=view3d.target;return Math.abs(Math.hypot(e[0]-t[0],e[1]-t[1],e[2]-t[2])-view3d.radius)<0.5&&e.slice()`,null,20000);
 // Game tab outside Play (Game view in the main viewport, not separate): the scene through the game camera,
 // and Play does not start.
 if(await button.getAttribute('aria-pressed')==='true')await toggle();
 await page.locator('#gameTab').click();
 assert.equal(await run(page,`const {state}=await L('core/state.js');return state.playing`),false,'the Game tab does not start Play');
 assert.equal(await page.locator('#gameTab').evaluate(b=>b.classList.contains('active')),true);
 // Polled, not after a fixed wait: the frame that switches cameras can come late on a slow runner.
 const far=`const {view3d}=await L('core/viewport-3d.js');const e=view3d.lastCamera.eye;return Math.hypot(...e.map((v,i)=>v-arg[i]))`;
 const previewGap=await until(page,`const d=await (async()=>{${far}})();return d>1&&d`,editorEye,20000).catch(()=>0);
 assert.ok(previewGap>1,'Game tab preview draws through the game camera');
 assert.equal(await run(page,`const {state}=await L('core/state.js');return state.playing`),false,'still not playing');
 await page.locator('#sceneTab').click();
 const backGap=await until(page,`const d=await (async()=>{${far}})();return d<0.5?'ok':false`,editorEye,20000).catch(()=>false);
 // On failure, say where the cameras are (CI only shows the message).
 const diag=backGap?'':JSON.stringify(await run(page,`const {view3d}=await L('core/viewport-3d.js');const {playView}=await L('core/play-view.js');const {detachedGameView}=await L('core/game-view-detached.js');const a=view3d.lastCamera.eye.slice();await new Promise(r=>setTimeout(r,500));return {eye:a,eyeLater:view3d.lastCamera.eye,editorEye:arg,yaw:view3d.yaw,pitch:view3d.pitch,radius:view3d.radius,target:view3d.target,playView,detached:detachedGameView.enabled,sceneTab:document.querySelector('#sceneTab')?.className,gameTab:document.querySelector('#gameTab')?.className}`,editorEye));
 assert.ok(backGap,'Scene tab gives the editor camera back '+diag);
 checks.push('Game tab outside Play: the scene through the game camera, Play not started; Scene tab gives the editor camera back');
 await toggle();
 // A wide Game area (under the Scene) for the aspect checks below.
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-dock-edge="bottom"]').click();
 // ---- Edit: one state, two views; an Inspector-level change shows in the Game view at once ------------------------
 const hue=(selector,name)=>page.locator(selector).evaluate((c,name)=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(name==='green'?g>110&&g>r*1.8&&g>b*1.8:r>110&&r>g*1.8&&r>b*1.8)n++}return n},name);
 await page.locator('#gameViewWindow').waitFor({state:'visible'});
 assert.equal(await page.locator('#gameViewWindow .game-view-warning').isHidden(),true,'3D scene with a camera: no warning');
 const lit3dEdit=await (async()=>{const end=Date.now()+20000;for(;;){const v=(await gameImage(page)).lit;if(v>0.05)return v;if(Date.now()>end)throw Error('Edit: Game view empty');await page.waitForTimeout(100)}})();
 assert.equal(await run(page,`const {state}=await L('core/state.js');return state.playing`),false);
 // The cube placed in front of the game camera, then recoloured as the Inspector does: the Game view follows.
 await run(page,`const [{state,notify},cam3d,{view3d}]=await Promise.all([L('core/state.js'),L('core/scene-camera-3d.js'),L('core/viewport-3d.js')]);const cam=cam3d.activeSceneCamera(state.entities),pose=cam3d.sceneCameraView(cam,state.entities,{yaw:0,pitch:0});
  const p=[pose.eye[0]+pose.forward[0]*6,pose.eye[1]+pose.forward[1]*6,pose.eye[2]+pose.forward[2]*6];const o=state.entities.find(e=>e.id===40);o.x=p[0]*64-32;o.y=p[2]*64-32;o.elevation3d=p[1]-.5;o.w=o.h=o.depth3d=96;o.color='#00ff00';notify()`);
 await until(page,`const c=document.querySelector('#gameViewWindow canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(g>110&&g>r*1.8&&g>b*1.8)n++}return n>200`,null,20000);
 await run(page,`const {state,notify}=await L('core/state.js');state.entities.find(e=>e.id===40).color='#ff0000';notify()`);
 await until(page,`const c=document.querySelector('#gameViewWindow canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,g=0;for(let i=0;i<d.length;i+=4){const r=d[i],gg=d[i+1],b=d[i+2];if(r>110&&r>gg*1.8&&r>b*1.8)n++;if(gg>110&&gg>r*1.8&&gg>b*1.8)g++}return n>200&&g<50`,null,20000);
 checks.push(`Edit: the Game view draws the scene through the game camera (${Math.round(lit3dEdit*100)} % lit) without Play; moving and recolouring an object shows there at once`);
 // ---- Control bar: aspect, scale and pan, Display, Stats, Mute ----------------------------------------------------
 await page.locator('#gameViewWindow select[data-setting="aspect"]').selectOption('4:3');
 await until(page,`const c=document.querySelector('#gameViewWindow canvas');if(c.width/c.height<1.5)return false;const d=c.getContext('2d').getImageData(0,Math.floor(c.height/2),c.width,1).data,px=x=>d[x*4]+d[x*4+1]+d[x*4+2];return px(2)<10&&px(c.width-3)<10&&px(Math.floor(c.width/2))>20`);
 await page.locator('#gameViewWindow select[data-setting="aspect"]').selectOption('custom');
 await page.locator('#gameViewWindow input[data-setting="width"]').fill('2560');await page.locator('#gameViewWindow input[data-setting="width"]').press('Enter');
 await page.locator('#gameViewWindow input[data-setting="height"]').fill('1080');await page.locator('#gameViewWindow input[data-setting="height"]').press('Enter');
 assert.equal(await run(page,`const m=await L('core/game-view-detached.js');return m.gameViewAspect()`),2560/1080);
 await page.locator('#gameViewWindow select[data-setting="aspect"]').selectOption('free');
 await page.locator('#gameViewWindow input[data-setting="fit"]').uncheck();
 await page.locator('#gameViewWindow input[data-setting="scale"]').fill('2');
 const box=await page.locator('#gameViewWindow .game-view-body').boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down({button:'middle'});await page.mouse.move(box.x+box.width/2+60,box.y+box.height/2+30,{steps:4});await page.mouse.up({button:'middle'});
 const panned=await run(page,`const m=await L('core/game-view-detached.js');return [m.detachedGameView.settings.scale,m.detachedGameView.settings.panX,m.detachedGameView.settings.panY]`);
 assert.ok(panned[0]===2&&panned[1]>0&&panned[2]>0,'scale ×2 and the enlarged image moved (middle button): '+panned);
 await page.locator('#gameViewWindow input[data-setting="fit"]').check();
 await page.locator('#gameViewWindow input[data-setting="stats"]').check();
 await until(page,`return /FPS/.test(document.querySelector('#gameViewWindow .game-view-stats').textContent)`);
 await page.locator('#gameViewWindow input[data-setting="mute"]').check();
 assert.equal(await run(page,`const {audio}=await L('core/audio.js');return audio.editorMuted`),true);
 await page.locator('#gameViewWindow input[data-setting="mute"]').uncheck();
 const options=await page.locator('#gameViewWindow select[data-setting="camera"] option').allTextContents();
 assert.ok(options.length>=2&&options[0]==='Caméra du jeu','Display lists the scene cameras: '+options);
 await page.locator('#gameViewWindow select[data-setting="camera"]').selectOption({index:1});
 assert.notEqual(await run(page,`const m=await L('core/game-view-detached.js');return m.detachedGameView.settings.cameraId`),null);
 await page.locator('#gameViewWindow select[data-setting="camera"]').selectOption({index:0});
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').check();
 checks.push(`Game control bar: 4:3 with side bars, custom 2560×1080, Scale ×2 then the image moved (${panned.slice(1).map(Math.round)}), Fit, Stats (FPS), Mute Audio, Display (${options.length-1} camera)`);
 const authored3d=await snapshot(page);// after the Edit changes above: they belong to the authored scene
 const floatingRect=await page.locator('#gameViewWindow').boundingBox();
 assert.ok(floatingRect&&floatingRect.width>0,'floating window bounds before Play');
 await startPlay(page);
 assert.equal(await focus(page),'game');
 // Maximize on Play: the Game view covers the workspace (Unity).
 await until(page,`const a=document.querySelector('.workspace').getBoundingClientRect(),g=document.querySelector('#gameViewWindow').getBoundingClientRect();return Math.abs(a.width-g.width)<4&&Math.abs(a.left-g.left)<4`);
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').uncheck();
 await until(page,`const r=document.querySelector('#gameViewWindow').getBoundingClientRect();return ['x','y','width','height'].every(k=>Math.abs(r[k]-arg[k])<4)`,floatingRect,10000);
 assert.equal(await page.locator('#gameViewWindow').evaluate(p=>p.classList.contains('game-view-maximized')),false,'unchecking Maximize on Play restores the previous window immediately');
 checks.push('Maximize on Play: turning the option off during Play restores the exact previous floating geometry');
 // Pause: the game stops, both views keep drawing the same state, and a change shows in the Game view.
 await page.locator('#editorPause').click();
 await run(page,`const {state,notify}=await L('core/state.js');state.entities.find(e=>e.id===40).color='#00ff00';notify()`);
 await until(page,`const c=document.querySelector('#gameViewWindow canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(g>110&&g>r*1.8&&g>b*1.8)n++}return n>200`,null,20000);
 const p0=await frames(page,40);await page.waitForTimeout(300);assert.equal(await frames(page,40),p0,'paused: scripts do not run');
 await page.locator('#editorPause').click();
 checks.push('Play: Maximize on Play covers the central area; Pause: the game stops and a change shows in the Game view at once');
 // ---- Gameplay rays: the game camera only, and the real mouse point through scale, pan and aspect ------------------
 await page.locator('#gameViewWindow select[data-setting="aspect"]').selectOption('4:3');
 await page.locator('#gameViewWindow input[data-setting="fit"]').uncheck();
 await page.locator('#gameViewWindow input[data-setting="scale"]').fill('2');
 const gb=await page.locator('#gameViewWindow .game-view-body').boundingBox();
 await page.mouse.move(gb.x+gb.width/2,gb.y+gb.height/2);await page.mouse.down({button:'middle'});await page.mouse.move(gb.x+gb.width/2+40,gb.y+gb.height/2+20,{steps:3});await page.mouse.up({button:'middle'});
 await page.waitForTimeout(300);
 const cams=await run(page,`const {view3d}=await L('core/viewport-3d.js');return {same:view3d.lastCamera===view3d.lastGameCamera,game:view3d.lastGameCamera?.eye?.slice(),scene:view3d.lastSceneCamera?.eye?.slice(),viewport:view3d.lastViewport}`);
 assert.ok(cams.same,'after both passes, gameplay readers get the game camera');
 assert.ok(Math.hypot(...cams.game.map((v,i)=>v-cams.scene[i]))>1,'game and editor cameras are distinct: '+JSON.stringify(cams));
 // Where the cube is on the Game view: projected by the game camera, then through the Game view's layout.
 const target=await run(page,`const [{view3d,project3d,objectBounds3d},{state},gv]=await Promise.all([L('core/viewport-3d.js'),L('core/state.js'),L('core/game-view-detached.js')]);
  const o=state.entities.find(e=>e.id===40),b=objectBounds3d(o),vp=view3d.lastGameViewport,p=project3d([b.x,b.y,b.z],view3d.lastGameCamera,vp.width,vp.height);
  const src=gv.detachedGameView.lastSource,k=src.width/src.cssWidth,l=gv.gameViewLayout(src,src.view),c=document.querySelector('#gameViewWindow canvas').getBoundingClientRect();
  return {screen:[p.x,p.y],client:[c.left+(l.dx+(p.x*k-l.sx)*l.dw/l.sw)*c.width/src.view.width,c.top+(l.dy+(p.y*k-l.sy)*l.dh/l.sh)*c.height/src.view.height]}`);
 await page.mouse.click(target.client[0],target.client[1],{button:'right'});
 const ray=await run(page,`const [{view3d,pickEntity3d},{state},{pointerState}]=await Promise.all([L('core/viewport-3d.js'),L('core/state.js'),L('core/pointer-state.js')]);
  const hit=pickEntity3d(state.entities,{x:pointerState.screenX,y:pointerState.screenY,w:pointerState.screenWidth,h:pointerState.screenHeight},view3d.lastGameCamera,{playing:true});
  return {point:[pointerState.screenX,pointerState.screenY],hit:hit?.id??null}`);
 assert.ok(Math.hypot(ray.point[0]-target.screen[0],ray.point[1]-target.screen[1])<3,'mouse point on the game screen: '+JSON.stringify({ray,target}));
 assert.equal(ray.hit,40,'a right click on the cube in the zoomed Game view hits the cube through the game camera');
 // The Scene view during Play never feeds gameplay clicks.
 await page.locator('#viewport').click({position:{x:120,y:120},button:'right'});
 assert.equal(await focus(page),'scene');
 assert.deepEqual(await run(page,`const {pointerState}=await L('core/pointer-state.js');return [pointerState.screenX,pointerState.screenY]`),ray.point,'Scene click did not move the game pointer');
 await page.locator('#gameViewWindow input[data-setting="fit"]').check();await page.locator('#gameViewWindow select[data-setting="aspect"]').selectOption('free');
 checks.push(`input isolation: gameplay readers use the game camera (distinct from the editor camera); a right click on the cube in the Game view at 4:3, Scale ×2, panned, reaches the game at its true screen point and the game camera's ray hits the cube; Scene clicks never reach the game`);
 const img3d=await until(page,`const c=document.querySelector('#gameViewWindow canvas');if(c.hidden||c.width<10)return 0;const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let lit=0,n=0;for(let i=0;i<d.length;i+=4*97){n++;if(d[i]+d[i+1]+d[i+2]>24)lit++}return lit/n>0.05?lit/n:0`);
 await page.waitForTimeout(300);
 // The main 3D view is drawn last, through the editor camera, while the Game window gets the game camera.
 // The main 3D view is the editor camera's pass (lastSceneCamera); lastCamera is left to gameplay (game camera).
 const mainEye=await run(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.lastSceneCamera.eye.slice()`);
 const d=Math.hypot(...mainEye.map((v,i)=>v-editorEye[i]));
 assert.ok(d<0.5,`main view keeps the editor camera in Play (moved ${d.toFixed(2)})`);
 const g0=await frames(page,40);assert.ok(await gameAdvances(page,40,g0),'3D game runs');
 await page.locator('#viewport').click({position:{x:300,y:300}});
 assert.equal(await focus(page),'scene');
 const g1=await frames(page,40);assert.ok(await gameAdvances(page,40,g1),'3D game runs with the Scene focused');
 // No separate browser window any more (UI.DOCK.04): the Game view is a window of the docking only.
 assert.equal(await page.locator('#gameDockMenu').evaluate(m=>/autre écran|fenêtre séparée/i.test(m.textContent)),false,'no separate browser window offered');
 checks.push('no separate browser window: the Game view is only a window of the docking');
 // Without the window, the same Play shows the game camera in the main view (control).
 await toggle();assert.equal(await page.locator('#gameViewWindow').isHidden(),true);
 await page.locator('#gameTab').click();
 const controlGap=await until(page,`const {view3d}=await L('core/viewport-3d.js');const e=view3d.lastCamera.eye;const d=Math.hypot(...e.map((v,i)=>v-arg[i]));return d>1&&d`,editorEye,20000).catch(()=>0);
 assert.ok(controlGap>1,'control: the Game tab alone shows the game camera');
 await viewAction('gameBrowserOpen');
 await browserSize('#canvas3d',1280,720);
 await browserSize('#canvas3d',1440,960);
 await page.locator('#gameBrowserView button',{hasText:'Retour à l’éditeur'}).click();
 await page.locator('#scenePanel #viewport').waitFor({state:'visible'});
 checks.push('Browser view: WebGL drawing buffer follows the browser aspect and returns to the editor');
 await toggle();
 await page.screenshot({path:path.join(output,'game-view-3d.png')});
 await stopPlay(page);
 assert.equal(await snapshot(page),authored3d,'Stop gives back the authored 3D scene');
 checks.push(`3D: Game window shows the game (${Math.round(img3d*100)} % lit) while the main view keeps the editor camera; the game runs with either view focused; closing the window gives the main view back to the game camera`);

 // ---- Preference persists, no project data touched ----------------------------------------------------------------
 const pref=await page.evaluate(()=>localStorage.getItem('warlike.gameView.detached.v1'));
 assert.equal(JSON.parse(pref).open,true);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 assert.equal(await page.locator('#gameViewDetach').getAttribute('aria-pressed'),'true','window preference restored after reload');
 await toggle();
 assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('warlike.gameView.detached.v1'))).open,false);
 checks.push('window preference stored apart from projects (warlike.gameView.detached.v1) and restored after reload');

 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

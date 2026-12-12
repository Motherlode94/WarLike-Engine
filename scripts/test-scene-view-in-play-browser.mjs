// Scene view during Play, in a real browser (Chromium):
//  3D  A rigged GLB character with a weapon on a hand Bone Socket. Outside Play the Scene shows the character
//      in the pose the game starts with (not the bind pose), so the weapon sits where it is in Play.
//      In Play, the Scene tab keeps the game running (a WarScript counts frames), shows the editor camera,
//      and the Inspector edits the socket offset; « Garder tout l'objet » keeps it after Stop, while a change
//      that was not kept is undone.
//  2D  In Play, the Scene tab draws the editor camera (where it was before Play) while the game camera keeps
//      following; a sprite dragged with the mouse there moves, « Garder le Transform » keeps it after Stop.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/scene-view-in-play');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'scene-view-in-play-browser',result:'FAIL',checks,errors};
// Optional real Modeliser export, served only from this loopback test server.
const modeliserPath=process.env.MC14_MODELISER_GLB;
const modeliserBytes=modeliserPath?await readFile(path.resolve(modeliserPath)):null;
const socketName=process.env.MC14_SOCKET_NAME;
if(modeliserBytes&&(!socketName||modeliserBytes.length>64*1024*1024))throw Error('MC14 requires a named socket and GLB <=64 MiB');
report.fixture=modeliserBytes?'private Modeliser GLB':'bundled regression fixture';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
 if(pathname==='/__mc14_fixture.glb'&&modeliserBytes){res.writeHead(200,{'Content-Type':'model/gltf-binary'});res.end(modeliserBytes);return;}
 const file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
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
const frames=(page,id)=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg);return o?.warScripts?.[0]?.runtime?.fields?.frames??-1`,id);
const weaponAt=page=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===5);return [o.x,o.y,o.elevation3d]`);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*64);
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();

 // ---- 3D: rigged GLB, weapon on a hand socket ----------------------------------------------------------------------
 await run(page,`const [{createProject},{registerLocalModel},{state,notify},{createCleanStarterScene3d},{gameProject}]=await Promise.all([L('core/project-hub.js'),L('assets/real-models-3d.js'),L('core/state.js'),L('core/clean-starter-scene.js'),L('core/game-project.js')]);
  const res=await fetch(arg.fixture||'/assets/free/quaternius/universal-animation-library/ual1-standard.glb');const model=registerLocalModel(new File([await res.arrayBuffer()],'ual1-standard.glb',{type:'model/gltf-binary'}));
  createProject('Scène en Play 3D','3d');state.entities=createCleanStarterScene3d();
  gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg.counter}];
  state.entities.push({id:4,name:'Personnage',type:'mesh3d',shape:'glb',model3dId:model.id,x:-64,y:-64,elevation3d:0,w:128,h:192,depth3d:128,color:'#ffffff',visible:true,animation:'idle',
   warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]});
  state.entities.push({id:5,name:'Arme',type:'mesh3d',shape:'cube',x:0,y:0,elevation3d:0,w:12,h:12,depth3d:48,color:'#ff3030',visible:true,collision3d:false,socket3d:{enabled:true,targetId:4,bone:'',offset:[0,0,0],followRotation:true}});
  state.selected=[5];state.nextId=6;notify()`,{counter,fixture:modeliserBytes?'/__mc14_fixture.glb':null});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // The hand bone, chosen in the Inspector's Bone Socket like a user (the list comes from the loaded rig).
 const boneSelect=page.locator('#properties select[aria-label="Os du squelette pour le socket"]');
 const handBone=await (async()=>{const end=Date.now()+30000;for(;;){const names=await boneSelect.evaluate(s=>[...s.options].map(o=>o.value).filter(Boolean)).catch(()=>[]);
  const pick=modeliserBytes?(names.includes(socketName)?socketName:null):names.find(n=>/hand/i.test(n)&&/(^|[^a-z])r($|[^a-z])|right/i.test(n))||names.find(n=>/hand/i.test(n));if(pick)return pick;if(Date.now()>end)throw Error('no hand bone in '+names.slice(0,40)+' · '+await page.locator('#properties').innerText().catch(e=>e.message).then(t=>t.slice(0,900)));await page.waitForTimeout(300)}})();
 const openSocket=async()=>{const d=page.locator('#properties details',{has:page.locator('summary',{hasText:'Bone Socket'})});if(!await d.evaluate(e=>e.open))await d.locator('summary').click()};
 await openSocket();
 if(modeliserBytes){assert.equal(await boneSelect.evaluate((select,name)=>Array.from(select.options).find(o=>o.value===name)?.parentElement?.label,handBone),'Sockets Modeliser');checks.push('MC14: imported socket group and exact name');}
 await boneSelect.selectOption(handBone);
 await until(page,`const {state}=await L('core/state.js');const w=state.entities.find(e=>e.id===5);return w.socket3d.bone===arg&&(w.x!==0||w.y!==0||w.elevation3d!==0)`,handBone);
 await page.waitForTimeout(600);
 const rest=await weaponAt(page);
 // Through the « Pose » button of the Scene header, as a user.
 await page.locator('#sceneRestPoseToggle').click();
 const bind=await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===5);const p=[o.x,o.y,o.elevation3d];return JSON.stringify(p)!==JSON.stringify(arg)?p:null`,rest,20000);
 await page.locator('#sceneRestPoseToggle').click();
 await until(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===5);return JSON.stringify([o.x,o.y,o.elevation3d])===JSON.stringify(arg)`,rest,20000);// the rest pose comes back exactly
 await page.screenshot({path:path.join(output,'3d-editor-rest-pose.png')});
 const authored=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
 await startPlay(page);
 await until(page,`const {state}=await L('core/state.js');return (state.entities.find(e=>e.id===4)?.warScripts?.[0]?.runtime?.fields?.frames||0)>3`);
 await page.waitForTimeout(250);
 const inPlay=await weaponAt(page);
 const dRest=dist(rest,inPlay),dBind=dist(bind,inPlay);
 assert(dRest<dBind/3&&dBind>8,`the editor shows the weapon where the game starts it: rest→play ${dRest.toFixed(1)}, bind→play ${dBind.toFixed(1)} rest=${rest} bind=${bind} play=${inPlay}`);
 checks.push(`3D: weapon on « ${handBone} » — Scene outside Play ${dRest.toFixed(1)} units from Play (bind pose: ${dBind.toFixed(1)})`);
 // Scene tab during Play: the game keeps running; editor camera; Inspector edits the socket.
 const gameCam=await run(page,`const {view3d}=await L('core/viewport-3d.js');return {yaw:view3d.yaw,radius:view3d.radius,target:view3d.target.slice()}`);
 await page.locator('#sceneTab').click();
 const scene=await run(page,`const [{state},{playView},{view3d}]=await Promise.all([L('core/state.js'),L('core/play-view.js'),L('core/viewport-3d.js')]);return {playing:state.playing,mode:playView.mode,follow:view3d.followPlayer,body:document.body.classList.contains('play-scene-view')}`);
 assert.deepEqual(scene,{playing:true,mode:'scene',follow:false,body:true});
 const f0=await frames(page,4);await page.waitForTimeout(1500);const f1=await frames(page,4);
 assert(f1>f0+1,`the game keeps running in the Scene view: ${f0} → ${f1} frames`);
 const offsetX=page.locator('#properties input[aria-label="Socket offset X"]');
 await openSocket();
 assert.equal(await offsetX.isDisabled(),false,'socket offset editable in Play');
 await offsetX.fill('0.25');await offsetX.press('Enter');
 await until(page,`const {state}=await L('core/state.js');return state.entities.find(e=>e.id===5).socket3d.offset[0]===0.25`);
 await page.locator('#properties [data-play-keep="object"]').click();
 await until(page,`return document.querySelector('#properties .inspector-play-keep-status')?.textContent.includes('Objet gardé')`);
 // A change that is not kept: the character moved by hand in Play.
 await run(page,`const {state,notify}=await L('core/state.js');state.entities.find(e=>e.id===4).x=500;notify()`);
 await page.screenshot({path:path.join(output,'3d-play-scene-view.png')});
 await page.locator('#gameTab').click();
 assert.equal(await run(page,`const {playView}=await L('core/play-view.js');return playView.mode`),'game');
 const back=await run(page,`const {view3d}=await L('core/viewport-3d.js');return {followPlayer:view3d.followPlayer}`);void gameCam;void back;
 await stopPlay(page);
 const after=await run(page,`const {state}=await L('core/state.js');return JSON.parse(JSON.stringify(state.entities))`);
 assert.equal(after.find(e=>e.id===5).socket3d.offset[0],0.25,'the kept socket offset stays after Stop');
 assert.equal(after.find(e=>e.id===4).x,authored.find(e=>e.id===4).x,'a change not kept is undone at Stop');
 assert.equal(after.length,authored.length);
 checks.push(`3D Play: Scene tab keeps the game running (${f0}→${f1} frames), editor camera, socket offset edited in the Inspector and kept after Stop, other change undone`);

 // ---- 2D: editor camera and drag in the Scene view --------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{gameProject}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js')]);
  createProject('Scène en Play 2D','2d');gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg,revision:0,updatedAt:0}];
  const {defaultSceneCamera2d}=await L('core/scene-camera-2d.js');
  if(gameProject.behaviorPolicy!=='neutral-v1')throw Error('Expected neutral project');
  state.entities.splice(0,state.entities.length,
   {id:1,name:'Joueur',type:'object',tags:['Player'],x:2000,y:0,w:32,h:32,color:'#4060ff',warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]},
   {id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'},
   {id:3,name:'Camera 2D',type:'object',x:2000,y:0,w:32,h:32,visible:false,solid2d:false,collision3d:false,camera2d:{...defaultSceneCamera2d(),mode:'follow',targetId:1,sizeMode:'legacyZoom',zoom:1}});
  state.nextId=4;state.selected=[2];Object.assign(state.camera,{x:40,y:30,zoom:1});notify()`,counter);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const editorCamera=await run(page,`const {state}=await L('core/state.js');return {...state.camera}`);
 await startPlay(page);
 await until(page,`const {state}=await L('core/state.js');return (state.entities.find(e=>e.id===1)?.warScripts?.[0]?.runtime?.fields?.frames||0)>3`);
 await page.waitForTimeout(400);
 const followed=await run(page,`const {state}=await L('core/state.js');return {...state.camera}`);
 assert.notDeepEqual([followed.x,followed.y],[editorCamera.x,editorCamera.y],'the explicitly configured game camera follows its target far away');
 await page.locator('#sceneTab').click();
 const sceneCam=await run(page,`const [{state},{camera2dViews}]=await Promise.all([L('core/state.js'),L('core/play-view.js')]);return {drawn:{...state.camera},game:{...camera2dViews.game}}`);
 assert.deepEqual([sceneCam.drawn.x,sceneCam.drawn.y,sceneCam.drawn.zoom],[editorCamera.x,editorCamera.y,editorCamera.zoom],'the Scene view shows the editor camera from before Play');
 const grab=await run(page,`const {state}=await L('core/state.js');const canvas=document.getElementById('canvas'),r=canvas.getBoundingClientRect(),c=state.camera,k=r.width/canvas.clientWidth;return {x:r.left+(124*c.zoom+c.x)*k,y:r.top+(124*c.zoom+c.y)*k}`);
 await page.mouse.move(grab.x,grab.y);await page.mouse.down();await page.mouse.move(grab.x+40,grab.y+10,{steps:4});await page.mouse.move(grab.x+80,grab.y+20,{steps:4});await page.mouse.up();
 const moved=await run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===2);return [o.x,o.y]`);
 assert(moved[0]>=160&&moved[1]>=110,'the box is dragged in the Scene view during Play: '+moved);
 const g0=await frames(page,1);await page.waitForTimeout(1000);const g1=await frames(page,1);assert(g1>g0+1,'the 2D game keeps running');
 const posX=page.locator('#properties input[aria-label="Position X"]');
 assert.equal(await posX.isDisabled(),false,'Transform editable in Play');
 await page.locator('#properties [data-play-keep="transform"]').click();
 await page.screenshot({path:path.join(output,'2d-play-scene-view.png')});
 await page.locator('#gameTab').click();
 const gameAgain=await run(page,`const {state}=await L('core/state.js');return {...state.camera}`);
 assert.notDeepEqual([gameAgain.x,gameAgain.y],[editorCamera.x,editorCamera.y],'the Game view shows the game camera again');
 await page.locator('#sceneTab').click();
 await stopPlay(page);
 const end=await run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===2);return {box:[o.x,o.y],camera:{...state.camera}}`);
 assert.deepEqual(end.box,moved,'the kept Transform stays after Stop');
 assert.deepEqual([end.camera.x,end.camera.y],[editorCamera.x,editorCamera.y],'Stop from the Scene view keeps the editor camera');
 checks.push(`2D Play: Scene tab draws the editor camera (game camera at ${Math.round(followed.x)},${Math.round(followed.y)}), box dragged to ${moved} and kept after Stop, game running (${g0}→${g1})`);
 // ---- 2.5D: isometric map, the selection diamond is drawn in the Scene view during Play -------------------------
 const cells={};for(let c=0;c<10;c++)for(let r=0;r<10;r++)cells[c+','+r]='grass';
 const map={id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:20*32,h:20*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:10,rows:10,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}};
 await run(page,`const [{createProject},{state,notify},{gameProject},iso,look]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js'),L('core/isometric-2d.js'),L('core/gaia-2d-look.js')]);
  createProject('Scène en Play 2.5D','2d');gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg.counter}];
  const p=look.cellCenter2d(arg.map.tilemap2d,0,0,4,5);const hero={id:2,name:'Héros',type:'object',x:p.x-12,y:p.y-40,w:24,h:40,color:'#ff00ff',warScripts:[{scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true}]};
  state.entities.splice(0,state.entities.length,arg.map,hero);iso.placeOnIso2d(hero,state.entities);state.nextId=3;state.selected=[2];
  const cv=document.getElementById('canvas');Object.assign(state.camera,{zoom:1.2,x:cv.clientWidth/2-10*32*1.2,y:cv.clientHeight/2-10*16*1.2});notify()`,{counter,map});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const diamond=`const [{state},iso]=await Promise.all([L('core/state.js'),L('core/isometric-2d.js')]);const o=state.entities.find(e=>e.id===2),f=iso.foot2d(o),hit=iso.isoCellAt2d(state.entities,f.x,f.y);
  const canvas=document.getElementById('canvas'),g=canvas.getContext('2d'),c=state.camera,dpr=canvas.width/canvas.clientWidth;const p=hit.center;return [...g.getImageData(Math.round(((p.x+30.5)*c.zoom+c.x)*dpr),Math.round((p.y*c.zoom+c.y)*dpr),1,1).data].slice(0,3)`;
 const yellow=p=>p[0]>150&&p[1]>120&&p[2]<140;
 await page.waitForTimeout(400);
 const editorDiamond=await run(page,diamond);
 assert(yellow(editorDiamond),'outside Play the selected object shows its diamond: '+editorDiamond);
 await startPlay(page);
 await until(page,`const {state}=await L('core/state.js');return (state.entities.find(e=>e.id===2)?.warScripts?.[0]?.runtime?.fields?.frames||0)>3`);
 await page.waitForTimeout(300);
 const gameDiamond=await run(page,diamond);
 await page.locator('#sceneTab').click();await page.waitForTimeout(400);
 const sceneDiamond=await run(page,diamond);
 assert(!yellow(gameDiamond),'the Game view draws no editor overlay: '+gameDiamond);
 assert(yellow(sceneDiamond),'the Scene view during Play shows the selection diamond: '+sceneDiamond);
 const h0=await frames(page,2);await page.waitForTimeout(800);const h1=await frames(page,2);assert(h1>h0+1,'the 2.5D game keeps running');
 await page.screenshot({path:path.join(output,'25d-play-scene-view.png')});
 await stopPlay(page);
 checks.push(`2.5D (isometric) Play: selection diamond hidden in the Game view (${gameDiamond}), drawn in the Scene view (${sceneDiamond}), game running (${h0}→${h1})`);
 assert.deepEqual(errors,[],'no page error');
 report.result='PASS';

}catch(error){errors.push(String(error?.stack||error))}
finally{await browser?.close();server.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2))}
console.log(JSON.stringify(report,null,2));
if(report.result!=='PASS')process.exitCode=1;

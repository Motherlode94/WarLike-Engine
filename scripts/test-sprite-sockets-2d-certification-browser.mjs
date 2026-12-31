// AN.2D.04 — Sprite Socket 2D certification, in a real browser (Chromium), with independent expected poses:
//  1. Editor: a sheet with a « hand » socket; the Inspector attaches a torch (Sprite Socket 2D) to it.
//  2. Transforms in the Scene: scale, rotation, flipX, flipY, all at once: the torch sits on the point and turns with it.
//  3. Frames: the editor frame chosen in SpriteFrames moves the torch to that frame's point.
//  4. Play: the torch visits the idle points; a clip change (idle → walk) moves it onto the walk points only;
//     rotated and flipped in Play too. Stop gives the scene back (positions, clip, sockets).
//  5. Prefab: hero + torch saved as one prefab and instantiated: the new torch follows the new hero.
//  6. Save, reload, reopen: sheet sockets and component are back, the torch is still on the point.
//  7. Web export: the exported game moves the torch over the idle points.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/sprite-sockets-2d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'sprite-sockets-2d-certification',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg)=>page.evaluate(new Function('arg',`return (async()=>{const {state,notify}=await ${load('core/state.js')};${body}})()`),arg);

// The sheet: 4 cells of 64 px, idle = cells 0-1, walk = cells 2-3, one « hand » point per frame.
const HAND={idle:[{x:40,y:30,angle:0},{x:44,y:36,angle:20}],walk:[{x:16,y:50,angle:90},{x:26,y:44,angle:-45}]};
const SHEET={schema:'warlike.animated.sprites.v1',image:'hero.png',cell:{width:64,height:64},
 spriteAnimation2d:{clips:[{name:'idle',fps:4,loop:true,grid:{columns:4,rows:1,sequence:[0,1]}},{name:'walk',fps:4,loop:true,grid:{columns:4,rows:1,sequence:[2,3]}}],activeClip:'idle'},
 sockets:{hand:{clips:HAND}}};
// Independent expectation (not the engine's code): cell point → object (scale, flips) → pivot rotation → torch pose.
function expected(o,f,torch={w:16,h:16}){
 let lx=f.x*o.w/64,ly=f.y*o.h/64,angle=f.angle;
 if(o.flipX){lx=o.w-lx;angle=180-angle}if(o.flipY){ly=o.h-ly;angle=-angle}
 const px=o.x+o.w/2,py=o.y+o.h/2,dx=o.x+lx-px,dy=o.y+ly-py,a=(o.rotation||0)*Math.PI/180;
 const x=px+Math.cos(a)*dx-Math.sin(a)*dy,y=py+Math.sin(a)*dx+Math.cos(a)*dy;
 return [x-torch.w/2,y-torch.h/2,angle+(o.rotation||0)].map(v=>Math.round(v*100)/100);
}
const round=v=>v.map(n=>Math.round(n*100)/100);
const near=(a,b,label)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.05||i===2&&Math.abs(((v-b[i])%360+540)%360-180)<.05),label+': got '+JSON.stringify(a)+' expected '+JSON.stringify(b));
const pose=page=>inPage(page,`const h=state.entities.find(o=>o.name==='Hero'),t=state.entities.find(o=>o.name==='Torch');return {hero:{x:h.x,y:h.y,w:h.w,h:h.h,rotation:h.rotation||0,flipX:!!h.flipX,flipY:h.flipY===true,clip:h.spriteAnimation2d.activeClip,frame:h.spriteAnimation2d.editorFrame},torch:[t.x,t.y,t.rotation??0].map(n=>Math.round(n*100)/100)}`);
const settle=page=>page.waitForTimeout(250);
// In Play, sample inside a requestAnimationFrame callback: it runs after the renderer's callback of the same frame
// and receives the same timestamp, so the frame computed here is the frame the renderer drew (and moved the torch to).
const drawnSample=(page,prefix='/js/')=>page.evaluate(async prefix=>{const load=m=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__(prefix+m):import(prefix+m);
 const [{state},{currentSpriteFrame2d}]=await Promise.all([load('core/state.js'),load('core/sprite-sockets-2d.js')]);
 return new Promise(done=>requestAnimationFrame(now=>{const h=state.entities.find(o=>o.name==='Hero'),t=state.entities.find(o=>o.name==='Torch'),at=currentSpriteFrame2d(h,now/1000,state.playing);
  done({at,hero:{x:h.x,y:h.y,w:h.w,h:h.h,rotation:h.rotation||0,flipX:!!h.flipX,flipY:h.flipY===true},torch:[t.x,t.y,t.rotation??0].map(n=>Math.round(n*100)/100)})}))},prefix);
const onDrawnFrame=(q,label)=>{assert.ok(q.at,label+': a frame is drawn');near(q.torch,expected(q.hero,HAND[q.at.clip][q.at.frame]),label+' '+q.at.clip+' frame '+q.at.frame)};
let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))});
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).createProject('Sockets Certification','2d')})()`));
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // ---- 1. Editor: the sheet and the Inspector ---------------------------------------------------------------------
 await inPage(page,`const A=await ${load('core/animated-sprites.js')};const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');['#c04040','#40c040','#4040c0','#c0c040'].forEach((col,i)=>{g.fillStyle=col;g.fillRect(i*64+8,8,48,48)});
  state.entities.splice(0);state.selected=[];state.nextId=1;const cam=state.camera;cam.zoom=1;cam.x=0;cam.y=0;
  const hero={...A.animatedSpriteObject({json:arg,dataUrl:c.toDataURL(),id:state.nextId++}),name:'Hero',x:300,y:200,w:128,h:128};state.entities.push(hero);
  const torch={id:state.nextId++,name:'Torch',type:'object',x:0,y:0,w:16,h:16,color:'#ffe080'};state.entities.push(torch);state.selected=[torch.id];notify()`,SHEET);
 assert.deepEqual(await inPage(page,`return state.entities[0].spriteAnimation2d.sockets`),{hand:HAND},'the imported sheet keeps its sockets');
 await page.waitForTimeout(300);
 // SOCKET.CATALOG.01: an object without a socket shows no socket section; the component comes from Add Component.
 const panel=page.locator('details',{hasText:'Sprite Socket 2D · Attachement animé'}).first();
 assert.equal(await panel.count(),0,'no Sprite Socket section before the component is added');
 await inPage(page,`const [{addObjectComponent},{record}]=await Promise.all([import('/js/core/component-definitions.js'),import('/js/core/history.js')]);const torch=state.entities.find(o=>o.name==='Torch');if(!addObjectComponent(torch,'socket2d','2d'))throw Error('add');record('Ajouter Sprite Socket 2D');notify()`);
 await panel.waitFor();await panel.evaluate(d=>{d.open=true});
 await page.locator('select[aria-label="GameObject animé du socket 2D"]').selectOption({label:'Hero'}).catch(async()=>page.locator('select[aria-label="GameObject animé du socket 2D"]').selectOption('1'));
 await page.locator('select[aria-label="Socket du sprite"]').selectOption('hand');await settle(page);
 let p=await pose(page);near(p.torch,expected(p.hero,HAND.idle[0]),'Editor, idle frame 0');
 checks.push('Editor: Inspector attaches the torch to « hand »; it sits on idle frame 0 '+JSON.stringify(p.torch));
 // ---- 2. Transforms: scale, rotation, flips, all at once ----------------------------------------------------------
 for(const [label,change] of [['scale ×1.5','h.w=192;h.h=192'],['rotation 30°','h.w=128;h.h=128;h.rotation=30'],['flipX','h.rotation=0;h.flipX=true'],['flipY','h.flipX=false;h.flipY=true'],['scale + rotation −50° + flipX + flipY','h.w=96;h.h=160;h.rotation=-50;h.flipX=true;h.flipY=true'],['reset','h.w=128;h.h=128;h.rotation=0;h.flipX=false;h.flipY=false']]){
  await inPage(page,`const h=state.entities.find(o=>o.name==='Hero');${change};notify()`);await settle(page);
  p=await pose(page);near(p.torch,expected(p.hero,HAND.idle[0]),'Editor, '+label);checks.push('Editor '+label+': '+JSON.stringify(p.torch));
 }
 await page.screenshot({path:path.join(output,'editor.png')});
 // ---- 3. The editor frame chosen in SpriteFrames ---------------------------------------------------------------------
 await inPage(page,`state.selected=[state.entities.find(o=>o.name==='Hero').id];notify()`);await page.locator('#spriteFramesTab').click();
 await page.getByRole('button',{name:'Frame 1',exact:true}).click();await settle(page);
 p=await pose(page);assert.equal(p.hero.frame,1);near(p.torch,expected(p.hero,HAND.idle[1]),'Editor, idle frame 1');
 await page.getByRole('button',{name:'Frame 0',exact:true}).click();await settle(page);
 checks.push('SpriteFrames frame 1 → torch on the frame-1 point');
 // ---- 4. Play, clip change, flips in Play, Stop -----------------------------------------------------------------------
 const before=await inPage(page,`return JSON.stringify(state.entities.map(o=>({id:o.id,x:o.x,y:o.y,r:o.rotation||0,clip:o.spriteAnimation2d?.activeClip,s:o.spriteAnimation2d?.sockets,c:o.socket2d})))`);
 await page.locator('#play').click();await until(page,new Function(`return (async()=>(await ${load('core/state.js')}).state.playing)()`));
 const visit=async(clip,n=16)=>{const frames=new Set();for(let i=0;i<n;i++){const q=await drawnSample(page);assert.equal(q.at.clip,clip);onDrawnFrame(q,'Play');frames.add(q.at.frame);await page.waitForTimeout(70)}
  return frames.size};
 assert.equal(await visit('idle'),2,'Play: the torch visits both idle points');
 await inPage(page,`const A=await ${load('core/sprite-animation-2d.js')};A.switchSpriteClip2d(state.entities.find(o=>o.name==='Hero').spriteAnimation2d,'walk');notify()`);await page.waitForTimeout(120);
 assert.equal(await visit('walk'),2,'Play: after the transition, the walk points only');
 await inPage(page,`const h=state.entities.find(o=>o.name==='Hero');h.rotation=25;h.flipX=true;h.w=160;notify()`);await page.waitForTimeout(120);
 assert.equal(await visit('walk'),2,'Play: rotated, flipped and scaled');
 await page.screenshot({path:path.join(output,'play.png')});
 await page.locator('#play').click();await until(page,new Function(`return (async()=>!(await ${load('core/state.js')}).state.playing)()`));await settle(page);
 const after=await inPage(page,`return JSON.stringify(state.entities.map(o=>({id:o.id,x:o.x,y:o.y,r:o.rotation||0,clip:o.spriteAnimation2d?.activeClip,s:o.spriteAnimation2d?.sockets,c:o.socket2d})))`);
 assert.equal(after,before,'Stop gives back positions, clip, sockets and component');
 checks.push('Play: idle 2 points, transition to walk 2 points, rotated + flipped + scaled in Play; Stop restores everything');
 // ---- 5. Prefab ----------------------------------------------------------------------------------------------------
 const prefab=await inPage(page,`const P=await ${load('core/prefab-library.js')};const h=state.entities.find(o=>o.name==='Hero'),t=state.entities.find(o=>o.name==='Torch');t.parentId=h.id;
  const made=P.makePrefabHierarchy(h,state.entities,{mode:'2d'});const out=P.instantiatePrefabHierarchy({...made,id:'cert'},state.nextId,700,200);
  for(const e of out.entities)state.entities.push(e);state.nextId=out.nextId;delete t.parentId;notify();
  const nh=out.entities.find(e=>e.id===out.rootId),nt=out.entities.find(e=>e.id!==out.rootId);return {hero:nh.id,torch:nt.id,target:nt.socket2d?.targetId,socket:nt.socket2d?.socket,sockets:nh.spriteAnimation2d.sockets}`);
 assert.equal(prefab.target,prefab.hero,'the instance torch targets the instance hero');assert.equal(prefab.socket,'hand');assert.deepEqual(prefab.sockets,{hand:HAND});
 await settle(page);
 const inst=await inPage(page,`const h=state.entities.find(o=>o.id===arg.hero),t=state.entities.find(o=>o.id===arg.torch);return {hero:{x:h.x,y:h.y,w:h.w,h:h.h,rotation:h.rotation||0,flipX:!!h.flipX,flipY:h.flipY===true},torch:[t.x,t.y,t.rotation??0].map(n=>Math.round(n*100)/100)}`,prefab);
 near(inst.torch,expected(inst.hero,HAND.idle[0]),'prefab instance');
 await inPage(page,`state.entities.splice(0,state.entities.length,...state.entities.filter(o=>o.id!==arg.hero&&o.id!==arg.torch));notify()`,prefab);
 checks.push('prefab: hero + torch instantiated, the new torch follows the new hero '+JSON.stringify(inst.torch));
 // ---- 6. Save, reload, reopen --------------------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{(await ${load('core/project-hub.js')}).saveProject()})()`));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function(`return (async()=>{const {listProjects,openProject}=await ${load('core/project-hub.js')};openProject(listProjects().find(p=>p.name==='Sockets Certification').id)})()`));
 await page.locator('#hubClose').click().catch(()=>{});
 await until(page,new Function(`return (async()=>{const {state}=await ${load('core/state.js')};return state.entities.some(o=>o.name==='Torch'&&o.socket2d)})()`));await settle(page);
 assert.deepEqual(await inPage(page,`return state.entities.find(o=>o.name==="Hero").spriteAnimation2d.sockets`),{hand:HAND});
 p=await pose(page);near(p.torch,expected(p.hero,HAND.idle[0]),'reopened');
 checks.push('save, reload, reopen: sockets and Sprite Socket 2D are back, the torch is on the point');
 // ---- 7. Web export ------------------------------------------------------------------------------------------------
 const entities=await inPage(page,`return JSON.parse(JSON.stringify(state.entities))`);
 const folder=await exportScene({entities,mode:'2d',id:'sprite-sockets-2d',title:'Sockets Certification',camera:{x:0,y:0,zoom:1}});
 game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 await until(gamePage,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.entities.some(o=>o.socket2d)});
 const seen=new Set();for(let n=0;n<16;n++){const q=await drawnSample(gamePage,'js/');onDrawnFrame(q,'exported game');seen.add(q.at.frame);await gamePage.waitForTimeout(70)}
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.equal(seen.size,2,'the exported game draws both idle frames, the torch on each one');assert.deepEqual(gameErrors,[]);
 checks.push('Web export: the torch follows the idle points ('+[...seen].join(' | ')+')');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();editorServer.closeAllConnections();editorServer.close();
}

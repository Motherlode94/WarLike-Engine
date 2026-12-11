// FP.02 Runtime Ghost Renderer in a real browser (Chromium), 3D and 2D, in the Scene view and in Play:
// a ghost appears where it is placed (pixels measured at its projected point), tinted, translucent, without
// becoming an entity; pose 'rest' stays still while pose 'current' follows the animated source; clearing a group
// gives back the image; Stop removes every ghost and gives back the authored scene.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/ghost-preview');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'ghost-preview-browser',result:'FAIL',checks,errors};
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
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y,o.elevation3d??0,o.rotation??0]))`);
const frames=(page,count=3)=>page.evaluate(c=>new Promise(r=>{let i=0;const f=()=>++i>=c?r():requestAnimationFrame(f);requestAnimationFrame(f)}),count);
/** Screen point (page CSS pixels) of a 3D scene point: centre (scene px) and height (m). */
const screen3d=(page,x,y,height)=>run(page,`const [{view3d},{project3d}]=await Promise.all([L('core/viewport-3d-shared.js'),L('core/viewport-3d-picking.js')]);
 const c=document.querySelector('#canvas3d'),r=c.getBoundingClientRect(),p=project3d([arg.x/64,arg.height,arg.y/64],view3d.lastCamera,c.width,c.height);
 return p&&{x:r.left+p.x*r.width/c.width,y:r.top+p.y*r.height/c.height}`,{x,y,height});
const screen2d=(page,x,y)=>run(page,`const {state}=await L('core/state.js');const c=document.querySelector('#canvas'),r=c.getBoundingClientRect(),cam=state.camera,z=cam.zoom||1;
 return {x:r.left+cam.x+arg.x*z,y:r.top+cam.y+arg.y*z}`,{x,y});
/** Pixels of a square around a page point: mean colour and the raw bytes (to compare two captures). */
async function region(page,p,half=26){
 const png=await page.screenshot({clip:{x:Math.round(p.x-half),y:Math.round(p.y-half),width:half*2,height:half*2}});
 return page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data;let r=0,gg=0,b=0;const n=d.length/4;for(let i=0;i<d.length;i+=4){r+=d[i];gg+=d[i+1];b+=d[i+2]}
  return {r:r/n,g:gg/n,b:b/n,bytes:Array.from(d)}},png.toString('base64'));
}
const difference=(a,b)=>{let s=0;for(let i=0;i<a.bytes.length;i+=4)s+=Math.abs(a.bytes[i]-b.bytes[i])+Math.abs(a.bytes[i+1]-b.bytes[i+1])+Math.abs(a.bytes[i+2]-b.bytes[i+2]);return s/(a.bytes.length/4)};
const show=(page,key,specs)=>run(page,`const {showGhosts}=await L('core/ghost-preview.js');return showGhosts(arg.key,arg.specs)`,{key,specs});
const ghostCount=page=>run(page,`const [{state},{ghostGroups}]=await Promise.all([L('core/state.js'),L('core/ghost-preview.js')]);return {entities:state.entities.length,ghostIds:state.entities.filter(o=>String(o.id).startsWith('ghost:')).length,groups:ghostGroups()}`);

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await context.newPage();page.setDefaultTimeout(120000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+': '+r.url().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();

 // ---- 3D: a cube and an animated skinned character ----------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d},{registerLocalModel},{getModelGeometry}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js'),L('assets/real-models-3d.js'),L('assets/real-models-3d.js')]);
  const res=await fetch('/assets/free/quaternius/universalanimationlibrary2/ual2-standard.glb');if(!res.ok)throw Error('GLB '+res.status);
  const model=registerLocalModel(new File([await res.arrayBuffer()],'ual2-standard.glb',{type:'model/gltf-binary'}));
  createProject('Ghost 3D','3d');state.entities=createCleanStarterScene3d();
  state.entities.push({id:50,name:'Crate',type:'mesh3d',shape:'cube',x:-224,y:-32,elevation3d:0,w:64,h:64,depth3d:64,color:'#e8e8e8',visible:true},
   {id:51,name:'Walker',type:'mesh3d',shape:'glb',model3dId:model.id,x:96,y:-64,elevation3d:0,w:128,h:192,depth3d:128,color:'#ffffff',visible:true,animationAuto:false,animation3dClip:'Zombie_Walk_Fwd_Loop',meshShadows:{enabled:true,castShadows:'off',receiveShadows:true}});
  state.nextId=52;notify();const g=await getModelGeometry(model.id);if(!g.rig?.animations?.length)throw Error('No animation in the GLB');return g.rig.animations.length`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await until(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.enabled&&!!view3d.lastCamera`);
 await page.waitForTimeout(1500);
 const authored3d=await snapshot(page),count3d=(await ghostCount(page)).entities;
 // Scene view: a red ghost of the crate on empty ground.
 const spot={x:-96,y:224},point=await screen3d(page,spot.x,spot.y,.5);assert.ok(point,'ghost spot on screen');
 await frames(page);const empty=await region(page,point,10);
 await show(page,'preview',[{source:50,x:spot.x,y:spot.y,state:'invalid',tintStrength:1}]);await frames(page);
 const ghosted=await region(page,point,10);
 assert.ok(difference(empty,ghosted)>40,'3D Scene: the ghost is drawn at its spot '+difference(empty,ghosted));
 assert.ok(ghosted.r-ghosted.g>empty.r-empty.g+25,'3D Scene: the ghost is tinted red '+JSON.stringify([empty.r,empty.g,ghosted.r,ghosted.g]));
 assert.ok(ghosted.g>8,'3D Scene: translucent, the ground shows through');
 const counted=await ghostCount(page);assert.equal(counted.entities,count3d,'no entity added');assert.equal(counted.ghostIds,0);
 await page.screenshot({path:path.join(output,'ghost-3d-scene.png')});
 await run(page,`const {clearGhosts}=await L('core/ghost-preview.js');clearGhosts('preview')`);await frames(page);
 assert.ok(difference(empty,await region(page,point,10))<8,'3D Scene: clearing the group gives back the image');
 checks.push('3D Scene view: an invalid-state (red, translucent) ghost of a cube is drawn at its projected spot, adds no entity, and clearing it gives back the image (Δ '+difference(empty,ghosted).toFixed(1)+')');

 // Play: ghosts of the walking character, rest pose (still) and current pose (follows the stride).
 await startPlay(page);await page.waitForTimeout(1500);
 const restSpot={x:-288,y:288},curSpot={x:224,y:288};
 await show(page,'poses',[{source:51,x:restSpot.x,y:restSpot.y,pose:'rest',opacity:.85},{source:51,x:curSpot.x,y:curSpot.y,pose:'current',opacity:.85}]);
 await frames(page,4);
 const restPoint=await screen3d(page,restSpot.x,restSpot.y,1.2),curPoint=await screen3d(page,curSpot.x,curSpot.y,1.2);
 // The first image after a ghost appears settles once (lighting of the new object); measure after it.
 await page.waitForTimeout(300);await frames(page);
 // The image settles once after ghosts appear (lighting of new objects): wait until two captures match.
 const settleStart=Date.now();for(let prev=await region(page,restPoint,40);Date.now()-settleStart<3000;){await page.waitForTimeout(150);await frames(page);const next=await region(page,restPoint,40);if(difference(prev,next)<.5)break;prev=next}
 const settled=Date.now()-settleStart;
 const r1=await region(page,restPoint,40),c1=await region(page,curPoint,40);await page.waitForTimeout(350);await frames(page);
 const r2=await region(page,restPoint,40),c2=await region(page,curPoint,40);
 await page.screenshot({path:path.join(output,'ghost-3d-play.png')});
 await run(page,`const {clearGhosts}=await L('core/ghost-preview.js');clearGhosts('poses')`);await frames(page);
 // Noise of these regions without ghosts (lighting, shadows of the walking source), same interval.
 const b1=await region(page,restPoint,40),bc1=await region(page,curPoint,40);await page.waitForTimeout(350);await frames(page);
 const b2=await region(page,restPoint,40),bare=await region(page,curPoint,40),noise=Math.max(difference(b1,b2),difference(bc1,bare));
 const still=difference(r1,r2),moving=difference(c1,c2);
 assert.ok(still<=noise+1.5,'3D Play: a rest-pose ghost stays still '+JSON.stringify({still,noise}));
 assert.ok(moving>still+1&&moving>noise+1,'3D Play: a current-pose ghost follows the animation '+JSON.stringify({moving,still,noise}));assert.ok(difference(bare,c2)>10,'3D Play: the ghost was really drawn there '+difference(bare,c2));
 // Default look: a light-blue tint, so a ghost never passes for the real object.
 {const spot2={x:-96,y:224},p2=await screen3d(page,spot2.x,spot2.y,.5),bare2=await region(page,p2,10);
  await show(page,'look',[{source:50,x:spot2.x,y:spot2.y}]);await frames(page,4);const blue=await region(page,p2,10);
  assert.ok(blue.b-blue.r>bare2.b-bare2.r+12,'3D: default ghost tint is light blue '+JSON.stringify([bare2.r,bare2.b,blue.r,blue.b]));
  await run(page,`const {clearGhosts}=await L('core/ghost-preview.js');clearGhosts('look')`)}
 // A still image of an animated clip is not the bind (T) pose; a ghost's own facing changes its silhouette.
 const stillGhost=async spec=>{await show(page,'pose',[{source:51,x:curSpot.x,y:curSpot.y,opacity:.9,tint:null,...spec}]);await page.waitForTimeout(300);await frames(page,3);return region(page,curPoint,40)};
 const bind=await stillGhost({pose:'bind'}),walk=await stillGhost({pose:'clip',clip:'Zombie_Walk_Fwd_Loop',time:.3}),walk2=await stillGhost({pose:'clip',clip:'Zombie_Walk_Fwd_Loop',time:.3});
 const turned=await stillGhost({pose:'bind',rotation:90});
 assert.ok(difference(walk,walk2)<1,'3D: a clip image is still '+difference(walk,walk2));
 assert.ok(difference(bind,walk)>3,'3D: the clip image is not the T-pose '+difference(bind,walk));
 assert.ok(difference(bind,turned)>3,'3D: the ghost turns on its own facing '+difference(bind,turned));
 // Shadows: off by default, on when asked (the ground around the ghost darkens).
 const shadowSpot={x:-160,y:96},sp=await screen3d(page,shadowSpot.x,shadowSpot.y,0);
 const ground=async casts=>{await show(page,'pose',[{source:51,x:shadowSpot.x,y:shadowSpot.y,pose:'bind',opacity:.6,castShadows:casts}]);await page.waitForTimeout(300);await frames(page,3);await page.screenshot({path:path.join(output,'shadow-'+casts+'.png')});return region(page,sp,70)};
 const noShadow=await ground(false),withShadow=await ground(true);
 const dark=q=>q.r+q.g+q.b;
 assert.ok(dark(withShadow)<dark(noShadow)-3,'3D: castShadows:true casts a shadow, off by default '+JSON.stringify([dark(noShadow),dark(withShadow)]));
 await run(page,`const {clearGhosts}=await L('core/ghost-preview.js');clearGhosts('pose')`);
 checks.push('3D look: default light-blue tint; a still clip image differs from the T-pose (Δ '+difference(bind,walk).toFixed(2)+') and stays still; own facing (Δ '+difference(bind,turned).toFixed(2)+'); shadows off by default, on with castShadows');
 await show(page,'left',[{source:50,x:0,y:300}]);
 await stopPlay(page);
 assert.deepEqual((await ghostCount(page)).groups,[],'Stop removes every ghost');
 assert.equal(await snapshot(page),authored3d,'Stop gives back the authored 3D scene');
 checks.push('3D Play: on an animated skinned GLB, a rest-pose ghost stays still (Δ '+still.toFixed(2)+', background noise '+noise.toFixed(2)+') while a current-pose ghost follows the stride (Δ '+moving.toFixed(2)+'); Stop clears all ghosts and restores the scene');

 // ---- 2D ------------------------------------------------------------------------------------------------------------
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);
  createProject('Ghost 2D','2d');
  state.entities.splice(0,state.entities.length,{id:60,name:'Token',type:'object',x:100,y:100,w:48,h:48,color:'#f0f0f0'});
  state.nextId=61;Object.assign(state.camera,{x:0,y:0,zoom:1});notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 await page.waitForTimeout(600);
 const authored2d=await snapshot(page),count2d=(await ghostCount(page)).entities;
 for(const playing of [false,true]){
  if(playing)await startPlay(page);
  const at={x:420,y:300},p=await screen2d(page,at.x,at.y);
  await frames(page);const before=await region(page,p,18);
  await show(page,'k',[{source:60,x:at.x,y:at.y,tint:'#ff0000',tintStrength:1,opacity:.8}]);await frames(page);
  const after=await region(page,p,18);
  assert.ok(difference(before,after)>40,'2D '+(playing?'Play':'Scene')+': ghost drawn at its spot '+difference(before,after));
  assert.ok(after.r-after.g>before.r-before.g+40,'2D '+(playing?'Play':'Scene')+': ghost tinted red '+JSON.stringify([before.r,before.g,after.r,after.g]));
  assert.equal((await ghostCount(page)).entities,count2d,'2D: no entity added');
  await page.screenshot({path:path.join(output,'ghost-2d-'+(playing?'play':'scene')+'.png')});
  if(playing){await stopPlay(page);assert.deepEqual((await ghostCount(page)).groups,[],'2D: Stop removes every ghost')}
  else{await run(page,`const {clearGhosts}=await L('core/ghost-preview.js');clearGhosts('k')`);await frames(page);assert.ok(difference(before,await region(page,p,18))<8,'2D: clearing gives back the image')}
 }
 assert.equal(await snapshot(page),authored2d,'Stop gives back the authored 2D scene');
 checks.push('2D Scene and Play: a red-tinted, translucent sprite ghost is drawn at its pivot point, adds no entity; clearing / Stop removes it');

 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1500);process.exitCode=1}
finally{await browser?.close();server.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}

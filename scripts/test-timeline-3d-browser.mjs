// Real-browser check of the camera track of a Playable Director in 3D — shots, the blend into a shot,
// the shake track — in the editor's Play and in an exported game. The camera really used to draw each
// image (view3d.lastCamera) is sampled while the Timeline plays, with the Director's own clock.
// A second scene keeps the default game camera (no Scene Camera drives the view; the shot cameras have their
// Camera component off): a blended shot must glide from that view, and the shake must reach it.
// Usage: node scripts/test-timeline-3d-browser.mjs [editor] [export] [calm] [default-editor] [default-export]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server};
const server=await serve(root),servers=[server];
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[];let browser;
const watch=(page,name)=>{page.on('pageerror',error=>errors.push(name+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(name+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000)};
// The Timeline: shot A from 0.5 s (a cut: A has no transition of its own), shot B from 3 s reached by a
// 1 s blend, a shake of 0.3 m between 6 s and 7 s, the game camera again after 8 s (its own 0.5 s transition).
const A={eye:[0,4,10],fov:60},B={eye:[10,8,10],fov:40},SHAKE=.3;
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// Every image's camera, with the Director's time, until the Timeline is over and the view has settled.
const record=page=>page.evaluate(()=>new Promise(resolve=>{(async()=>{
 const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),{directorState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/unity-standard-components.js'):import('/js/core/unity-standard-components.js')),{cinematic}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/cinematics.js'):import('/js/core/cinematics.js')),{activeSceneCamera}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-camera-3d.js'):import('/js/core/scene-camera-3d.js'));
 const samples=[];let after=0,last=null;
 const tick=()=>{const director=state.entities.find(o=>o.playableDirector),s=director&&directorState(director),cam=view3d.lastCamera;
  if(s&&cam?.eye&&cam!==last){last=cam;samples.push({t:s.time,eye:[...cam.eye],fov:cam.fieldOfView,active:activeSceneCamera(state.entities)?.name||'',shake:cinematic.shake})}
  if(s&&!s.playing&&s.time>0&&++after>90){resolve(samples);return}
  if(samples.length>20000){resolve(samples);return}
  requestAnimationFrame(tick)};
 tick()})()}));
function judge(samples,what,{calm=false}={}){
 const checks=[],during=(from,to)=>samples.filter(s=>s.t>from&&s.t<to),near=(s,pose,tolerance=.011)=>gap(s.eye,pose.eye)<=tolerance&&Math.abs(s.fov-pose.fov)<=.05;
 assert.ok(samples.length>40,what+': the Timeline was sampled: '+samples.length);
 const game=samples.at(-1),before=during(0,.45);
 assert.ok(gap(game.eye,A.eye)>1&&gap(game.eye,B.eye)>1,what+': the game camera is neither shot');assert.equal(game.active,'Caméra de jeu');
 for(const s of before)assert.ok(near(s,{eye:game.eye,fov:game.fov}),what+': before the first shot the game camera draws the image: '+JSON.stringify(s));
 // Shot A: a cut. From its first image the view is A's, exactly.
 const a=during(.55,2.95);assert.ok(a.length>5,what+': shot A sampled');
 for(const s of a){assert.equal(s.active,'Plan A');assert.ok(near(s,A),what+': during shot A the image is drawn from A, with its field of view: '+JSON.stringify(s))}
 checks.push('shot A: a cut, the view is A’s with its field of view');
 // The blend into B: the view travels from A to B, never backwards, field of view included, then is B's exactly.
 const blend=during(3.02,4.6).filter(s=>!near(s,B)),b=during(4.7,5.9);assert.ok(blend.length>=2,what+': images were drawn during the blend: '+blend.length);
 let travelled=-1;for(const s of blend){const along=gap(s.eye,A.eye);assert.equal(s.active,'Plan B');assert.ok(along>=travelled-1e-6,what+': the blend never goes back: '+along+' after '+travelled);travelled=along;
  assert.ok(gap(s.eye,A.eye)+gap(s.eye,B.eye)<gap(A.eye,B.eye)+.02,what+': the eye stays on the way from A to B');assert.ok(s.fov<=A.fov+.01&&s.fov>=B.fov-.01,what+': the field of view goes from 60 to 40: '+s.fov)}
 assert.ok(blend.some(s=>gap(s.eye,A.eye)>1&&gap(s.eye,B.eye)>1),what+': an image was drawn well between the two cameras');
 assert.ok(b.length>3,what+': shot B sampled');for(const s of b)assert.ok(near(s,B),what+': after the blend the view is B’s: '+JSON.stringify(s));
 checks.push('blend into shot B: the eye and the field of view travel from A to B without going back, then the view is B’s');
 // The shake track.
 const shaking=during(6.2,6.8),after=during(7.25,7.9);assert.ok(shaking.length>3,what+': the shake was sampled');
 for(const s of shaking)assert.ok(Math.abs(s.shake-SHAKE)<1e-6,what+': the track gives its amplitude: '+s.shake);
 if(calm){for(const s of shaking)assert.ok(near(s,B),what+': with « reduce motion » the camera does not shake: '+JSON.stringify(s.eye));checks.push('« reduce motion » asked by the player: the shake is not applied')}
 else{
  const moves=shaking.map(s=>gap(s.eye,B.eye));assert.ok(Math.max(...moves)>.03,what+': the camera shakes: '+Math.max(...moves));assert.ok(Math.max(...moves)<=SHAKE*Math.SQRT2+1e-6,what+': never further than its amplitude on each axis: '+Math.max(...moves));
  assert.ok(new Set(moves.map(m=>m.toFixed(3))).size>2,what+': it moves from image to image');for(const s of shaking)assert.ok(Math.abs(s.fov-B.fov)<=.05,what+': the lens is untouched');
  checks.push('shake: the eye wobbles within the amplitude, the lens is untouched');
 }
 assert.ok(after.length>2);for(const s of after)assert.ok(near(s,B),what+': the shake is over, the view is B’s again: '+JSON.stringify(s.eye));
 // Back to the game camera.
 const back=samples.filter(s=>s.t>8.02&&!near(s,B)&&!near(s,{eye:game.eye,fov:game.fov}));assert.ok(back.length>=1,what+': the return to the game camera is a blend (its own transition): '+back.length);
 for(const s of back)assert.equal(s.active,'Caméra de jeu');
 const settled=samples.slice(-30);for(const s of settled)assert.ok(near(s,{eye:game.eye,fov:game.fov}),what+': the game camera again once the Timeline is over');
 checks.push('after the last shot: a blend back to the game camera, which then draws the image');
 return checks;
}
// The default-camera scene: shot A from 1 s to 3 s with a 1 s blend, a shake between 4 s and 5 s while no shot plays.
function judgeDefault(samples,what){
 const checks=[],during=(from,to)=>samples.filter(s=>s.t>from&&s.t<to),game=samples.at(-1),at=(s,eye,tolerance=.011)=>gap(s.eye,eye)<=tolerance;
 assert.ok(samples.length>40,what+': the Timeline was sampled: '+samples.length);assert.equal(game.active,'',what+': no Scene Camera drives the view of the game');
 assert.ok(gap(game.eye,A.eye)>2,what+': the default camera is not the shot');
 for(const s of during(0,.95))assert.ok(at(s,game.eye),what+': before the shot, the default camera: '+JSON.stringify(s.eye));
 // The blend: from the default camera to A, without a jump at its start and without going back.
 const blend=during(1.02,2.6).filter(s=>!at(s,A.eye));assert.ok(blend.length>=2,what+': images were drawn during the blend: '+blend.length);
 assert.ok(gap(blend[0].eye,game.eye)<gap(game.eye,A.eye)*.5,what+': the shot does not start with a cut: its first image is still near the game view ('+gap(blend[0].eye,game.eye).toFixed(2)+' of '+gap(game.eye,A.eye).toFixed(2)+')');
 let left=Infinity;for(const s of blend){assert.equal(s.active,'Plan A');const d=gap(s.eye,A.eye);assert.ok(d<=left+1e-6,what+': the blend never goes back');left=d;assert.ok(gap(s.eye,game.eye)+d<gap(game.eye,A.eye)+.02,what+': the eye stays on the way')}
 const a=during(2.65,2.95);assert.ok(a.length>1);for(const s of a)assert.ok(at(s,A.eye)&&Math.abs(s.fov-A.fov)<.05,what+': then the view is A’s: '+JSON.stringify(s.eye));
 checks.push('default camera → shot with « ~1 »: a glide from the game view, then the view is A’s');
 // After the shot: the default camera again, at once (it has no transition of its own).
 const back=during(3.05,3.9);assert.ok(back.length>3);for(const s of back){assert.equal(s.active,'');assert.ok(at(s,game.eye),what+': the default camera again after the shot: '+JSON.stringify(s.eye))}
 checks.push('after the shot: the default camera again, by a cut');
 // The shake reaches the default camera.
 const shaking=during(4.2,4.8),moves=shaking.map(s=>gap(s.eye,game.eye));assert.ok(shaking.length>3);for(const s of shaking)assert.equal(s.active,'');
 assert.ok(Math.max(...moves)>.03,what+': the default camera shakes: '+Math.max(...moves));assert.ok(Math.max(...moves)<=SHAKE*Math.SQRT2+1e-6,what+': within the amplitude: '+Math.max(...moves));assert.ok(new Set(moves.map(m=>m.toFixed(3))).size>2);
 for(const s of during(5.25,6))assert.ok(at(s,game.eye),what+': still again once the shake is over');
 checks.push('shake while no shot plays: the default camera wobbles within the amplitude, then is still');
 return checks;
}
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 // ---- The scene, made in the editor.
 const context=await browser.newContext({viewport:{width:1100,height:700}}),page=await context.newPage();watch(page,'editor');
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Timeline 3D','3d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const scene=await page.evaluate(async()=>{
  const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js')),{defaultPlayableDirector}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/unity-standard-components.js'):import('/js/core/unity-standard-components.js')),{defaultSceneCamera}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-camera-3d.js'):import('/js/core/scene-camera-3d.js')),{inspectDirectorTracks}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/director-tracks.js'):import('/js/core/director-tracks.js'));
  replaceEntities([],'test');state.nextId=1;state.selected=[];createSceneItem('plane');createSceneItem('character');createSceneItem('main-camera');
  // The game camera wins whenever no shot plays; it has its own half-second transition.
  const game=state.entities.at(-1);game.name='Caméra de jeu';Object.assign(game.sceneCamera3d,{priority:10,transitionDuration:.5});
  const shot=(name,x,y,elevation,fov)=>{const o={id:state.nextId++,name,type:'object',x,y,w:24,h:24,depth3d:24,elevation3d:elevation,rotation:180,rotationX3d:20,visible:false,collision3d:false,sceneCamera3d:{...defaultSceneCamera(),mode:'fixed',priority:-10,fieldOfView:fov}};state.entities.push(o);return o};
  const a=shot('Plan A',0,640,4,60),b=shot('Plan B',640,640,8,40);
  const playableDirector={...defaultPlayableDirector(),duration:9.5,cameras:'0.5-3:'+a.id+';3-8:'+b.id+'~1',shake:'6-7:0.3'};
  state.entities.push({id:state.nextId++,name:'Réalisateur',type:'object',x:0,y:0,w:16,h:16,depth3d:16,elevation3d:0,visible:false,collision3d:false,playableDirector});notify();
  return {entities:JSON.parse(JSON.stringify(state.entities)),camera:{...state.camera},issues:inspectDirectorTracks(playableDirector)};
 });
 assert.deepEqual(scene.issues,[],'the tracks are well formed');
 await waitForBrowserCondition(page,async()=>!!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'))).view3d.gl,null,{timeout:60000});await page.waitForTimeout(2500);
 // The same scene without its game camera: the shot cameras are off outside their shots, so the default camera draws the game.
 const plain=structuredClone(scene.entities).filter(o=>o.name!=='Caméra de jeu');for(const o of plain){if(o.name.startsWith('Plan '))o.sceneCamera3d.enabled=false;if(o.playableDirector)Object.assign(o.playableDirector,{duration:6.5,cameras:'1-3:'+plain.find(c=>c.name==='Plan A').id+'~1',shake:'4-5:0.3'})}
 if(part('editor')){
  const before=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await page.locator('#play').click();const samples=await record(page);if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'timeline3d-editor.png')});
  const checks=judge(samples,'editor');
  await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(250);if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});
  await waitForBrowserCondition(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,null,{timeout:20000});await page.waitForTimeout(500);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),before,'editor: Stop restores the scene (no shot mark left on a camera)');checks.push('Stop restores the scene');
  report.editor=checks;console.log('editor ·',checks.length,'checks ·',samples.length,'images');
 }
 if(part('default-editor')){
  await page.evaluate(async entities=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js'));replaceEntities(entities,'test');state.selected=[];notify()},plain);await page.waitForTimeout(1500);
  const before=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await page.locator('#play').click();const samples=await record(page),checks=judgeDefault(samples,'default camera, editor');
  await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(250);if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});
  await waitForBrowserCondition(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing,null,{timeout:20000});await page.waitForTimeout(500);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),before,'default camera, editor: Stop restores the scene');
  // Back in the editor nothing shakes and nothing blends: the editor's own camera draws the Scene.
  const still=await page.evaluate(()=>new Promise(resolve=>{(async()=>{const {view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));const eyes=[];const tick=()=>{if(view3d.lastCamera?.eye)eyes.push(view3d.lastCamera.eye.join(','));if(eyes.length<20)requestAnimationFrame(tick);else resolve(new Set(eyes).size)};tick()})()}));
  assert.equal(still,1,'default camera, editor: after Stop the editor view is still');checks.push('Stop restores the scene; the editor view is still');
  report['default-editor']=checks;console.log('default camera, editor ·',checks.length,'checks ·',samples.length,'images');
 }
 await context.close();
 if(part('export')||part('calm')){
  const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const built=await exportGamePackage({entities:scene.entities,camera:scene.camera,mode:'3d',project:{...freshGameProject(),id:'timeline-3d',title:'Timeline 3D'}},{fetcher});
  const output=await mkdtemp(path.join(tmpdir(),'timeline3d-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip);let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
  const game=await serve(output);servers.push(game);const origin='http://127.0.0.1:'+game.address().port;
  for(const [name,calm] of [['export',false],['calm',true]])if(part(name)){
   // « calm »: the player's system asks for reduced motion.
   const player=await browser.newContext({viewport:{width:1100,height:700},...(calm?{reducedMotion:'reduce'}:{})}),tab=await player.newPage(),external=[];watch(tab,name);
   await player.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
   await tab.goto(origin,{waitUntil:'domcontentloaded'});await tab.getByRole('button',{name:'Jouer',exact:true}).click();
   const samples=await record(tab),checks=judge(samples,name,{calm});assert.deepEqual(external,[],name+': nothing fetched outside the game folder');
   report[name]=checks;console.log(name+' ·',checks.length,'checks ·',samples.length,'images');await player.close();
  }
 }
 if(part('default-export')){
  const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const built=await exportGamePackage({entities:plain,camera:scene.camera,mode:'3d',project:{...freshGameProject(),id:'timeline-3d-default',title:'Timeline 3D · caméra par défaut'}},{fetcher});
  const output=await mkdtemp(path.join(tmpdir(),'timeline3d-default-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip);let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
  const game=await serve(output);servers.push(game);const origin='http://127.0.0.1:'+game.address().port,player=await browser.newContext({viewport:{width:1100,height:700}}),tab=await player.newPage();watch(tab,'default-export');
  await tab.goto(origin,{waitUntil:'domcontentloaded'});await tab.getByRole('button',{name:'Jouer',exact:true}).click();
  const samples=await record(tab),checks=judgeDefault(samples,'default camera, export');report['default-export']=checks;console.log('default camera, export ·',checks.length,'checks ·',samples.length,'images');await player.close();
 }
 assert.deepEqual(errors,[],'no page error');
 console.log(JSON.stringify(report,null,1));
}finally{await browser?.close();for(const s of servers){s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}}

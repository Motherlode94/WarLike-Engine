// Rapier 2D in a real browser.
//  1. Editor: a new 2D project uses Rapier 2D. In Play, a tilted crate lands on a corner and turns
//     flat, a ball rolls down a rotated ramp, a Hinge Joint 2D motor turns a wheel, a body jumps up
//     through a one-way platform and lands on it, and WarScript gets OnCollisionEnter2D. Stop restores
//     the authored scene.
//  2. Compatibility: a project saved before Rapier 2D (no physics2d setting) reopens on the built-in
//     solver: the same tilted crate falls without turning.
//  3. Exported game: the scene plays on Rapier 2D from the exported files (vendor/rapier2d).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
import {createUnityPhysics2dComponent as make} from '../js/core/unity-physics-2d.js';
import {defaultRigidbody2d} from '../js/core/physics-2d.js';
import {defaultHingeJoint2d,defaultPlatformEffector2d} from '../js/core/physics-2d-unity.js';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/rapier-2d');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'rapier-2d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const o=(id,name,props={})=>({id,name,type:'object',x:0,y:0,w:32,h:32,rotation:0,color:'#8d99a6',...props});
const body=(extra={})=>({...defaultRigidbody2d(),restitution:0,freezeRotation:false,...extra});
const watcher=`public string landed = "";
OnCollisionEnter2D() { if (landed == "") { landed = collision.otherName; } }`;
const scene=()=>[
 o(1,'Sol',{x:-400,y:240,w:1000,h:32,color:'#55606b',boxCollider2d:make('boxCollider2d')}),
 o(2,'Caisse',{x:-300,y:0,rotation:30,color:'#e5ab68',rigidbody2d:body(),boxCollider2d:make('boxCollider2d'),warScripts:[{scriptId:'watch',name:'Watch.wls',source:watcher}]}),
 o(3,'Rampe',{x:-160,y:120,w:240,h:16,rotation:20,color:'#6c7a89',boxCollider2d:make('boxCollider2d')}),
 o(4,'Balle',{x:-140,y:40,w:24,h:24,color:'#f2c14e',rigidbody2d:body(),circleCollider2d:make('circleCollider2d')}),
 o(5,'Roue',{x:200,y:60,w:96,h:16,color:'#d1495b',rigidbody2d:body({gravityScale:0}),boxCollider2d:make('boxCollider2d'),hingeJoint2d:{...defaultHingeJoint2d(),useMotor:true,motorSpeed:180,maxMotorTorque:100000}}),
 o(6,'Plateforme',{x:340,y:140,w:160,h:16,color:'#7ed3a1',boxCollider2d:make('boxCollider2d'),platformEffector2d:defaultPlatformEffector2d()}),
 o(7,'Sauteur',{x:404,y:200,color:'#4c9be8',rigidbody2d:body({vy:-650,freezeRotation:true}),boxCollider2d:make('boxCollider2d')})
];
const state=`(async()=>{const {state}=await ${load('state.js')};const e=id=>state.entities.find(o=>o.id===id);return {playing:state.playing,crate:{y:e(2).y,rotation:e(2).rotation,landed:e(2).warScripts?.[0]?.runtime?.fields?.landed},ball:{x:e(4).x,rotation:e(4).rotation},wheel:{rotation:e(5).rotation,x:e(5).x},jumper:{y:e(7).y,vy:e(7).rigidbody2d.vy}}})()`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // ---- 1. New project: Rapier 2D ------------------------------------------------------------------
 const projectId=await page.evaluate(new Function('entities',`return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  const id=createProject('Rapier 2D','2d');state.entities.push(...entities);state.nextId=20;state.camera.x=560;state.camera.y=120;state.camera.zoom=1;notify();
  if(gameProject.physics2d!=='rapier')throw Error('new project physics2d: '+gameProject.physics2d);
  if(!saveProject())throw Error('save');return id;
 })()`),scene());
 checks.push('new 2D project: physics2d = rapier');
 await page.locator('#hubClose').click().catch(()=>{});
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const played=await until(page,new Function(`return (async()=>{const s=await ${state};return s.crate.landed&&Math.abs(s.wheel.rotation)>200&&Math.abs(s.jumper.vy)<1&&s.jumper.y<150?s:null})()`),null,{timeout:20000}).catch(async error=>{console.log('STATE',JSON.stringify(await page.evaluate(new Function('return '+state))));throw error});
 await page.waitForTimeout(600);
 const settled=await page.evaluate(new Function('return '+state));
 await page.screenshot({path:path.join(output,'editor-play.png')});
 assert.ok(Math.abs(settled.crate.y+32-240)<1,'crate on the floor: '+settled.crate.y);
 assert.ok(Math.abs(((settled.crate.rotation%90)+90)%90)<1||Math.abs(((settled.crate.rotation%90)+90)%90-90)<1,'crate turned flat: '+settled.crate.rotation);
 assert.equal(settled.crate.landed,'Sol');
 checks.push('tilted crate (30°) landed on a corner and turned flat ('+settled.crate.rotation.toFixed(1)+'°); OnCollisionEnter2D("Sol")');
 assert.ok(settled.ball.x>-100&&Math.abs(settled.ball.rotation)>90,'ball rolled: '+JSON.stringify(settled.ball));
 checks.push('ball rolled down the 20° ramp, turning '+Math.round(Math.abs(settled.ball.rotation))+'°');
 assert.ok(settled.wheel.rotation<-200&&Math.abs(settled.wheel.x-200)<1,'wheel turned on its pin: '+JSON.stringify(settled.wheel));
 checks.push('Hinge Joint 2D motor: the plank turned '+Math.round(-settled.wheel.rotation)+'° counter-clockwise on its pin');
 assert.ok(Math.abs(settled.jumper.y+32-140)<1,'jumper on the one-way platform: '+settled.jumper.y);
 checks.push('Platform Effector 2D: jumped up through the platform and landed on it');
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 for(const id of [2,4,5,7]){const a=authored.find(e=>e.id===id),b=stopped.find(e=>e.id===id);assert.deepEqual([b.x,b.y,b.rotation],[a.x,a.y,a.rotation],'Stop restores #'+id)}
 checks.push('Stop restores positions and rotations');
 // ---- 2. A project saved before Rapier 2D keeps the built-in solver ----------------------------------
 // The page autosaves the open project when it unloads: reload first, then turn the stored save into an
 // older one (no physics2d setting), then open it.
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('id',`return (async()=>{
  const {durableStorage}=await ${load('durable-storage.js')};
  const key='warlike.hub.project.'+id,data=JSON.parse(durableStorage.getItem(key));
  for(const slot of Object.values(data.workspaces||{}))if(slot?.game)delete slot.game.physics2d;
  durableStorage.setItem(key,JSON.stringify(data));
 })()`),projectId);
 const engine=await page.evaluate(new Function('id',`return (async()=>{const [{openProject},{gameProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('game-project.js')},${load('state.js')}]);if(!openProject(id))throw Error('reopen');state.camera.x=560;state.camera.y=120;notify();return {physics2d:gameProject.physics2d,count:state.entities.length}})()`),projectId);
 assert.equal(engine.physics2d,'builtin','older save → built-in solver');assert.equal(engine.count,7);
 await page.locator('#hubClose').click().catch(()=>{});
 await page.locator('#play').click();
 if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const legacy=await until(page,new Function(`return (async()=>{const s=await ${state};return s.crate.landed?s:null})()`),null,{timeout:20000});
 assert.equal(legacy.crate.rotation,30,'built-in solver: the crate keeps its authored rotation');
 checks.push('project saved without physics2d reopens on the built-in solver (crate keeps 30°, no rotation)');
 await page.locator('#play').click();
 await context.close();
 // ---- 3. Exported game ---------------------------------------------------------------------------
 const folder=await exportScene({entities:scene(),mode:'2d',id:'rapier-2d',title:'Rapier 2D',camera:{x:560,y:120,zoom:1},project:{physics2d:'rapier'}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  const result=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const e=id=>state.entities.find(o=>o.id===id);return e(2).warScripts?.[0]?.runtime?.fields?.landed&&Math.abs(e(5).rotation)>200?{rotation:e(2).rotation,y:e(2).y,wheel:e(5).rotation}:null},null,{timeout:20000}).catch(async error=>{console.log('GAME',JSON.stringify(await game.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),{gameProject}=await globalThis.__WARLIKE_IMPORT__('js/core/game-project.js'),r=await globalThis.__WARLIKE_IMPORT__('js/core/rapier-physics-2d.js');const e=id=>state.entities.find(o=>o.id===id);return {physics2d:gameProject.physics2d,status:r.rapier2dStatus(),active:!!r.activeRapierScene2d(),crate:[e(2).y,e(2).rotation,e(2).warScripts?.[0]?.runtime],wheel:e(5).rotation}})));throw error});
  await game.waitForTimeout(500);await game.screenshot({path:path.join(output,'game-play.png')});
  assert.ok(Math.abs(result.wheel)>200&&result.rotation!==30,'exported game on Rapier 2D: '+JSON.stringify(result));
  checks.push('exported game: Rapier 2D loaded from the exported files, bodies rotate, hinge motor turns');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}

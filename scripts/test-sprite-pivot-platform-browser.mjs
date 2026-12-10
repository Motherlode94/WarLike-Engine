// SP.02 / SP.03 / PHY.02 in a real browser.
//  1. 2D editor: the Inspector's « Bottom Center » pivot keeps the sprite in place; the Rotate tool turns
//     the sprite about its pivot and its child rigidly with it; clicks pick the drawn (turned) sprite.
//  2. 2D editor: the Pivot / Center toggle (Z): in Center the gizmo sits in the middle of the selection and
//     the Rotate tool turns the objects around it.
//  3. 2D Play (built-in solver, then Rapier 2D): a Kinematic platform moved by a WarScript carries the
//     Dynamic crate resting on it.
//  4. 3D Play (Rapier): a kinematic platform moved by a script carries a Character Controller.
//  5. Exported 2D game: the same transport runs.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/sprite-pivot-platform');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'sprite-pivot-platform-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{const [{state,notify},{record},pivot,view]=await Promise.all([${load('state.js')},${load('history.js')},${load('sprite-pivot-2d.js')},${load('view-options.js')}]);${body}})()`),arg);
const close=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} ≠ ${b}`);

const MOVER=`using UnityEngine;
public class Mover : MonoBehaviour
{
    public float speed = 2f;
    void Update() { transform.position += Vector3.right * speed * Time.deltaTime; }
}`;
const platform2d=()=>[
 {id:70,name:'Platform',type:'object',x:0,y:200,w:320,h:20,color:'#4466aa',rigidbody2d:{enabled:true,bodyType:'kinematic',gravity:980,gravityScale:1,vx:0,vy:0},boxCollider2d:{enabled:true,sizeX:0,sizeY:0},warScripts:[{scriptId:'mover',name:'Mover.wls',enabled:true,unityAxes:true,values:{}}]},
 {id:71,name:'Crate',type:'object',x:40,y:168,w:32,h:32,color:'#aa7733',rigidbody2d:{enabled:true,bodyType:'dynamic',gravity:980,gravityScale:1,vx:0,vy:0,friction:.8},boxCollider2d:{enabled:true,sizeX:0,sizeY:0}}];
const pose=(page,ids)=>run(page,`return Object.fromEntries(arg.map(id=>{const o=state.entities.find(e=>e.id===id);return [id,o&&{x:o.x,y:o.y,w:o.w,h:o.h,elevation3d:o.elevation3d}]}))`,ids);
async function playFor(page,ms){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,new Function(`return (async()=>(await ${load('state.js')}).state.playing||null)()`));
}
async function stop(page){await page.locator('#play').click();await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing||null)()`))}

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 // ---- 1. Pivot in the 2D editor ---------------------------------------------------------------------------
 await page.evaluate(new Function(`return (async()=>{const [{createProject,saveProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);
  createProject('Pivot 2D','2d');state.entities.push(
   {id:60,name:'Bar',type:'object',x:100,y:100,w:160,h:40,color:'#dd2222',spriteRenderer2d:{enabled:true}},
   {id:61,name:'Child',type:'object',parentId:60,x:300,y:100,w:40,h:40,color:'#22aa44',spriteRenderer2d:{enabled:true}});
  state.nextId=90;state.selected=[];notify();saveProject();return true})()`));
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(400);
 const origin=await run(page,`state.camera={x:300,y:250,zoom:1};notify();const r=document.getElementById('canvas').getBoundingClientRect();return {x:r.x,y:r.y}`);
 const at=p=>({x:origin.x+300+p.x,y:origin.y+250+p.y});
 const click=async p=>{const s=at(p);await page.mouse.click(s.x,s.y);await page.waitForTimeout(150)};
 await page.locator('[data-tool="move"]').click();
 await click({x:180,y:120});
 assert.deepEqual(await run(page,'return state.selected'),[60],'click selects the bar');
 const pivotSelect=page.locator('select').filter({has:page.locator('option[value="bottom"]')}).first();
 await pivotSelect.evaluate(e=>{for(let d=e.closest('details');d;d=d.parentElement?.closest('details'))d.open=true});await pivotSelect.scrollIntoViewIfNeeded();await pivotSelect.selectOption('bottom');await page.waitForTimeout(200);
 const afterPivot=await run(page,`const o=state.entities.find(e=>e.id===60);return {x:o.x,y:o.y,px:o.spriteRenderer2d.pivotX,py:o.spriteRenderer2d.pivotY}`);
 assert.deepEqual(afterPivot,{x:100,y:100,px:.5,py:1});
 checks.push('Inspector Sprite Renderer « Bottom Center »: pivot (0.5, 1), the unturned sprite did not move');
 // Rotate tool: drag the ring by +90° around the pivot (180, 140).
 await page.keyboard.press('e');await page.waitForTimeout(100);
 const pv=at({x:180,y:140});
 await page.mouse.move(pv.x+56,pv.y);await page.mouse.down();
 for(let i=1;i<=8;i++){const a=i/8*Math.PI/2;await page.mouse.move(pv.x+56*Math.cos(a),pv.y+56*Math.sin(a))}
 await page.mouse.up();await page.waitForTimeout(200);
 const turned=await run(page,`const b=state.entities.find(e=>e.id===60),c=state.entities.find(e=>e.id===61);return {rotation:b.rotation,pivot:pivot.spritePivot2d(b),child:pivot.spritePivot2d(c),childRotation:c.rotation,corners:pivot.spriteCorners2d(b)}`);
 assert.equal(turned.rotation,90);close(turned.pivot.x,180,1e-6,'pivot x');close(turned.pivot.y,140,1e-6,'pivot y');
 close(turned.child.x,200,1,'child x');close(turned.child.y,280,1,'child y');assert.equal(turned.childRotation,90);
 checks.push('Rotate tool (E), Pivot: the bar turned 90° about its bottom-centre pivot (180, 140), which stayed put; its child turned with it about the same point (centre (320, 120) → ('+turned.child.x.toFixed(1)+', '+turned.child.y.toFixed(1)+'))');
 await page.screenshot({path:path.join(output,'editor-pivot-rotated.png')});
 await page.keyboard.press('w');
 await click({x:-200,y:-200});assert.deepEqual(await run(page,'return state.selected'),[]);
 await click({x:200,y:200});assert.deepEqual(await run(page,'return state.selected'),[60],'a click on the drawn (vertical) bar selects it');
 await click({x:120,y:120});assert.deepEqual(await run(page,'return state.selected'),[],'a click where the unturned rectangle was, now empty, selects nothing');
 checks.push('Picking follows the drawn sprite: a click at (200, 200) on the turned bar selects it; a click at (120, 120), inside the old unturned rectangle, selects nothing');
 // ---- 2. Pivot / Center toggle --------------------------------------------------------------------------
 const label=()=>page.locator('#toolHandlePosition').textContent();
 assert.match(await label(),/Pivot/);
 await page.keyboard.press('z');await page.waitForTimeout(100);
 assert.match(await label(),/Center/);assert.equal(await run(page,'return view.toolsState.handlePosition'),'center');
 await run(page,`state.selected=[60,61];notify()`);await page.keyboard.press('e');await page.waitForTimeout(150);
 // Drawn bounds: bar x 180..220, y 60..220; child x 180..220, y 260..300 → centre (200, 180).
 const gizmo=await page.evaluate(new Function(`return (async()=>{const [{state},{gizmoCenter}]=await Promise.all([${load('state.js')},${load('gizmos-2d.js')}]);return gizmoCenter(state.selected.map(id=>state.entities.find(o=>o.id===id)))})()`));
 close(gizmo.x,200,1e-6,'center x');close(gizmo.y,180,1e-6,'center y');
 const gc=at(gizmo);await page.mouse.move(gc.x+56,gc.y);await page.mouse.down();
 for(let i=1;i<=8;i++){const a=-i/8*Math.PI/2;await page.mouse.move(gc.x+56*Math.cos(a),gc.y+56*Math.sin(a))}
 await page.mouse.up();await page.waitForTimeout(200);
 const orbit=await run(page,`const b=state.entities.find(e=>e.id===60),c=state.entities.find(e=>e.id===61);return {b:pivot.spritePivot2d(b),c:pivot.spritePivot2d(c),rb:b.rotation,rc:c.rotation}`);
 assert.equal(orbit.rb,0);assert.equal(orbit.rc,0);
 close(orbit.b.x,160,1,'bar pivot x');close(orbit.b.y,200,1,'bar pivot y');close(orbit.c.x,300,1,'child x');close(orbit.c.y,180,1,'child y');
 await page.screenshot({path:path.join(output,'editor-center-rotated.png')});
 checks.push('Z switches the handle to « Center »: the gizmo sits at the middle of the selection (200, 180) and a −90° turn moved both objects around it (bar pivot → (160, 200), child → (300, 180)), each turned back to 0°');
 await page.keyboard.press('z');assert.match(await label(),/Pivot/);
 checks.push('Z again: back to « Pivot »');
 // ---- 3. 2D Play: built-in solver, then Rapier 2D ---------------------------------------------------------
 for(const solver of ['builtin','rapier']){
  await page.evaluate(new Function('arg',`return (async()=>{const [{state,notify},{gameProject},{saveProject}]=await Promise.all([${load('state.js')},${load('game-project.js')},${load('project-hub.js')}]);
   state.entities=state.entities.filter(o=>o.id<60);state.entities.push(...arg.objects);gameProject.physics2d=arg.solver;
   gameProject.scripts=[...(gameProject.scripts||[]).filter(s=>s.id!=='mover'),{id:'mover',name:'Mover.wls',language:'warscript',source:arg.mover,revision:1}];
   state.selected=[];notify();saveProject();return true})()`),{objects:platform2d(),solver,mover:MOVER});
  await playFor(page);
  await page.waitForTimeout(400);const a=await pose(page,[70,71]);await page.waitForTimeout(1200);const b=await pose(page,[70,71]);
  const travelled=b[70].x-a[70].x,carried=b[71].x-a[71].x;
  assert.ok(travelled>60,solver+': platform moved '+travelled);
  close(carried,travelled,3,solver+': crate carried');close(b[71].y+b[71].h,b[70].y,2,solver+': crate on the platform');
  await page.screenshot({path:path.join(output,'play-2d-'+solver+'.png')});
  checks.push('2D Play ('+(solver==='rapier'?'Rapier 2D':'built-in solver')+'): the WarScript moved the Kinematic platform '+travelled.toFixed(1)+' px; the Dynamic crate on it moved '+carried.toFixed(1)+' px and stayed on top');
  await stop(page);
 }
 // ---- 4. 3D Play (Rapier) ---------------------------------------------------------------------------------
 await page.evaluate(new Function('mover',`return (async()=>{const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('Platform 3D','3d');
  state.entities.push(
   {id:70,name:'Platform',type:'object',assetId:'primitive-cube',x:0,y:0,w:256,h:32,depth3d:256,elevation3d:0,color:'#4466aa',rigidbody3d:{enabled:true,kinematic:true},boxCollider:{enabled:true},warScripts:[{scriptId:'mover3d',name:'Mover.wls',enabled:true,unityAxes:true,values:{speed:1}}]},
   {id:71,name:'Hero',type:'object',assetId:'primitive-capsule',x:96,y:112,w:32,h:64,depth3d:32,elevation3d:.5,color:'#dd8833',characterController:{enabled:true,height:1,radius:.25}});
  state.nextId=90;gameProject.scripts=[...(gameProject.scripts||[]),{id:'mover3d',name:'Mover.wls',language:'warscript',source:mover,revision:1}];
  state.selected=[];notify();saveProject();return true})()`),MOVER);
 await page.locator('#hubClose').click().catch(()=>{});await page.waitForTimeout(400);
 await playFor(page);await page.waitForTimeout(1200);
 const a3=await pose(page,[70,71]);await page.waitForTimeout(1500);const b3=await pose(page,[70,71]);
 const t3=b3[70].x-a3[70].x,c3=b3[71].x-a3[71].x;
 assert.ok(t3>40,'3D platform moved '+t3);close(c3,t3,3,'3D: Character Controller carried');
 await page.screenshot({path:path.join(output,'play-3d.png')});
 checks.push('3D Play (Rapier): the script moved the kinematic platform '+(t3/64).toFixed(2)+' m; the Character Controller standing on it moved '+(c3/64).toFixed(2)+' m (elevation '+a3[71].elevation3d.toFixed(2)+' → '+b3[71].elevation3d.toFixed(2)+' m)');
 await stop(page);
 // ---- 5. Exported 2D game ---------------------------------------------------------------------------------
 const folder=await exportScene({entities:platform2d(),mode:'2d',id:'platform-transport',title:'Platform transport',camera:{x:300,y:200,zoom:1},project:{scripts:[{id:'mover',name:'Mover.wls',language:'warscript',source:MOVER,revision:1}]}});
 const {server,origin:gameOrigin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,gameOrigin,{errors});
  const read=()=>game.evaluate(async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const p=state.entities.find(o=>o.id===70),c=state.entities.find(o=>o.id===71);return p&&c?{p:p.x,c:c.x,cy:c.y+c.h,py:p.y}:null});
  await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');return state.playing&&state.entities.find(o=>o.id===70)?.x>8||null},null,{timeout:15000});
  const g1=await read();await game.waitForTimeout(1200);const g2=await read();
  assert.ok(g2.p-g1.p>60);close(g2.c-g1.c,g2.p-g1.p,3,'exported: crate carried');close(g2.cy,g2.py,2,'exported: crate on top');
  await game.screenshot({path:path.join(output,'game-2d.png')});
  checks.push('Exported 2D game: platform '+(g2.p-g1.p).toFixed(1)+' px, crate '+(g2.c-g1.c).toFixed(1)+' px');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}

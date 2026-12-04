// Priority 4 — a real 3D project in a real browser (Chromium), not one feature at a time:
//  an animated GLB character (catalogue « Oobi »: idle, walk, sprint, jump, fall) with the Animator the editor
//  generates from its clips, a Rigidbody + capsule collider, dropped above the ground next to a Rigidbody crate,
//  and two WarNode sequences: one sets the Animator parameter « speed » after 1 s, one reads the Animator state.
//  1. Editor Play: the character falls (Animator « fall »), lands (grounded, back to « motion »), the crate lands;
//     WarNode drives the locomotion blend (walk / sprint) and sees the « motion » state; the skinned mesh moves.
//  2. Stop gives the scene back exactly; save, reload, reopen: the project is identical.
//  3. Web export: the same checks in the exported game.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/real-project-3d');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'real-project-3d-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(await readFile(target))}catch{res.writeHead(404).end()}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const L=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/${module}'):import('/js/${module}'))`;
const inPage=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);

// What the game shows of the project, read the same way in the editor and in the exported game.
const READ=`const {state}=await ${L('core/state.js')},{sequenceRuntime}=await ${L('core/logic-sequences.js')};
 const h=state.entities.find(e=>e.name==='Héros'),c=state.entities.find(e=>e.name==='Caisse'),f=h?._animatorFrame;
 return {playing:state.playing,hero:+(+h.elevation3d).toFixed(3),grounded:h.grounded3d===true,state:f?.stateId||null,
  samples:(f?.samples||[]).map(s=>[s.clip,+(+s.weight).toFixed(2)]),speed:f?.parameters?.speed??null,time:+(+(f?.time||0)).toFixed(3),
  crate:+(+c.elevation3d).toFixed(3),landed:sequenceRuntime.globals.landed??null}`;
const read=page=>inPage(page,READ);

// Follow the game until the WarNode parameter drives the blend; record every state the Animator went through.
async function followGame(page,where){
 const seen=[];let last;const deadline=Date.now()+150000;
 while(Date.now()<deadline){
  last=await read(page);if(last.state&&seen.at(-1)!==last.state)seen.push(last.state);
  if(last.grounded&&last.state==='motion'&&last.speed===4&&last.landed===true&&Math.abs(last.crate-last.hero)<.05&&last.samples.some(([clip])=>clip==='walk'))break;
  await page.waitForTimeout(250);
 }
 assert.ok(seen.includes('fall'),where+': the Animator plays « fall » while the character drops: '+JSON.stringify(seen));
 assert.ok(!seen.includes('jump'),where+': landing (a Rigidbody bounce of a few centimetres) does not play « jump »: '+JSON.stringify(seen));
 assert.ok(last.grounded&&last.state==='motion',where+': landed and back to « motion »: '+JSON.stringify(last));
 assert.equal(last.speed,4,where+': WarNode set the Animator parameter « speed »: '+JSON.stringify(last));
 assert.deepEqual(last.samples.map(([clip])=>clip).sort(),['sprint','walk'],where+': speed 4 blends walk and sprint: '+JSON.stringify(last.samples));
 assert.equal(last.landed,true,where+': WarNode saw the Animator in « motion »');
 assert.ok(Math.abs(last.crate-last.hero)<.05&&last.hero<.5,where+': character and crate rest on the ground: '+JSON.stringify(last));
 // The skinned mesh really moves: two images of the game a moment apart differ, and the animation clock runs.
 const shot=()=>page.locator('#canvas3d').screenshot();
 const a=await read(page),imageA=await shot();await page.waitForTimeout(600);const b=await read(page),imageB=await shot();
 assert.ok(b.time!==a.time,where+': the Animator clock runs: '+a.time+' → '+b.time);
 assert.ok(!imageA.equals(imageB),where+': the animated character changes on screen');
 return {seen,last};
}

let browser,game;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 // ---- The project, built with the engine's own tools --------------------------------------------------------------
 const built=await inPage(page,`const {createProject,saveProject}=await ${L('core/project-hub.js')};createProject('Vrai projet 3D','3d');
  const {state,notify}=await ${L('core/state.js')},{createCleanStarterScene3d}=await ${L('core/clean-starter-scene.js')},{prefab3d}=await ${L('assets/catalog-3d.js')},
   {defaultRigidbody3d}=await ${L('core/physics-3d.js')},{defaultCollider3d}=await ${L('core/collider-3d.js')},{getModelGeometry}=await ${L('assets/real-models-3d.js')},
   {createCharacterAnimatorGraph}=await ${L('core/animator-model-template.js')};
  state.entities=createCleanStarterScene3d();state.nextId=10;
  const hero=prefab3d('free-platformer-kit-character-oobi',state.nextId++,0,0);
  Object.assign(hero,{name:'Héros',elevation3d:2,collision3d:true,rigidbody3d:defaultRigidbody3d(),collider3d:{...defaultCollider3d(),shape:'capsule'}});
  // Animator: what « Générer depuis le GLB » of the Animator window builds from the model's clips.
  const geometry=await getModelGeometry(hero.model3dId),{graph,warnings}=createCharacterAnimatorGraph(geometry.rig.animations);hero.animatorGraph=graph;
  // WarNode: set the locomotion parameter after 1 s; every 0.25 s, note when the Animator is in « motion ».
  hero.sequences=[
   {enabled:true,event:'start',instructions:[{type:'wait',value:1},{type:'setAnimatorParameter',key:'speed',value:'4',valueType:'number'}]},
   {enabled:true,event:'interval',interval:.25,conditions:[{type:'animatorStateIs',value:'motion'}],instructions:[{type:'setVariable',key:'landed',value:true}]}];
  const crate=prefab3d('primitive-cube',state.nextId++,128,0);Object.assign(crate,{name:'Caisse',elevation3d:3,collision3d:true,rigidbody3d:defaultRigidbody3d()});
  state.entities.push(hero,crate);notify();if(!saveProject())throw Error('save');
  return {clips:geometry.rig.animations.map(a=>a.name),states:graph.states.map(s=>s.id),warnings}`);
 checks.push(`project: « Oobi » GLB (clips ${built.clips.join(', ')}), Animator generated from its clips (states ${built.states.join(', ')}${built.warnings.length?'; '+built.warnings.join(' · '):''}), Rigidbody + capsule, a Rigidbody crate, 2 WarNode sequences`);
 await page.locator('#hubClose').click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 const scene=()=>inPage(page,`const {state}=await ${L('core/state.js')};return JSON.parse(JSON.stringify(state.entities))`);
 const before=await scene();
 // ---- 1. Editor Play ------------------------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>m.state.playing)`));
 const editor=await followGame(page,'editor');
 checks.push(`editor Play: Animator ${editor.seen.join(' → ')}; character and crate rest at ${editor.last.hero} m; WarNode speed ${editor.last.speed} → blend ${editor.last.samples.map(s=>s.join(' ')).join(', ')}; WarNode saw « motion »; skinned mesh animates`);
 await page.screenshot({path:path.join(output,'editor-play.png')});
 // ---- 2. Stop, save, reload, reopen -----------------------------------------------------------------------------------
 await page.locator('#play').click();await until(page,new Function(`return ${L('core/state.js')}.then(m=>!m.state.playing)`));
 assert.deepEqual(await scene(),before,'Stop gives the scene back exactly');
 assert.equal(await inPage(page,`return (await ${L('core/project-hub.js')}).saveProject()`),true);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.getByRole('button',{name:'Vrai projet 3D',exact:true}).click();await page.locator('#hubOverlay').waitFor({state:'hidden'});
 assert.deepEqual(await scene(),before,'saved, reloaded and reopened: identical project');
 checks.push('Stop restores the scene exactly; save, reload, reopen: identical project (Animator, WarNode, Rigidbody, collider)');
 // ---- 3. Web export ---------------------------------------------------------------------------------------------------
 const folder=await exportScene({entities:before,mode:'3d',id:'real-project-3d',title:'Vrai projet 3D'});game=await serve(folder);
 const gameErrors=[],gamePage=await play(context,game.origin,{errors:gameErrors});
 const exported=await followGame(gamePage,'exported game');
 assert.deepEqual(gameErrors,[]);
 checks.push(`exported game: Animator ${exported.seen.join(' → ')}; rest at ${exported.last.hero} m; WarNode speed ${exported.last.speed} → blend ${exported.last.samples.map(s=>s.join(' ')).join(', ')}; skinned mesh animates`);
 await gamePage.screenshot({path:path.join(output,'exported-game.png')});
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error.stack||error);throw error}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,1));
 await browser?.close();game?.server.close();server.closeAllConnections();server.close();
}

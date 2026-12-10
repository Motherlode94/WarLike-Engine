// Unity Physics 2D colliders in a real browser.
//  1. Editor (2D project): Add Component finds Box, Circle, Capsule, Composite, Custom and Tilemap
//     Collider 2D by name and adds them; the Inspector shows their Unity fields; the Colliders view
//     draws the composite and custom shapes.
//  2. Exported 2D game: a crate with a Circle Collider 2D falls through an Is Trigger zone
//     (OnTriggerEnter2D) onto a Box Collider 2D floor (OnCollisionEnter2D); crates land on a Composite
//     Collider 2D made of child blocks, on tiles merged by Tilemap Collider 2D + Composite, and on a
//     Custom Collider 2D shelf; a disabled Tilemap Collider 2D lets a crate fall through.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
import {createUnityPhysics2dComponent as make} from '../js/core/unity-physics-2d.js';
import {defaultRigidbody2d} from '../js/core/physics-2d.js';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/unity-physics-2d-components');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'unity-physics-2d-components-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const o=(id,name,props={})=>({id,name,type:'object',x:0,y:0,w:32,h:32,color:'#8d99a6',...props});
const crate=(id,name,x,props={})=>o(id,name,{x,y:-160,color:'#e5ab68',rigidbody2d:{...defaultRigidbody2d(),restitution:0},boxCollider2d:make('boxCollider2d'),...props});
const watcher=`public string zone = "";
public string landed = "";
OnTriggerEnter2D() { zone = trigger.otherName; }
OnCollisionEnter2D() { if (landed == "") { landed = collision.otherName; } }`;
const tiles=(id,name,x,props={})=>o(id,name,{x,y:200,w:1,h:1,tilemap2d:{tileSize:32,columns:5,rows:1,cells:{'0,0':'wall','1,0':'wall','2,0':'wall','3,0':'wall','4,0':'wall'},visible:true},...props});
const entities=[
 // Box Collider 2D floor, a trigger zone above it, and a crate with a Circle Collider 2D.
 o(1,'Sol',{x:-320,y:200,w:240,h:32,color:'#55606b',boxCollider2d:make('boxCollider2d')}),
 o(2,'Zone',{x:-300,y:40,w:200,h:40,color:'#7ed3a1',boxCollider2d:{...make('boxCollider2d'),isTrigger:true}}),
 crate(3,'Balle',-220,{boxCollider2d:undefined,circleCollider2d:make('circleCollider2d'),warScripts:[{scriptId:'watch',name:'Watch.wls',source:watcher}]}),
 // Composite Collider 2D built from three child blocks.
 o(10,'Niveau',{x:-40,y:200,w:1,h:1,compositeCollider2d:make('compositeCollider2d'),rigidbody2d:{...defaultRigidbody2d(),bodyType:'static'}}),
 ...[0,1,2].map(i=>o(11+i,'Bloc '+i,{parentId:10,x:-40+i*40,y:200,w:40,h:32,color:'#6c7a89',boxCollider2d:{...make('boxCollider2d'),usedByComposite:true}})),
 crate(14,'Caisse composite',0),
 // Tiles merged by Tilemap Collider 2D + Composite Collider 2D.
 tiles(20,'Tuiles',120,{tilemapCollider2d:{...make('tilemapCollider2d'),usedByComposite:true},compositeCollider2d:make('compositeCollider2d'),rigidbody2d:{...defaultRigidbody2d(),bodyType:'static'}}),
 crate(21,'Caisse tuiles',180),
 // Custom Collider 2D shelf.
 o(30,'Étagère',{x:320,y:200,w:1,h:1,customCollider2d:{...make('customCollider2d'),shapes:'box 0,0 160,16 ; circle 150,-20 6'}}),
 crate(31,'Caisse étagère',380),
 // Disabled Tilemap Collider 2D: the crate falls through.
 tiles(40,'Tuiles éteintes',560,{tilemapCollider2d:{...make('tilemapCollider2d'),enabled:false}}),
 crate(41,'Caisse qui tombe',600)
];

let browser;
try{
 browser=await launch();
 // ---- 1. Editor ------------------------------------------------------------------------------
 {
  const context=await browser.newContext({viewport:{width:1440,height:960}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
  await page.locator('body.reference-engine').waitFor();
  await page.evaluate(new Function('scene',`return (async()=>{
   const [{createProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);
   createProject('Physique 2D Unity','2d');
   state.entities.push({id:5,name:'Caisse',type:'object',x:0,y:0,w:64,h:64,color:'#b2ccff'},...scene.filter(e=>[10,11,12,13,30].includes(e.id)));
   state.selected=[5];state.nextId=50;notify();
  })()`),entities);
  await page.locator('#hubClose').click().catch(()=>{});
  for(const [query,name,key] of [['box collider 2d','Box Collider 2D','boxCollider2d'],['circle collider','Circle Collider 2D','circleCollider2d'],['capsule collider 2d','Capsule Collider 2D','capsuleCollider2d'],['composite collider','Composite Collider 2D','compositeCollider2d'],['custom collider','Custom Collider 2D','customCollider2d'],['tilemap collider','Tilemap Collider 2D','tilemapCollider2d']]){
   const opener=page.locator('#objectComponentBrowser>summary');await opener.scrollIntoViewIfNeeded();await opener.click();
   await page.keyboard.type(query);await page.waitForTimeout(250);
   const first=await page.locator('body>.unity-component-popup .component-browser-option strong').first().textContent();
   assert.ok(first.startsWith(name),query+' → '+first);
   await page.keyboard.press('Enter');
   await page.waitForFunction(new Function('key',`return (async()=>!!(await ${load('state.js')}).state.entities.find(o=>o.id===5)?.[key])()`),key);
   checks.push('Add Component « '+query+' » → '+name);
  }
  const added=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===5)))()`));
  assert.equal(added.rigidbody2d?.bodyType,'static','Composite Collider 2D brought a static Rigidbody 2D');
  assert.ok(added.tilemap2d,'Tilemap Collider 2D brought its Tilemap');
  const titles=await page.locator('#properties .inspector-component').evaluateAll(nodes=>nodes.map(n=>n.dataset.componentTitle||n.querySelector('summary')?.textContent||''));
  for(const name of ['Box Collider 2D','Circle Collider 2D','Capsule Collider 2D','Composite Collider 2D','Custom Collider 2D','Tilemap Collider 2D'])assert.ok(titles.some(t=>t.includes(name)),'Inspector card '+name+': '+titles.join(' | '));
  assert.ok(!titles.some(t=>t==='Collider 2D'),'no old WarLike Collider 2D card: '+titles.join(' | '));
  const box=page.locator('#properties .inspector-component').filter({hasText:'Box Collider 2D'}).first();
  await box.locator(':scope>summary').click().catch(()=>{});
  const text=await box.textContent();
  for(const label of ['Is Trigger','Used By Composite','Edge Radius','Offset X','Size X'])assert.ok(text.includes(label),'field '+label);
  checks.push('Inspector: Box/Circle/Capsule/Composite/Custom/Tilemap Collider 2D cards with Unity fields, no old Collider 2D card');
  // Colliders view: the composite outline and the custom shelf are drawn.
  await page.evaluate(new Function(`return (async()=>{const {toolsState}=await ${load('view-options.js')},{state,notify}=await ${load('state.js')};toolsState.colliders=true;state.selected=[10];state.camera.x=100;state.camera.y=-40;state.camera.zoom=.9;notify()})()`));
  await page.waitForTimeout(400);
  await page.screenshot({path:path.join(output,'editor-colliders.png')});
  checks.push('Colliders view drawn (screenshot editor-colliders.png)');
  await context.close();
 }
 // ---- 2. Exported game -----------------------------------------------------------------------
 const folder=await exportScene({entities,mode:'2d',id:'unity-physics-2d',title:'Physique 2D Unity',camera:{x:-120,y:-40,zoom:1}});
 const {server,origin}=await serve(folder);
 try{
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  const page=await play(context,origin,{errors});
  const read=()=>page.evaluate(async()=>{
   const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),e=id=>state.entities.find(o=>o.id===id);
   return {ball:{y:e(3).y,fields:e(3).warScripts?.[0]?.runtime?.fields,error:e(3).warScripts?.[0]?.runtime?.error},composite:e(14).y,tiles:e(21).y,shelf:e(31).y,falls:e(41).y};
  });
  const end=await until(page,async()=>{
   const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js'),e=id=>state.entities.find(o=>o.id===id);
   return e(3).warScripts?.[0]?.runtime?.fields?.landed&&e(41).y>400&&Math.abs(e(14).rigidbody2d.vy)<1&&Math.abs(e(21).rigidbody2d.vy)<1&&Math.abs(e(31).rigidbody2d.vy)<1;
  },null,{timeout:20000}).then(read).catch(async error=>{console.log('STATE',JSON.stringify(await read()));throw error});
  await page.screenshot({path:path.join(output,'game-play.png')});
  assert.equal(end.ball.error||'','');
  assert.equal(end.ball.fields.zone,'Zone');assert.equal(end.ball.fields.landed,'Sol');assert.ok(Math.abs(end.ball.y+32-200)<1.5,'ball on the floor: '+end.ball.y);
  checks.push('Circle Collider 2D: OnTriggerEnter2D("Zone") through Is Trigger, OnCollisionEnter2D("Sol") on the Box Collider 2D floor');
  assert.ok(Math.abs(end.composite+32-200)<1.5,'composite: '+end.composite);checks.push('Composite Collider 2D (3 child blocks): the crate rests on it');
  assert.ok(Math.abs(end.tiles+32-200)<1.5,'tiles: '+end.tiles);checks.push('Tilemap Collider 2D + Composite: the crate rests on the merged tiles');
  assert.ok(Math.abs(end.shelf+32-200)<1.5,'shelf: '+end.shelf);checks.push('Custom Collider 2D: the crate rests on the authored shelf');
  assert.ok(end.falls>400,'disabled Tilemap Collider 2D: '+end.falls);checks.push('Disabled Tilemap Collider 2D: the crate falls through');
  await context.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}

// Real-browser check of the two showcase scenes (Create menu ▸ Vitrines jouables): each one
// is created in an empty project, played with the real keyboard, then stopped.
//   3D « Vallée »     : the walker moves, the clock of the Sky runs, the picture is not flat.
//   2D « Plateforme » : the hero lands, runs, jumps and picks coins; Stop restores the scene.
// Usage: node scripts/test-showcase-browser.mjs [3d] [2d]   (WARLIKE_CHROMIUM=/path/to/chrome ;
//        WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
// page.waitForFunction does not await an async predicate: poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=40000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(60)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[];let browser;
const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.locator('#viewport').screenshot({path:path.join(process.env.WARLIKE_SHOTS,'showcase-'+name+'.png')})};
const open=async mode=>{
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
 page.on('pageerror',error=>errors.push(mode+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(mode+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async mode=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Vitrine '+mode,mode)},mode);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // An empty scene, then the showcase through the same command as the Create menu.
 const made=await page.evaluate(async mode=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));replaceEntities([],'test');state.nextId=1;state.selected=[];if(mode==='2d')Object.assign(state.camera,{x:0,y:0,zoom:1});notify();
  const refused=createSceneItem(mode==='3d'?'showcase-2d':'showcase-3d'),created=createSceneItem('showcase-'+mode);return {refused,count:created?created.length:0,total:state.entities.length,selected:state.selected.length,sky:state.entities.filter(o=>o.sky).length,weather:state.entities.filter(o=>o.weather).length,volumes:state.entities.filter(o=>o.volume).length}},mode);
 return {context,page,made};
};
const player=page=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lighting}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));const o=state.entities.find(e=>e.tags?.includes('player'));return {x:o.x,y:o.y,elevation:o.elevation3d||0,hour:lighting.hour,globals:sequenceRuntime.globals,phase:gameSession.phase,playing:state.playing}});
// A picture with something in it: several distinct tones, not one flat colour.
const tones=async(page,selector)=>{const png=(await page.locator(selector).screenshot()).toString('base64');return page.evaluate(async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const g=c.getContext('2d');g.drawImage(image,0,0);const d=g.getImageData(0,0,c.width,c.height).data,seen=new Set();for(let i=0;i<d.length;i+=4*97)seen.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4));return seen.size},png)};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 if(part('3d')){
  const {context,page,made}=await open('3d'),checks=[];
  assert.equal(made.refused,false,'the 2D showcase is refused in a 3D project');assert.ok(made.count>100&&made.total===made.count&&made.selected===1,'created: '+JSON.stringify(made));assert.deepEqual([made.sky,made.weather,made.volumes],[1,1,2]);
  await page.waitForTimeout(6000);await shot(page,'3d-editor');const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  assert.ok(await tones(page,'#canvas3d')>40,'the valley is drawn in the editor');checks.push('created from the Create command: '+made.count+' objects, drawn in the Scene view');
  await page.locator('#play').click();await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(2500);
  const start=await player(page);assert.ok(start.globals.sky_hour>=16.2&&start.globals.sky_hour<17.2,'the game starts at the hour of the Sky: '+start.globals.sky_hour);await shot(page,'3d-play-dusk');
  await page.locator('#canvas3d').click({position:{x:400,y:300}});await page.keyboard.down('KeyW');await page.waitForTimeout(2500);await page.keyboard.up('KeyW');
  const walked=await player(page);assert.ok(Math.hypot(walked.x-start.x,walked.y-start.y)>40,'the walker moves with the keyboard: '+JSON.stringify([start.x,start.y,walked.x,walked.y]));assert.ok(Math.abs(walked.elevation)<.6,'and stays on the ground: '+walked.elevation);
  checks.push('Play: the walker moves on the ground');
  await until(page,async()=>{const h=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour;return h>20.3||h<5},null,{timeout:300000});await page.waitForTimeout(800);await shot(page,'3d-play-night');
  const night=await player(page);assert.equal(night.globals.sky_period,'nuit');assert.ok(await tones(page,'#canvas3d')>12,'the night is not a black screen');checks.push('the clock of the Sky runs: dusk, then night');
  // The orbit camera holds the pointer: give it back before clicking Stop.
  await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(300);if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(600);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the scene');assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour),16.2);
  await page.keyboard.press('Control+z');await page.waitForTimeout(400);assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.length),0,'Ctrl+Z removes the whole showcase');checks.push('Stop restores the scene; Ctrl+Z removes the showcase');
  report['3d']=checks;console.log('showcase 3D ·',checks.length,'checks');await context.close();
 }
 if(part('2d')){
  const {context,page,made}=await open('2d'),checks=[];
  assert.equal(made.refused,false,'the 3D showcase is refused in a 2D project');assert.ok(made.count>100&&made.total===made.count&&made.selected===1,'created: '+JSON.stringify(made));assert.deepEqual([made.sky,made.weather,made.volumes],[1,1,1]);
  await page.waitForTimeout(2500);await shot(page,'2d-editor');const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  assert.ok(await tones(page,'#canvas')>40,'the run is drawn in the editor');checks.push('created from the Create command: '+made.count+' objects, drawn in the Scene view');
  await page.locator('#play').click();await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(1800);
  const start=await player(page);assert.ok(start.globals.sky_hour>=15.6&&start.globals.sky_hour<16.6&&start.globals.pieces===0,'the game starts: '+JSON.stringify(start.globals));await shot(page,'2d-play-dusk');
  await page.waitForTimeout(600);const rest=await player(page);assert.ok(Math.abs(rest.y-start.y)<2,'the hero stands on the ground: '+start.y+' → '+rest.y);
  await page.locator('#canvas').click({position:{x:500,y:120}});await page.keyboard.down('KeyD');await page.waitForTimeout(900);const ran=await player(page);assert.ok(ran.x>start.x+60,'the hero runs to the right: '+start.x+' → '+ran.x);
  await page.keyboard.down('Space');await page.waitForTimeout(260);const jump=await player(page);await page.keyboard.up('Space');assert.ok(jump.y<ran.y-20,'the hero jumps: '+ran.y+' → '+jump.y);
  // Keep running and jumping onto the first roof: coins are picked on the way.
  for(let i=0;i<14&&(await player(page)).globals.pieces<1;i++){await page.keyboard.down('Space');await page.waitForTimeout(140);await page.keyboard.up('Space');await page.waitForTimeout(520)}
  await page.keyboard.up('KeyD');const after=await player(page);assert.ok(after.globals.pieces>=1,'a coin is picked on the way: '+JSON.stringify(after.globals));await shot(page,'2d-play-coins');checks.push('Play: the hero lands, runs, jumps and picks a coin');
  await until(page,async()=>{const h=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lighting.js'):import('/js/core/lighting.js'))).lighting.hour;return h>20.3||h<5},null,{timeout:300000});await page.waitForTimeout(600);await shot(page,'2d-play-night');
  assert.equal((await player(page)).globals.sky_period,'nuit');assert.ok(await tones(page,'#canvas')>12,'the night is not a black screen');checks.push('the clock of the Sky runs: dusk, then night with lanterns');
  await page.locator('#play').click();await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(600);
  assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the scene');
  await page.keyboard.press('Control+z');await page.waitForTimeout(400);assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.length),0,'Ctrl+Z removes the whole showcase');checks.push('Stop restores the scene; Ctrl+Z removes the showcase');
  report['2d']=checks;console.log('showcase 2D ·',checks.length,'checks');await context.close();
 }
 assert.deepEqual(errors,[],'no error in the page');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1600),errors,report}));process.exitCode=1}
finally{await browser?.close();server.close()}

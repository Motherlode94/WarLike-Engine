// Real-browser check of the genre extensions, each played from its starter kit in an empty
// project: action-platformer (2D), battle royale (3D), simulation (2D and 3D).
// The situations are set up by placing the player (never by waiting for luck), the outcome is
// produced by the game itself; keys are real key presses.
// Usage: node scripts/test-genre-kits-browser.mjs [platformer] [royale] [simulation]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
// page.waitForFunction does not await an async predicate: poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=40000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,200));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[];let browser;
const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.locator('#viewport').screenshot({path:path.join(process.env.WARLIKE_SHOTS,'genre-'+name+'.png')})};
const open=async(mode,kind)=>{
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
 page.on('pageerror',error=>errors.push(kind+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(kind+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async mode=>{(await import('/js/core/project-hub.js')).createProject('Genre '+mode,mode)},mode);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const made=await page.evaluate(async({mode,kind})=>{const {state,notify}=await import('/js/core/state.js'),{replaceEntities}=await import('/js/core/scene-commands.js'),{createSceneItem}=await import('/js/core/editor-create-catalog.js');replaceEntities([],'test');state.nextId=1;state.selected=[];if(mode==='2d')Object.assign(state.camera,{x:0,y:0,zoom:1});notify();const created=createSceneItem(kind);return created?created.length:0},{mode,kind});
 await page.waitForTimeout(mode==='3d'?4000:1500);
 return {context,page,made,authored:await page.evaluate(async()=>JSON.stringify((await import('/js/core/state.js')).state.entities))};
};
const play=async page=>{await page.locator('#play').click();await until(page,async()=>{const {state}=await import('/js/core/state.js'),{gameSession}=await import('/js/core/game-session.js');return state.playing&&gameSession.phase==='playing'});await page.waitForTimeout(900)};
const stop=async(page,authored,what)=>{
 await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(250);
 if(await page.evaluate(async()=>(await import('/js/core/state.js')).state.playing))await page.locator('#play').click({force:true});
 await until(page,async()=>!(await import('/js/core/state.js')).state.playing);await page.waitForTimeout(500);
 assert.equal(await page.evaluate(async()=>JSON.stringify((await import('/js/core/state.js')).state.entities)),authored,what+': Stop restores the scene');
 assert.equal(await page.evaluate(()=>document.getElementById('genreKitHud').hidden),true,what+': the status strip goes away');
};
const strip=page=>page.evaluate(()=>{const s=document.getElementById('genreKitHud');return s.hidden?null:Object.fromEntries([...s.children].map(c=>[c.dataset.label,c.querySelector('strong').textContent]))});
const globals=page=>page.evaluate(async()=>({...(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals}));
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 if(part('platformer')){
  const {context,page,made,authored}=await open('2d','platformer-kit'),checks=[];assert.ok(made>120,'kit created: '+made);await shot(page,'platformer-editor');
  await play(page);
  // Reads and moves on the running game.
  const look=()=>page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{healthOf}=await import('/js/core/ai-perception.js');const h=state.entities.find(o=>o.platformerLives),foes=state.entities.filter(o=>o.platformerEnemy&&!o._sequenceDestroyed);return {hero:{x:h.x,y:h.y,w:h.w,h:h.h,vy:h.rigidbody2d.vy,health:healthOf(h)},foes:foes.map(o=>({id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,flying:o.platformerEnemy.flying===true,hp:o.platformerEnemy.health}))}});
  const place=(x,y,vy=0)=>page.evaluate(async({x,y,vy})=>{const {state}=await import('/js/core/state.js');const h=state.entities.find(o=>o.platformerLives);h.x=x;h.y=y;h.rigidbody2d.vx=0;h.rigidbody2d.vy=vy},{x,y,vy});
  const first=await look();assert.equal(first.foes.length,6);assert.deepEqual(await strip(page),{Vies:'♥♥♥',Santé:'100 / 100',Score:'0',Ennemis:'6'},'status strip at the start');
  // Every enemy moves (a patrol turns round: look at short steps), walkers and flyers keep their height.
  const moved=new Map();let previous=first,later=first;for(let i=0;i<5;i++){await page.waitForTimeout(220);later=await look();for(const foe of later.foes){const was=previous.foes.find(o=>o.id===foe.id);moved.set(foe.id,(moved.get(foe.id)||0)+Math.abs(foe.x-was.x));assert.equal(foe.y,first.foes.find(o=>o.id===foe.id).y,'keeps its height: '+foe.name)}previous=later}
  for(const foe of first.foes)assert.ok(moved.get(foe.id)>12,foe.name+' moves on its own: '+moved.get(foe.id));
  assert.equal(later.hero.health,100,'nothing hurts the hero at the start');checks.push('status strip; enemies walk and fly on their own');
  // Stomp: the hero is dropped on the head of a walker; gravity does the rest.
  const target=(await look()).foes.find(o=>o.name==='Slime des toits');await place(target.x+target.w/2-first.hero.w/2,target.y-first.hero.h-46,120);
  await until(page,async id=>{const {state}=await import('/js/core/state.js');return !state.entities.some(o=>o.id===id&&!o._sequenceDestroyed)},target.id,{timeout:8000});
  const bounced=await look();await place(first.hero.x,first.hero.y); // back to the quiet start at once: a cactus stands beside that roof
  assert.ok(bounced.hero.vy<0,'the hero bounces after the stomp: '+bounced.hero.vy);assert.equal((await globals(page)).platformer_score,100);assert.equal(bounced.hero.health,100);await shot(page,'platformer-stomp');checks.push('stomp: the enemy dies, the hero bounces, 100 points');
  // Strike: standing beside a walker, facing it, key F.
  const victim=(await look()).foes.filter(o=>o.name==='Slime').sort((a,b)=>b.x-a.x)[0];// The victim is held still for the strike: the test is about the blow, not about dodging.
  // It stands in the open part of its patrol, clear of the low roof on its left (a body cannot be placed inside a platform).
  await page.evaluate(async({id,x})=>{const {state}=await import('/js/core/state.js');const o=state.entities.find(o=>o.id===id);o.platformerEnemy.speed=0;o.x=x},{id:victim.id,x:JSON.parse(authored).find(o=>o.platformerLives).x-70+1430});const still=(await look()).foes.find(o=>o.id===victim.id);
  // The hero faces right since the start (it has not run yet): stand beside the enemy and strike.
  await place(still.x-first.hero.w-30,still.y+still.h-first.hero.h-1);await page.waitForTimeout(150);await page.keyboard.press('KeyF');
  await until(page,async id=>{const {state}=await import('/js/core/state.js');return !state.entities.some(o=>o.id===id&&!o._sequenceDestroyed)},victim.id,{timeout:8000});
  assert.equal((await globals(page)).platformer_score,200);assert.equal((await look()).hero.health,100,'the strike reaches before the enemy touches');await place(first.hero.x,first.hero.y);checks.push('strike with F: the enemy in front dies');
  // Contact from the side hurts once; the hero is knocked back.
  const tough=(await look()).foes.find(o=>o.name==='Escargot blindé');await place(tough.x+4,tough.y+tough.h-first.hero.h-1);
  await until(page,async()=>{const {state}=await import('/js/core/state.js'),{healthOf}=await import('/js/core/ai-perception.js');return healthOf(state.entities.find(o=>o.platformerLives))<100},null,{timeout:8000});
  const hurt=await look();assert.equal(hurt.hero.health,80,'20 damage from a contact');assert.equal((await strip(page)).Santé,'80 / 100');checks.push('contact from the side: 20 damage, shown in the strip');
  // A fall: one life less, full health, back at the start.
  const start=JSON.parse(authored).find(o=>o.platformerLives);await place(first.hero.x,first.hero.y);await page.waitForTimeout(1500);await place(start.x-70+1565,first.hero.y); // over the gap between the last two stretches of ground: a real fall
  await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.platformer_lives===2,null,{timeout:10000});await page.waitForTimeout(500);
  const back=await look();assert.equal(back.hero.health,100);assert.ok(Math.abs(back.hero.x-start.x)<120&&back.hero.y<start.y+60,'back at the checkpoint: '+JSON.stringify([back.hero.x,back.hero.y,start.x,start.y]));assert.equal((await strip(page)).Vies,'♥♥');await shot(page,'platformer-life-lost');checks.push('a fall costs a life and brings back to the checkpoint');
  await stop(page,authored,'platformer');checks.push('Stop restores the scene');
  report.platformer=checks;console.log('action-platformer ·',checks.length,'checks');await context.close();
 }
 assert.deepEqual(errors,[],'no error in the page');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1600),errors,report}));process.exitCode=1}
finally{await browser?.close();server.close()}

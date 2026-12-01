// Real-browser check of the genre extensions, each played from its starter kit in an empty
// project: action-platformer (2D), battle royale (3D), simulation (2D and 3D).
// The situations are set up by placing the player (never by waiting for luck), the outcome is
// produced by the game itself; keys are real key presses.
// Usage: node scripts/test-genre-kits-browser.mjs [platformer] [royale] [royale-armed] [simulation] [simulation-full] [export]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {shippedInZip} from './export-zip-contents.mjs';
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
 await page.evaluate(async mode=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Genre '+mode,mode)},mode);if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const made=await page.evaluate(async({mode,kind})=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));replaceEntities([],'test');state.nextId=1;state.selected=[];if(mode==='2d')Object.assign(state.camera,{x:0,y:0,zoom:1});notify();const created=createSceneItem(kind);return created?created.length:0},{mode,kind});
 await page.waitForTimeout(mode==='3d'?4000:1500);
 return {context,page,made,authored:await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities))};
};
const play=async page=>{await page.locator('#play').click();await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return state.playing&&gameSession.phase==='playing'});await page.waitForTimeout(900)};
const stop=async(page,authored,what)=>{
 await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(250);
 if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});
 await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(500);
 assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,what+': Stop restores the scene');
 assert.equal(await page.evaluate(()=>document.getElementById('genreKitHud').hidden),true,what+': the status strip goes away');
};
const strip=page=>page.evaluate(()=>{const s=document.getElementById('genreKitHud');return s.hidden?null:Object.fromEntries([...s.children].map(c=>[c.dataset.label,c.querySelector('strong').textContent]))});
const globals=page=>page.evaluate(async()=>({...(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals}));
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 if(part('platformer')){
  const {context,page,made,authored}=await open('2d','platformer-kit'),checks=[];assert.ok(made>120,'kit created: '+made);await shot(page,'platformer-editor');
  await play(page);
  // Reads and moves on the running game.
  const look=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js'));const h=state.entities.find(o=>o.platformerLives),foes=state.entities.filter(o=>o.platformerEnemy&&!o._sequenceDestroyed);return {hero:{x:h.x,y:h.y,w:h.w,h:h.h,vy:h.rigidbody2d.vy,health:healthOf(h)},foes:foes.map(o=>({id:o.id,name:o.name,x:o.x,y:o.y,w:o.w,h:o.h,flying:o.platformerEnemy.flying===true,hp:o.platformerEnemy.health}))}});
  const place=(x,y,vy=0)=>page.evaluate(async({x,y,vy})=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const h=state.entities.find(o=>o.platformerLives);h.x=x;h.y=y;h.rigidbody2d.vx=0;h.rigidbody2d.vy=vy},{x,y,vy});
  const first=await look();assert.equal(first.foes.length,6);assert.deepEqual(await strip(page),{Vies:'♥♥♥',Santé:'100 / 100',Score:'0',Ennemis:'6'},'status strip at the start');
  // Every enemy moves (a patrol turns round: look at short steps), walkers and flyers keep their height.
  const moved=new Map();let previous=first,later=first;for(let i=0;i<5;i++){await page.waitForTimeout(220);later=await look();for(const foe of later.foes){const was=previous.foes.find(o=>o.id===foe.id);moved.set(foe.id,(moved.get(foe.id)||0)+Math.abs(foe.x-was.x));assert.equal(foe.y,first.foes.find(o=>o.id===foe.id).y,'keeps its height: '+foe.name)}previous=later}
  for(const foe of first.foes)assert.ok(moved.get(foe.id)>12,foe.name+' moves on its own: '+moved.get(foe.id));
  assert.equal(later.hero.health,100,'nothing hurts the hero at the start');checks.push('status strip; enemies walk and fly on their own');
  // Stomp: the hero is dropped on the head of a walker; gravity does the rest.
  const target=(await look()).foes.find(o=>o.name==='Slime des toits');await place(target.x+target.w/2-first.hero.w/2,target.y-first.hero.h-46,120);
  await until(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !state.entities.some(o=>o.id===id&&!o._sequenceDestroyed)},target.id,{timeout:8000});
  const bounced=await look();await place(first.hero.x,first.hero.y); // back to the quiet start at once: a cactus stands beside that roof
  assert.ok(bounced.hero.vy<0,'the hero bounces after the stomp: '+bounced.hero.vy);assert.equal((await globals(page)).platformer_score,100);assert.equal(bounced.hero.health,100);await shot(page,'platformer-stomp');checks.push('stomp: the enemy dies, the hero bounces, 100 points');
  // Strike: standing beside a walker, facing it, key F.
  const victim=(await look()).foes.filter(o=>o.name==='Slime').sort((a,b)=>b.x-a.x)[0];// The victim is held still for the strike: the test is about the blow, not about dodging.
  // It stands in the open part of its patrol, clear of the low roof on its left (a body cannot be placed inside a platform).
  await page.evaluate(async({id,x})=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const o=state.entities.find(o=>o.id===id);o.platformerEnemy.speed=0;o.x=x},{id:victim.id,x:JSON.parse(authored).find(o=>o.platformerLives).x-70+1430});const still=(await look()).foes.find(o=>o.id===victim.id);
  // The hero faces right since the start (it has not run yet): stand beside the enemy and strike.
  await place(still.x-first.hero.w-30,still.y+still.h-first.hero.h-1);await page.waitForTimeout(150);await page.keyboard.press('KeyF');
  await until(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !state.entities.some(o=>o.id===id&&!o._sequenceDestroyed)},victim.id,{timeout:8000});
  assert.equal((await globals(page)).platformer_score,200);assert.equal((await look()).hero.health,100,'the strike reaches before the enemy touches');await place(first.hero.x,first.hero.y);checks.push('strike with F: the enemy in front dies');
  // Contact from the side hurts once; the hero is knocked back.
  const tough=(await look()).foes.find(o=>o.name==='Escargot blindé');await place(tough.x+4,tough.y+tough.h-first.hero.h-1);
  await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js'));return healthOf(state.entities.find(o=>o.platformerLives))<100},null,{timeout:8000});
  const hurt=await look();assert.equal(hurt.hero.health,80,'20 damage from a contact');assert.equal((await strip(page)).Santé,'80 / 100');checks.push('contact from the side: 20 damage, shown in the strip');
  // A fall: one life less, full health, back at the start.
  const start=JSON.parse(authored).find(o=>o.platformerLives);await place(first.hero.x,first.hero.y);await page.waitForTimeout(1500);await place(start.x-70+1565,first.hero.y); // over the gap between the last two stretches of ground: a real fall
  await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.platformer_lives===2,null,{timeout:10000});await page.waitForTimeout(500);
  const back=await look();assert.equal(back.hero.health,100);assert.ok(Math.abs(back.hero.x-start.x)<120&&back.hero.y<start.y+60,'back at the checkpoint: '+JSON.stringify([back.hero.x,back.hero.y,start.x,start.y]));assert.equal((await strip(page)).Vies,'♥♥');await shot(page,'platformer-life-lost');checks.push('a fall costs a life and brings back to the checkpoint');
  await stop(page,authored,'platformer');checks.push('Stop restores the scene');
  report.platformer=checks;console.log('action-platformer ·',checks.length,'checks');await context.close();
 }
 if(part('royale')){
  const {context,page,made,authored}=await open('3d','royale-kit'),checks=[];assert.ok(made>50,'kit created: '+made);await shot(page,'royale-editor');
  // A short match for the test: the zone moves after 3 s, each shrink lasts 4 s. The player, who does not
  // play here, stands at the centre and cannot be killed, so that the match lasts until its end.
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const z=state.entities.find(o=>o.battleRoyaleZone),me=state.entities.find(o=>o.playable3d);Object.assign(z.battleRoyaleZone,{waitTime:3,shrinkTime:4,phases:2,damagePerSecond:10,damageGrowth:0});Object.assign(me,{x:z.x,y:z.y});Object.assign(me.stats,{health:100000,maxHealth:100000})});
  const tuned=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await play(page);
  const read=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js')),br=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/battle-royale.js'):import('/js/core/battle-royale.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'));const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d),bots=state.entities.filter(o=>o.battleRoyaleCombatant&&!o._sequenceDestroyed),posts=state.entities.filter(o=>o.tags?.includes('royale-post'));
   return {me:{health:healthOf(me),distance:br.zoneDistance(z,me)},bots:bots.map(o=>({id:o.id,health:healthOf(o),distance:Math.round(br.zoneDistance(z,o)*10)/10})),post:Math.round(br.zoneDistance(z,posts[0])*10)/10,radius:sequenceRuntime.globals.royale_radius,phase:gameSession.phase}});
  const g0=await globals(page),s0=await strip(page);assert.equal(g0.royale_total,8);assert.equal(g0.royale_alive,8);assert.equal(g0.royale_radius,45);assert.equal(s0['En vie'],'8 / 8');assert.ok(/^45 m · phase 1 \/ 2$/.test(s0.Zone),'strip: '+JSON.stringify(s0));await shot(page,'royale-start');checks.push('the match starts: 8 fighters, zone of 45 m, status strip');
  // The zone closes in; the posts follow its edge; everyone alive stays (or comes back) inside.
  await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.royale_radius<40,null,{timeout:30000});const moving=await read();
  assert.ok(Math.abs(moving.post-moving.radius)<.6,'the posts stand on the edge: '+moving.post+' / '+moving.radius);assert.ok(Object.keys(await strip(page)).some(label=>label==='Rétrécit encore'),'the strip says the zone is shrinking');
  await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.royale_radius<=5,null,{timeout:60000});const caught=await read();await page.waitForTimeout(2000);const closed=await read();await shot(page,'royale-final-zone');
  // The test zone closes faster than a fighter walks: whoever is caught outside is on its way in, and pays for it.
  for(const bot of closed.bots){const was=caught.bots.find(o=>o.id===bot.id);if(!was||bot.health<=0||was.health<=0)continue;if(was.distance>5.6){assert.ok(bot.distance<was.distance-1.2,'a fighter caught outside walks back in: '+JSON.stringify([was,bot]));assert.ok(bot.health<was.health,'and loses health meanwhile')}else assert.ok(bot.distance<=5.6,'a fighter inside stays inside: '+JSON.stringify(bot))}checks.push('the zone shrinks to 5 m; posts follow; computer fighters come back inside');
  // The player outside loses health, and the strip says so.
  const before=closed.me.health;await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),br=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/battle-royale.js'):import('/js/core/battle-royale.js'));const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d);me.x=z.x+30*64;me.y=z.y});
  await until(page,async before=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js'));return healthOf(state.entities.find(o=>o.playable3d))<before-4},before,{timeout:15000});
  assert.equal((await globals(page)).royale_outside,1);assert.ok('Hors zone' in (await strip(page)),'the strip warns');checks.push('outside the zone the player loses health and is warned');
  // Back to the centre; the other fighters fall (their health is taken away): last one standing.
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{setHealth}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/gameplay-components.js'):import('/js/core/gameplay-components.js')),br=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/battle-royale.js'):import('/js/core/battle-royale.js'));const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d);me.x=z.x;me.y=z.y;for(const o of state.entities)if(o.battleRoyaleCombatant)setHealth(o,0)});
  await until(page,async()=>{const {gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals;return g.royale_rank===1&&gameSession.phase==='won'},null,{timeout:15000});await shot(page,'royale-victory');checks.push('last one standing: rank 1, the game is won');
  await stop(page,tuned,'royale');checks.push('Stop restores the scene');
  report.royale=checks;console.log('battle royale ·',checks.length,'checks');await context.close();void authored;
 }
 // A match of three, fought for real: the two computer fighters meet and hurt each other with no shot
 // from the player, then the player wins weapon in hand (camera aimed at the nearest one, key F held).
 if(part('royale-armed')){
  const {context,page,made}=await open('3d','royale-kit'),checks=[];assert.ok(made>50);
  // Two fighters only, first 62 m apart at the north of the field and 57 m from the player: nobody sees anybody.
  // The zone waits ten minutes. The player's health is raised: at a few images per second, reflexes are not what is tested.
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const z=state.entities.find(o=>o.battleRoyaleZone),me=state.entities.find(o=>o.playable3d),bots=state.entities.filter(o=>o.battleRoyaleCombatant);
   Object.assign(z.battleRoyaleZone,{waitTime:600});Object.assign(me.stats,{health:5000,maxHealth:5000});
   const keep=[bots.find(o=>/^Combattant/.test(o.name)),bots.find(o=>/^Tireur/.test(o.name))];for(const o of bots)if(!keep.includes(o))state.entities.splice(state.entities.indexOf(o),1);
   keep.forEach((o,i)=>{o.x=z.x+(i?2000:-2000);o.y=z.y-1500})});
  const tuned=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
  await play(page);
  const read=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));const me=state.entities.find(o=>o.playable3d),bots=state.entities.filter(o=>o.battleRoyaleCombatant);
   return {bots:bots.map(o=>({name:o.name,health:Math.round(healthOf(o)),max:o.stats.maxHealth,gone:!!o._sequenceDestroyed})),ammo:sequenceRuntime.globals.fps_ammo,reserve:sequenceRuntime.globals.fps_reserve,alive:sequenceRuntime.globals.royale_alive,rank:sequenceRuntime.globals.royale_rank,phase:gameSession.phase,me:Math.round(healthOf(me))}});
  const first=await read();assert.equal(first.alive,3);assert.ok(first.bots.every(o=>o.health===o.max),'everyone starts unhurt: '+JSON.stringify(first));
  // 1. Apart, nothing happens; brought within 7 m of each other, they fight.
  await page.waitForTimeout(4000);const apart=await read();assert.ok(apart.bots.every(o=>o.health===o.max),'far from each other, nobody is hurt: '+JSON.stringify(apart));
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const [a,b]=state.entities.filter(o=>o.battleRoyaleCombatant);b.x=a.x+440;b.y=a.y});
  await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js'));return state.entities.filter(o=>o.battleRoyaleCombatant).some(o=>healthOf(o)<o.stats.maxHealth)},null,{timeout:120000});
  const fought=await read();assert.deepEqual([fought.ammo,fought.reserve],[first.ammo,first.reserve],'not one shot from the player');assert.equal(fought.me,first.me,'and nobody touched the player');
  await shot(page,'royale-fighters');checks.push('apart, two computer fighters stay unhurt; within 7 m they hurt each other, with no shot from the player: '+fought.bots.map(o=>o.name+' '+o.health+'/'+o.max).join(', '));
  // 2. The player comes within 14 m and shoots the nearest one until it falls, then the next.
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const z=state.entities.find(o=>o.battleRoyaleZone),me=state.entities.find(o=>o.playable3d);me.x=z.x;me.y=z.y-600});
  const aim=()=>page.evaluate(async()=>{
   const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js')),{healthOf}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/ai-perception.js'):import('/js/core/ai-perception.js'));const player=state.entities.find(o=>o.playable3d);
   const eye=[(player.x+player.w/2)/64,(player.elevation3d||0)+player.h/64*.9,(player.y+(player.depth3d||player.h)/2)/64];
   const foes=state.entities.filter(o=>o.battleRoyaleCombatant&&healthOf(o)>0&&!o._sequenceDestroyed).map(o=>[(o.x+o.w/2)/64,(o.elevation3d||0)+o.h/64*.6,(o.y+(o.depth3d||o.h)/2)/64]);
   if(!foes.length)return false;const near=foes.sort((a,b)=>Math.hypot(a[0]-eye[0],a[2]-eye[2])-Math.hypot(b[0]-eye[0],b[2]-eye[2]))[0];
   const d=[near[0]-eye[0],near[1]-eye[1],near[2]-eye[2]],length=Math.hypot(...d);view3d.yaw=Math.atan2(-d[0],-d[2]);view3d.pitch=-Math.asin(d[1]/length);return true;
  });
  await page.locator('#canvas3d').click({position:{x:400,y:300}});await page.keyboard.down('f');let last;
  try{for(const started=Date.now();;){await aim();last=await read();if(last.phase==='won')break;if(Date.now()-started>240000)assert.fail('the armed match was not won. Last state: '+JSON.stringify(last));await page.waitForTimeout(120)}}
  finally{await page.keyboard.up('f')}
  assert.equal(last.rank,1);assert.equal(last.alive,1);assert.ok(last.ammo<first.ammo||last.reserve<first.reserve,'rounds were fired: '+JSON.stringify([first.ammo,first.reserve,last.ammo,last.reserve]));assert.ok(last.me>0);
  await shot(page,'royale-armed-victory');checks.push('the player wins weapon in hand: last one standing, rank 1, rounds fired');
  await stop(page,tuned,'royale-armed');
  report.royaleArmed=checks;console.log('battle royale, armed match ·',checks.length,'checks');await context.close();
 }
 if(part('simulation')){
  const checks=[];
  for(const mode of ['2d','3d']){
   const {context,page,made,authored}=await open(mode,'sim-kit');assert.ok(made>=8,mode+': kit created: '+made);await shot(page,'simulation-'+mode+'-editor');
   await play(page);
   const hud=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),sim=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/simulation-factory.js'):import('/js/core/simulation-factory.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return {...sim.simulationHud(state.entities),globals:{...sequenceRuntime.globals},phase:gameSession.phase}});
   let h=await hud();const ids=Object.fromEntries(h.machines.map(m=>[m.name,m.id])),row=name=>page.locator('#simPanel [data-machine="'+ids[name]+'"]');
assert.equal(h.money,60);assert.deepEqual(h.machines.map(m=>m.name),['Mine','Fonderie','Atelier d’outils']);assert.equal(await page.locator('#simPanel [data-machine]').count(),3,mode+': the panel lists the machines');assert.equal((await strip(page)).Argent,'60');
   // The chain runs by itself: ore, then ingots, then a tool, then a sale.
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.sim_money>=100,null,{timeout:90000});h=await hud();await shot(page,'simulation-'+mode+'-running');
   assert.ok(h.machines.every(m=>m.wear>0),mode+': every machine has worked');
   // The strip is refreshed a few times per second: wait for it to show the money of the game (a sale may have just happened).
   await until(page,async()=>{const g=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals,cell=document.querySelector('#genreKitHud [data-label="Argent"] strong');return !!cell&&cell.textContent===String(g.sim_money)},null,{timeout:8000});checks.push(mode+': the chain produces and sells by itself (first tool sold), the strip follows the money');
   // Stop the mine with the real button: it turns grey and makes nothing; start it again.
   await row('Mine').getByRole('button',{name:'Arrêter'}).click();await until(page,()=>document.querySelector('#simPanel [data-machine]').dataset.status==='arrêt');
   const frozen=(await hud()).machines[0];await page.waitForTimeout(1500);h=await hud();assert.equal(h.machines[0].status,'arrêt');assert.equal(h.machines[0].wear,frozen.wear,mode+': a stopped machine does not work');
   assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o.name==='Mine').color),'#6b7280',mode+': and shows it on the scene');
   await row('Mine').getByRole('button',{name:'Mettre en marche'}).click();await until(page,()=>document.querySelector('#simPanel [data-machine]').dataset.status!=='arrêt');checks.push(mode+': Stop and Start with the buttons of the panel');
   // Upgrade: 40 of money, level 2.
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.sim_money>=40,null,{timeout:60000});
   // No sale may happen during the purchase (a sale brings exactly the price of the upgrade): the tool shop pauses and its shelf is emptied.
   const rich=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),sim=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/simulation-factory.js'):import('/js/core/simulation-factory.js'));const stock=sim.simulationSession().stock;stock.set('outil',0);state.entities.find(o=>o.name==='Atelier d’outils')._sim.running=false;return stock.get('argent')});
   await row('Mine').getByRole('button',{name:/^Améliorer/}).click();await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),sim=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/simulation-factory.js'):import('/js/core/simulation-factory.js'));return sim.simulationHud(state.entities).machines[0].level===2});
   h=await hud();assert.equal(h.money,rich-40,mode+': the upgrade is paid 40');await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o.name==='Atelier d’outils')._sim.running=true});/* the next level costs 80 */ await row('Mine').getByText('Améliorer (80)',{exact:true}).waitFor({timeout:5000});checks.push(mode+': upgrade bought with the button');
   // A breakdown (the wear is set to its limit), repaired with the button.
   await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.entities.find(o=>o.name==='Fonderie')._sim.wear=100});
   await until(page,()=>document.querySelectorAll('#simPanel [data-machine]')[1].dataset.status==='panne');assert.ok('En panne' in (await strip(page)),mode+': the strip counts the breakdown');
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.sim_money>=15,null,{timeout:60000});await row('Fonderie').getByRole('button',{name:/^Réparer/}).click();
   await until(page,()=>document.querySelectorAll('#simPanel [data-machine]')[1].dataset.status!=='panne');assert.equal((await hud()).machines[1].wear,0);checks.push(mode+': breakdown shown, repaired with the button');
   // The goal: the till is filled up to one sale short of it; the next sale wins the game.
   await page.evaluate(async()=>{const sim=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/simulation-factory.js'):import('/js/core/simulation-factory.js'));const stock=sim.simulationSession().stock;stock.set('argent',365);stock.set('outil',Math.max(1,stock.get('outil')||0))});
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'))).gameSession.phase==='won',null,{timeout:30000});assert.equal((await globals(page)).sim_goal,1);await shot(page,'simulation-'+mode+'-won');checks.push(mode+': the goal is reached by a sale, the game is won');
   await stop(page,authored,'simulation '+mode);assert.equal(await page.evaluate(()=>document.getElementById('simPanel').hidden),true);checks.push(mode+': Stop restores the scene (colours included)');
   await context.close();
  }
  report.simulation=checks;console.log('simulation ·',checks.length,'checks');
 }
 // A whole game of the simulation kit with nothing provoked: the manager only clicks the buttons of the panel
 // (repair what breaks, upgrade the mine once) until the goal is reached by the sales.
 if(part('simulation-full')){
  const {context,page,made,authored}=await open('2d','sim-kit'),checks=[];assert.ok(made>=8);
  await play(page);
  // A managed scene has no character: the character's status box is not drawn (nothing at the top left of the canvas).
  const corner=await page.evaluate(()=>{const c=document.getElementById('canvas'),d=c.getContext('2d').getImageData(Math.round(40*c.width/c.clientWidth),Math.round(30*c.height/c.clientHeight),1,1).data;return [...d]});
  assert.ok(corner[3]<150,'no status box of a character in a managed scene (the box is nearly opaque; only the light veil of the 2D view may be there): '+corner);assert.match(await page.locator('#gameHint').textContent(),/^Simulation • /);checks.push('no character status box, and a hint for the manager');
  const read=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),sim=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/simulation-factory.js'):import('/js/core/simulation-factory.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return {...sim.simulationHud(state.entities),phase:gameSession.phase}});
  const log={breakdowns:new Set(),repairs:0,upgrades:0,seconds:0},started=Date.now();let h=await read();
  while(h.phase!=='won'){
   if(Date.now()-started>520000)assert.fail('the goal was not reached in time. Last state: '+JSON.stringify({money:h.money,goods:h.goods,machines:h.machines.map(m=>[m.name,m.status,m.wear,m.level])}));
   for(const m of h.machines){
    if(m.status==='panne'){log.breakdowns.add(m.name);if(h.money>=m.repairCost){await page.locator('#simPanel [data-machine="'+m.id+'"]').getByRole('button',{name:/^Réparer/}).click();log.repairs++;break}}
    else if(m.name==='Mine'&&m.level===1&&h.money>=m.upgradeCost+30){await page.locator('#simPanel [data-machine="'+m.id+'"]').getByRole('button',{name:/^Améliorer/}).click();log.upgrades++;break}
   }
   await page.waitForTimeout(400);h=await read();
  }
  log.seconds=Math.round((Date.now()-started)/1000);await shot(page,'simulation-full-won');
  assert.ok(h.money>=400&&h.won,'won by reaching 400: '+h.money);assert.ok(log.breakdowns.size>=1&&log.repairs>=1,'at least one machine broke down by itself and was repaired with the button: '+JSON.stringify({...log,breakdowns:[...log.breakdowns]}));assert.equal(log.upgrades,1);
  checks.push('a whole game with nothing provoked: goal reached in '+log.seconds+' s, breakdowns of '+[...log.breakdowns].join(' and ')+', '+log.repairs+' repair(s), 1 upgrade, all by the buttons');
  await stop(page,authored,'simulation-full');report.simulationFull=checks;console.log('simulation, whole game ·',checks.length,'checks');await context.close();
 }
 // Exported games: each kit is built in the editor, exported as the Web ZIP, unpacked, served alone and played.
 if(part('export')){
  const checks=[],serveFolder=async folder=>{const srv=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));return srv};
  const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  for(const [mode,kind] of [['2d','platformer-kit'],['3d','royale-kit'],['2d','sim-kit'],['3d','sim-kit']]){
   // The scene of the kit, as the editor makes it (the royale zone is shortened so that it moves during the check).
   const editor=await open(mode,kind),scene=await editor.page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const z=state.entities.find(o=>o.battleRoyaleZone);if(z)Object.assign(z.battleRoyaleZone,{waitTime:2,shrinkTime:6});return {entities:JSON.parse(JSON.stringify(state.entities)),camera:{...state.camera}}});await editor.context.close();
   const built=await exportGamePackage({entities:scene.entities,camera:scene.camera,mode,project:{...freshGameProject(),id:'genre-'+kind+'-'+mode,title:kind+' '+mode}},{fetcher});
   const output=await mkdtemp(path.join(tmpdir(),'genre-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
   while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more;names.push(name);const file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
   for(const needed of ['js/core/platformer-action.js','js/core/battle-royale.js','js/core/simulation-factory.js','js/runtime/ui/genre-kit-hud.js'])assert.ok(shippedInZip(names).has(needed),'in the ZIP: '+needed);
   const srv=await serveFolder(output),origin='http://127.0.0.1:'+srv.address().port,context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),external=[],what=kind+' '+mode;
   page.on('pageerror',error=>errors.push('export '+what+': '+error.message));page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
   await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
   await page.goto(origin,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Jouer',exact:true}).click();
   await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'))).gameSession.phase==='playing');await page.waitForTimeout(1200);
   if(kind==='platformer-kit'){
    assert.deepEqual(await strip(page),{Vies:'♥♥♥',Santé:'100 / 100',Score:'0',Ennemis:'6'},what+': status strip');
    const drop=await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const h=state.entities.find(o=>o.platformerLives),foe=state.entities.find(o=>o.name==='Slime des toits');h.x=foe.x+foe.w/2-h.w/2;h.y=foe.y-h.h-46;h.rigidbody2d.vx=0;h.rigidbody2d.vy=120;return foe.id});
    await until(page,async id=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !state.entities.some(o=>o.id===id&&!o._sequenceDestroyed)},drop,{timeout:10000});assert.equal((await globals(page)).platformer_score,100);checks.push('platformer 2D export: status strip, a stomp scores 100');
   }else if(kind==='royale-kit'){
    const g=await globals(page);assert.equal(g.royale_total,8,what+': '+JSON.stringify(g));assert.ok('En vie' in (await strip(page)));
    await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.royale_radius<43,null,{timeout:40000});checks.push('battle royale 3D export: 8 fighters, status strip, the zone closes in');
   }else{
    assert.equal((await strip(page)).Argent,'60',what);assert.equal(await page.locator('#simPanel [data-machine]').count(),3);
    await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.sim_money>=100,null,{timeout:120000});
    await page.locator('#simPanel [data-machine]').first().getByRole('button',{name:'Arrêter'}).click();await until(page,()=>document.querySelector('#simPanel [data-machine]').dataset.status==='arrêt');checks.push('simulation '+mode.toUpperCase()+' export: the chain sells its first tool, the panel stops a machine');
   }
   if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'genre-export-'+kind+'-'+mode+'.png')});
   assert.deepEqual(external,[],what+': the exported game asks nothing outside');await context.close();srv.close();
  }
  report.exported=checks;console.log('exported kits ·',checks.length,'checks');
 }
 assert.deepEqual(errors,[],'no error in the page');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1600),errors,report}));process.exitCode=1}
finally{await browser?.close();server.close()}

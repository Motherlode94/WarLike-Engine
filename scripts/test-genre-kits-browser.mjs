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
 if(part('royale')){
  const {context,page,made,authored}=await open('3d','royale-kit'),checks=[];assert.ok(made>50,'kit created: '+made);await shot(page,'royale-editor');
  // A short match for the test: the zone moves after 3 s, each shrink lasts 4 s. The player, who does not
  // play here, stands at the centre and cannot be killed, so that the match lasts until its end.
  await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');const z=state.entities.find(o=>o.battleRoyaleZone),me=state.entities.find(o=>o.playable3d);Object.assign(z.battleRoyaleZone,{waitTime:3,shrinkTime:4,phases:2,damagePerSecond:10,damageGrowth:0});Object.assign(me,{x:z.x,y:z.y});Object.assign(me.stats,{health:100000,maxHealth:100000})});
  const tuned=await page.evaluate(async()=>JSON.stringify((await import('/js/core/state.js')).state.entities));
  await play(page);
  const read=()=>page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{healthOf}=await import('/js/core/ai-perception.js'),br=await import('/js/core/battle-royale.js'),{gameSession}=await import('/js/core/game-session.js'),{sequenceRuntime}=await import('/js/core/logic-sequences.js');const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d),bots=state.entities.filter(o=>o.battleRoyaleCombatant&&!o._sequenceDestroyed),posts=state.entities.filter(o=>o.tags?.includes('royale-post'));
   return {me:{health:healthOf(me),distance:br.zoneDistance(z,me)},bots:bots.map(o=>({id:o.id,health:healthOf(o),distance:Math.round(br.zoneDistance(z,o)*10)/10})),post:Math.round(br.zoneDistance(z,posts[0])*10)/10,radius:sequenceRuntime.globals.royale_radius,phase:gameSession.phase}});
  const g0=await globals(page),s0=await strip(page);assert.equal(g0.royale_total,8);assert.equal(g0.royale_alive,8);assert.equal(g0.royale_radius,45);assert.equal(s0['En vie'],'8 / 8');assert.ok(/^45 m · phase 1 \/ 2$/.test(s0.Zone),'strip: '+JSON.stringify(s0));await shot(page,'royale-start');checks.push('the match starts: 8 fighters, zone of 45 m, status strip');
  // The zone closes in; the posts follow its edge; everyone alive stays (or comes back) inside.
  await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.royale_radius<40,null,{timeout:30000});const moving=await read();
  assert.ok(Math.abs(moving.post-moving.radius)<.6,'the posts stand on the edge: '+moving.post+' / '+moving.radius);assert.ok(Object.keys(await strip(page)).some(label=>label==='Rétrécit encore'),'the strip says the zone is shrinking');
  await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.royale_radius<=5,null,{timeout:60000});const caught=await read();await page.waitForTimeout(2000);const closed=await read();await shot(page,'royale-final-zone');
  // The test zone closes faster than a fighter walks: whoever is caught outside is on its way in, and pays for it.
  for(const bot of closed.bots){const was=caught.bots.find(o=>o.id===bot.id);if(!was||bot.health<=0||was.health<=0)continue;if(was.distance>5.6){assert.ok(bot.distance<was.distance-1.2,'a fighter caught outside walks back in: '+JSON.stringify([was,bot]));assert.ok(bot.health<was.health,'and loses health meanwhile')}else assert.ok(bot.distance<=5.6,'a fighter inside stays inside: '+JSON.stringify(bot))}checks.push('the zone shrinks to 5 m; posts follow; computer fighters come back inside');
  // The player outside loses health, and the strip says so.
  const before=closed.me.health;await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),br=await import('/js/core/battle-royale.js');const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d);me.x=z.x+30*64;me.y=z.y});
  await until(page,async before=>{const {state}=await import('/js/core/state.js'),{healthOf}=await import('/js/core/ai-perception.js');return healthOf(state.entities.find(o=>o.playable3d))<before-4},before,{timeout:15000});
  assert.equal((await globals(page)).royale_outside,1);assert.ok('Hors zone' in (await strip(page)),'the strip warns');checks.push('outside the zone the player loses health and is warned');
  // Back to the centre; the other fighters fall (their health is taken away): last one standing.
  await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),{setHealth}=await import('/js/core/gameplay-components.js'),br=await import('/js/core/battle-royale.js');const z=br.zoneOwner(state.entities),me=state.entities.find(o=>o.playable3d);me.x=z.x;me.y=z.y;for(const o of state.entities)if(o.battleRoyaleCombatant)setHealth(o,0)});
  await until(page,async()=>{const {gameSession}=await import('/js/core/game-session.js'),g=(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals;return g.royale_rank===1&&gameSession.phase==='won'},null,{timeout:15000});await shot(page,'royale-victory');checks.push('last one standing: rank 1, the game is won');
  await stop(page,tuned,'royale');checks.push('Stop restores the scene');
  report.royale=checks;console.log('battle royale ·',checks.length,'checks');await context.close();void authored;
 }
 if(part('simulation')){
  const checks=[];
  for(const mode of ['2d','3d']){
   const {context,page,made,authored}=await open(mode,'sim-kit');assert.ok(made>=8,mode+': kit created: '+made);await shot(page,'simulation-'+mode+'-editor');
   await play(page);
   const hud=()=>page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),sim=await import('/js/core/simulation-factory.js'),{sequenceRuntime}=await import('/js/core/logic-sequences.js'),{gameSession}=await import('/js/core/game-session.js');return {...sim.simulationHud(state.entities),globals:{...sequenceRuntime.globals},phase:gameSession.phase}});
   let h=await hud();const ids=Object.fromEntries(h.machines.map(m=>[m.name,m.id])),row=name=>page.locator('#simPanel [data-machine="'+ids[name]+'"]');
assert.equal(h.money,60);assert.deepEqual(h.machines.map(m=>m.name),['Mine','Fonderie','Atelier d’outils']);assert.equal(await page.locator('#simPanel [data-machine]').count(),3,mode+': the panel lists the machines');assert.equal((await strip(page)).Argent,'60');
   // The chain runs by itself: ore, then ingots, then a tool, then a sale.
   await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.sim_money>=100,null,{timeout:90000});h=await hud();await shot(page,'simulation-'+mode+'-running');
   assert.ok(h.machines.every(m=>m.wear>0),mode+': every machine has worked');assert.equal((await strip(page)).Argent,String(h.money));checks.push(mode+': the chain produces and sells by itself (first tool sold)');
   // Stop the mine with the real button: it turns grey and makes nothing; start it again.
   await row('Mine').getByRole('button',{name:'Arrêter'}).click();await until(page,()=>document.querySelector('#simPanel [data-machine]').dataset.status==='arrêt');
   const frozen=(await hud()).machines[0];await page.waitForTimeout(1500);h=await hud();assert.equal(h.machines[0].status,'arrêt');assert.equal(h.machines[0].wear,frozen.wear,mode+': a stopped machine does not work');
   assert.equal(await page.evaluate(async()=>(await import('/js/core/state.js')).state.entities.find(o=>o.name==='Mine').color),'#6b7280',mode+': and shows it on the scene');
   await row('Mine').getByRole('button',{name:'Mettre en marche'}).click();await until(page,()=>document.querySelector('#simPanel [data-machine]').dataset.status!=='arrêt');checks.push(mode+': Stop and Start with the buttons of the panel');
   // Upgrade: 40 of money, level 2.
   await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.sim_money>=40,null,{timeout:60000});
   // No sale may happen during the purchase (a sale brings exactly the price of the upgrade): the tool shop pauses and its shelf is emptied.
   const rich=await page.evaluate(async()=>{const {state}=await import('/js/core/state.js'),sim=await import('/js/core/simulation-factory.js');const stock=sim.simulationSession().stock;stock.set('outil',0);state.entities.find(o=>o.name==='Atelier d’outils')._sim.running=false;return stock.get('argent')});
   await row('Mine').getByRole('button',{name:/^Améliorer/}).click();await until(page,async()=>{const {state}=await import('/js/core/state.js'),sim=await import('/js/core/simulation-factory.js');return sim.simulationHud(state.entities).machines[0].level===2});
   h=await hud();assert.equal(h.money,rich-40,mode+': the upgrade is paid 40');await page.evaluate(async()=>{(await import('/js/core/state.js')).state.entities.find(o=>o.name==='Atelier d’outils')._sim.running=true});/* the next level costs 80 */ await row('Mine').getByText('Améliorer (80)',{exact:true}).waitFor({timeout:5000});checks.push(mode+': upgrade bought with the button');
   // A breakdown (the wear is set to its limit), repaired with the button.
   await page.evaluate(async()=>{const {state}=await import('/js/core/state.js');state.entities.find(o=>o.name==='Fonderie')._sim.wear=100});
   await until(page,()=>document.querySelectorAll('#simPanel [data-machine]')[1].dataset.status==='panne');assert.ok('En panne' in (await strip(page)),mode+': the strip counts the breakdown');
   await until(page,async()=>(await import('/js/core/logic-sequences.js')).sequenceRuntime.globals.sim_money>=15,null,{timeout:60000});await row('Fonderie').getByRole('button',{name:/^Réparer/}).click();
   await until(page,()=>document.querySelectorAll('#simPanel [data-machine]')[1].dataset.status!=='panne');assert.equal((await hud()).machines[1].wear,0);checks.push(mode+': breakdown shown, repaired with the button');
   // The goal: the till is filled up to one sale short of it; the next sale wins the game.
   await page.evaluate(async()=>{const sim=await import('/js/core/simulation-factory.js');const stock=sim.simulationSession().stock;stock.set('argent',365);stock.set('outil',Math.max(1,stock.get('outil')||0))});
   await until(page,async()=>(await import('/js/core/game-session.js')).gameSession.phase==='won',null,{timeout:30000});assert.equal((await globals(page)).sim_goal,1);await shot(page,'simulation-'+mode+'-won');checks.push(mode+': the goal is reached by a sale, the game is won');
   await stop(page,authored,'simulation '+mode);assert.equal(await page.evaluate(()=>document.getElementById('simPanel').hidden),true);checks.push(mode+': Stop restores the scene (colours included)');
   await context.close();
  }
  report.simulation=checks;console.log('simulation ·',checks.length,'checks');
 }
 assert.deepEqual(errors,[],'no error in the page');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:String(error?.stack||error).slice(0,1600),errors,report}));process.exitCode=1}
finally{await browser?.close();server.close()}

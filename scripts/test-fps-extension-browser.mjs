// Real-browser check of the FPS extension, played in the editor on the starter kit:
// HUD, weapon on screen, weapon keys and wheel, firing, grenades, pickups, waves with
// two enemy models, victory, and Stop restoring the authored scene.
// Usage: node scripts/test-fps-extension-browser.mjs   (WARLIKE_CHROMIUM=/path/to/chrome)
//
// Nothing here depends on luck or on how fast the machine is: the player cannot die
// during the test, the camera is aimed at a chosen enemy before firing, and every
// wait is on a state of the game, never on a duration. (An earlier private version
// waited for an enemy to walk into the line of fire before the player's health fell
// under a limit; measured over 14 runs, the first kill came with 44 to 100 health
// left, one enemy hit away from failing twice.)
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
// Waits for a condition read inside the page. page.waitForFunction does not await an async
// predicate (a pending promise counts as true at once): poll with evaluate instead.
const untilPage=async(page,predicate,arg,{timeout=30000}={})=>{const end=Date.now()+timeout;for(;;){if(await page.evaluate(predicate,arg))return;if(Date.now()>end)throw Error('Attente dépassée : '+String(predicate).slice(0,160));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{try{let file=path.join(root,decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const report={checks:[]};let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const page=await (await browser.newContext({viewport:{width:1400,height:900}})).newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&!/404/.test(message.text()))errors.push(message.text().slice(0,200))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('FPS extension','3d')});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // The kit, as the menu creates it. The player is made unkillable for the test only.
 const kit=await page.evaluate(async()=>{
  const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));
  if(!createSceneItem('fps-kit'))throw Error('kit');const player=state.entities.find(o=>o.playable3d);player.stats.maxHealth=player.stats.health=1e6;
  // Ammunition comes back after 2 s instead of 20, so that the test can watch it return.
  for(const o of state.entities)if(o.fpsPickup?.kind==='ammo')o.fpsPickup.respawn=2;notify();
  return {objects:state.entities.length,models:state.entities.filter(o=>o.enabled===false).map(o=>o.name)};
 });
 assert.equal(kit.objects,19);assert.deepEqual(kit.models,['Modèle · Assaillant','Modèle · Tireur']);
 const authored=await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities));
 await page.locator('#play').click();await untilPage(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);
 const snap=()=>page.evaluate(async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),fps=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/fps-extension.js'):import('/js/core/fps-extension.js'));
  const g=sequenceRuntime.globals,player=state.entities.find(o=>o.playable3d),hud=document.querySelector('.warlike-fps-hud'),view=hud?.querySelector('.fps-viewmodel'),loadout=fps.fpsLoadoutOf(player);
  let painted=0;if(view&&!view.hidden&&view.width){const data=view.getContext('2d').getImageData(Math.round(view.width*.45),Math.round(view.height*.45),Math.round(view.width*.55),Math.round(view.height*.55)).data;for(let i=3;i<data.length;i+=16)if(data[i]>40)painted++}
  const foes=state.entities.filter(o=>o.fpsWaveOwner&&o.stats.health>0&&!o._sequenceDestroyed);
  return {time:sequenceRuntime.time,phase:gameSession.phase,weapon:g.fps_weapon,ammo:g.fps_ammo,reserve:g.fps_reserve,grenades:g.fps_grenades,wave:g.fps_wave,enemies:g.fps_enemies,kills:g.fps_kills||0,painted,
   slots:loadout.slots.map(slot=>slot.preset).join(' '),shooters:foes.filter(o=>o.combat).length,flying:state.entities.filter(o=>o.fpsGrenade&&!o.fpsGrenade.exploded).length,ammoPickups:state.entities.filter(o=>o.fpsPickup?.kind==='ammo'&&o.visible!==false&&!o._fpsPickupAway).length,
   zone:player._fpsHitmarker?.zone||null,feed:(player._fpsKillfeed||[]).map(kill=>kill.zone).join(' '),scriptErrors:sequenceRuntime.errors.length,
   hud:hud&&!hud.hidden?{magazine:hud.querySelector('.fps-ammo b')?.textContent,name:hud.querySelector('.fps-ammo small')?.textContent,slots:[...hud.querySelectorAll('.fps-slots li')].map(li=>li.textContent+(li.className?'*':'')).join(' | '),wave:hud.querySelector('.fps-wave')?.textContent,notice:hud.querySelector('.fps-notice')?.textContent,grenades:hud.querySelector('.fps-grenades')?.textContent}:null};
 });
 // Waits for a state of the game; fails with what the game looked like when time ran out.
 const until=async(what,test,timeout=120000)=>{const started=Date.now();for(;;){const view=await snap();if(test(view))return view;if(Date.now()-started>timeout)assert.fail(what+' — never happened. Last state: '+JSON.stringify(view));await page.waitForTimeout(150)}};
 const press=async(key,what,test)=>{await page.keyboard.press(key);return until(what,test,20000)};
 // --- HUD and weapon on screen before the first wave.
 let view=await until('the game runs with its HUD',v=>v.time>0&&!!v.hud&&v.painted>0);
 assert.equal(view.hud.magazine,'30');assert.equal(view.hud.name,'Fusil d’assaut');assert.match(view.hud.slots,/^1 · Fusil d’assaut\* \| 2 · Pistolet \| 3 · Fusil à pompe$/);assert.equal(view.hud.grenades,'✹ 3 · G');assert.ok(view.painted>400,'the weapon is drawn on screen');
 report.checks.push('HUD: magazine, weapon list, grenade counter, weapon drawn on screen');
 // --- Weapon keys (QWERTY row and the same key of an AZERTY keyboard), then the wheel.
 view=await press('2','key 2 puts the pistol in hand',v=>v.weapon==='pistol'&&v.hud?.name==='Pistolet');assert.match(view.hud.slots,/2 · Pistolet\*/);
 view=await press('"','the AZERTY key of slot 3 puts the shotgun in hand',v=>v.weapon==='shotgun');
 await page.evaluate(()=>document.getElementById('canvas3d').dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true,cancelable:true})));
 view=await until('the wheel goes to the next weapon',v=>v.weapon==='assaultRifle',20000);
 report.checks.push('weapon keys 2 and « " », mouse wheel');
 // --- First wave: assailants only.
 view=await until('the first wave comes out',v=>v.wave===1&&v.enemies===3);assert.equal(view.shooters,0,'no shooter in the first wave');assert.match(view.hud.wave,/^Vague 1 \/ 3 · 3 ennemis$/);
 // --- Firing: the camera is aimed at the chest of the nearest enemy, then F is held until it falls.
 const aim=()=>page.evaluate(async()=>{
  const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{view3d}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'));const player=state.entities.find(o=>o.playable3d);
  const eye=[(player.x+player.w/2)/64,(player.elevation3d||0)+player.h/64*.9,(player.y+(player.depth3d||player.h)/2)/64];
  const foes=state.entities.filter(o=>o.fpsWaveOwner&&o.stats.health>0&&!o._sequenceDestroyed).map(o=>({o,at:[(o.x+o.w/2)/64,(o.elevation3d||0)+o.h/64*.6,(o.y+(o.depth3d||o.h)/2)/64]}));
  if(!foes.length)return false;const near=foes.sort((a,b)=>Math.hypot(a.at[0]-eye[0],a.at[2]-eye[2])-Math.hypot(b.at[0]-eye[0],b.at[2]-eye[2]))[0].at;
  const d=[near[0]-eye[0],near[1]-eye[1],near[2]-eye[2]],length=Math.hypot(...d);view3d.yaw=Math.atan2(-d[0],-d[2]);view3d.pitch=-Math.asin(d[1]/length);return true;
 });
 const before=await snap();await page.keyboard.down('f');
 try{for(const started=Date.now();;){await aim();view=await snap();if(view.kills>before.kills)break;if(Date.now()-started>120000)assert.fail('firing at an aimed enemy killed nothing. Last state: '+JSON.stringify(view));await page.waitForTimeout(120)}}
 finally{await page.keyboard.up('f')}
 assert.ok(view.ammo<30||view.reserve<120,'rounds were fired');assert.ok(['head','body','limb'].includes(view.zone),'hits register in a zone: '+view.zone);
 report.checks.push('firing: aimed enemy killed, zone '+view.zone);
 // --- Grenade: looking at the ground, one press; it becomes an object, then explodes.
 await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/viewport-3d-shared.js'):import('/js/core/viewport-3d-shared.js'))).view3d.pitch=.75});
 view=await press('g','a grenade is thrown',v=>v.grenades===2&&v.flying===1);assert.equal(view.hud.grenades,'✹ 2 · G');
 view=await until('the grenade explodes and leaves the scene',v=>v.flying===0,30000);
 report.checks.push('grenade thrown and exploded');
 // --- Pickups: the test puts the player on them.
 const stand=kind=>page.evaluate(async kind=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));const player=state.entities.find(o=>o.playable3d),target=state.entities.find(o=>o.fpsPickup?.kind===kind&&!o._sequenceDestroyed&&!o._fpsPickupAway);if(!target)return false;if(kind==='health')player.stats.health=player.stats.maxHealth-60;player.x=target.x;player.y=target.y;return true},kind);
 const reserve=(await snap()).reserve;assert.equal((await snap()).ammoPickups,2);assert.ok(await stand('ammo'));view=await until('ammunition is picked up',v=>v.reserve>reserve&&/munitions/.test(v.hud?.notice||''),20000);assert.equal(view.ammoPickups,1,'the pickup taken is away');
 assert.ok(await stand('health'));view=await until('health is picked up',v=>/santé/.test(v.hud?.notice||''),20000);
 view=await until('the ammunition comes back after its delay',v=>v.ammoPickups===2,30000);
 assert.ok(await stand('grenade'));view=await until('grenades are picked up',v=>v.grenades===4,20000);
 assert.ok(await stand('weapon'));view=await until('the weapon is picked up and in hand',v=>v.weapon==='smg'&&/4 · Pistolet-mitrailleur\*/.test(v.hud?.slots||''),20000);
 report.checks.push('pickups: ammunition (and its return), health, grenades, weapon');
 // --- Waves: the test finishes each wave; from the second, one enemy out of three is a shooter.
 const finish=()=>page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));for(const o of state.entities)if(o.fpsWaveOwner&&o.stats.health>0)o.stats.health=0});
 await finish();view=await until('the second wave comes out',v=>v.wave===2&&v.enemies===5);assert.equal(view.shooters,1,'one shooter among five');
 await finish();view=await until('the third wave comes out',v=>v.wave===3&&v.enemies===8);assert.equal(view.shooters,2,'two shooters among eight');
 await finish();view=await until('the game is won',v=>v.phase==='won');assert.equal(view.kills,16,'3 + 5 + 8 enemies');assert.equal(view.scriptErrors,0);
 report.checks.push('three waves (3, 5 with 1 shooter, 8 with 2), victory after 16 kills');
 // --- Stop: the authored scene comes back, strictly.
 await page.locator('#play').click();await untilPage(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);
 assert.equal(await page.evaluate(async()=>JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities)),authored,'Stop restores the authored scene');
 assert.equal(await page.evaluate(()=>document.querySelector('.warlike-fps-hud')?.hidden),true,'HUD hidden outside Play');
 report.checks.push('Stop restores the authored scene');
 assert.deepEqual(errors,[],'no page error');
 console.log(JSON.stringify({result:'PASS',report}));
}catch(error){console.error(JSON.stringify({result:'FAIL',error:error.stack||String(error),report}));process.exitCode=1}
finally{await browser?.close();server.close()}

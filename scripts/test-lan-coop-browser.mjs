// Real-browser check of the private LAN coop of an exported game: the game is built, its own Python
// server (python/lan_server.py, shipped in the export) is started from the game folder, and two
// browsers play it — a host and a guest — through the game's own « Coop locale » window.
// The game has two scenes, a persistent object with a Blueprint and a JavaScript script, and (in 2D) a Tilemap.
// A last part loads the editor itself through the LAN server of the engine folder.
// Usage: node scripts/test-lan-coop-browser.mjs [2d] [3d] [engine]   (needs python3 ; WARLIKE_CHROMIUM=/path/to/chrome).
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{try{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(root)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});
await new Promise(resolve=>editorServer.listen(0,'127.0.0.1',resolve));
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[],children=[];let browser;
const KEY='CLE-DU-SALON';
const seq=(event,key,instructions)=>({enabled:true,event,key,radius:96,interval:2,signal:'',once:false,conditions:[],instructions});
// The scenes: a menu that owns the keeper, a level where its ID belongs to another object.
function buildScenes(base,mode){
 const three=mode==='3d',box=(id,name,x,y,extra={})=>({...(three?{type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',depth3d:40,elevation3d:.4,collision3d:false}:{type:'object'}),id,name,x,y,w:40,h:40,color:'#8d99ae',...extra});
 const first=Math.max(...base.map(o=>o.id))+1,id=n=>first+n;
 const keeper=box(id(0),'Score',260,-120,{color:'#ffd166',persistAcrossScenes:true,sequences:[seq('keyDown','n',[{type:'loadScene',value:'level'}]),seq('keyDown','b',[{type:'loadScene',value:'menu'}])],
  webScripts:[{scriptId:'js-count',name:'Count.js',language:'javascript',values:{},source:'export const fields={ticks:0};\nexport function Update(ctx){ctx.fields.ticks++;ctx.Set("js_ticks",ctx.fields.ticks)}'}]});
 const menu=[...structuredClone(base),keeper,box(id(1),'Décor du menu',-200,60,{color:'#118ab2'}),
  ...(three?[]:[{id:id(2),name:'Tilemap 2D',type:'tilemap',x:-320,y:200,w:640,h:384,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:20,rows:12,cells:{'2,2':'grass','3,2':'grass','4,2':'earth'},visible:true}}])];
 const level=[...structuredClone(base),box(id(0),'Caisse',120,160),box(id(1),'Balise',-140,160,{color:'#06d6a0'})];
 return {menu,level,score:id(0)};
}
const watch=(page,name)=>{page.on('pageerror',error=>errors.push(name+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(name+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000)};
const look=page=>page.evaluate(async()=>{
 const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'));
 const mine=state.entities.find(o=>o._netPeerId===lanState.peerId),keeper=state.entities.find(o=>o.name==='Score');
 return {role:lanState.role,connected:lanState.connected,status:lanState.status,players:lanState.players.map(p=>p.name),scene:gameSession.currentSceneId,playing:state.playing,names:state.entities.map(o=>o.name),types:[...new Set(state.entities.map(o=>o.type))],
  ticks:lanState.role==='guest'?lanState.variables?.js_ticks:sequenceRuntime.globals.js_ticks,mine:mine&&{id:mine.id,name:mine.name,x:mine.x,y:mine.y},keeper:keeper?.id??null,actors:state.entities.filter(o=>o._netPeerId).map(o=>({name:o.name,remote:o._netRemote===true,x:o.x,y:o.y})),asked:!!document.getElementById('scriptTrustDialog')}});
const both=async(host,guest,scene,what)=>{for(const page of [host,guest])await waitForBrowserCondition(page,async scene=>{const {gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'));return gameSession.currentSceneId===scene&&state.entities.some(o=>o._netPeerId===lanState.peerId)&&state.entities.filter(o=>o._netPeerId).length===2},scene,{timeout:30000}).catch(error=>{throw Error(what+': '+error.message.slice(0,120))})};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
 const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
 for(const mode of ['2d','3d'])if(part(mode)){
  const checks=[],what='LAN '+mode;
  // ---- The player as the editor creates it (in 3D: a ground and the playable first-person character), then the export.
  const editor=await browser.newContext({viewport:{width:1200,height:800}}),author=await editor.newPage();watch(author,what+' editor');
  await author.goto('http://127.0.0.1:'+editorServer.address().port+'/',{waitUntil:'load'});await author.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
  await author.evaluate(async mode=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Coop '+mode,mode)},mode);if(await author.locator('#hubOverlay').isVisible())await author.locator('#hubClose').click();
  const base=await author.evaluate(async mode=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));replaceEntities([],'test');state.nextId=1;state.selected=[];if(mode==='2d'){Object.assign(state.camera,{x:0,y:0,zoom:1});createSceneItem('player-2d')}else{createSceneItem('plane');createSceneItem('fps-player')}notify();return {entities:JSON.parse(JSON.stringify(state.entities)),camera:{...state.camera}}},mode);
  await editor.close();const scenes=buildScenes(base.entities,mode),camera=base.camera;
  const built=await exportGamePackage({entities:scenes.menu,camera,mode,project:{...freshGameProject(),id:'coop-'+mode,title:'Coop '+mode,activeSceneId:'menu',startupSceneId:'menu',scenes:[{id:'level',name:'Niveau',entities:scenes.level,camera},{id:'menu',name:'Menu',entities:scenes.menu,camera}]}},{fetcher});
  const folder=await mkdtemp(path.join(tmpdir(),'coop-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip),names=[];let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(folder,name);names.push(name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
  for(const needed of ['python/lan_server.py','python/warlike.py','start-warlike-multi.cmd','game.json'])assert.ok(names.includes(needed),what+': in the ZIP: '+needed);
  // ---- The game's own server, started in the game folder as its LIRE-MOI says.
  const child=spawn('python3',['-u','python/lan_server.py','--host','127.0.0.1','--port','0','--key',KEY],{cwd:folder,stdio:['ignore','pipe','pipe']});children.push(child);
  const address=await new Promise((resolve,reject)=>{let out='';const timeout=setTimeout(()=>reject(Error('LAN server did not start: '+out)),10000);const read=data=>{out+=data;const match=out.match(/http:\/\/localhost:(\d+)\//);if(match){clearTimeout(timeout);resolve('http://127.0.0.1:'+match[1])}};child.stdout.on('data',read);child.stderr.on('data',read)});
  const open=async name=>{const context=await browser.newContext({viewport:{width:1100,height:700}}),page=await context.newPage(),refused=[];watch(page,what+' '+name);page.on('response',response=>{if(response.status()>=400)refused.push(response.status()+' '+new URL(response.url()).pathname)});await page.goto(address+'/',{waitUntil:'load'});return {context,page,refused}};
  const h=await open('host'),g=await open('guest'),host=h.page,guest=g.page;
  await host.getByRole('button',{name:'Jouer',exact:true}).waitFor();await guest.getByRole('button',{name:'Coop locale · Héberger / Rejoindre',exact:true}).waitFor();
  assert.deepEqual(h.refused,[],what+': the game server hands out every file the game asks for');assert.deepEqual(g.refused,[]);
  checks.push('the exported game starts from its own LAN server: nothing it asks for is refused');
  // ---- The room: a wrong key is refused, the right one opens it; the guest joins with the code.
  await host.getByRole('button',{name:'Coop locale · Héberger / Rejoindre',exact:true}).click();await host.locator('#lanName').fill('Hôte');
  await host.locator('#lanHostKey').fill('mauvaise-clé');await host.locator('#lanHost').click();await waitForBrowserCondition(host,async()=>!/Hors connexion|Connexion…/.test((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'))).lanState.status),null,{timeout:15000});
  let s=await look(host);assert.equal(s.connected,false,what+': a wrong key opens nothing: '+s.status);assert.equal(s.playing,false);
  await host.locator('#lanHostKey').fill(KEY);await host.locator('#lanHost').click();await host.locator('#scriptTrustAllow').click();
  await waitForBrowserCondition(host,async()=>{const {lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'));return lanState.connected&&state.playing&&runtimeSession.phase==='ready'},null,{timeout:30000});
  const code=/Salon : ([A-Z0-9]{8}) · Hôte/.exec(await host.locator('#lanRoomCode').textContent())?.[1];assert.ok(code,what+': the room code is shown to the host');
  await guest.getByRole('button',{name:'Coop locale · Héberger / Rejoindre',exact:true}).click();await guest.locator('#lanName').fill('Invité');await guest.locator('#lanJoinCode').fill(code);await guest.locator('#lanJoin').click();
  await both(host,guest,'menu',what+' room');
  const hs=await look(host),gs=await look(guest);
  assert.deepEqual(hs.players,['Hôte','Invité']);assert.deepEqual(gs.players,['Hôte','Invité']);assert.equal(gs.role,'guest');assert.match(gs.status,/^Connecté · 2\/4 joueurs/);
  assert.deepEqual(gs.names,hs.names,what+': the guest shows the host’s scene, object for object');if(mode==='2d')assert.ok(gs.types.includes('tilemap'),what+': the Tilemap of the scene reaches the guest');
  assert.equal(gs.mine.name,'Invité',what+': the guest has its own character');assert.notEqual(gs.mine.id,hs.mine.id);assert.equal(gs.asked,false,what+': the guest runs no script and is asked nothing');
  assert.match(await guest.locator('#lanRoomCode').textContent(),/· Invité$/);
  checks.push('room: wrong key refused, host and guest connected, the guest shows the host’s scene'+(mode==='2d'?' (Tilemap included)':'')+' and has its own character');
  for(const page of [host,guest])await page.locator('#lanPanel [data-close]').click();
  // ---- The host's scripts run for both: the guest sees the counter of the keeper go up.
  const seen=gs.ticks;await waitForBrowserCondition(guest,async seen=>((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'))).lanState.variables?.js_ticks||0)>(seen||0)+10,seen,{timeout:20000});checks.push('the JavaScript of the host’s keeper is seen by the guest (its variable goes up)');
  {
   // ---- The guest walks (D in 2D, W in 3D): its character moves on the host, then on its own screen.
   const before=(await look(host)).actors.find(a=>a.remote),key=mode==='2d'?'d':'w',far=mode==='2d'?60:40;await guest.keyboard.down(key);
   await waitForBrowserCondition(host,async({before,far})=>{const o=(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities.find(o=>o._netRemote);return !!o&&Math.hypot(o.x-before.x,o.y-before.y)>far},{before,far},{timeout:30000});await guest.keyboard.up(key);
   await waitForBrowserCondition(guest,async({before,far})=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js')),o=state.entities.find(o=>o._netPeerId===lanState.peerId);return !!o&&Math.hypot(o.x-before.x,o.y-before.y)>far},{before,far},{timeout:30000});
   const still=(await look(host)).mine;assert.ok(Math.hypot(still.x-hs.mine.x,still.y-hs.mine.y)<1,what+': the host’s own character did not move');checks.push('the guest holds '+key.toUpperCase()+': its character walks on the host and on its own screen');
  }
  // ---- The host changes scene: both are in the level, with one keeper and both characters.
  await host.keyboard.press('n');await both(host,guest,'level',what+' level');let hl=await look(host),gl=await look(guest);
  assert.deepEqual(gl.names,hl.names,what+': same level on both sides: '+gl.names);assert.equal(hl.names.filter(n=>n==='Score').length,1);assert.ok(hl.names.includes('Caisse')&&!hl.names.includes('Décor du menu'));
  assert.notEqual(hl.keeper,scenes.score,what+': the keeper’s ID belongs to « Caisse » in the level');assert.equal(gl.keeper,hl.keeper,what+': the guest knows the keeper by the same ID');assert.equal(gl.mine.name,'Invité');
  assert.equal(hl.asked,false,what+': the host is not asked about scripts a second time');
  const mid=gl.ticks;await waitForBrowserCondition(guest,async mid=>((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'))).lanState.variables?.js_ticks||0)>mid+10,mid,{timeout:20000});assert.ok(mid>seen,what+': the counter went on through the change of scene');
  checks.push('host changes scene: both in the level, one keeper with the same ID on both sides, its script still counting');
  // ---- And back: the keeper has its own ID again, on both sides.
  await host.keyboard.press('b');await both(host,guest,'menu',what+' menu');hl=await look(host);gl=await look(guest);
  assert.deepEqual(gl.names,hl.names);assert.equal(hl.keeper,scenes.score,what+': at home the keeper has its own ID');assert.equal(gl.keeper,scenes.score);assert.equal(hl.names.filter(n=>n==='Score').length,1);
  checks.push('back to the menu: one keeper, its own ID again, on both sides');
  // ---- The guest leaves: the host is alone again, the guest's character is gone; then the host closes the room.
  // Escape on the guest opens its own menu (the host's game is not paused); « Retour au jeu » closes it, « Quitter le salon » leaves.
  await guest.keyboard.press('Escape');await guest.getByRole('button',{name:'Retour au jeu',exact:true}).waitFor();assert.equal((await look(host)).status.startsWith('Connecté'),true);
  assert.equal(await host.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'))).gameSession.phase),'playing',what+': the guest’s menu does not pause the host');
  await guest.getByRole('button',{name:'Retour au jeu',exact:true}).click();await guest.getByRole('button',{name:'Quitter le salon',exact:true}).waitFor({state:'detached'});
  await guest.keyboard.press('Escape');await guest.getByRole('button',{name:'Quitter le salon',exact:true}).click();
  await waitForBrowserCondition(host,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'));return lanState.players.length===1&&!state.entities.some(o=>o._netRemote)},null,{timeout:20000});
  s=await look(guest);assert.equal(s.connected,false);assert.equal(s.playing,false,what+': the guest is back at its menu');
  // The host: Escape pauses its game, « Retour au menu » ends it and closes the room.
  await host.keyboard.press('Escape');await host.getByRole('button',{name:'Retour au menu',exact:true}).click();await waitForBrowserCondition(host,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js'))).lanState.connected,null,{timeout:15000});
  const closed=await (await fetch(address+'/lan/join',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,name:'Tard'})})).json();assert.ok(closed.error,what+': the room no longer exists once the host has left');
  checks.push('the guest opens its own menu with Escape without pausing the host, and leaves: its character goes; the host returns to the menu: the room is closed');
  report[mode]=checks;console.log(what+' ·',checks.length,'checks');await h.context.close();await g.context.close();child.kill();
 }
 if(part('engine')){
  // The editor served by the LAN server of the engine folder: it starts, and its coop window sees the server.
  const child=spawn('python3',['-u','python/lan_server.py','--host','127.0.0.1','--port','0','--key',KEY],{cwd:root,stdio:['ignore','pipe','pipe']});children.push(child);
  const address=await new Promise((resolve,reject)=>{let out='';const timeout=setTimeout(()=>reject(Error('LAN server did not start: '+out)),10000);const read=data=>{out+=data;const match=out.match(/http:\/\/localhost:(\d+)\//);if(match){clearTimeout(timeout);resolve('http://127.0.0.1:'+match[1])}};child.stdout.on('data',read);child.stderr.on('data',read)});
  const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),refused=[];watch(page,'engine');page.on('response',response=>{if(response.status()>=400)refused.push(response.status()+' '+new URL(response.url()).pathname)});
  await page.goto(address+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
  await page.evaluate(async()=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject('Coop éditeur','2d')});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  await page.evaluate(async()=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));replaceEntities([],'test');state.nextId=1;createSceneItem('player-2d');notify()});
  assert.deepEqual(refused.filter(line=>!line.startsWith('404 ')),[],'engine: the LAN server refuses nothing the editor asks for');
  await page.locator('.studio-menubar summary').filter({hasText:/^Game$/}).click();await page.locator('.unity-menu-item').filter({hasText:/^Multijoueur local · Coop privée/}).click();
  await page.locator('#lanPanel').waitFor({state:'visible'});await waitForBrowserCondition(page,()=>!document.getElementById('lanHost').disabled&&document.getElementById('lanSetup').hidden,null,{timeout:15000});
  await page.locator('#lanName').fill('Hôte');await page.locator('#lanHostKey').fill(KEY);await page.locator('#lanHost').click();
  await waitForBrowserCondition(page,async()=>{const {lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return lanState.connected&&lanState.role==='host'&&state.playing},null,{timeout:30000});
  assert.match(await page.locator('#lanRoomCode').textContent(),/Salon : [A-Z0-9]{8} · Hôte/);
  await page.locator('#lanLeave').click();await waitForBrowserCondition(page,async()=>{const {lanState}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/lan-state.js'):import('/js/core/lan-state.js')),{state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return !lanState.connected&&!state.playing},null,{timeout:15000});
  report.engine=['the editor starts from the LAN server of the engine folder; Game › Multijoueur local opens a room and closes it'];console.log('LAN engine · 1 check');await context.close();child.kill();
 }
 assert.deepEqual(errors,[],'no page error');
 console.log(JSON.stringify(report,null,1));
}finally{await browser?.close();for(const child of children){child.kill();if(child.exitCode===null)await Promise.race([once(child,'exit'),new Promise(resolve=>setTimeout(resolve,2000))])}editorServer.closeAllConnections();await new Promise(resolve=>editorServer.close(resolve))}

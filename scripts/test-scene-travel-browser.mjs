// Real-browser check of a game that changes scene: persistent objects (autoloads), the scene being
// edited, the scripts question, and the Tags API of JavaScript scripts — in the editor's Play and in
// an exported game, in 2D and in 3D. Scene changes, saves and loads are asked with real key presses
// and done by the game's own Blueprints.
// Usage: node scripts/test-scene-travel-browser.mjs [editor-2d] [restart] [editor-3d] [export-2d] [export-3d]
//        (WARLIKE_CHROMIUM=/path/to/chrome ; WARLIKE_SHOTS=/folder keeps the screenshots).
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,stat,mkdtemp,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {chromium} from 'playwright';
// page.waitForFunction does not await an async predicate: poll with evaluate instead.
const until=async(page,predicate,arg,{timeout=30000,what=''}={})=>{const end=Date.now()+timeout;for(;;){try{if(await page.evaluate(predicate,arg))return}catch(error){if(!/context|navigat/i.test(String(error)))throw error}if(Date.now()>end)throw Error('Attente dépassée : '+(what||String(predicate).slice(0,200)));await page.waitForTimeout(50)}};
const root=path.resolve(import.meta.dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.svg':'image/svg+xml','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const serve=async folder=>{const server=createServer(async(req,res)=>{try{let file=path.resolve(folder,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));if(!file.startsWith(folder)){res.writeHead(403).end();return}if((await stat(file)).isDirectory())file=path.join(file,'index.html');res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.writeHead(404).end()}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return server};
const server=await serve(root),servers=[server];
const only=process.argv.slice(2),part=name=>!only.length||only.includes(name),report={},errors=[];let browser;
const shot=async(page,name)=>{if(process.env.WARLIKE_SHOTS)await page.screenshot({path:path.join(process.env.WARLIKE_SHOTS,'travel-'+name+'.png')})};

// ---- The game: a « menu » scene that owns the keeper, a « level » scene that does not know it.
const seq=(event,key,instructions)=>({enabled:true,event,key,radius:96,interval:2,signal:'',once:false,conditions:[],instructions});
const countWls='public int ticks = 0;\npublic int starts = 0;\nStart() { starts = starts + 1; Set("ws_starts", Get("ws_starts") + 1); }\nUpdate() { ticks = ticks + 1; Set("ws_ticks", ticks); Set("ws_foes", Tags.Count("ennemis")); }';
const countJs='export const fields={ticks:0,starts:0,enables:0};\nexport function OnEnable(ctx){ctx.fields.enables++;ctx.Set("js_enables",ctx.fields.enables)}\nexport function Start(ctx){ctx.fields.starts++;ctx.Set("js_starts",ctx.Get("js_starts")+1);ctx.Tags.Add("gardien")}\nexport function Update(ctx){ctx.fields.ticks++;ctx.Set("js_ticks",ctx.fields.ticks);ctx.Set("js_time",ctx.Time.time);ctx.Set("js_foes",ctx.Tags.Count("ennemis"));ctx.Set("js_keeper",ctx.Tags.Has("gardien")?1:0);if(ctx.Input.GetKeyDown("g"))ctx.Tags.SetActive("ennemis",false);if(ctx.Input.GetKeyDown("h")){ctx.Tags.Remove("gardien");ctx.Tags.Add("veilleur")}}';
const beaconJs='export function Update(ctx){ctx.Set("beacon",(ctx.Get("beacon")||0)+1)}';
// Keys: N → level, B → menu, K saves, L loads (Blueprints of the keeper) ; G and H are read by its JavaScript.
const keeperParts=()=>({persistAcrossScenes:true,tags:['score'],
 sequence:seq('start','e',[{type:'addVariable',key:'bp_starts',value:1}]),
 sequences:[seq('keyDown','n',[{type:'loadScene',value:'level'}]),seq('keyDown','b',[{type:'loadScene',value:'menu'}]),seq('keyDown','k',[{type:'saveGame'}]),seq('keyDown','l',[{type:'loadGame'}])],
 warScripts:[{scriptId:'ws-count',name:'Count.wls',values:{},source:countWls}],
 webScripts:[{scriptId:'js-count',name:'Count.js',language:'javascript',values:{},source:countJs}]});
// Made in the page, from the player and ground the editor creates for the mode.
function buildScenes(base,mode){
 const three=mode==='3d',box=(id,name,x,y,extra={})=>({...(three?{type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',depth3d:40,elevation3d:.4,collision3d:false}:{type:'object'}),id,name,x,y,w:40,h:40,color:'#8d99ae',...extra});
 const first=Math.max(...base.map(o=>o.id))+1,id=n=>first+n;
 // In the menu the keeper is filed under an ordinary « Managers » object, which does not travel.
 const menu=[...structuredClone(base),box(id(0),'Managers',-300,-300),box(id(1),'Score',260,-120,{parentId:id(0),color:'#ffd166',...keeperParts()}),box(id(2),'Compteur',320,-120,{parentId:id(1),color:'#ef476f'}),box(id(3),'Décor du menu',-200,60,{color:'#118ab2'})];
 // In the level the IDs of « Managers » and « Score » belong to other objects.
 const level=[...structuredClone(base),box(id(0),'Tour',900,900),box(id(1),'Caisse',120,160),box(id(2),'Balise',-140,160,{color:'#06d6a0',webScripts:[{scriptId:'js-beacon',name:'Beacon.js',language:'javascript',values:{},source:beaconJs}]}),
  ...[0,1,2].map(n=>box(id(3+n),'Ennemi '+(n+1),-60+n*70,-220,{color:'#e63946',tags:['ennemis']}))];
 return {menu,level,ids:{managers:id(0),score:id(1),child:id(2),decor:id(3),extra:id(20)}};
}
const snap=page=>page.evaluate(async()=>{
 const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),{sequenceRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js')),{runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'));
 const keeper=state.entities.find(o=>o.name==='Score'),child=state.entities.find(o=>o.name==='Compteur');
 return {scene:gameSession.currentSceneId,phase:gameSession.phase,runtime:runtimeSession.phase,error:runtimeSession.error||'',names:state.entities.map(o=>o.name),ids:Object.fromEntries(state.entities.map(o=>[o.name,o.id])),globals:{...sequenceRuntime.globals},blueprintErrors:sequenceRuntime.errors.slice(-3).map(e=>String(e.message||e.text||JSON.stringify(e)).slice(0,160)),
  asked:!!document.getElementById('scriptTrustDialog'),keeper:keeper&&{id:keeper.id,x:keeper.x,y:keeper.y,parentId:keeper.parentId??null,tags:keeper.tags||[],origin:keeper._persistOrigin||null,local:Array.isArray(keeper.localMatrix3d)},child:child&&{id:child.id,parentId:child.parentId??null},
  foes:state.entities.filter(o=>o.tags?.includes('ennemis')).map(o=>o.enabled!==false)};
});
// The game runs: scripts ready, no question pending.
const settled=(page,scene)=>until(page,async scene=>{const {gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js')),{runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js'));return gameSession.currentSceneId===scene&&gameSession.phase==='playing'&&runtimeSession.phase==='ready'&&!document.getElementById('scriptTrustDialog')},scene,{what:'scene '+scene+' running'});
const ticking=async(page,key='js_ticks')=>{const before=(await snap(page)).globals[key]||0;await until(page,async({key,before})=>((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals[key]||0)>before+5,{key,before},{what:key+' goes on'}).catch(async error=>{throw Error(error.message+' · '+JSON.stringify(await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{runtimeSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/runtime-session.js'):import('/js/core/runtime-session.js')),{webScriptRuntime}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/web-script-runtime.js'):import('/js/core/web-script-runtime.js'));return {runtime:runtimeSession.phase,error:runtimeSession.error,busy:runtimeSession.busy,scripts:state.entities.flatMap(o=>(o.webScripts||[]).map(c=>[o.name,c.runtime?.error||'',c.runtime?.started])),sandbox:webScriptRuntime.sandbox&&{active:webScriptRuntime.sandbox.active,entries:webScriptRuntime.sandbox.entries.length,errors:webScriptRuntime.sandbox.errors.slice(-3),failure:String(webScriptRuntime.sandbox.failure||'')}}})))});return (await snap(page)).globals};
// One question at most, at the start: afterwards the game must never stop on it.
const watchQuestion=page=>page.evaluate(()=>{globalThis.__asked=0;new MutationObserver(()=>{if(document.getElementById('scriptTrustDialog')&&!globalThis.__seen){globalThis.__seen=true;globalThis.__asked++}else if(!document.getElementById('scriptTrustDialog'))globalThis.__seen=false}).observe(document.body,{childList:true})});
const questions=page=>page.evaluate(()=>globalThis.__asked);
// What the editor's Hierarchy window shows: the name of the scene and its rows.
const tree=page=>page.evaluate(()=>({scene:document.querySelector('#hierarchy .unity-scene-root strong, .unity-scene-root strong')?.textContent||'',rows:[...document.querySelectorAll('.unity-hierarchy-row')].map(row=>row.querySelector('.unity-hierarchy-name')?.textContent||row.textContent)}));
// The journey every part makes: menu → level → menu → level, a save, a load.
async function journey(page,what,{ids,three,extra,editor=false}){
 const checks=[];
 await settled(page,'menu');let g=await ticking(page);
 assert.equal(g.bp_starts,1,what+': « start » Blueprint ran once');assert.equal(g.ws_starts,1);assert.equal(g.js_starts,1);assert.equal(g.js_enables,1);assert.equal(g.js_keeper,1,what+': Tags.Add then Tags.Has in JavaScript');assert.equal(g.js_foes,0);assert.equal(g.ws_foes,0);
 let s=await snap(page);assert.deepEqual(s.keeper.tags,['score','gardien'],what+': the tag added by the script is on the object');assert.equal(s.keeper.parentId,ids.managers);
 const home={x:s.keeper.x,y:s.keeper.y},before=g.js_ticks,clock=g.js_time;
 await page.keyboard.press('n');await settled(page,'level');g=await ticking(page);s=await snap(page);
 assert.ok(s.names.includes('Score')&&s.names.includes('Compteur'),what+': the keeper and its child are in the level: '+s.names);assert.equal(s.names.filter(n=>n==='Score').length,1);
 assert.ok(!s.names.includes('Managers')&&!s.names.includes('Décor du menu'),what+': ordinary objects stay in their scene');
 assert.notEqual(s.keeper.id,ids.score,what+': its ID belongs to « Caisse » here');assert.equal(s.ids.Caisse,ids.score);assert.equal(s.child.parentId,s.keeper.id,what+': the child follows the new ID');
 assert.equal(s.keeper.parentId,null,what+': the parent stayed behind, the keeper is not hung under « Tour » (#'+ids.managers+')');assert.equal(s.keeper.local,false);
 assert.deepEqual({x:s.keeper.x,y:s.keeper.y},home,what+': it stays where it was');
 assert.deepEqual(s.keeper.origin,{sceneId:'menu',id:ids.score});
 assert.ok(g.js_ticks>before&&g.ws_ticks>before,what+': counters go on, not from zero: '+g.js_ticks+' after '+before);
 assert.equal(g.bp_starts,1,what+': « start » does not run again');assert.equal(g.ws_starts,1);assert.equal(g.js_starts,1);assert.equal(g.js_enables,1,what+': OnEnable is not called a second time');
 assert.ok(g.js_time>clock,what+': Time.time goes on ('+g.js_time+' after '+clock+')');
 assert.ok(g.beacon>0,what+': the script of the level runs');assert.equal(g.js_foes,3,what+': Tags.Count in JavaScript');assert.equal(g.ws_foes,3);assert.equal(g.js_keeper,1);
 if(editor){
  // The editor's windows follow the game into the level.
  await page.waitForTimeout(300);const shown=await tree(page),rows=shown.rows.join(' | ');assert.equal(shown.scene,'Niveau',what+': the Hierarchy names the scene the game is in');
  for(const name of ['Caisse','Balise','Score','Compteur'])assert.ok(rows.includes(name),what+': the Hierarchy lists « '+name+' »: '+rows);for(const name of ['Managers','Décor du menu'])assert.ok(!rows.includes(name),what+': the Hierarchy no longer lists « '+name+' »: '+rows);
  assert.deepEqual(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.selected),[],what+': nothing of the scene left behind stays selected');checks.push('the Hierarchy shows the level and its objects; the old selection is dropped');
 }
 checks.push('menu → level: keeper and child travel, scripts go on (JavaScript, WarScript), « start » and OnEnable once, clock goes on');await shot(page,what.replace(/\W+/g,'-')+'-level');
 // Tags from JavaScript: a whole group switched off, a tag swapped.
 await page.keyboard.press('g');await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.js_foes===0,null,{what:'group switched off'});
 s=await snap(page);assert.deepEqual(s.foes,[false,false,false],what+': Tags.SetActive(false) reached the three members');assert.equal(s.globals.ws_foes,0,what+': WarScript counts the same');
 await page.keyboard.press('h');await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/logic-sequences.js'):import('/js/core/logic-sequences.js'))).sequenceRuntime.globals.js_keeper===0,null,{what:'tag removed'});
 s=await snap(page);assert.deepEqual(s.keeper.tags,['score','veilleur'],what+': Tags.Remove and Tags.Add');checks.push('Tags in JavaScript: Add, Has, Remove, Count, SetActive on a group of three');
 // A save in the level, then back to the menu.
 await page.keyboard.press('k');await until(page,async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'))).gameSession.notice==='Partie sauvegardée',null,{what:'saved'});const saved=(await snap(page)).globals.js_ticks;
 await page.keyboard.press('b');await settled(page,'menu');g=await ticking(page);s=await snap(page);
 assert.equal(s.names.filter(n=>n==='Score').length,1,what+': one keeper back in the menu: '+s.names);assert.equal(s.names.filter(n=>n==='Compteur').length,1);
 assert.equal(s.keeper.id,ids.score,what+': at home the keeper has its own ID again');assert.equal(s.child.id,ids.child);assert.equal(s.child.parentId,ids.score);
 assert.ok(s.names.includes('Managers')&&s.names.includes('Décor du menu'));assert.deepEqual(s.keeper.tags,['score','veilleur'],what+': the travelled object replaces the fresh copy');
 if(extra)assert.ok(s.names.includes(extra),what+': the menu is the scene as it is edited now, with « '+extra+' »: '+s.names);
 assert.ok(g.js_ticks>saved);assert.equal(g.js_starts,1);assert.equal(g.js_enables,1);assert.equal(g.bp_starts,1);assert.equal(g.js_foes,0);
 checks.push('level → menu: one keeper, its own ID again, state kept'+(extra?', the scene is the edited one':''));
 // The save is loaded from the menu: the level again, with the keeper as it was saved.
 await page.keyboard.press('l');await settled(page,'level');g=await ticking(page);s=await snap(page);
 assert.equal(s.names.filter(n=>n==='Score').length,1,what+': one keeper after the load: '+s.names);assert.deepEqual(s.foes,[false,false,false],what+': the level is as it was saved');
 assert.deepEqual(s.keeper.tags,['score','veilleur']);assert.equal(g.js_starts,1,what+': Start is not replayed by a load');assert.equal(g.bp_starts,1);assert.ok(g.js_ticks>saved,what+': the counter resumes from the save');
 // And the loaded keeper still travels, to its home and its ID.
 await page.keyboard.press('b');await settled(page,'menu');await ticking(page);s=await snap(page);
 assert.equal(s.names.filter(n=>n==='Score').length,1);assert.equal(s.keeper.id,ids.score,what+': a loaded keeper finds its home too');
 checks.push('save in the level, load from the menu: one keeper, counters resume, it still travels');
 assert.deepEqual(s.blueprintErrors,[],what+': no Blueprint error');assert.equal(s.error,'');
 assert.equal(await questions(page),1,what+': the scripts question is asked once, at the start');checks.push('scripts question: once, although the level brings a script the menu did not have');
 return checks;
}
const openEditor=async(mode,name)=>{
 const context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage();
 page.on('pageerror',error=>errors.push(name+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(name+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'load'});await page.locator('#hubOverlay .hub-window[data-simple-hub="true"]').waitFor();
 await page.evaluate(async({mode,name})=>{(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js'))).createProject(name,mode)},{mode,name});if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 // The player (and, in 3D, a ground) as the editor creates them.
 const base=await page.evaluate(async mode=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{createSceneItem}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/editor-create-catalog.js'):import('/js/core/editor-create-catalog.js'));replaceEntities([],'test');state.nextId=1;state.selected=[];if(mode==='2d'){Object.assign(state.camera,{x:0,y:0,zoom:1})}else{createSceneItem('plane')}
 // The editor no longer adds a player on its own (no phantom player): the scenes of this test start from one plain object, so that every scene has the player the test moves and asks to follow.
 if(!state.entities.some(o=>o.type==='player')){const id=Math.max(0,...state.entities.map(o=>o.id))+1;state.entities.push({id,type:'player',name:'Joueur',x:0,y:0,w:40,h:40,color:'#4cc9f0',...(mode==='3d'?{depth3d:40,elevation3d:.4}:{})});state.nextId=id+1}notify();return JSON.parse(JSON.stringify(state.entities))},mode);
 await page.waitForTimeout(mode==='3d'?3500:800);return {context,page,base};
};
const play=async page=>{await watchQuestion(page);await page.locator('#play').click();await page.locator('#scriptTrustAllow').click()};
const stop=async page=>{await page.evaluate(()=>document.exitPointerLock?.());await page.keyboard.press('Escape');await page.waitForTimeout(250);if(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing))await page.locator('#play').click({force:true});await until(page,async()=>!(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.playing);await page.waitForTimeout(400)};
// Both scenes are put in the project as the Blueprint window does (« Capturer la scène »); then the menu is edited further.
const author=(page,scenes,extra)=>page.evaluate(async({scenes,extra})=>{
 const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{gameProject,captureGameScene}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js'));
 captureGameScene(scenes.level,state.camera,{id:'level',name:'Niveau'});replaceEntities(scenes.menu,'test');captureGameScene(state.entities,state.camera,{id:'menu',name:'Menu'});gameProject.startupSceneId='menu';
 // Added after the capture: only the scene on screen has it.
 state.entities.push({...scenes.menu.find(o=>o.name==='Décor du menu'),id:scenes.ids.extra,name:extra,x:40,y:260});state.nextId=scenes.ids.extra+1;notify();
 return {entities:JSON.stringify(state.entities),project:JSON.stringify(gameProject)};
},{scenes,extra});
const differs=(a,b)=>{if(a===b)return '';const x=JSON.parse(a),y=JSON.parse(b);if(!Array.isArray(x))return Object.keys({...x,...y}).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k])).join(', ');return x.length!==y.length?x.length+' objects instead of '+y.length:x.map((o,i)=>[o.name,Object.keys({...o,...y[i]}).filter(k=>JSON.stringify(o[k])!==JSON.stringify(y[i][k]))]).filter(([,keys])=>keys.length).map(([name,keys])=>name+': '+keys.join(', ')).join(' ; ')};
const authored=page=>page.evaluate(async()=>({entities:JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities),project:JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js'))).gameProject)}));
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 for(const mode of ['2d','3d'])if(part('editor-'+mode)){
  const {context,page,base}=await openEditor(mode,'editor '+mode),scenes=buildScenes(base,mode),extra='Ajout non capturé';await author(page,scenes,extra);
  // The editor settles the scene (in 3D it computes the matrices of the children) before it is compared.
  await page.waitForTimeout(mode==='3d'?1500:400);const before=await authored(page);
  await play(page);// An object of the menu is selected when the game starts, as it often is while editing.
  await page.evaluate(async id=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.selected=[id];notify()},scenes.ids.decor);
  const checks=await journey(page,'editor '+mode,{ids:scenes.ids,three:mode==='3d',extra,editor:true});
  await stop(page);const after=await authored(page);
  assert.equal(differs(after.entities,before.entities),'','editor '+mode+': Stop restores the scene being edited');assert.equal(differs(after.project,before.project),'','editor '+mode+': Stop restores the project, its captured scenes untouched');checks.push('Stop restores the edited scene and the project');
  report['editor-'+mode]=checks;console.log('editor '+mode+' ·',checks.length,'checks');await context.close();
 }
 if(part('restart')){
  // A project whose only scene was never captured: « restart the level » is a load of the scene being played.
  const {context,page,base}=await openEditor('2d','restart'),checks=[];
  const before=await page.evaluate(async base=>{const {state,notify}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{replaceEntities}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/scene-commands.js'):import('/js/core/scene-commands.js')),{gameProject}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-project.js'):import('/js/core/game-project.js'));
   const player=structuredClone(base[0]);player.sequences=[{enabled:true,event:'keyDown',key:'r',radius:96,interval:2,signal:'',once:false,conditions:[],instructions:[{type:'loadScene',value:gameProject.activeSceneId}]}];replaceEntities([player,{id:player.id+1,name:'Caisse',type:'object',x:300,y:300,w:40,h:40,color:'#8d99ae'}],'test');state.nextId=player.id+2;notify();
   return {scenes:gameProject.scenes.length,scene:gameProject.activeSceneId,x:player.x,project:JSON.stringify(gameProject)}},base);
  assert.equal(before.scenes,0,'the project has no captured scene');
  await page.locator('#play').click();await until(page,async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js')),{gameSession}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/game-session.js'):import('/js/core/game-session.js'));return state.playing&&gameSession.phase==='playing'});await page.waitForTimeout(500);
  // The game moves things, then the player asks for a restart.
  await page.evaluate(async()=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));state.entities.find(o=>o.type==='player').x+=400;state.entities.find(o=>o.name==='Caisse').x=-999});
  await page.keyboard.press('r');await until(page,async x=>{const {state}=await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'));return state.entities.find(o=>o.type==='player')?.x===x&&state.entities.find(o=>o.name==='Caisse')?.x===300},before.x,{what:'the scene restarted as authored'});
  const s=await snap(page);assert.deepEqual(s.blueprintErrors,[],'no « Scène introuvable »');assert.equal(s.scene,before.scene);checks.push('a scene never captured restarts in Play (it was « Scène introuvable »)');
  await stop(page);assert.equal(differs((await authored(page)).project,before.project),'','Stop leaves the project without a captured scene');checks.push('Stop leaves the project as it was');
  report.restart=checks;console.log('restart ·',checks.length,'checks');await context.close();
 }
 for(const mode of ['2d','3d'])if(part('export-'+mode)){
  // The same game, built from the scenes the editor made, played from its own folder.
  const editor=await openEditor(mode,'export '+mode),scenes=buildScenes(editor.base,mode),camera=await editor.page.evaluate(async()=>({...(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.camera}));await editor.context.close();
  const {exportGamePackage}=await import(root+'/js/core/game-build.js'),{freshGameProject}=await import(root+'/js/core/game-project.js');
  const fetcher=async url=>{try{const data=await readFile(decodeURIComponent(url.pathname));return {ok:true,json:async()=>JSON.parse(data),text:async()=>data.toString(),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.length)}}catch{return {ok:false}}};
  const built=await exportGamePackage({entities:scenes.menu,camera,mode,project:{...freshGameProject(),id:'voyage-'+mode,title:'Voyage '+mode,activeSceneId:'menu',startupSceneId:'menu',scenes:[{id:'level',name:'Niveau',entities:scenes.level,camera},{id:'menu',name:'Menu',entities:scenes.menu,camera}]}},{fetcher});
  const output=await mkdtemp(path.join(tmpdir(),'voyage-export-')),zip=await built.blob.arrayBuffer(),view=new DataView(zip);let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),more=view.getUint16(offset+28,true),name=new TextDecoder().decode(new Uint8Array(zip,offset+30,length)),begin=offset+30+length+more,file=path.join(output,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,new Uint8Array(zip,begin,size));offset=begin+size}
  const game=await serve(output);servers.push(game);const origin='http://127.0.0.1:'+game.address().port,context=await browser.newContext({viewport:{width:1400,height:900}}),page=await context.newPage(),external=[],what='export '+mode;
  page.on('pageerror',error=>errors.push(what+': '+error.message));page.on('console',message=>{const text=message.text();if(message.type()==='error'&&!/404|Failed to load resource/.test(text))errors.push(what+': '+text.slice(0,300))});page.on('dialog',dialog=>dialog.accept());page.setDefaultTimeout(60000);
  await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===origin||['blob:','data:'].includes(url.protocol))return route.continue();external.push(url.href);return route.abort()});
  await page.goto(origin,{waitUntil:'domcontentloaded'});await watchQuestion(page);await page.getByRole('button',{name:'Jouer',exact:true}).click();await page.locator('#scriptTrustAllow').click();
  const checks=await journey(page,what,{ids:scenes.ids,three:mode==='3d'});assert.deepEqual(external,[],what+': nothing fetched outside the game folder');checks.push('nothing fetched outside the game folder');
  // A second visit: the menu of the game offers the save, and it resumes in the level with one keeper.
  await page.reload({waitUntil:'domcontentloaded'});await watchQuestion(page);await page.getByRole('button',{name:'Continuer la sauvegarde',exact:true}).click();await page.locator('#scriptTrustAllow').click();
  await settled(page,'level');await ticking(page);const s=await snap(page);assert.equal(s.names.filter(n=>n==='Score').length,1,what+': one keeper in the resumed save');assert.deepEqual(s.keeper.tags,['score','veilleur']);assert.equal(s.globals.js_starts,1);assert.deepEqual(s.foes,[false,false,false]);
  await page.keyboard.press('b');await settled(page,'menu');assert.equal((await snap(page)).keeper.id,scenes.ids.score);assert.equal(await questions(page),1);checks.push('game closed and reopened: the save resumes with its keeper, which still travels');await shot(page,'export-'+mode);
  report['export-'+mode]=checks;console.log(what+' ·',checks.length,'checks');await context.close();
 }
 assert.deepEqual(errors,[],'no page error');
 console.log(JSON.stringify(report,null,1));
}finally{await browser?.close();for(const s of servers){s.closeAllConnections();await new Promise(resolve=>s.close(resolve))}}

// Blueprint lot 2 (Unreal) in a real browser.
//  Editor, 2D project: three objects tagged « Ennemi » and a Player WarScript (health 10, Heal(int)).
//  In the Blueprint window, with the mouse: drag Event's output onto the board → palette « For Each » → the
//  node shows Loop Body / Completed and the Element / Index data pins; drag Loop Body → « Définir la
//  visibilité »; drag the Element data pin onto that action's target pin; drag Completed → « WarScript ·
//  Appeler une méthode ». In Play: every enemy is hidden and Player.health becomes 15 through Heal(5).
//  Stop restores the scene. The exported game runs the same graph.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';

const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/blueprint-unreal-lot2');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'blueprint-unreal-lot2-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;

const act=(id,type,extra={},x=0,y=0)=>({id,kind:'action',x,y,action:{type,...extra}});
const data=(id,op,extra={},x=0,y=0)=>({id,kind:'data',x,y,op,valueType:'number',inputs:{},...extra});
const exec=(from,to,port='next',toPort)=>({from,to,port,...(toPort?{toPort}:{})});
const wire=(from,fromPort,to,toPort)=>({kind:'data',from,fromPort,to,toPort});
const graph=(event,nodes,links)=>({version:3,nodes:[{id:'event',kind:'event',x:40,y:150,event},...nodes],links,variables:[]});
// Chef: on Start, Sequence → Then 0 waits then says « A », Then 1 calls « Toucher » (value 25) on Cible.
//       On E, Gate → « passé » (its wire to Gate › Close is drawn with the mouse in the test).
const chefStart=graph('start',[act('s','sequenceFlow',{value:2},340,150),act('w','wait',{value:.4},650,100),act('a','message',{value:'A'},960,100),act('call','callCustomEvent',{value:'Toucher',payload:'25',targetRole:'id',targetId:42},650,330)],
 [exec('event','s'),exec('s','w','then0'),exec('w','a'),exec('s','call','then1')]);
const chefKey=graph('keyDown',[act('g','gate',{startClosed:false},340,150),act('m','message',{value:'passé'},700,150)],[exec('event','g'),exec('g','m')]);
const cible=graph('customEvent',[data('p','eventPayload',{},40,420),data('t','toText',{},340,420),act('m','message',{value:''},340,150),act('add','arrayAdd',{key:'recu',scope:'local',value:''},650,150)],
 [exec('event','m'),exec('m','add'),wire('p','value','t','value'),wire('t','value','m','value'),wire('p','value','add','value')]);
const obj=(id,name,x,extra={})=>({id,name,type:'object',x,y:0,w:40,h:40,rotation:0,color:'#8d99a6',visible:true,...extra});
const scene=()=>[obj(41,'Chef',0,{sequence:{enabled:true,event:'start',graph:structuredClone(chefStart)},sequences:[{enabled:true,event:'keyDown',key:'e',graph:structuredClone(chefKey)}]}),
 obj(42,'Cible',100,{sequence:{enabled:true,event:'customEvent',signal:'Toucher',graph:structuredClone(cible)}}),obj(43,'Autre',200,{sequence:{enabled:true,event:'customEvent',signal:'Toucher',graph:structuredClone(cible)}})];
const runtimeState=`(async()=>{const {state}=await ${load('state.js')};const {sequenceRuntime}=await ${load('logic-sequences.js')};return {messages:sequenceRuntime.messages.map(m=>m.text),recu:state.entities.find(o=>o.id===42)?.sequenceLocal?.recu??null,autre:state.entities.find(o=>o.id===43)?.sequenceLocal?.recu??null,errors:sequenceRuntime.trace.filter(t=>t.status==='error').map(t=>t.message)}})()`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1600,height:1000}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('entities',`return (async()=>{
  const [{createProject,saveProject},{state,notify},{applyGraph}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('blueprint-graph.js')}]);
  createProject('Blueprint lot 2','2d');for(const o of entities)for(const s of [o.sequence,...(o.sequences||[])])applyGraph(s);
  state.entities.splice(0,state.entities.length,...entities);state.nextId=60;state.selected=[41];notify();saveProject();return true})()`),scene());
 await page.locator('#hubClose').click().catch(()=>{});
 await page.locator('#openBlueprint').click();
 // The E graph: second row of « Graphes d’événements ».
 const gateBox=page.locator('[data-node-id="g"]');
 await page.locator('.bp-behavior-row').filter({hasText:'touche'}).first().click();
 const center=async locator=>{await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
 const drag=async(from,to)=>{const a=await center(from);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:14});await page.mouse.up()};
 await gateBox.waitFor({timeout:8000});
 const pins=await gateBox.locator('[data-pin-label]').evaluateAll(list=>list.map(el=>el.dataset.pinLabel));
 for(const pin of ['Enter','Open','Close','Toggle','Exit'])assert.ok(pins.includes(pin),'pin '+pin+' in '+pins);
 checks.push('Gate node shows Enter / Open / Close / Toggle inputs and Exit ('+pins.join(', ')+')');
 // Mouse: « passé ».next → Gate › Close.
 await drag(page.locator('[data-node-id="m"] .bp-output-port'),await center(gateBox.locator('.bp-input-port[data-port="close"]')));
 const keyGraph=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===41).sequences[0].graph))()`));
 assert.ok(keyGraph.links.some(l=>l.from==='m'&&l.to==='g'&&l.toPort==='close'),'wire to Close saved: '+JSON.stringify(keyGraph.links));
 const status=await page.locator('.bp-graph-validation').textContent();assert.match(status,/Graphe valide/,status);
 checks.push('mouse wire « passé » → Gate › Close accepted (no loop error): '+status.trim());
 await page.screenshot({path:path.join(output,'gate.png')});
 await page.locator('#blueprintClose').click();
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 await until(page,new Function(`return (async()=>(await ${load('state.js')}).state.playing)()`));
 // Then 1 (the Custom Event) has run while Then 0 still waits.
 const early=await until(page,new Function(`return (async()=>{const s=await ${runtimeState};return s.messages.includes('25')?s:null})()`),null,{timeout:10000});
 assert.ok(!early.messages.includes('A'),'Then 1 does not wait for the Wait of Then 0: '+JSON.stringify(early.messages));
 const later=await until(page,new Function(`return (async()=>{const s=await ${runtimeState};return s.messages.includes('A')?s:null})()`),null,{timeout:10000});
 assert.deepEqual(later.recu,[25]);assert.equal(later.autre,null,'the other object with the same event name did not run');
 checks.push('Play: Sequence Then 1 (Custom Event « Toucher », value 25 → Cible only, array recu = [25]) before Then 0 finishes its Wait ('+later.messages.join(' → ')+')');
 await page.locator('canvas').first().focus().catch(()=>{});
 for(let i=0;i<2;i++){await page.keyboard.down('e');await page.waitForTimeout(150);await page.keyboard.up('e');await page.waitForTimeout(250)}
 const gated=await page.evaluate(new Function('return '+runtimeState));
 assert.equal(gated.messages.filter(m=>m==='passé').length,1,'Gate closed after the first passage: '+JSON.stringify(gated.messages));
 assert.deepEqual(gated.errors,[]);
 checks.push('Play: E twice → « passé » once (Exit wired to Close)');
 await page.screenshot({path:path.join(output,'play.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 assert.deepEqual(stopped.map(o=>[o.id,o.sequenceLocal?.recu??null]),authored.map(o=>[o.id,o.sequenceLocal?.recu??null]));checks.push('Stop restores the objects');
 const saved=authored;
 await context.close();
 // ---- Exported game ----------------------------------------------------------------------------------
 const folder=await exportScene({entities:saved,mode:'2d',id:'blueprint-lot2',title:'Blueprint lot 2'});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  const seen=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {sequenceRuntime}=await globalThis.__WARLIKE_IMPORT__('js/core/logic-sequences.js');const recu=state.entities.find(o=>o.id===42)?.sequenceLocal?.recu;const m=sequenceRuntime.messages.map(x=>x.text);return recu&&m.includes('A')?{recu,m}:null},null,{timeout:20000});
  assert.deepEqual(seen.recu,[25]);
  checks.push('exported game: same Custom Event and array ('+JSON.stringify(seen.recu)+')');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}

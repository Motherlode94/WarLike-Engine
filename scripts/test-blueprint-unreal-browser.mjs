// Blueprint lot 1 (Unreal) in a real browser.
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
const output=path.join(root,'.validation-tools/blueprint-unreal');
await mkdir(output,{recursive:true});
const checks=[],errors=[];const report={test:'blueprint-unreal-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp'};
const editorServer=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>editorServer.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const PLAYER=`using UnityEngine;
public class Player : MonoBehaviour
{
    public int health = 10;
    public void Heal(int amount) { health += amount; }
}`;
const scripts=[{id:'player',name:'Player.wls',language:'warscript',source:PLAYER,revision:1}];
const obj=(id,name,x,extra={})=>({id,name,type:'object',x,y:0,w:40,h:40,rotation:0,color:'#8d99a6',visible:true,...extra});
const scene=()=>[obj(41,'Chef',0,{sequence:{enabled:true,event:'start',instructions:[{type:'message',value:'Début'}]},warScripts:[{scriptId:'player',name:'Player.wls',enabled:true,values:{},unityAxes:true}]}),
 obj(42,'Gobelin',100,{tags:['Ennemi']}),obj(43,'Orc',200,{tags:['Ennemi']}),obj(44,'Troll',300,{tags:['Ennemi']}),obj(45,'Arbre',400,{tags:['Décor']})];
const graphOf=`(async()=>structuredClone((await ${load('state.js')}).state.entities.find(o=>o.id===41).sequence.graph))()`;

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1600,height:1000}}),page=await context.newPage();
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+editorServer.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 await page.evaluate(new Function('arg',`const {entities,scripts}=arg;return (async()=>{
  const [{createProject,saveProject},{state,notify},{gameProject}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('game-project.js')}]);
  createProject('Blueprint Unreal','2d');state.entities.splice(0,state.entities.length,...entities);state.nextId=60;gameProject.scripts=[...(gameProject.scripts||[]),...scripts];
  state.selected=[41];notify();saveProject();return true})()`),{entities:scene(),scripts});
 await page.locator('#hubClose').click().catch(()=>{});
 await page.locator('#openBlueprint').click();await page.getByRole('button',{name:'Créer le graphe',exact:true}).click();
 const board=page.locator('.bp-canvas');await board.waitFor();
 const center=async locator=>{await locator.scrollIntoViewIfNeeded();const b=await locator.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}};
 const drag=async(from,to)=>{const a=await center(from);await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:14});await page.mouse.up()};
 const dropTo=async(outputLocator,search)=>{const b=await board.boundingBox(),a=await center(outputLocator);// Released on an empty area of the board (below the nodes), as the user drops a wire to open the palette.
  await drag(outputLocator,{x:Math.min(b.x+b.width-120,a.x+120),y:b.y+b.height-50});
  await page.locator('.bp-context-palette').waitFor();await page.getByRole('searchbox',{name:'Rechercher une action Blueprint'}).fill(search);
  const choice=page.locator('.bp-context-actions button').first();await choice.click();await page.locator('.bp-context-palette').waitFor({state:'detached'})};
 // Event's « next » output: replace the starting message chain by a For Each.
 let graph=await page.evaluate(new Function('return '+graphOf));const event=graph.nodes.find(n=>n.kind==='event');
 await dropTo(page.locator('[data-node-id="'+event.id+'"] .bp-output-port'),'For Each');
 graph=await page.evaluate(new Function('return '+graphOf));
 const each=graph.nodes.find(n=>n.action?.type==='forEachWithTag');assert.ok(each,'For Each node created');
 assert.ok(graph.links.some(l=>l.from===event.id&&l.to===each.id),'connected to Event');
 const eachBox=page.locator('[data-node-id="'+each.id+'"]');
 const pins=await eachBox.locator('[data-pin-label]').evaluateAll(list=>list.map(el=>el.dataset.pinLabel));
 for(const pin of ['Loop Body','Completed','element','index'])assert.ok(pins.includes(pin),'pin '+pin+' in '+pins);
 checks.push('palette « For Each » after a wire-drop from Event: node with Loop Body / Completed exec pins and element / index data pins ('+pins.join(', ')+')');
 // Loop Body → Définir la visibilité.
 await dropTo(eachBox.locator('.bp-output-port[data-port="body"]'),'Afficher / masquer');
 graph=await page.evaluate(new Function('return '+graphOf));
 const hide=graph.nodes.find(n=>n.action?.type==='setVisibility');assert.ok(graph.links.some(l=>l.from===each.id&&l.port==='body'&&l.to===hide.id),'Loop Body → Set Visibility');
 // Element data pin → target pin of Set Visibility (data wire, mouse).
 const target=page.locator('[data-node-id="'+hide.id+'"] .bp-data-port.is-input[data-pin-label="target"]');
 await drag(eachBox.locator('.bp-data-port.is-output[data-pin-label="element"]'),await center(target));
 graph=await page.evaluate(new Function('return '+graphOf));
 assert.ok(graph.links.some(l=>l.kind==='data'&&l.from===each.id&&l.fromPort==='element'&&l.to===hide.id&&l.toPort==='target'),'data wire element → target');
 checks.push('Loop Body → « Afficher / masquer »; data wire Element → target drawn with the mouse');
 // Completed → WarScript · Appeler une méthode.
 await dropTo(eachBox.locator('.bp-output-port[data-port="completed"]'),'Appeler une méthode');
 graph=await page.evaluate(new Function('return '+graphOf));
 const call=graph.nodes.find(n=>n.action?.type==='callScriptMethod');assert.ok(graph.links.some(l=>l.from===each.id&&l.port==='completed'&&l.to===call.id),'Completed → call');
 // Fields of the nodes (as typed in the Details panel): tag, visibility false, Heal(5).
 await page.evaluate(new Function('ids',`return (async()=>{const {state}=await ${load('state.js')};const g=state.entities.find(o=>o.id===41).sequence.graph;
  for(const n of g.nodes){if(n.id===ids.hide)n.action.value=false;if(n.id===ids.call)Object.assign(n.action,{script:'Player',method:'Heal',value:5,resultKey:''});if(n.id===ids.each)n.action.value='Ennemi'}})()`),{hide:hide.id,call:call.id,each:each.id});
 // Re-render through a real edit: select the call node and confirm the method field in Details.
 await page.locator('[data-node-id="'+call.id+'"] .bp-node-label').click();
 const methodField=page.getByRole('textbox',{name:'Méthode',exact:true});
 assert.equal(await methodField.count(),1,'Details shows the Méthode field');await methodField.fill('Heal');await methodField.press('Tab');
 const status=await page.locator('.bp-graph-validation').textContent();assert.match(status,/Graphe valide/,status);
 checks.push('Completed → « WarScript · Appeler une méthode » (Player.Heal(5)); graph valid: '+status.trim());
 await page.screenshot({path:path.join(output,'graph.png')});
 await page.locator('#blueprintClose').click();
 const authored=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:1500}).catch(()=>false))await allow.click();
 const result=await until(page,new Function(`return (async()=>{const {state}=await ${load('state.js')};const e=state.entities;const p=e.find(o=>o.id===41)?.warScripts?.[0]?.runtime?.fields;return p?.health===15?{hidden:e.filter(o=>o.visible===false).map(o=>o.name),health:p.health}:null})()`),null,{timeout:20000}).catch(async error=>{
  console.log('STATE',JSON.stringify(await page.evaluate(new Function(`return (async()=>{const {state}=await ${load('state.js')};const {sequenceRuntime}=await ${load('logic-sequences.js')};return {trace:sequenceRuntime.trace.slice(-8),f:state.entities[0].warScripts?.[0]?.runtime}})()`))));throw error});
 assert.deepEqual(result.hidden.sort(),['Gobelin','Orc','Troll']);
 checks.push('Play: For Each hides '+result.hidden.join(', ')+' (not the tree); Completed calls Player.Heal(5) → health '+result.health);
 await page.screenshot({path:path.join(output,'play.png')});
 await page.locator('#play').click();
 await until(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
 const stopped=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
 assert.deepEqual(stopped.map(o=>[o.id,o.visible]),authored.map(o=>[o.id,o.visible]));checks.push('Stop restores the enemies');
 const savedGraph=authored.find(o=>o.id===41).sequence;
 await context.close();
 // ---- Exported game ----------------------------------------------------------------------------------
 const exported=scene();exported[0].sequence=savedGraph;
 const folder=await exportScene({entities:exported,mode:'2d',id:'blueprint-unreal',title:'Blueprint Unreal',project:{scripts}});
 const {server,origin}=await serve(folder);
 try{
  const gameContext=await browser.newContext({viewport:{width:1280,height:800}});
  const game=await play(gameContext,origin,{errors});
  const seen=await until(game,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const e=state.entities,p=e.find(o=>o.id===41)?.warScripts?.[0]?.runtime?.fields;return p?.health===15?{hidden:e.filter(o=>o.visible===false).map(o=>o.name).sort(),health:p.health}:null},null,{timeout:20000});
  assert.deepEqual(seen.hidden,['Gobelin','Orc','Troll']);
  checks.push('exported game: same result (hidden '+seen.hidden.join(', ')+', health '+seen.health+')');
  await gameContext.close();
 }finally{server.close()}
 assert.deepEqual(errors,[],'no browser JavaScript errors');
 report.result='PASS';console.log(JSON.stringify(report,null,1));
}catch(error){report.error=String(error?.stack||error);console.log(JSON.stringify(report,null,1));process.exitCode=1}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();editorServer.closeAllConnections();await new Promise(done=>editorServer.close(done));
}

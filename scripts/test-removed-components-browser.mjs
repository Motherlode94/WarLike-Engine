// Removed gameplay components and Blueprint nodes in a real browser: an older project that uses them
// opens without losing any data, the Inspector says which components were removed, Play runs the rest
// of the scene and warns, Stop restores the scene, save/reload keeps the data, and the explicit
// « Retirer ces données » button removes one component with Undo.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {waitForBrowserCondition} from './browser-condition.mjs';
const root=path.resolve(import.meta.dirname,'..');
const output=path.join(root,'.validation-tools/removed-components');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname);
 const file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let fileBody;try{fileBody=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(fileBody)
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const load=module=>`(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
let browser;const report={status:'FAIL',checks:[],errors:[]};
try{
 browser=await chromium.launch({headless:true,...(process.env.WARLIKE_CHROMIUM?{executablePath:process.env.WARLIKE_CHROMIUM}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 const context=await browser.newContext({viewport:{width:1440,height:960}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'load'});
 await page.locator('body.reference-engine').waitFor();
 for(const mode of ['3d','2d']){
  // An older project, as saved before the removal: health, controller, AI, vehicle, a C# Weapon,
  // and a Blueprint that gives an item before setting a variable.
  const created=await page.evaluate(new Function('mode',`return (async()=>{
   const [{createProject,saveProject},{state,notify}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);
   const id=createProject('Ancien projet de genre '+mode,mode);
   state.entities.push({id:50,name:'Ancien héros',type:'object',x:64,y:64,w:48,h:96,depth3d:48,elevation3d:0,
    stats:{maxHealth:100,health:73,maxStamina:100,stamina:40,staminaRegen:14},
    [mode==='3d'?'controller3d':'controller2d']:mode==='3d'?{walkSpeed:4.2,sprintSpeed:7,jumpForce:5.6,gravity:15}:{mode:'platformer',walkSpeed:190},
    ai:{enabled:true,behavior:'patrol',speed:2},vehicleController:{maxSpeed:300},inventory:{items:[{id:'clé',count:2}]},
    csharpComponents:[{kind:'Weapon',damage:25,fireRate:8,magazineSize:30}],
    sequence:{enabled:true,event:'start',conditions:[],instructions:[{type:'giveItem',key:'clé',value:1},{type:'setVariable',key:'ouvert',value:1}]}});
   state.selected=[50];state.nextId=51;notify();
   if(!saveProject())throw Error('Save failed');
   return {id,entity:structuredClone(state.entities.find(o=>o.id===50))};
  })()`),mode);
  await page.locator('#hubClose').click().catch(()=>{});
  // The Inspector names each removed component.
  const cards=page.locator('#properties .inspector-component[data-component-title^="Composant supprimé"]');
  await cards.first().waitFor();
  const titles=await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.componentTitle));
  for(const name of ['Stats','Inventaire','Weapon'])assert.ok(titles.some(t=>t.includes(name)),mode+' card for '+name+': '+titles.join(' | '));
  assert.ok(titles.length>=6,mode+': '+titles.join(' | '));
  await cards.first().locator(':scope>summary').click();
  await page.screenshot({path:path.join(output,mode+'-inspector.png')});
  report.checks.push(mode+': Inspector shows '+titles.length+' « Composant supprimé » cards');
  // Play: the scene runs, the removed Blueprint node is skipped, the next one runs, Stop restores.
  const before=await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`));
  await page.locator("#play").click();
  await waitForBrowserCondition(page,new Function(`return (async()=>{const {state}=await ${load('state.js')},{sequenceRuntime}=await ${load('logic-sequences.js')};return state.playing&&sequenceRuntime.globals.ouvert===1})()`));
  const play=await page.evaluate(new Function(`return (async()=>{const {sequenceRuntime}=await ${load('logic-sequences.js')};return {errors:sequenceRuntime.errors.map(e=>e.message),skipped:sequenceRuntime.trace.filter(t=>t.status==='skipped').map(t=>t.type)}})()`));
  assert.deepEqual(play.errors,[],mode+' Blueprint errors');assert.ok(play.skipped.includes('giveItem'),mode+' skipped: '+play.skipped);
  await page.screenshot({path:path.join(output,mode+'-play.png')});
  await page.locator('#play').click();
  await waitForBrowserCondition(page,new Function(`return (async()=>!(await ${load('state.js')}).state.playing)()`));
  assert.deepEqual(await page.evaluate(new Function(`return (async()=>structuredClone((await ${load('state.js')}).state.entities))()`)),before,mode+': Stop restores the authored scene');
  report.checks.push(mode+': Play skips the removed node, runs the next one, Stop restores the scene');
  // Reload and reopen: every removed component is still there, untouched.
  await page.reload({waitUntil:'load'});
  const reopened=await page.evaluate(new Function('id',`return (async()=>{const [{openProject},{state}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);if(!openProject(id))throw Error('reopen');return structuredClone(state.entities.find(o=>o.id===50))})()`),created.id);
  assert.deepEqual(reopened,created.entity,mode+': reload keeps the removed components exactly');
  report.checks.push(mode+': save, reload and reopen keep the removed components exactly');
  // An explicit click removes one component's data, and Undo brings it back.
  await page.locator('#hubClose').click().catch(()=>{});
  await page.evaluate(new Function(`return (async()=>{const {state,notify}=await ${load('state.js')};state.selected=[50];notify()})()`));
  const stats=page.locator('#properties .inspector-component[data-component-title="Composant supprimé · Stats · Santé et endurance"]');
  await stats.locator(':scope>summary').click();await stats.getByRole('button',{name:'Retirer ces données',exact:true}).click();
  assert.equal(await page.evaluate(new Function(`return (async()=>(await ${load('state.js')}).state.entities.find(o=>o.id===50).stats)()`)),undefined);
  await page.keyboard.press('Control+z');
  await waitForBrowserCondition(page,new Function(`return (async()=>(await ${load('state.js')}).state.entities.find(o=>o.id===50)?.stats?.health===73)()`));
  report.checks.push(mode+': « Retirer ces données » removes one component, Undo restores it');
 }
 assert.deepEqual(errors,[],'No browser JavaScript errors');
 report.status='PASS';console.log(JSON.stringify(report,null,2));
 await context.close();
}catch(e){report.errors.push({message:e.message,stack:e.stack});throw e}
finally{
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,2));
 await browser?.close();
 server.closeAllConnections();
 await new Promise(done=>server.close(done));
}

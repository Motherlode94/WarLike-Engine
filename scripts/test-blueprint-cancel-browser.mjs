// Real mouse/keyboard regression: cancelled wire-drop never changes the graph.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'.validation-tools/blueprint-cancel');
await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://local').pathname));
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 try{const content=await readFile(target);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[path.extname(target)]||'application/octet-stream');res.end(content)}catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const report={status:'FAIL',checks:[],errors:[],artifactWarnings:[]};let browser,page;
// Screenshots are diagnostic artifacts, not the graph regression assertions.
async function capture(name){
 try{await page.screenshot({path:path.join(out,name+'.png'),timeout:10000,animations:'disabled'});}
 catch(error){const warning=name+': '+error.message;report.artifactWarnings.push(warning);console.warn('Screenshot unavailable: '+warning);}
}
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--in-process-gpu']});
 page=await browser.newPage({viewport:{width:1600,height:1000}});page.setDefaultTimeout(20000);page.on('pageerror',e=>report.errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('#hubOverlay').waitFor({state:'visible'});
 const graph=()=>page.evaluate(async()=>JSON.parse(JSON.stringify((await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities[0].sequence.graph)));
 for(const cancel of ['Escape','close','outside','pointercancel','accept']){
  await page.evaluate(async()=>{
   const [{createProject},{state,notify}]=await Promise.all([(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/project-hub.js'):import('/js/core/project-hub.js')),(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))]);
   createProject('Blueprint regression','2d');state.entities=[{id:41,name:'Actor regression',type:'character',x:100,y:100,w:40,h:60,customLegacyComponent:{untouched:true},sequence:{event:'start',instructions:[{type:'message',value:'Original'}]}}];state.nextId=42;state.selected=[41];notify();
  });
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
  await page.locator('#openBlueprint').click();await page.getByRole('button',{name:'Créer le graphe',exact:true}).click();
  const before=await graph(),event=before.nodes.find(n=>n.kind==='event'),board=page.locator('.bp-canvas');
  const output=page.locator('[data-node-id="'+event.id+'"] .bp-output-port');await output.scrollIntoViewIfNeeded();
  const a=await output.boundingBox(),b=await board.boundingBox(),blank={x:b.x+Math.min(150,b.width/2),y:b.y+b.height-60};
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(blank.x,blank.y,{steps:12});await page.mouse.up();
  await page.locator('.bp-context-palette').waitFor({state:'visible'});
  if(cancel==='Escape')await page.keyboard.press('Escape');
  if(cancel==='close')await page.getByRole('button',{name:'Fermer la palette',exact:true}).click();
  if(cancel==='outside')await board.click({position:{x:30,y:30}});
  if(cancel==='pointercancel')await board.dispatchEvent('pointercancel',{pointerId:1});
  if(cancel!=='accept'){
   await page.locator('.bp-context-palette').waitFor({state:'detached'});
   assert.deepEqual(await graph(),before,'Cancelling does not mutate the authored graph');
   await board.click({button:'right',position:{x:Math.min(200,b.width/2),y:b.height-100}});
  }
  assert.equal(await page.locator('#warlikeDesktopMenu').isVisible(),false,'the general editor menu never covers the Blueprint palette');
  await page.getByRole('searchbox',{name:'Rechercher une action Blueprint'}).fill('Afficher un message');
  await page.locator('.bp-context-actions button').first().click();
  const after=await graph();assert.equal(after.nodes.length,before.nodes.length+1);
  if(cancel==='accept'){
   assert.equal(after.links.length,before.links.length+1,'Intentional wire-drop still inserts a connected action');
   const added=after.nodes.find(n=>!before.nodes.some(old=>old.id===n.id));assert(after.links.some(link=>link.from===event.id&&link.to===added.id));
  }else assert.deepEqual(after.links,before.links,'Free placement after cancel must leave all original connections intact');
  assert.equal(await page.evaluate(async()=>(await (globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/state.js'):import('/js/core/state.js'))).state.entities[0].customLegacyComponent.untouched),true);
  report.checks.push(cancel==='accept'?'Wire-drop selection connects the chosen action':cancel+': cancelled wire, then independent node placement');
  await capture(cancel);await page.locator('#blueprintClose').click();
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(error){report.failure=error.message;console.error('Blueprint regression failed:',error);if(page)await capture('failure');throw error}
finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}

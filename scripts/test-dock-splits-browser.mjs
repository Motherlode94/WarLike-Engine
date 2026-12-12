// UI.DOCK.03 — Unity splits, in a real browser (Chromium): a window dropped on the top or bottom quarter of a
// panel in a side column splits that column (stacked areas); on the left or right quarter of a panel under the
// Scene, it splits that row (areas side by side); the middle still adds a tab. The bar between two areas resizes
// them; splits survive a reload; a panel leaving an area closes the split; « Réinitialiser » and layouts saved
// before open as expected; no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/dock-splits');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'dock-splits-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch{res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
const PANELS={hierarchy:'#hierarchyPanel',inspector:'#inspectorPanel',project:'#projectPanel'};

// A free point of a panel's title (not on a button or a field): where a drag starts.
const grip=(page,kind)=>page.evaluate(kind=>{
 const h=document.querySelector('[data-dock-handle="'+kind+'"]'),r=h.getBoundingClientRect(),y=r.top+r.height/2;
 for(let x=r.right-4;x>r.left;x-=3){const el=document.elementFromPoint(x,y);if(el&&h.contains(el)&&!el.closest('button,input,select,a,label,summary,details,[role="button"]'))return {x,y}}
 return null},kind);
async function drag(page,kind,to){
 const from=await grip(page,kind);assert.ok(from,'free title area for '+kind);
 await page.mouse.move(from.x,from.y);await page.mouse.down();
 await page.mouse.move(from.x+12,from.y+12,{steps:3});
 await page.mouse.move(to.x,to.y,{steps:12});
 const hint=await page.evaluate(()=>{const h=document.getElementById('dockDropHint');return h?{slot:h.dataset.slot,group:h.dataset.group}:null});
 await page.mouse.up();await page.waitForTimeout(150);return hint;
}
const layout=page=>page.evaluate(arg=>{
 const box=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect(),shown=getComputedStyle(el).display!=='none'&&r.width>0&&r.height>0;return {slot:el.dataset.dockSlot||null,floating:el.classList.contains('floating-panel'),shown,x:r.left,y:r.top,w:r.width,h:r.height}};
 const out={};for(const [k,s] of Object.entries(arg))out[k]=box(s);
 const v=document.getElementById('viewport').getBoundingClientRect(),ws=document.querySelector('.workspace').getBoundingClientRect();
 out.scene={x:v.left,y:v.top,w:v.width,h:v.height,right:v.right,bottom:v.bottom};out.ws={x:ws.left,y:ws.top,right:ws.right,bottom:ws.bottom};
 out.tabs=[...document.querySelectorAll('.warlike-dock-tabs')].filter(b=>b.offsetParent).map(b=>({stack:b.dataset.dockStack,tabs:[...b.querySelectorAll('button')].map(t=>t.textContent)}));
 out.saved=JSON.parse(localStorage.getItem('warlike.workspace.layout.v1')||'{}');return out},PANELS);
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y]))`);


// Drag from a point (a tab or a title) along a path, then release.
async function dragFrom(page,from,to){
 await page.mouse.move(from.x,from.y);await page.mouse.down();
 await page.mouse.move(from.x,from.y-40,{steps:4});
 await page.mouse.move(to.x,to.y,{steps:14});
 const hint=await page.evaluate(()=>{const h=document.getElementById('dockDropHint');return h?{slot:h.dataset.slot,group:h.dataset.group}:null});
 await page.mouse.up();await page.waitForTimeout(150);return hint;
}
const center=async(page,selector)=>{const r=await page.locator(selector).boundingBox();assert.ok(r,'visible: '+selector);return {x:r.x+r.width/2,y:r.y+r.height/2}};
const titleGrip=async(page,kind)=>{const p=await grip(page,kind);assert.ok(p,'title grip '+kind);return p};
const views=page=>page.evaluate(()=>{
 const info=kind=>{const p=document.getElementById('dockView-'+kind);if(!p)return null;const r=p.getBoundingClientRect();return {slot:p.dataset.dockSlot||null,floating:p.classList.contains('floating-panel'),shown:getComputedStyle(p).display!=='none'&&r.width>0,x:r.left,right:r.right,y:r.top,h:r.height}};
 const v=document.getElementById('viewport').getBoundingClientRect();
 return {console:info('console'),timeline:info('timeline'),animation:info('animation'),scene:{x:v.left,right:v.right,y:v.top,bottom:v.bottom},
  consoleIn:document.getElementById('consoleContent').closest('section')?.id,consoleTabShown:getComputedStyle(document.getElementById('consoleTab')).display!=='none',
  timelineIn:document.getElementById('timelineDockContent').closest('section')?.id,
  tabs:[...document.querySelectorAll('.warlike-dock-tabs')].filter(b=>b.offsetParent).map(b=>({stack:b.dataset.dockStack,tabs:[...b.querySelectorAll('button')].map(t=>t.textContent)})),
  torn:JSON.parse(localStorage.getItem('warlike.workspace.layout.v1')||'{}').torn||[]}});

const box=(page,selector)=>page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom,shown:getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0}});
const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('warlike.workspace.layout.v1')||'{}'));
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>localStorage.removeItem('warlike.workspace.layout.v1'));await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const open=async()=>{await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Ancrage découpé','2d');
  state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'});state.nextId=3;notify()`);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click()};
 await open();
 const authored=await snapshot(page);
 const start=await layout(page);

 // 1. Inspector on the bottom quarter of the Hierarchy: the left column splits, Hierarchy above, Inspector below.
 let h=await box(page,'#hierarchyPanel');
 const hint1=await dragFrom(page,await titleGrip(page,'inspector'),{x:h.x+h.w/2,y:h.y+h.h*.88});
 assert.equal(hint1?.slot,'left');
 assert.equal(await page.evaluate(()=>document.getElementById('dockDropHint')),null);
 let hi=await box(page,'#hierarchyPanel'),ins=await box(page,'#inspectorPanel');
 assert.equal(await page.locator('#dockSplit-left').count(),1,'left column split');
 assert.ok(hi.shown&&ins.shown,'both areas shown');assert.ok(Math.abs(hi.x-ins.x)<2&&ins.y>=hi.bottom-1,'Inspector under the Hierarchy '+JSON.stringify([hi,ins]));
 let l=await layout(page);assert.ok(l.scene.right>start.scene.right+150,'the right column released');assert.deepEqual(l.tabs,[],'two areas, no tab stack');
 await page.screenshot({path:path.join(output,'1-left-split.png')});
 checks.push('Inspector dropped on the bottom quarter of the Hierarchy: left column split (Hierarchy '+Math.round(hi.h)+' px above, Inspector '+Math.round(ins.h)+' px below)');

 // 2. The bar between the two areas resizes them.
 const bar=await box(page,'#dockSplit-left .dock-area-splitter');
 await page.mouse.move(bar.x+bar.w/2,bar.y+bar.h/2);await page.mouse.down();await page.mouse.move(bar.x+bar.w/2,bar.y-120,{steps:8});await page.mouse.up();
 const hi2=await box(page,'#hierarchyPanel'),ins2=await box(page,'#inspectorPanel');
 assert.ok(hi2.h<hi.h-80&&ins2.h>ins.h+80,'resized '+JSON.stringify([hi.h,hi2.h,ins.h,ins2.h]));
 const sizes=(await saved(page)).cellSizes?.left;assert.ok(Array.isArray(sizes)&&sizes.length===2&&sizes[0]<sizes[1],'sizes saved '+JSON.stringify(sizes));
 checks.push('area bar dragged 120 px up: Hierarchy '+Math.round(hi.h)+' → '+Math.round(hi2.h)+' px, sizes saved');

 // 3. Console torn out, dropped on the right quarter of Project: the bottom row splits, Project | Console.
 let p=await box(page,'#projectPanel');
 const hint3=await dragFrom(page,await center(page,'#consoleTab'),{x:p.x+p.w*.9,y:p.y+p.h/2});
 assert.equal(hint3?.slot,'bottom');
 p=await box(page,'#projectPanel');let c=await box(page,'#dockView-console');
 assert.equal(await page.locator('#dockSplit-bottom').count(),1,'bottom row split');
 assert.ok(c.shown&&p.shown&&c.x>=p.right-1&&Math.abs(c.y-p.y)<2,'Console right of Project '+JSON.stringify([p,c]));
 checks.push('Console tab dropped on the right quarter of Project: bottom row split (Project | Console)');

 // 4. Timeline dropped in the middle of the Console: a tab of the Console's area; Project alone in its area.
 c=await box(page,'#dockView-console');
 await dragFrom(page,await center(page,'#timelineDockTab'),{x:c.x+c.w/2,y:c.y+c.h/2});
 l=await layout(page);
 assert.deepEqual(l.tabs,[{stack:'bottom',tabs:['Console','Timeline']}],'Console and Timeline share an area');
 assert.equal((await box(page,'#projectPanel')).shown,true,'Project still shown in its area');
 await page.screenshot({path:path.join(output,'2-bottom-split-tabs.png')});
 checks.push('Timeline dropped in the middle of the Console: tab of that area (Console, Timeline); Project alone');

 // 5. Reload: the splits, sizes and tabs come back.
 const before={hi:await box(page,'#hierarchyPanel'),ins:await box(page,'#inspectorPanel'),p:await box(page,'#projectPanel')};
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 const after={hi:await box(page,'#hierarchyPanel'),ins:await box(page,'#inspectorPanel'),p:await box(page,'#projectPanel')};
 for(const k of Object.keys(before))assert.ok(Math.abs(before[k].y-after[k].y)<3&&Math.abs(before[k].h-after[k].h)<3&&Math.abs(before[k].x-after[k].x)<3,k+' after reload '+JSON.stringify([before[k],after[k]]));
 assert.deepEqual((await layout(page)).tabs,[{stack:'bottom',tabs:['Console','Timeline']}]);
 checks.push('reload: both splits, their sizes and the Console/Timeline tabs restored');

 // 6. Inspector dragged into the Scene: it floats, the left split closes, the Hierarchy takes the whole column.
 await open();l=await layout(page);
 await dragFrom(page,await titleGrip(page,'inspector'),{x:(l.scene.x+l.scene.right)/2,y:(l.scene.y+l.scene.bottom)/2});
 assert.equal(await page.locator('#dockSplit-left').count(),0,'left split closed');
 hi=await box(page,'#hierarchyPanel');l=await layout(page);assert.equal(l.inspector.floating,true);assert.ok(hi.h>before.hi.h+150,'Hierarchy takes the column');
 checks.push('Inspector dragged out: floating, the left split closes, Hierarchy takes the whole column');

 // 7. Reset: no split left, usual layout.
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 l=await layout(page);
 assert.equal(await page.locator('.dock-split').count(),0);
 assert.ok(l.hierarchy.x<l.scene.x&&l.inspector.x>l.scene.right-2&&l.project.y>=l.scene.bottom-2&&!l.inspector.floating,'reset: usual layout');
 checks.push('Réinitialiser: no split, usual layout');

 // 8. A layout saved by UI.DOCK.02 (slots, torn, no cells): opens as it was.
 await page.evaluate(()=>localStorage.setItem('warlike.workspace.layout.v1',JSON.stringify({leftWidth:220,rightWidth:330,float:{},tabGroups:[],activeTabs:{},slots:{hierarchy:'left',inspector:'left',project:'bottom'},slotTabs:{left:'inspector'},torn:[]})));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 l=await layout(page);
 assert.equal(await page.locator('.dock-split').count(),0,'no split');
 assert.deepEqual(l.tabs,[{stack:'left',tabs:['Hiérarchie','Inspecteur']}]);assert.equal(l.inspector.shown,true);
 checks.push('layout saved by UI.DOCK.02: opens as it was (Hierarchy and Inspector tabs on the left)');

 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 await open();assert.equal(await snapshot(page),authored,'no project data changed');
 checks.push('project entities unchanged');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

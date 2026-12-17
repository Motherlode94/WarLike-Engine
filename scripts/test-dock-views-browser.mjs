// UI.DOCK.02 — Views of the Project panel's tab bar torn out into windows, and tabs torn out of stacks, in a real
// browser (Chromium): Console, Timeline and Animation dragged out of the bar become windows that dock, stack and
// float like the other panels; a stack's tab dragged out floats; dropped on the Project bar (or « ↩ ») a view
// returns; the layout survives a reload; « Réinitialiser » brings everything back; no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/dock-views');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'dock-views-browser',result:'FAIL',checks,errors};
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

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>localStorage.removeItem('warlike.workspace.layout.v1'));await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const open=async()=>{await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Ancrage vues','2d');
  state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'});state.nextId=3;notify()`);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click()};
 await open();
 const authored=await snapshot(page);
 let s=await layout(page),l;

 // 1. Console torn out of the Project bar into the Scene: a floating Console window, its tab leaves the bar.
 await dragFrom(page,await center(page,'#consoleTab'),{x:(s.scene.x+s.scene.right)/2,y:(s.scene.y+s.scene.bottom)/2});
 let v=await views(page);
 assert.ok(v.console?.floating&&v.console.shown,'Console window floating '+JSON.stringify(v));
 assert.equal(v.consoleIn,'dockView-console','the Console content moved into its window');assert.equal(v.consoleTabShown,false,'the Console tab left the bar');
 await run(page,`const w=await L('ui/workspace.js');w.log('Message vu dans la fenêtre Console')`);
 assert.match(await page.locator('#dockView-console').innerText(),/Message vu dans la fenêtre Console/,'the torn Console keeps logging');
 assert.deepEqual(v.torn,['console']);
 await page.screenshot({path:path.join(output,'1-console-window.png')});
 checks.push('Console tab dragged out of the Project bar: floating Console window, content moved, tab hidden, logs still shown');

 // 2. Console title onto the Hierarchy: stacked with it in the left column.
 const h=s.hierarchy;
 const hint2=await dragFrom(page,await titleGrip(page,'console'),{x:h.x+h.w/2,y:h.y+h.h/2});
 assert.equal(hint2?.slot,'left');
 v=await views(page);assert.equal(v.console.slot,'left');assert.deepEqual(v.tabs,[{stack:'left',tabs:['Hiérarchie','Console']}]);
 checks.push('Console window dropped on the Hierarchy: left stack (Hiérarchie, Console)');

 // 3. Tear the Console out of the stack by its tab (Unity): floating again; the Hierarchy alone.
 await dragFrom(page,await center(page,'.warlike-dock-tabs [data-dock-tab="console"]'),{x:(s.scene.x+s.scene.right)/2,y:s.scene.y+120});
 v=await views(page);assert.equal(v.console.floating,true,'torn out of the stack by its tab');assert.deepEqual(v.tabs,[]);
 l=await layout(page);assert.equal(l.hierarchy.shown,true);
 // Same for a fixed panel: Inspector stacked on the Hierarchy, then its tab dragged out.
 await drag(page,'inspector',{x:h.x+h.w/2,y:h.y+h.h/2});
 await dragFrom(page,await center(page,'.warlike-dock-tabs [data-dock-tab="inspector"]'),{x:(s.scene.x+s.scene.right)/2,y:s.scene.bottom-150});
 l=await layout(page);assert.equal(l.inspector.floating,true,'Inspector torn out of the stack by its tab');
 checks.push('a tab dragged out of a stack becomes a floating window (Console, Inspector)');

 // 4. Timeline torn out to the right edge: docked in the right column; its content drawn.
 l=await layout(page);
 const hint4=await dragFrom(page,await center(page,'#timelineDockTab'),{x:l.ws.right-12,y:(l.ws.y+l.ws.bottom)/2});
 assert.equal(hint4?.slot,'right');
 v=await views(page);assert.equal(v.timeline?.slot,'right');assert.equal(v.timeline.shown,true);assert.equal(v.timelineIn,'dockView-timeline');
 assert.ok(await page.locator('#timelineDockContent').evaluate(e=>!e.hidden&&e.childElementCount>0&&e.getBoundingClientRect().height>40),'Timeline content drawn in its window');
 await page.screenshot({path:path.join(output,'2-timeline-right.png')});
 checks.push('Timeline tab dragged to the right edge: docked in the right column, drawn');

 // 5. Animation torn out: the Animation Studio opens in its window; returned: it closes.
 await dragFrom(page,await center(page,'#animationDockTab'),{x:(s.scene.x+s.scene.right)/2,y:s.scene.y+200});
 assert.ok(await page.locator('#dockView-animation .warlike-animation-studio').isVisible(),'Animation Studio open in its window');
 // Unity: Close Tab in the tab menu (right click on the title).
 await page.locator('[data-dock-handle="animation"]').click({button:'right',position:{x:30,y:8}});
 await page.locator('#dockTabMenu [data-dock-menu="close"]').click();
 assert.equal(await page.locator('#dockView-animation').count(),0);
 assert.equal(await page.locator('#animationDockContent').evaluate(e=>e.hidden),true,'returned while Project is the current tab: hidden');
 checks.push('Animation tab torn out: Animation Studio open in its window; tab menu › Fermer l’onglet: back in the bar');
 // Unity: Add Tab from an area's « ⋮ » menu — Animation opens as a tab of the Timeline's area (right column).
 await page.locator('[data-dock-menu-button="timeline"]').click();
 await page.locator('#dockTabMenu [data-dock-menu="add-animation"]').click();
 v=await views(page);assert.equal(v.animation?.slot,'right','added as a tab of the Timeline area');
 {const right=v.tabs.find(t=>t.stack==='right')?.tabs||[];assert.ok(right.includes('Timeline')&&right.includes('Animation'),'right stack '+JSON.stringify(v.tabs))}
 await page.locator('[data-dock-handle="animation"]').click({button:'right',position:{x:30,y:8}}).catch(async()=>{await page.locator('.warlike-dock-tabs [data-dock-tab="animation"]').click({button:'right'})});
 await page.locator('#dockTabMenu [data-dock-menu="close"]').click();
 assert.equal(await page.locator('#dockView-animation').count(),0);
 checks.push('tab menu › Ajouter un onglet › Animation: opens as a tab of the Timeline area; Fermer l’onglet: back in the bar');

 // 6. Reload: the Console window and the docked Timeline come back.
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 v=await views(page);
 assert.equal(v.console?.floating,true,'Console window after reload');assert.equal(v.timeline?.slot,'right','Timeline docked after reload');
 assert.equal(v.consoleTabShown,false);assert.deepEqual([...v.torn].sort(),['console','timeline']);
 checks.push('reload: Console window and docked Timeline restored ('+JSON.stringify(v.torn)+')');

 // 7. Console dropped on the Project bar: back as a tab.
 await open();
 const bar=await center(page,'#projectTab');
 const hint7=await dragFrom(page,await titleGrip(page,'console'),{x:bar.x+160,y:bar.y});
 assert.equal(hint7?.slot,'restore','drop hint on the Project bar');
 v=await views(page);assert.equal(v.console,null);assert.equal(v.consoleTabShown,true);assert.equal(v.consoleIn,'projectPanel');
 await page.locator('#consoleTab').click();assert.match(await page.locator('#consoleContent').innerText(),/Message vu dans la fenêtre Console|Console|Clear/);
 checks.push('Console window dropped on the Project bar: back as a tab, content back in Project');

 // 8. Reset: every view back in the bar, panels in their usual places.
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 v=await views(page);l=await layout(page);
 assert.equal(v.timeline,null);assert.equal(v.timelineIn,'projectPanel');assert.deepEqual(v.torn,[]);
 assert.ok(l.hierarchy.x<l.scene.x&&l.inspector.x>l.scene.right-2&&!l.inspector.floating,'reset: usual layout');
 checks.push('Réinitialiser: every torn view back in the Project bar, usual layout');

 await open();assert.equal(await snapshot(page),authored,'no project data changed');
 checks.push('project entities unchanged');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

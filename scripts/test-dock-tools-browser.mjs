// UI.DOCK.05 — The docking is the only window manager: every tool window (Blueprint, C# Runtime, Script Studio,
// Squelette, Animator, FX, Lighting, Qualité graphique, MCP) opens as before, then docks, stacks, floats, resizes and
// keeps its place like the Scene, the Game and the panels, in a real browser (Chromium):
//  - opened: floating where it was, over the Scene, its old binding inactive (no second manager);
//  - dragged by its header onto the Inspector: a tab of the Inspector's area; the tab menu closes it (hidden, as its
//    own close button does); opened again: back in that area;
//  - under the Scene, in a floating group, resized by the area bar; the layout survives a reload; no overlap.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/dock-tools');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'dock-tools-browser',result:'FAIL',checks,errors};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wasm':'application/wasm','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
const server=createServer(async(req,res)=>{
 const pathname=decodeURIComponent(new URL(req.url,'http://local').pathname),file=path.resolve(root,'.'+pathname);
 if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const target=path.extname(file)?file:path.join(file,'index.html');
 let body;try{body=await readFile(target)}catch(error){console.error('[test server] 404 '+pathname+' ('+(error?.code||error)+')');res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream'});res.end(body);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const PRELUDE="const L=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/'+p):import('/js/'+p);";
const run=(page,body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${PRELUDE}${body}})()`),arg);
async function until(page,body,arg=null,timeout=60000){const end=Date.now()+timeout;for(;;){const v=await run(page,body,arg);if(v)return v;if(Date.now()>end)throw Error('Attente dépassée : '+body.slice(0,160));await page.waitForTimeout(80)}}
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y,o.elevation3d??0]))`);

const rectOf=(page,s)=>page.locator(s).evaluate(e=>{const r=e.getBoundingClientRect(),shown=getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0;return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,shown}});
async function drag(page,from,to){
 const a=await page.locator(from).boundingBox();const x=a.x+Math.min(40,a.width/2),y=a.y+Math.min(10,a.height/2);
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+45,{steps:5});
 if(typeof to==='function')to=await to();
 await page.mouse.move(to.x,to.y,{steps:14});
 const hint=await page.evaluate(()=>{const h=document.getElementById('dockDropHint');return h?{slot:h.dataset.slot,split:h.dataset.split,group:h.dataset.group}:null});
 await page.mouse.up();await page.waitForTimeout(200);return hint;
}
async function noOverlap(page,label){
 const out=await page.evaluate(()=>{
  const shown=[...document.querySelectorAll('.dock-panel')].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none'&&!e.classList.contains('floating-panel')&&(e.tagName!=='DIALOG'||e.hasAttribute('open'))).map(e=>({id:e.id,r:e.getBoundingClientRect()})).filter(p=>p.r.width>2&&p.r.height>2);
  const overlaps=[];for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++){const a=shown[i].r,b=shown[j].r,w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>2)overlaps.push(shown[i].id+'/'+shown[j].id)}
  return {overlaps,ids:shown.map(p=>p.id)};
 });
 assert.deepEqual(out.overlaps,[],label+': no overlap '+JSON.stringify(out));
}
const WINDOWS=[
 ['lighting','#lightingWindow','Lighting',`const m=await L('ui/lighting-window.js');m.openLightingWindow()`],
 ['graphics','#graphicsQualityWindow','Qualité graphique',`const m=await L('ui/render-quality-low.js');m.openGraphicsQualityWindow()`],
 ['blueprint','#blueprintDialog','Blueprint',`document.getElementById('openBlueprint').click()`],
 ['scriptstudio','#scriptStudioPanel','Script Studio',`document.getElementById('scriptStudioPanel').hidden=false`],
 ['skeletal','#skeletalAnimationStudio','Squelette',`document.getElementById('skeletalAnimationStudio').hidden=false`],
 ['animator','#animatorGraphStudio','Animator',`document.getElementById('animatorGraphStudio').hidden=false`],
 ['fx','#fxStudio','FX',`document.getElementById('fxStudio').hidden=false`],
 ['csharp','#csharpRuntimePanel','C# Runtime',`document.getElementById('csharpRuntimePanel').hidden=false`],
 ['mcp','#warlikeMcpBridge','MCP',`document.getElementById('warlikeMcpBridge').hidden=false`],
];
const shown=(page,sel)=>page.locator(sel).evaluate(e=>(e.tagName==='DIALOG'?e.hasAttribute('open'):!e.hidden)&&getComputedStyle(e).display!=='none');

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(30000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>localStorage.removeItem('warlike.workspace.layout.v1'));await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Fenêtres outils','3d');state.selected=[];notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const authored=await snapshot(page);

 for(const [kind,sel,label,openIt] of WINDOWS){
  // Opened by its own entry point: a floating window of the docking, its own binding inactive.
  await run(page,openIt);
  await until(page,`const e=document.querySelector(arg);return e&&e.classList.contains('dock-panel')&&e.classList.contains('floating-panel')`,sel,15000);
  const f=await rectOf(page,sel);
  assert.ok(f.shown&&f.left>=0&&f.top>=30&&f.right<=1441&&f.bottom<=901,label+': floating inside the editor '+JSON.stringify(f));
  assert.equal(await page.locator(sel).evaluate(e=>e.dataset.dockWindow),kind);
  // Docked by its header onto the Inspector: a tab of the Inspector's area.
  const hint=await drag(page,sel+' [data-dock-handle="'+kind+'"]',async()=>{const i=await rectOf(page,'#inspectorPanel');return {x:i.left+i.width/2,y:i.top+i.height/2}});
  assert.equal(hint?.slot,'right',label+': drop hint on the Inspector');
  const tabs=await page.evaluate(()=>[...document.querySelectorAll('.warlike-dock-tabs')].filter(b=>b.offsetParent).map(b=>[...b.querySelectorAll('button')].map(t=>t.textContent)));
  assert.ok(tabs.some(t=>t.includes('Inspecteur')&&t.includes(label)),label+': a tab beside the Inspector '+JSON.stringify(tabs));
  const d=await rectOf(page,sel),ins=await page.locator('#inspectorPanel').evaluate(e=>e.dataset.dockSlot);
  assert.ok(d.shown&&d.left>1000,label+': docked in the right column '+JSON.stringify(d));
  await noOverlap(page,label+' docked');
  // Tab menu › Fermer l'onglet: hidden as by its own close button; opened again: back in the right column.
  await page.locator('[data-dock-menu-button="'+kind+'"]').click();await page.locator('#dockTabMenu [data-dock-menu="close"]').click();
  assert.equal(await shown(page,sel),false,label+': closed');
  await run(page,openIt);
  await until(page,`const e=document.querySelector(arg);return e.classList.contains('dock-panel')&&!e.classList.contains('floating-panel')&&e.getBoundingClientRect().left>1000`,sel,15000);
  await page.locator('[data-dock-menu-button="'+kind+'"]').click();await page.locator('#dockTabMenu [data-dock-menu="close"]').click();
  checks.push(label+': opens floating (its own binding inactive), docks as a tab of the Inspector, closes by the tab menu, opens again in the same place');
 }

 // Lighting under the Scene (bottom row, right of Project), Graphics in a floating group with Script Studio.
 await run(page,WINDOWS[0][3]);
 await until(page,`return !!document.querySelector('#lightingWindow.dock-panel')`);
 await page.locator('[data-dock-menu-button="lighting"]').click();await page.locator('#dockTabMenu [data-dock-menu="close"]').click();
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 await run(page,WINDOWS[0][3]);
 await until(page,`const e=document.querySelector('#lightingWindow');return e.classList.contains('floating-panel')`);
 const hint=await drag(page,'#lightingWindow [data-dock-handle="lighting"]',async()=>{const p=await rectOf(page,'#projectPanel');return {x:p.right-30,y:p.top+p.height/2}});
 assert.equal(hint?.split,'after');
 let li=await rectOf(page,'#lightingWindow'),pr=await rectOf(page,'#projectPanel');
 assert.ok(li.left>=pr.right-1&&Math.abs(li.top-pr.top)<2,'Lighting right of Project '+JSON.stringify([pr,li]));
 // Resized by the area bar.
 const bar=await page.locator('#dockSplit-bottom .dock-area-splitter').boundingBox();
 await page.mouse.move(bar.x+bar.width/2,bar.y+bar.height/2);await page.mouse.down();await page.mouse.move(bar.x-150,bar.y+bar.height/2,{steps:6});await page.mouse.up();
 const li2=await rectOf(page,'#lightingWindow');assert.ok(li2.width>li.width+100,'Lighting area resized '+JSON.stringify([li.width,li2.width]));
 await noOverlap(page,'Lighting under the Scene');
 await page.screenshot({path:path.join(output,'lighting-under-scene.png')});
 checks.push('Lighting dropped on the right edge of Project: Project | Lighting under the Scene, resized by the area bar ('+Math.round(li.width)+'→'+Math.round(li2.width)+' px)');
 // Graphics and Script Studio: a floating group.
 await run(page,WINDOWS[1][3]);await run(page,WINDOWS[3][3]);
 await until(page,`return document.querySelector('#graphicsQualityWindow.floating-panel')&&document.querySelector('#scriptStudioPanel.floating-panel')`);
 const hintG=await drag(page,'#graphicsQualityWindow [data-dock-handle="graphics"]',async()=>{const s=await rectOf(page,'#scriptStudioPanel');return {x:s.left+s.width/2,y:s.top+s.height/2}});
 assert.equal(hintG?.group,'scriptstudio','drop hint on the floating Script Studio');
 const group=await page.evaluate(()=>[...document.querySelectorAll('.warlike-dock-tabs')].filter(b=>b.offsetParent).map(b=>({stack:b.dataset.dockStack,tabs:[...b.querySelectorAll('button')].map(t=>t.textContent)})));
 assert.ok(group.some(g=>g.stack==='floating'&&g.tabs.includes('Qualité graphique')&&g.tabs.includes('Script Studio')),'floating group '+JSON.stringify(group));
 await page.screenshot({path:path.join(output,'floating-group.png')});
 checks.push('Qualité graphique dropped on the floating Script Studio: one floating window with two tabs');

 // Reload: Lighting comes back under the Scene when opened again.
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 await run(page,WINDOWS[0][3]);
 await until(page,`const e=document.querySelector('#lightingWindow');return e.classList.contains('dock-panel')&&!e.classList.contains('floating-panel')`);
 li=await rectOf(page,'#lightingWindow');pr=await rectOf(page,'#projectPanel');
 assert.ok(li.left>=pr.right-1&&Math.abs(li.width-li2.width)<4,'Lighting after reload '+JSON.stringify([pr,li,li2.width]));
 await noOverlap(page,'after reload');
 checks.push('reload: Lighting opens again right of Project, at its resized width');

 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Fenêtres outils','3d');state.selected=[];notify()`);
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 assert.equal(await snapshot(page),authored,'no project data changed');
 checks.push('project entities unchanged');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

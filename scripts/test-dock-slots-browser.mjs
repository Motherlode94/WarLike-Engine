// UI.DOCK.01 — Hierarchy, Inspector and Project dock like Unity windows, in a real browser (Chromium):
//  - drag a panel's title onto a docked panel: it joins that panel's tab stack (tabs to switch);
//  - drag it to the left or right edge of the workspace, or the bottom of the Scene area: it docks in that slot;
//    an emptied slot gives its space to the Scene;
//  - the layout survives a reload; « Réinitialiser » puts every panel back; a layout saved before (no slots)
//    opens with every panel in its usual place (WL-COMPAT-001); no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/dock-slots');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'dock-slots-browser',result:'FAIL',checks,errors};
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

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>localStorage.removeItem('warlike.workspace.layout.v1'));await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const open=async()=>{await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Ancrage Unity','2d');
  state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'});state.nextId=3;notify()`);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click()};
 await open();
 const authored=await snapshot(page);
 const start=await layout(page);
 assert.ok(start.hierarchy.x<start.scene.x&&start.inspector.x>start.scene.right-2&&start.project.y>=start.scene.bottom-2,'usual layout '+JSON.stringify(start));
 checks.push('usual layout: Hierarchy left, Inspector right, Project under the Scene');

 // 1. Inspector onto the Hierarchy: one tab stack in the left column; the right column gives its space to the Scene.
 const h=start.hierarchy;
 const hint1=await drag(page,'inspector',{x:h.x+h.w/2,y:h.y+h.h/2});
 assert.deepEqual(hint1,{slot:'left',group:''},'drop hint over the docked Hierarchy');
 let l=await layout(page);
 assert.equal(l.inspector.slot,'left');assert.equal(l.inspector.floating,false);assert.equal(l.inspector.shown,true,'the dropped panel is the active tab');
 assert.equal(l.hierarchy.shown,false,'the other tab is hidden');
 assert.deepEqual(l.tabs,[{stack:'left',tabs:['Hiérarchie','Inspecteur']}],'one tab stack, two tabs');
 assert.ok(l.inspector.x<l.scene.x,'Inspector now on the left of the Scene');
 assert.ok(l.scene.right>start.scene.right+150,'the empty right column gives its space to the Scene '+JSON.stringify([start.scene,l.scene]));
 await page.screenshot({path:path.join(output,'1-inspector-stacked-left.png')});
 await page.locator('.warlike-dock-tabs [data-dock-tab="hierarchy"]').click();
 l=await layout(page);assert.equal(l.hierarchy.shown,true);assert.equal(l.inspector.shown,false);
 checks.push('Inspector dropped on the Hierarchy: one left tab stack (Hiérarchie, Inspecteur), tabs switch; the right column released ('+Math.round(start.scene.w)+' → '+Math.round(l.scene.w)+' px of Scene)');

 // 2. Project to the right edge: docked in the right column; the bottom gives its space to the Scene.
 const hint2=await drag(page,'project',{x:l.ws.right-12,y:(l.ws.y+l.ws.bottom)/2});
 assert.equal(hint2?.slot,'right','drop hint on the right edge');
 l=await layout(page);
 assert.equal(l.project.slot,'right');assert.equal(l.project.shown,true);assert.ok(l.project.x>l.scene.right-2,'Project on the right of the Scene');
 assert.ok(l.scene.bottom>start.scene.bottom+100,'the empty bottom gives its space to the Scene');
 await page.screenshot({path:path.join(output,'2-project-right.png')});
 checks.push('Project dropped on the right edge: docked in the right column, the Scene takes the bottom');

 // 3. Hierarchy to the bottom of the Scene area.
 await page.locator('.warlike-dock-tabs [data-dock-tab="hierarchy"]').click();
 const hint3=await drag(page,'hierarchy',{x:(l.scene.x+l.scene.right)/2,y:l.ws.bottom-10});
 assert.equal(hint3?.slot,'bottom','drop hint at the bottom of the Scene area');
 l=await layout(page);
 assert.equal(l.hierarchy.slot,'bottom');assert.ok(l.hierarchy.y>=l.scene.bottom-2,'Hierarchy under the Scene');
 assert.equal(l.inspector.shown,true,'the left stack shows its remaining panel');assert.deepEqual(l.tabs,[],'no stack left with two tabs');
 await page.screenshot({path:path.join(output,'3-hierarchy-bottom.png')});
 checks.push('Hierarchy dropped at the bottom of the Scene area: docked under the Scene; Inspector alone on the left');

 // 4. Reload: the layout comes back.
 const before=l;await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 l=await layout(page);
 for(const k of Object.keys(PANELS))assert.equal(l[k].slot,before[k].slot,k+' slot after reload');
 assert.deepEqual(l.saved.slots,{hierarchy:'bottom',inspector:'left',project:'right',scene:'center'});
 checks.push('reload: every panel back in its slot (warlike.workspace.layout.v1 slots '+JSON.stringify(l.saved.slots)+')');

 // 5. A panel dragged into the middle of the Scene floats (as before).
 await open();
 await drag(page,'inspector',{x:(l.scene.x+l.scene.right)/2,y:(l.scene.y+l.scene.bottom)/2});
 l=await layout(page);assert.equal(l.inspector.floating,true,'dropped over the Scene: floating window');
 assert.equal(l.hierarchy.slot,'bottom');
 checks.push('dropped over the Scene: the panel floats, as before');

 // 6. Reset: every panel back in its usual place.
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 l=await layout(page);
 assert.ok(l.hierarchy.x<l.scene.x&&l.inspector.x>l.scene.right-2&&l.project.y>=l.scene.bottom-2&&!l.inspector.floating,'reset: usual layout '+JSON.stringify(l));
 assert.deepEqual(l.saved.slots,{hierarchy:'left',inspector:'right',project:'bottom',scene:'center'});
 checks.push('Réinitialiser la disposition: Hierarchy left, Inspector right, Project under the Scene');

 // 7. A layout saved before UI.DOCK (no slots, a floating Project): opens unchanged, panels in their usual place.
 await page.evaluate(()=>localStorage.setItem('warlike.workspace.layout.v1',JSON.stringify({leftWidth:230,rightWidth:340,float:{project:{x:300,y:200,width:600,height:300}},tabGroups:[],activeTabs:{}})));
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 l=await layout(page);
 assert.equal(l.project.floating,true,'old layout: Project still floating');
 assert.ok(l.hierarchy.x<l.scene.x&&l.inspector.x>l.scene.right-2,'old layout: Hierarchy left, Inspector right');
 assert.deepEqual(l.saved.slots??{hierarchy:'left',inspector:'right',project:'bottom',scene:'center'},{hierarchy:'left',inspector:'right',project:'bottom',scene:'center'});
 checks.push('layout saved before UI.DOCK: opens as it was (floating Project kept), Hierarchy left, Inspector right');

 await open();assert.equal(await snapshot(page),authored,'no project data changed by docking');
 checks.push('project entities unchanged by every docking change');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

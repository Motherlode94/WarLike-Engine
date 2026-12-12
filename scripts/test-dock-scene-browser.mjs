// UI.DOCK.03 — The Scene is a window like the others (Unity), in a real browser (Chromium): dragged by its
// « Scène » tab, it splits the left column or the row under it, with its toolbar; the emptied centre goes to the
// panels under it; the Scene keeps drawing; the Game view docked beside the Scene follows it; dropped on the top
// edge of the centre, the Scene comes back; the layout survives a reload; « Réinitialiser » puts it back.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/dock-scene');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'dock-scene-browser',result:'FAIL',checks,errors};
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

// Magenta pixels (the test object) drawn in the Scene's canvas: the Scene still renders where it is.
async function magenta(page){
 const b64=(await page.locator('#canvas').screenshot()).toString('base64');
 return page.evaluate(async b64=>{const img=new Image();img.src='data:image/png;base64,'+b64;await img.decode();const c=new OffscreenCanvas(img.width,img.height),x=c.getContext('2d');x.drawImage(img,0,0);const d=x.getImageData(0,0,img.width,img.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]<60&&d[i+2]>200)n++;return n},b64);
}
let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 await page.evaluate(()=>{localStorage.removeItem('warlike.workspace.layout.v1');localStorage.removeItem('warlike.gameView.detached.v1')});await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 const open=async()=>{await run(page,`const [{createProject},{state,notify}]=await Promise.all([L('core/project-hub.js'),L('core/state.js')]);createProject('Scène mobile','2d');
  state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:60,y:60,w:64,h:64,color:'#ff00ff'});state.nextId=3;Object.assign(state.camera,{x:0,y:0,zoom:1});notify()`);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click()};
 await open();
 const authored=await snapshot(page);let l;
 assert.equal(await page.locator('#scenePanel > .scene-header').count(),1,'the Scene window holds its header');
 assert.equal(await page.locator('#scenePanel #viewport').count(),1,'the Scene window holds its view');
 const start=await box(page,'#scenePanel');assert.ok(await magenta(page)>500,'Scene draws at start');

 // The Game view docked beside the Scene, before the Scene moves.
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameViewDetach').click();
 await page.locator('#gameViewWindow').waitFor({state:'visible'});
 assert.equal(await page.locator('#scenePanel #gameViewWindow').count(),1,'Game view docked inside the Scene window');
 // 1. Scene tab dropped on the bottom quarter of the Hierarchy: the left column splits; Project takes the centre.
 let h=await box(page,'#hierarchyPanel');
 const hint1=await dragFrom(page,await center(page,'#sceneTab'),{x:h.x+h.w/2,y:h.y+h.h*.88});
 assert.equal(hint1?.slot,'left');
 let sc=await box(page,'#scenePanel'),hi=await box(page,'#hierarchyPanel'),pr=await box(page,'#projectPanel');
 assert.ok(sc.shown&&Math.abs(sc.x-hi.x)<2&&sc.y>=hi.bottom-1,'Scene under the Hierarchy '+JSON.stringify([hi,sc]));
 assert.ok(await page.locator('#scenePanel .scene-header #sceneTab').isVisible(),'the toolbar and tabs moved with the Scene');
 assert.ok(pr.h>start.h,'the centre goes to Project '+JSON.stringify(pr));
 await page.waitForTimeout(300);assert.ok(await magenta(page)>300,'the Scene still draws in its new place');
 await page.screenshot({path:path.join(output,'1-scene-left.png')});
 checks.push('Scène tab dropped on the bottom quarter of the Hierarchy: Scene window (tabs, toolbar, view) under the Hierarchy, still drawing; Project takes the centre ('+Math.round(pr.h)+' px)');

 // 2. The Game view docked beside the Scene (opened before the move) follows the Scene window.
 assert.equal(await page.locator('#scenePanel #gameViewWindow').count(),1,'Game view docked inside the moved Scene window');
 assert.ok(await page.locator('#gameViewWindow canvas').isVisible(),'Game view shown');
 await page.locator('#gameViewWindow .game-view-tab-menu > summary').click();await page.locator('#gameViewWindow .game-view-close-tab').click();
 assert.equal(await page.locator('#gameViewWindow').isVisible(),false,'Game tab closed back into the Scene strip');
 checks.push('Game view docked beside the Scene: moves inside the Scene window; closed by its tab menu');

 // 3. Reload: the Scene comes back under the Hierarchy.
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 await open();
 sc=await box(page,'#scenePanel');hi=await box(page,'#hierarchyPanel');
 assert.ok(Math.abs(sc.x-hi.x)<2&&sc.y>=hi.bottom-1,'after reload '+JSON.stringify([hi,sc]));
 checks.push('reload: Scene window still under the Hierarchy');

 // 4. Scene tab dropped on the top edge of the centre: back in the middle.
 const mid=await page.locator('.center-stack').evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+12}});
 const hint4=await dragFrom(page,await center(page,'#sceneTab'),mid);
 assert.equal(hint4?.slot,'center');
 sc=await box(page,'#scenePanel');
 assert.ok(Math.abs(sc.x-start.x)<3&&Math.abs(sc.w-start.w)<3&&Math.abs(sc.h-start.h)<3,'Scene back in the centre '+JSON.stringify([start,sc]));
 assert.equal(await page.locator('#dockSplit-left').count(),0);
 checks.push('Scène tab dropped on the top edge of the centre: Scene back in the middle, left split closed');

 // 5. Scene tab dropped on the right quarter of Project: Project | Scene under nothing (the row takes the centre).
 pr=await box(page,'#projectPanel');
 await dragFrom(page,await center(page,'#sceneTab'),{x:pr.x+pr.w*.9,y:pr.y+pr.h/2});
 sc=await box(page,'#scenePanel');pr=await box(page,'#projectPanel');
 assert.ok(sc.x>=pr.right-1&&Math.abs(sc.y-pr.y)<2,'Project | Scene '+JSON.stringify([pr,sc]));
 await page.waitForTimeout(300);assert.ok(await magenta(page)>300,'Scene draws beside Project');
 await page.screenshot({path:path.join(output,'2-project-scene-row.png')});
 checks.push('Scène tab dropped on the right quarter of Project: Project | Scene side by side, Scene drawing');

 // 6. Unity: a window on the right edge of the Scene splits it (Scene | Inspector); on its tab strip, a tab.
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 await page.locator('[data-dock-toggle="inspector"]').click();
 sc=await box(page,'#scenePanel');
 const hint6=await dragFrom(page,await titleGrip(page,'inspector'),{x:sc.right-20,y:sc.y+sc.h/2});
 assert.equal(hint6?.slot,'center');
 sc=await box(page,'#scenePanel');let ins=await box(page,'#inspectorPanel');
 assert.ok(ins.x>=sc.right-1&&Math.abs(ins.y-sc.y)<2,'Scene | Inspector '+JSON.stringify([sc,ins]));
 await page.locator('[data-dock-toggle="hierarchy"]').click();
 const strip=await center(page,'#scenePanel .scene-tabs');
 await dragFrom(page,await titleGrip(page,'hierarchy'),{x:strip.x+10,y:strip.y});
 l=await layout(page);
 assert.ok(l.tabs.some(t=>t.stack==='center'&&t.tabs.includes('Scène')&&t.tabs.includes('Hiérarchie')),'Hierarchy a tab of the Scene area '+JSON.stringify(l.tabs));
 await page.screenshot({path:path.join(output,'3-scene-split-and-tab.png')});
 checks.push('Inspector on the right edge of the Scene: Scene | Inspector; Hierarchy on the Scene tab strip: a tab beside « Scène »');

 // 7. Reset: the Scene in the middle again.
 await run(page,`const d=await L('ui/docking.js');d.resetLayout()`);
 sc=await box(page,'#scenePanel');
 assert.ok(Math.abs(sc.x-start.x)<3&&Math.abs(sc.w-start.w)<3&&Math.abs(sc.h-start.h)<3,'reset '+JSON.stringify([start,sc]));
 checks.push('Réinitialiser: Scene in the middle');

 await open();assert.equal(await snapshot(page),authored,'no project data changed');
 checks.push('project entities unchanged');
 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

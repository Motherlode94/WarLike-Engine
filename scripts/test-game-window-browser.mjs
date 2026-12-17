// UI.DOCK.04 — Scene and Game are two windows of the same docking (Unity), in a real browser (Chromium), 2D and 3D:
//  1. same tab group: « Jeu » shows the game camera without Play, « Scène » gives editing back at once;
//  2. side by side, 3. vertically (Game under the Scene), moved freely (a side column), resized (area bar),
//     docked again; 4. Tester starts Play and gives the Game the focus (its tab becomes active), Arrêter ends Play
//     and gives back the tabs active before; 5. Maximize on Play covers the workspace in Play, unchecked it gives the
//     docked place back at once without catching clicks; 6. the layout survives a reload; 7. an older Game view
//     preference and an older layout open docked; 8. no overlap between docked windows, every window takes its own
//     clicks; 9. Chromium screenshots at 1366, 1440 and 1920 px; no project data changes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {launch} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/game-window');
await mkdir(output,{recursive:true});
const checks=[],errors=[],report={test:'game-window-browser',result:'FAIL',checks,errors};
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
const counter=`using UnityEngine;
public class FrameCounter : MonoBehaviour {
    public int frames;
    void Update() { frames++; }
}`;
// The game advanced past `from` frames: polled (two 3D views in software rendering can take longer than a fixed wait).
const gameAdvances=async(page,id,from,timeout=20000)=>{const end=Date.now()+timeout;for(;;){if(await frames(page,id)>from)return true;if(Date.now()>end)return false;await page.waitForTimeout(100)}};
const frames=(page,id)=>run(page,`const {state}=await L('core/state.js');const o=state.entities.find(e=>e.id===arg);return o?.warScripts?.[0]?.runtime?.fields?.frames??-1`,id);
const focus=page=>run(page,`const {playView}=await L('core/play-view.js');return playView.mode`);
// Fraction of pixels of the Game window canvas that are not black: the game image was copied there.
// By hue, not exact values: lighting and scaling shade the colours (blue player #4060ff, magenta crate #ff00ff).
const colourPixels=(page,selector,hue)=>page.locator(selector).evaluate((c,hue)=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(hue==='blue'?b>120&&b>r*2.2&&b>g*1.8:r>120&&b>120&&g<r*.45&&g<b*.45)n++}return n},hue);
const PLAYER='blue',CRATE='magenta';
const gameImage=page=>page.locator('#gameViewWindow canvas').evaluate(c=>{const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height).data;let lit=0,n=0;for(let i=0;i<d.length;i+=4*97){n++;if(d[i]+d[i+1]+d[i+2]>24)lit++}return {w:c.width,h:c.height,lit:lit/Math.max(1,n)}});
async function startPlay(page){
 await page.locator('#play').click();
 const allow=page.locator('#scriptTrustAllow');if(await allow.isVisible({timeout:800}).catch(()=>false))await allow.click();
 await until(page,`const {state}=await L('core/state.js');return state.playing===true`,null,150000);
}
async function stopPlay(page){await page.locator('#play').click();await until(page,`const {state}=await L('core/state.js');return state.playing===false`)}
const snapshot=page=>run(page,`const {state}=await L('core/state.js');return JSON.stringify(state.entities.map(o=>[o.id,o.name,o.x,o.y,o.elevation3d??0]))`);


const PANELS=['#scenePanel','#gameViewWindow','#hierarchyPanel','#inspectorPanel','#projectPanel'];
const rectOf=(page,s)=>page.locator(s).evaluate(e=>{const r=e.getBoundingClientRect(),shown=getComputedStyle(e).display!=='none'&&!e.hidden&&r.width>0&&r.height>0;return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,shown}});
// A pointer drag released on a point (a function: the point read once the drag has started — areas move then).
async function drag(page,from,to){
 const a=typeof from==='string'?await page.locator(from).boundingBox():from;const x=a.x+(a.width||0)/2,y=a.y+(a.height||0)/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+45,{steps:5});
 if(typeof to==='function')to=await to();
 await page.mouse.move(to.x,to.y,{steps:14});
 const hint=await page.evaluate(()=>{const h=document.getElementById('dockDropHint');return h?{slot:h.dataset.slot,split:h.dataset.split,group:h.dataset.group}:null});
 await page.mouse.up();await page.waitForTimeout(200);return hint;
}
// Docked windows never overlap, and each one takes the clicks at its centre (nothing covers it).
async function noOverlap(page,label){
 const out=await page.evaluate(sel=>{
  const shown=sel.map(s=>document.querySelector(s)).filter(e=>e&&!e.hidden&&getComputedStyle(e).display!=='none'&&!e.classList.contains('floating-panel')).map(e=>({id:e.id,r:e.getBoundingClientRect()})).filter(p=>p.r.width>2&&p.r.height>2);
  const overlaps=[];for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++){const a=shown[i].r,b=shown[j].r,w=Math.min(a.right,b.right)-Math.max(a.left,b.left),h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);if(w>2&&h>2)overlaps.push(shown[i].id+'/'+shown[j].id)}
  const blocked=shown.filter(p=>{const x=p.r.left+p.r.width/2,y=p.r.top+Math.min(p.r.height-4,p.r.height/2+20);const el=document.elementFromPoint(x,y);return !el||!document.getElementById(p.id).contains(el)}).map(p=>p.id);
  return {overlaps,blocked,ids:shown.map(p=>p.id)};
 },PANELS);
 assert.deepEqual(out.overlaps,[],label+': no overlap '+JSON.stringify(out));
 assert.deepEqual(out.blocked,[],label+': each window takes its own clicks '+JSON.stringify(out));
 return out.ids;
}
const gameOpen=page=>page.locator('#gameViewWindow').evaluate(e=>!e.hidden);

async function scenario(page,mode){
 const L2=mode==='2d';
 await run(page,`const [{createProject},{state,notify},{gameProject},{createCleanStarterScene3d}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/game-project.js'),L('core/clean-starter-scene.js')]);
  createProject('Fenêtre Jeu '+arg.mode,arg.mode);gameProject.scripts=[{id:'frame-counter',name:'FrameCounter.wls',language:'warscript',source:arg.counter}];
  const script={scriptId:'frame-counter',name:'FrameCounter.wls',enabled:true,values:{},unityAxes:true};
  if(arg.mode==='2d'){state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff',warScripts:[script]});state.nextId=3}
  else{state.entities=createCleanStarterScene3d();state.entities.push({id:40,name:'Cube',type:'mesh3d',shape:'cube',x:0,y:0,elevation3d:0,w:64,h:64,depth3d:64,color:'#ff3030',visible:true,warScripts:[script]});state.nextId=41}
  notify()`,{mode,counter});
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click();
 const id=L2?2:40,authored=await snapshot(page);
 if(!L2)await until(page,`const {view3d}=await L('core/viewport-3d.js');return view3d.enabled&&!!view3d.lastCamera`);
 const r={};

 // 1. Same tab group (Scène | Jeu): Jeu shows the game camera, no Play; Scène gives editing back.
 assert.equal(await gameOpen(page),false,'Game joined with the Scene at start');
 await page.locator('#gameTab').click();
 assert.equal(await run(page,`const [{state},{playView}]=await Promise.all([L('core/state.js'),L('core/play-view.js')]);return state.playing===false&&playView.preview===true`),true,mode+': Jeu shows the game camera without Play');
 const f0=await frames(page,id);await page.waitForTimeout(400);assert.equal(await frames(page,id),f0,mode+': no script runs on the Jeu tab');
 await page.locator('#sceneTab').click();
 assert.equal(await run(page,`const {editorViewActive}=await L('core/play-view.js');return editorViewActive()`),true,mode+': Scène gives editing back');
 checks.push(mode+': same tab group — Jeu shows the game camera without Play (no script ran), Scène gives editing back');

 // 2. Side by side: the Jeu tab dragged out of the strip onto the right edge of the Scene.
 const hint2=await drag(page,'#gameTab',async()=>{const s=await rectOf(page,'#scenePanel');return {x:s.right-25,y:s.top+s.height/2}});
 assert.equal(hint2?.split,'after',mode+': drop hint right of the Scene '+JSON.stringify(hint2));
 let sc=await rectOf(page,'#scenePanel'),g=await rectOf(page,'#gameViewWindow');
 assert.ok(g.shown&&g.left>=sc.right-1&&Math.abs(g.top-sc.top)<2&&g.width>150,mode+': Scene | Game '+JSON.stringify([sc,g]));
 await noOverlap(page,mode+' side by side');
 await page.waitForTimeout(300);
 assert.ok(await page.locator('#gameViewWindow canvas').evaluate(c=>!c.hidden&&c.width>10),mode+': the Game window draws');
 r.side=[Math.round(sc.width),Math.round(g.width)];
 checks.push(mode+': Jeu tab dragged to the right edge of the Scene — Scene | Game ('+r.side.join(' | ')+' px), no overlap, each window takes its clicks');

 // 3. Vertically: the Game tab dropped on the bottom edge of the Scene (Game under it).
 const hint3=await drag(page,'#gameViewTab',async()=>{const s=await rectOf(page,'#scenePanel');return {x:s.left+s.width/2,y:s.bottom-20}});
 assert.equal(hint3?.slot,'bottom',mode+': drop hint under the Scene');
 sc=await rectOf(page,'#scenePanel');g=await rectOf(page,'#gameViewWindow');
 assert.ok(g.top>=sc.bottom-1&&g.shown,mode+': Game under the Scene '+JSON.stringify([sc,g]));
 await noOverlap(page,mode+' vertical');
 checks.push(mode+': Game tab dropped on the bottom edge of the Scene — Game under the Scene, no overlap');

 // 4. Moved freely: into the left column under the Hierarchy; resized by the area bar; docked again beside the Scene.
 const hint4=await drag(page,'#gameViewTab',async()=>{const h=await rectOf(page,'#hierarchyPanel');return {x:h.left+h.width/2,y:h.bottom-25}});
 assert.equal(hint4?.slot,'left',mode+': drop hint in the left column');
 const hi=await rectOf(page,'#hierarchyPanel');g=await rectOf(page,'#gameViewWindow');
 assert.ok(Math.abs(g.left-hi.left)<2&&g.top>=hi.bottom-1,mode+': Game under the Hierarchy '+JSON.stringify([hi,g]));
 const bar=await page.locator('#dockSplit-left .dock-area-splitter').boundingBox();
 await page.mouse.move(bar.x+bar.width/2,bar.y+bar.height/2);await page.mouse.down();await page.mouse.move(bar.x+bar.width/2,bar.y-100,{steps:6});await page.mouse.up();
 const g2=await rectOf(page,'#gameViewWindow');assert.ok(g2.height>g.height+60,mode+': Game area resized '+JSON.stringify([g.height,g2.height]));
 await noOverlap(page,mode+' left column');
 await drag(page,'#gameViewTab',async()=>{const s=await rectOf(page,'#scenePanel');return {x:s.right-25,y:s.top+s.height/2}});
 sc=await rectOf(page,'#scenePanel');g=await rectOf(page,'#gameViewWindow');
 assert.ok(g.left>=sc.right-1,mode+': docked again beside the Scene');
 checks.push(mode+': Game moved under the Hierarchy, resized by the area bar ('+Math.round(g.height)+'→'+Math.round(g2.height)+' px), docked again beside the Scene');

 // 5. Play: the Game shares an area with the Inspector (Inspector active); Tester gives the Game its tab and the
 // focus; Arrêter gives the Inspector tab back.
 await drag(page,'#gameViewTab',async()=>{const i=await rectOf(page,'#inspectorPanel');return {x:i.left+i.width/2,y:i.top+i.height/2}});
 await page.locator('.warlike-dock-tabs [data-dock-tab="inspector"]').first().click();
 assert.equal((await rectOf(page,'#gameViewWindow')).shown,false,'Inspector tab active, Game hidden');
 await startPlay(page);
 assert.equal(await focus(page),'game',mode+': Tester gives the Game the focus');
 await until(page,`const e=document.getElementById('gameViewWindow');return getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>50`);
 const p0=await frames(page,id);assert.ok(await gameAdvances(page,id,p0),mode+': the game runs');
 await stopPlay(page);
 assert.equal(await snapshot(page),authored,mode+': Stop gives back the authored scene');
 assert.equal((await rectOf(page,'#inspectorPanel')).shown,true,mode+': Arrêter gives back the Inspector tab');
 assert.equal((await rectOf(page,'#gameViewWindow')).shown,false);
 checks.push(mode+': Game tabbed with the Inspector — Tester activates the Game tab and its focus, the game runs; Arrêter gives back the Inspector tab and the authored scene');
 // Back beside the Scene for the next steps.
 await page.locator('.warlike-dock-tabs [data-dock-tab="game"]').first().click();
 await drag(page,'#gameViewTab',async()=>{const s=await rectOf(page,'#scenePanel');return {x:s.right-25,y:s.top+s.height/2}});

 // 6. Maximize on Play: covers the workspace in Play; unchecked, the docked place comes back at once, no click caught.
 const docked=await rectOf(page,'#gameViewWindow');
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').check();
 assert.equal((await rectOf(page,'#gameViewWindow')).width,docked.width,'not maximized outside Play');
 await startPlay(page);
 await until(page,`const a=document.querySelector('.workspace').getBoundingClientRect(),g=document.getElementById('gameViewWindow').getBoundingClientRect();return Math.abs(a.width-g.width)<3&&Math.abs(a.height-g.height)<3`);
 await page.screenshot({path:path.join(output,mode+'-maximize-on-play.png')});
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').uncheck();
 g=await rectOf(page,'#gameViewWindow');
 assert.ok(['left','top','width','height'].every(k=>Math.abs(g[k]-docked[k])<3),mode+': unchecked — docked place back at once '+JSON.stringify([docked,g]));
 await noOverlap(page,mode+' after Maximize on Play');
 const inspectorClick=await page.evaluate(()=>{const r=document.getElementById('inspectorPanel').getBoundingClientRect();return document.getElementById('inspectorPanel').contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))});
 assert.equal(inspectorClick,true,mode+': the Inspector takes its clicks');
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').check();
 await stopPlay(page);
 g=await rectOf(page,'#gameViewWindow');assert.ok(Math.abs(g.width-docked.width)<3,mode+': Stop gives the docked place back');
 await page.locator('#gameViewWindow input[data-setting="maximizeOnPlay"]').uncheck();
 checks.push(mode+': Maximize on Play — the Game covers the workspace in Play only; unchecked during Play its docked place comes back at once and the Inspector takes its clicks; Stop restores too');

 // 7. A floating Game window only by a voluntary action (« Fenêtre flottante »), docked again by its tab.
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-layout="floating"]').click();
 assert.equal(await page.locator('#gameViewWindow').evaluate(e=>e.classList.contains('floating-panel')),true,mode+': floating on request');
 const fl=await rectOf(page,'#gameViewWindow'),ins=await rectOf(page,'#inspectorPanel');
 assert.ok(fl.right<=ins.left+2||fl.left>=ins.right-2||fl.bottom<=ins.top+2,mode+': the floating Game window does not cover the Inspector '+JSON.stringify([fl,ins]));
 await drag(page,'#gameViewTab',async()=>{const s=await rectOf(page,'#scenePanel');return {x:s.right-25,y:s.top+s.height/2}});
 assert.equal(await page.locator('#gameViewWindow').evaluate(e=>e.classList.contains('floating-panel')),false,mode+': docked again');
 checks.push(mode+': Fenêtre flottante on request, over the Scene and not over the Inspector; its tab docks it again');
 return {authored};
}

let browser;
try{
 browser=await launch();
 const context=await browser.newContext({viewport:{width:1440,height:900}}),page=await context.newPage();page.setDefaultTimeout(60000);
 page.on('pageerror',e=>errors.push('editor: '+e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error')errors.push('editor console: '+m.text().slice(0,300))});
 const url='http://127.0.0.1:'+server.address().port;
 const fresh=async()=>{await page.evaluate(()=>{for(const k of ['warlike.workspace.layout.v1','warlike.gameView.detached.v1'])localStorage.removeItem(k)});await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor()};
 await page.goto(url,{waitUntil:'load'});await page.locator('body.reference-engine').waitFor();await fresh();

 for(const mode of ['2d','3d']){
  await scenario(page,mode);
  // 8. Persistence: the Game beside the Scene comes back after a reload.
  const before=await rectOf(page,'#gameViewWindow');
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
  await until(page,`const e=document.getElementById('gameViewWindow');return e&&!e.hidden&&e.getBoundingClientRect().width>50`);
  const after=await rectOf(page,'#gameViewWindow');
  assert.ok(['left','top','width','height'].every(k=>Math.abs(after[k]-before[k])<3),mode+': layout after reload '+JSON.stringify([before,after]));
  await noOverlap(page,mode+' after reload');
  checks.push(mode+': reload — the Game window back beside the Scene at the same place');
  // The scene again for the screenshots (a reload leaves the editor on an untitled project).
  await run(page,`const [{createProject},{state,notify},{createCleanStarterScene3d}]=await Promise.all([L('core/project-hub.js'),L('core/state.js'),L('core/clean-starter-scene.js')]);
   createProject('Fenêtre Jeu '+arg,arg);if(arg==='2d'){state.entities.splice(0,state.entities.length,{id:2,name:'Caisse',type:'object',x:100,y:100,w:48,h:48,color:'#ff00ff'},{id:3,name:'Caméra',type:'object',x:0,y:0,w:32,h:32,camera2d:{enabled:true,zoom:1}})}else state.entities=createCleanStarterScene3d();notify()`,mode);
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
  // 9. Screenshots at three widths (side by side, then Game under the Scene).
  for(const [w,h] of [[1366,768],[1440,900],[1920,1080]]){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(400);
   await noOverlap(page,mode+' '+w+' px');
   await page.screenshot({path:path.join(output,mode+'-side-by-side-'+w+'.png')});
  }
  await page.setViewportSize({width:1440,height:900});await page.waitForTimeout(300);
  await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-dock-edge="bottom"]').click();
  for(const [w,h] of [[1366,768],[1920,1080]]){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(400);
   await noOverlap(page,mode+' vertical '+w+' px');
   await page.screenshot({path:path.join(output,mode+'-vertical-'+w+'.png')});
  }
  await page.setViewportSize({width:1440,height:900});
  checks.push(mode+': screenshots at 1366, 1440 and 1920 px, no overlap at any width');
  await fresh();
 }

 // 10. Older preferences: a Game view saved docked at the bottom (and a « window » layout) opens docked.
 for(const [pref,expect] of [[{version:2,open:true,layout:'docked',edge:'bottom',split:.5},'bottom'],[{version:2,open:true,layout:'window',edge:'right',split:.5},'center']]){
  await page.evaluate(p=>{localStorage.removeItem('warlike.workspace.layout.v1');localStorage.setItem('warlike.gameView.detached.v1',JSON.stringify(p))},pref);
  await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
  if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
  await until(page,`const e=document.getElementById('gameViewWindow');return e&&!e.hidden&&e.getBoundingClientRect().width>50`);
  const slot=await run(page,`const d=await L('ui/docking.js');return d.dockWindowState('game').slot`);
  assert.equal(slot,expect,'older preference '+JSON.stringify(pref));
  assert.equal(await page.locator('#gameViewWindow').evaluate(e=>e.classList.contains('floating-panel')),false,'older preference opens docked');
  await noOverlap(page,'older preference '+pref.layout);
 }
 checks.push('older Game view preferences (docked at the bottom, separate « window ») open docked, without overlap');
 // An older workspace layout (UI.DOCK.02, no Game keys) with the Game closed: Scene alone in the centre.
 await page.evaluate(()=>{localStorage.setItem('warlike.gameView.detached.v1',JSON.stringify({version:2,open:false,layout:'docked',edge:'right',split:.5}));localStorage.setItem('warlike.workspace.layout.v1',JSON.stringify({leftWidth:205,rightWidth:325,float:{},tabGroups:[],activeTabs:{},slots:{hierarchy:'left',inspector:'right',project:'bottom'},slotTabs:{},torn:[]}))});
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 assert.equal(await gameOpen(page),false);assert.equal(await page.locator('#gameTab').isVisible(),true,'older layout: Jeu tab beside Scène');
 await noOverlap(page,'older layout');
 checks.push('older workspace layout: opens with Scène | Jeu tabs, no overlap');

 // 11. An older layout that left the Game view floating over the Scene (the first « Jeu » window) goes back to the
 // « Scène | Jeu » tabs once, with a backup; a floating Game chosen afterwards is kept (Unity: one tab group by default).
 const floatingLayout={leftWidth:205,rightWidth:325,float:{game:{x:640,y:130,width:560,height:360}},tabGroups:[],activeTabs:{},slots:{hierarchy:'left',inspector:'right',project:'bottom'},slotTabs:{},torn:[]};
 const floatingPref={version:2,open:true,layout:'floating',edge:'right',split:.5};
 await page.evaluate(([l,p])=>{localStorage.removeItem('warlike.gameView.tabs-upgrade.v3');localStorage.removeItem('warlike.gameView.before-tabs.v3');localStorage.setItem('warlike.workspace.layout.v1',JSON.stringify(l));localStorage.setItem('warlike.gameView.detached.v1',JSON.stringify(p))},[floatingLayout,floatingPref]);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 assert.equal(await gameOpen(page),false,'floating Game view: back in the tab group');
 assert.equal(await page.locator('#gameTab').isVisible(),true,'Jeu tab beside Scène');assert.equal(await page.locator('#sceneTab').isVisible(),true);
 const stored=await page.evaluate(()=>({layout:JSON.parse(localStorage.getItem('warlike.workspace.layout.v1')),backup:JSON.parse(localStorage.getItem('warlike.gameView.before-tabs.v3')||'null'),flag:localStorage.getItem('warlike.gameView.tabs-upgrade.v3')}));
 assert.equal(stored.layout.float.game,undefined);assert.equal(stored.flag,'done');assert.equal(JSON.parse(stored.backup.layout).float.game.x,640);
 await noOverlap(page,'floating Game view upgraded');
 await page.locator('#gameTab').click();assert.equal(await run(page,`const {playView}=await L('core/play-view.js');return playView.mode`),'game');
 // Floating chosen afterwards stays on the next load.
 await page.locator('#gameDockMenu > summary').click();await page.locator('#gameDockMenu [data-layout="floating"]').click();
 assert.equal(await page.locator('#gameViewWindow').evaluate(e=>e.classList.contains('floating-panel')),true);
 await page.reload({waitUntil:'load'});await page.locator('body.reference-engine').waitFor();
 if(await page.locator('#hubOverlay').isVisible())await page.locator('#hubClose').click().catch(()=>{});
 await until(page,`const e=document.getElementById('gameViewWindow');return e&&!e.hidden&&e.getBoundingClientRect().width>50`);
 assert.equal(await page.locator('#gameViewWindow').evaluate(e=>e.classList.contains('floating-panel')),true,'a voluntary floating Game view is kept');
 checks.push('older layout with the Game view floating over the Scene: back to Scène | Jeu tabs once, backup kept, later floating kept');

 assert.deepEqual(errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error);throw error}
finally{
 await browser?.close();server.close();
 await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1));
}

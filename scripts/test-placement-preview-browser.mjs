// FP.06 Placement Ghost Preview — real interactive tests in exported games (Chromium), with real mouse and keyboard:
// 3D driven by the game's own C# script (Builder.cs), isometric 2D driven by WarNode only. The ghost of the building
// follows the mouse: red over an obstacle (a click there places nothing), green on free ground; R turns it; a click
// places a copy exactly where the ghost stood; the new building then blocks its own place (red over it).
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/placement-preview');
await mkdir(output,{recursive:true});
const report={test:'placement-preview-browser',result:'FAIL',checks:[],errors:[]};
const I=p=>`globalThis.__WARLIKE_IMPORT__('js/core/${p}')`;
const BUILDER=30;
const source=`using UnityEngine;
// Game code (not engine): the mouse moves the building's ghost, R turns it, left click builds, right click leaves the building mode.
public class Builder : MonoBehaviour {
 public int placed; public bool valid; public float rot; public bool building = true;
 void Update(){
  GameObject house = GameObject.Find("House");
  if(Input.GetKeyDown(KeyCode.R)) rot = rot + 90f;
  // Right click leaves the building mode (the game's rule).
  if(Input.GetMouseButtonDown(1)){ building = false; Placement.Cancel(); }
  if(!building) return;
  Ray r = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(r, out RaycastHit hit, 500f)){
   Vector3 p = hit.point; p.y = 0.25f; // on the ground, never on top of another building
   valid = Placement.Preview(house, p, rot, 1f);
   if(Input.GetMouseButtonDown(0)){ GameObject c = Placement.Confirm(); if(c != null) placed = placed + 1; }
  }
 }
}`;
const {createCleanStarterScene3d}=await import(root+'/js/core/clean-starter-scene.js');
const house3d={id:10,name:'House',type:'object',assetId:'primitive-cube',x:-2000,y:-2000,w:128,h:96,depth3d:96,elevation3d:.25,color:'#d6b27c',collision3d:true,solid3d:true};
const rock3d={id:11,name:'Rock',type:'object',assetId:'primitive-cube',x:-224,y:-96,w:128,h:64,depth3d:128,elevation3d:.25,color:'#7d7468',collision3d:true,solid3d:true};
const builder3d={id:BUILDER,name:'Builder',type:'object',x:0,y:0,w:16,h:16,visible:false,warScripts:[{scriptId:'b',name:'Builder.wls',source,enabled:true,values:{},unityAxes:true}]};
// Isometric 2D: WarNode — every frame the ghost under the mouse; left click builds.
const isoMap=()=>{const cells={};for(let c=0;c<12;c++)for(let r=0;r<12;r++)cells[c+','+r]='grass';
 return {id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:24*32,h:24*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:12,rows:12,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}}};
const house2d={id:10,name:'House',type:'object',x:-400,y:-400,w:28,h:36,color:'#e8c890'};
const rock2d={id:11,name:'Rock',type:'object',x:0,y:0,w:28,h:30,color:'#8a8070'};
const builder2d={id:BUILDER,name:'Builder',type:'object',x:0,y:0,w:8,h:8,visible:false,sequences:[
 {enabled:true,event:'update',conditions:[],instructions:[{type:'previewPlacementAtPointer',otherId:10,grid:0,rotation:0}]},
 {enabled:true,event:'mouseDown',key:0,conditions:[],instructions:[{type:'confirmPlacement'}]}]};
let browser;
try{
 browser=await launch();
 // ---------------- 3D, C#: perspective camera, then an isometric (orthographic) camera ----------------
 // Isometric is not only 2D / 2.5D: a 3D game seen from an orthographic camera turned 45° (yaw 135°: looking back at the origin from +X +Z) and tilted 35.26°.
 const cameras={perspective:{x:0,y:900,elevation3d:16,rotation:180,rotationX3d:58},
  isometric:{x:896,y:896,elevation3d:14,rotation:135,rotationX3d:35.26,sceneCamera3d:{...createCleanStarterScene3d()[0].sceneCamera3d,projection:'orthographic',orthographicSize:7}}};
 if(true)await writeFile(path.join(output,'Builder.cs'),source);
 for(const [label,camera] of Object.entries(cameras)){
  const scene=createCleanStarterScene3d();Object.assign(scene.find(o=>o.id===1),camera);
  const folder=await exportScene({entities:[...scene,house3d,rock3d,builder3d],mode:'3d',id:'fp06-placement-3d-'+label,project:{scripts:[{id:'b',name:'Builder.wls',language:'warscript',source,revision:1}]}});
  const {server,origin}=await serve(folder);
  try{
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await play(context,origin,{errors:report.errors});
   page.on('console',m=>{if(m.type()==='error')report.errors.push(label+' console: '+m.text().slice(0,300))});await page.waitForTimeout(800);
   const ev=(body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
   const frames=(n=4)=>page.evaluate(n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n);
   const screen=(x,y,h=.25)=>ev(`const [{view3d},{project3d}]=await Promise.all([${I('viewport-3d-shared.js')},${I('viewport-3d-picking.js')}]);const c=document.querySelector('#canvas3d'),r=c.getBoundingClientRect(),p=project3d([arg.x/64,arg.h,arg.y/64],view3d.lastCamera,c.width,c.height);return p&&{x:r.left+p.x*r.width/c.width,y:r.top+p.y*r.height/c.height}`,{x,y,h});
   const look=()=>ev(`const [{state},{ghostObjects},{placementPreview}]=await Promise.all([${I('state.js')},${I('ghost-preview.js')},${I('placement-preview.js')}]);const r=state.entities.find(o=>o.id===arg).warScripts[0].runtime;if(r.error)throw Error('Builder.cs: '+r.error);
    return {fields:r.fields,ghosts:ghostObjects(state.entities,'3d').map(g=>({state:g._ghost.state,x:g.x,y:g.y,rotation:g.rotation})),plan:placementPreview('placement:'+arg),houses:state.entities.filter(o=>String(o.name).startsWith('House')&&o.id!==10).map(o=>({x:o.x,y:o.y,rotation:o.rotation,elevation3d:o.elevation3d}))}`,BUILDER);
   // Over the rock: red, a click builds nothing.
   const overRock=await screen(rock3d.x+64,rock3d.y+64);await page.mouse.move(overRock.x,overRock.y);await frames();
   let s=await look();assert.equal(s.ghosts.length,1);assert.equal(s.ghosts[0].state,'invalid','red over the rock');assert.equal(s.fields.valid,false);
   await page.screenshot({path:path.join(output,label+'-1-red.png')});
   await page.mouse.click(overRock.x,overRock.y);await frames();s=await look();assert.equal(s.houses.length,0,'a click on red builds nothing');
   // Free ground: green; R turns it; click builds exactly there.
   const free=await screen(192,64);await page.mouse.move(free.x,free.y);await frames();
   await page.keyboard.press('r');await frames(6);s=await look();
assert.equal(s.ghosts[0].state,'valid','green on free ground');assert.equal(s.ghosts[0].rotation,90,'R turned it');
   await page.screenshot({path:path.join(output,label+'-2-green.png')});
   const shown=s.plan;await page.mouse.click(free.x,free.y);await frames(4);s=await look();
   assert.equal(s.fields.placed,1);assert.equal(s.houses.length,1);
   assert.deepEqual([s.houses[0].x,s.houses[0].y,s.houses[0].rotation],[shown.probe.x,shown.probe.y,shown.probe.rotation],'built exactly where the ghost stood');
   // The new building blocks its own place.
   await page.mouse.move(free.x+3,free.y+3);await frames();s=await look();assert.equal(s.ghosts[0].state,'invalid','red over the new building');
   await page.screenshot({path:path.join(output,label+'-3-built.png')});
   await page.mouse.click(free.x+3,free.y+3,{button:'right'});await frames();s=await look();assert.equal(s.ghosts.length,0,'right click cancels the preview');
   report.checks.push('3D ('+label+' camera) exported game, C# Builder.cs, real mouse and keyboard: red over the rock (click builds nothing), green on free ground, R turns it, click builds exactly at the ghost, the new building is then red, right click cancels');
   await context.close();
  }finally{server.close()}
 }
 // ---------------- isometric 2D, WarNode ----------------
 {
  const folder=await exportScene({entities:[isoMap(),house2d,rock2d,builder2d],mode:'2d',id:'fp06-placement-iso',camera:{x:0,y:0,zoom:1}});
  const {server,origin}=await serve(folder);
  try{
   const context=await browser.newContext({viewport:{width:1280,height:800}}),page=await play(context,origin,{errors:report.errors});
   page.on('console',m=>{if(m.type()==='error')report.errors.push('iso console: '+m.text().slice(0,300))});await page.waitForTimeout(600);
   const ev=(body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
   const frames=(n=4)=>page.evaluate(n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n);
   // Put the rock on a diamond, then find screen points of two cells.
   const cells=await ev(`const [{state,notify},look]=await Promise.all([${I('state.js')},${I('gaia-2d-look.js')}]);const map=state.entities.find(o=>o.tilemap2d),rock=state.entities.find(o=>o.id===11);
    const c=(col,row)=>look.cellCenter2d(map.tilemap2d,map.x,map.y,col,row);const r=c(5,5);rock.x=r.x-rock.w/2;rock.y=r.y-rock.h;const cam=state.camera,cv=document.querySelector('#canvas').getBoundingClientRect();
    const s=p=>({x:cv.left+cam.x+p.x*(cam.zoom||1),y:cv.top+cam.y+p.y*(cam.zoom||1)});return {rock:s(r),free:s(c(8,4))}`);
   const look=()=>ev(`const [{state},{ghostObjects},{placementPreview}]=await Promise.all([${I('state.js')},${I('ghost-preview.js')},${I('placement-preview.js')}]);
    return {ghosts:ghostObjects(state.entities,'2d').map(g=>({state:g._ghost.state,x:g.x,y:g.y})),plan:placementPreview('placement:'+arg),houses:state.entities.filter(o=>String(o.name).startsWith('House')&&o.id!==10).map(o=>({x:o.x,y:o.y}))}`,BUILDER);
   await page.mouse.move(cells.rock.x,cells.rock.y-2);await frames();let s=await look();
   assert.equal(s.ghosts[0]?.state,'invalid','iso: red on the rock\'s diamond');await page.screenshot({path:path.join(output,'iso-1-red.png')});
   await page.mouse.click(cells.rock.x,cells.rock.y-2);await frames();s=await look();assert.equal(s.houses.length,0,'iso: a click on red builds nothing');
   await page.mouse.move(cells.free.x,cells.free.y-2);await frames();s=await look();assert.equal(s.ghosts[0].state,'valid','iso: green on a free diamond');
   await page.screenshot({path:path.join(output,'iso-2-green.png')});
   const shown=s.plan;await page.mouse.click(cells.free.x,cells.free.y-2);await frames(4);s=await look();
   assert.equal(s.houses.length,1);assert.deepEqual([s.houses[0].x,s.houses[0].y],[shown.probe.x,shown.probe.y],'iso: built exactly at the ghost');
   await page.mouse.move(cells.free.x+2,cells.free.y-1);await frames();s=await look();assert.equal(s.ghosts[0].state,'invalid','iso: the new building blocks its diamond');
   await page.screenshot({path:path.join(output,'iso-3-built.png')});
   report.checks.push('Isometric 2D exported game, WarNode only, real mouse: red on the rock\'s diamond (click builds nothing), green on a free diamond, click builds exactly at the ghost, its diamond is then red');
   await context.close();
  }finally{server.close()}
 }
 assert.deepEqual(report.errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1800);process.exitCode=1}
finally{await browser?.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}

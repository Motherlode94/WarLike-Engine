// FP.04 Destination Ghost Preview — a real interactive test in an exported game (Chromium), with real mouse
// events: the game's own C# script (Commander.cs, project content — the engine only provides the tools) selects
// units with a left-drag rectangle, previews a move by holding the right button on a destination, orients the
// formation by dragging, and confirms on release. Checked: ghosts appear at the computed places (green), follow
// the drag, nothing moves before release; on release each unit goes exactly to its ghost and turns to the dragged
// facing; the ghosts disappear. Against a wall, unreachable places are red and those units stay.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until,scriptFields} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/destination-preview');
await mkdir(output,{recursive:true});
const report={test:'destination-preview-browser',result:'FAIL',checks:[],errors:[]};
const source=`using UnityEngine;
using System.Collections.Generic;
// Game code (not engine): the inputs and rules of this demo. Left drag selects, right press-drag-release
// previews, orients and confirms a move in line formation.
public class Commander : MonoBehaviour {
 public int selectedCount; public int shown; public int sent; public float facingX; public float facingZ; public int previews;
 List<GameObject> selected = new List<GameObject>();
 Vector3 anchor;
 void Update(){
  if(Input.GetMouseButtonUp(0)){
   Vector3 a = Input.GetMouseButtonDownPosition(0);
   Vector3 b = Input.mousePosition;
   selected.Clear();
   foreach(GameObject u in GameObject.FindGameObjectsWithTag("Unit")){
    Vector3 s = Camera.main.WorldToScreenPoint(u.transform.position);
    if(s.x >= Mathf.Min(a.x,b.x) - 12f && s.x <= Mathf.Max(a.x,b.x) + 12f && s.y >= Mathf.Min(a.y,b.y) - 12f && s.y <= Mathf.Max(a.y,b.y) + 12f) selected.Add(u);
   }
   selectedCount = selected.Count;
   Markers.Rings(selected.ToArray(), "#f2e3a0");
  }
  if(selected.Count == 0) return;
  if(Input.GetMouseButtonDown(1)) anchor = Ground(Input.mousePosition);
  if(Input.GetMouseButton(1)){
   Vector3 f = Ground(Input.mousePosition) - anchor;
   f.y = 0f;
   if(f.magnitude < 0.75f) f = Vector3.zero;
   facingX = f.x; facingZ = f.z;
   shown = Navigation.PreviewGroupDestination(selected.ToArray(), anchor, "line", 1.4f, f);
   previews = previews + 1;
  }
  if(Input.GetMouseButtonUp(1)) sent = Navigation.ConfirmGroupDestination();
 }
 Vector3 Ground(Vector3 screen){
  Ray r = Camera.main.ScreenPointToRay(screen);
  if(Physics.Raycast(r, out RaycastHit hit, 500f)) return hit.point;
  return anchor;
 }
}`;
const COMMANDER=30,UNITS=[10,11,12,13,14,15];
const {createCleanStarterScene3d}=await import(root+'/js/core/clean-starter-scene.js');
// The same flow seen from a perspective camera and from an isometric (orthographic) 3D camera: isometric is not
// only 2D / 2.5D.
const CAMERAS={perspective:{x:0,y:900,elevation3d:16,rotation:180,rotationX3d:58},
 isometric:{x:896,y:896,elevation3d:14,rotation:135,rotationX3d:35.26,sceneCamera3d:{...createCleanStarterScene3d()[0].sceneCamera3d,projection:'orthographic',orthographicSize:7}}};
const units=UNITS.map((id,i)=>({id,name:'Unit '+(i+1),type:'object',assetId:'primitive-capsule',tags:['Unit'],x:-352+(i%3)*80,y:224+Math.floor(i/3)*80,w:32,h:64,depth3d:32,elevation3d:.25,rotation:0,collision3d:false,color:'#c9b98a',navMeshAgent:{enabled:true,speed:3.5,acceleration:8,angularSpeed:360,radius:.4,height:1,stoppingDistance:0,autoBraking:true,updateRotation:true}}));
const wall={id:20,name:'Wall',type:'object',assetId:'primitive-cube',x:192,y:-448,w:96,h:96,depth3d:256,elevation3d:.25,color:'#7d7468',collision3d:true,solid3d:true,navMeshObstacle:{enabled:true,carve:true}};
const commander={id:COMMANDER,name:'Commander',type:'object',x:0,y:0,w:16,h:16,visible:false,warScripts:[{scriptId:'cmd',name:'Commander.wls',source,enabled:true,values:{},unityAxes:true}]};
async function exportFor(label){
const scene=createCleanStarterScene3d();
const camera=scene.find(o=>o.id===1);Object.assign(camera,CAMERAS[label]);
await writeFile(path.join(output,'Commander.cs'),source);
const folder=await exportScene({entities:[...scene,...units,wall,commander],mode:'3d',id:'fp04-destination-preview-'+label,project:{scripts:[{id:'cmd',name:'Commander.wls',language:'warscript',source,revision:1}]}});
return serve(folder);
}
let browser;
const I=p=>`globalThis.__WARLIKE_IMPORT__('js/core/${p}')`;
try{
 browser=await launch();
 for(const label of Object.keys(CAMERAS)){
 const {server,origin}=await exportFor(label);
 try{
 const context=await browser.newContext({viewport:{width:1280,height:800}});
 const page=await play(context,origin,{errors:report.errors});
 page.on('console',m=>{if(m.type()==='error')report.errors.push('console: '+m.text().slice(0,300))});
 await page.waitForTimeout(800);
 const ev=(body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
 /** Page point of a scene point (pixels) at a height (m). */
 const screen=(x,y,h=.25)=>ev(`const [{view3d},{project3d}]=await Promise.all([${I('viewport-3d-shared.js')},${I('viewport-3d-picking.js')}]);
  const c=document.querySelector('#canvas3d'),r=c.getBoundingClientRect(),p=project3d([arg.x/64,arg.h,arg.y/64],view3d.lastCamera,c.width,c.height);
  return p&&{x:r.left+p.x*r.width/c.width,y:r.top+p.y*r.height/c.height}`,{x,y,h});
 const frames=(n=3)=>page.evaluate(n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n);
 const look=()=>ev(`const [{state},{ghostObjects},{markerGroups},{destinationPreview},{agentState}]=await Promise.all([${I('state.js')},${I('ghost-preview.js')},${I('ground-markers.js')},${I('destination-preview.js')},${I('nav-mesh-agent.js')}]);
  const plan=destinationPreview('nav-preview:'+arg);
  return {ghosts:ghostObjects(state.entities,'3d').map(g=>({source:g._ghost.sourceId,state:g._ghost.state,x:g.x+g.w/2,y:g.y+(g.depth3d??g.h)/2,rotation:g.rotation})),markers:markerGroups(),
   plan:plan&&{facing:plan.facing,members:plan.members.map(m=>({id:m.id,accepted:m.accepted,slot:m.slot}))},
   units:state.entities.filter(o=>o.tags?.includes('Unit')).map(o=>{const s=agentState(o);return {id:o.id,x:o.x+o.w/2,y:o.y+o.depth3d/2,rotation:o.rotation,destination:s.destination,path:s.path.length}})}`,COMMANDER);
 const fields=async()=>{const r=await scriptFields(page,COMMANDER);if(r.error)throw Error('Commander.cs: '+r.error);return r.fields};

 // 1. Left drag around the six units: selection (rings under them).
 const corners=await Promise.all(units.flatMap(u=>[screen(u.x,u.y),screen(u.x+u.w,u.y+u.depth3d)]));
 const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y),a={x:Math.min(...xs)-30,y:Math.min(...ys)-40},b={x:Math.max(...xs)+30,y:Math.max(...ys)+30};
 await page.mouse.move(a.x,a.y);await page.mouse.down({button:'left'});await page.mouse.move(b.x,b.y,{steps:6});await page.mouse.up({button:'left'});
 await until(page,async id=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const r=state.entities.find(e=>e.id===id)?.warScripts?.[0]?.runtime;if(r?.error)throw Error('Commander.cs: '+r.error);return r?.fields?.selectedCount>0},COMMANDER);
 const selected=await fields();assert.equal(selected.selectedCount,6,'the rectangle selects the six units '+JSON.stringify(selected));
 assert.ok((await look()).markers.some(k=>k.startsWith('markers:')),'selection rings shown');
 report.checks.push(label+' camera · Left drag (real mouse) selects the 6 units; the game script puts rings under them (Markers.Rings)');

 // 2. Right press on a destination, then drag towards the east: the facing.
 const dest={x:-32,y:-128},east={x:-32+5*64,y:-128};
 const d=await screen(dest.x,dest.y),e=await screen(east.x,east.y);
 await page.mouse.move(d.x,d.y);await page.mouse.down({button:'right'});await frames(4);
 const pressed=await look();
 assert.equal(pressed.ghosts.length,6,'a ghost per unit as soon as the button is held');
 assert.ok(pressed.units.every(u=>u.destination==null),'no order while previewing');
 const half={x:(d.x+e.x)/2,y:(d.y+e.y)/2};await page.mouse.move(half.x,half.y,{steps:4});await frames(3);
 await page.mouse.move(e.x,e.y,{steps:6});await frames(4);
 const dragged=await look();
 await page.screenshot({path:path.join(output,label+'-1-preview-drag.png')});
 assert.equal(dragged.ghosts.length,6);assert.ok(dragged.ghosts.every(g=>g.state==='valid'),'reachable places are green');
 assert.ok(Math.abs(dragged.plan.facing-90)<12,'the drag towards +X faces the formation east: '+dragged.plan.facing);
 for(const g of dragged.ghosts){const m=dragged.plan.members.find(q=>q.id===g.source);assert.ok(Math.hypot(g.x-m.slot.x,g.y-m.slot.y)<.5,'ghost at its computed place');assert.ok(Math.abs(((g.rotation-dragged.plan.facing)%360+540)%360-180)<.5,'ghost faces the formation')}
 assert.ok(dragged.units.every(u=>u.destination==null),'still no order while dragging');
 assert.notDeepEqual(pressed.plan.members.map(m=>m.slot),dragged.plan.members.map(m=>m.slot),'the drag re-oriented the formation');
 report.checks.push(label+' camera · Right press (real mouse) shows 6 green ghosts at the computed places; dragging re-orients them (facing '+dragged.plan.facing.toFixed(0)+'°); no unit moves before release');

 // 3. Release: each unit goes exactly to its ghost and turns to the dragged facing; ghosts disappear.
 await page.mouse.up({button:'right'});await frames(3);
 const released=await look(),f=await fields();
 assert.equal(f.sent,6,'six orders on release');assert.equal(released.ghosts.length,0,'ghosts removed');assert.ok(!released.markers.some(k=>k.startsWith('nav-preview')),'preview markers removed');
 for(const u of released.units){const m=dragged.plan.members.find(q=>q.id===u.id);assert.deepEqual(u.destination,m.slot,'ordered exactly to its ghost place')}
 const arrived=await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {agentState}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');
  const list=state.entities.filter(o=>o.tags?.includes('Unit'));return list.every(o=>{const s=agentState(o);return !s.path.length&&Math.hypot(s.vx,s.vy)<.5&&Math.abs(((o.rotation-90)%360+540)%360-180)<3})?true:null},null,{timeout:60000}).then(()=>look());
 for(const u of arrived.units){const m=dragged.plan.members.find(q=>q.id===u.id);const off=Math.hypot(u.x-m.slot.x,u.y-m.slot.y);assert.ok(off<=1,'unit '+u.id+' stands exactly at its ghost place (off '+off.toFixed(1)+' px)')}
 await page.screenshot({path:path.join(output,label+'-2-arrived.png')});
 const worst=Math.max(...arrived.units.map(u=>{const m=dragged.plan.members.find(q=>q.id===u.id);return Math.hypot(u.x-m.slot.x,u.y-m.slot.y)}));
 report.checks.push(label+' camera · Release (real mouse): 6 orders, ghosts gone; every unit reaches its ghost place (worst '+(worst/64*100).toFixed(1)+' cm) and faces the dragged direction');

 // 4. Against the wall: unreachable places are red; on release only the green ones move.
 // Press on the ground just in front of the wall and drag east: the line runs north–south, half into the wall.
 const w=await screen(wall.x+wall.w/2,wall.y+wall.depth3d+40),we=await screen(wall.x+wall.w/2+5*64,wall.y+wall.depth3d+40);
 await page.mouse.move(w.x,w.y);await page.mouse.down({button:'right'});await frames(3);await page.mouse.move(we.x,we.y,{steps:6});await frames(4);
 const blocked=await look();await page.screenshot({path:path.join(output,label+'-3-preview-wall.png')});
 const reds=blocked.ghosts.filter(g=>g.state==='invalid'),greens=blocked.ghosts.filter(g=>g.state==='valid');
 assert.ok(reds.length>0&&greens.length>0,'places inside the wall are red, the others green '+JSON.stringify([reds.length,greens.length]));
 const before=new Map(blocked.units.map(u=>[u.id,u]));
 await page.mouse.up({button:'right'});await frames(3);
 const after=await look(),refusedIds=blocked.plan.members.filter(m=>!m.accepted).map(m=>m.id);
 assert.equal((await fields()).sent,greens.length,'only reachable places are ordered');
 for(const id of refusedIds){const u=after.units.find(q=>q.id===id);assert.equal(u.destination?.x===before.get(id).destination?.x&&u.destination?.y===before.get(id).destination?.y,true,'a red unit gets no new order')}
 report.checks.push(label+' camera · Against a wall: '+reds.length+' red ghosts where no path exists, '+greens.length+' green; release orders only the green ones');
 await context.close();
 }finally{server.close()}
 }

 assert.deepEqual(report.errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1800);process.exitCode=1}
finally{await browser?.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}

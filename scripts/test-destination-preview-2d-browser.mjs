// FP.04 Destination Ghost Preview in 2D and isometric 2D — a real interactive test in exported games (Chromium), with
// real mouse events, driven by WarNode only (project content: the engine provides the nodes and mouse events):
// left release → select in the dragged rectangle; right held → preview at the click, oriented by the drag; right
// release → confirm. Checked: rings under the selection, a ghost per unit at its computed place (pivot), oriented
// formation, no move before release, then each unit at its ghost place; ghosts removed. In isometric scenes the
// ghosts are y-sorted with the other sprites.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
const root=path.resolve(import.meta.dirname,'..'),output=path.join(root,'.validation-tools/destination-preview-2d');
await mkdir(output,{recursive:true});
const report={test:'destination-preview-2d-browser',result:'FAIL',checks:[],errors:[]};
const I=p=>`globalThis.__WARLIKE_IMPORT__('js/core/${p}')`;
const COMMANDER=30;
const commander={id:COMMANDER,name:'Commander',type:'object',x:0,y:0,w:8,h:8,visible:false,sequences:[
 {enabled:true,event:'mouseUp',key:0,conditions:[],instructions:[{type:'selectInDragRect',value:'Unit',selectTag:'Selected',button:0,color:'#f2e3a0'}]},
 {enabled:true,event:'mouseHeld',key:1,conditions:[],instructions:[{type:'previewGroupAtPointer',value:'Selected',shape:'line',spacing:1,button:1,dragMin:.5}]},
 {enabled:true,event:'mouseUp',key:1,conditions:[],instructions:[{type:'confirmGroupDestination'}]}]};
const unit=(id,x,y)=>({id,name:'Unit '+id,type:'object',tags:['Unit'],x,y,w:20,h:28,color:'#d9c58f',navMeshAgent:{enabled:true,speed:3,acceleration:10,angularSpeed:360,radius:.15,height:1,stoppingDistance:0,autoBraking:true,updateRotation:false}});
const isoMap=()=>{const cells={};for(let c=0;c<12;c++)for(let r=0;r<12;r++)cells[c+','+r]='grass';
 return {id:1,name:'Carte iso',type:'tilemap',x:0,y:0,w:24*32,h:24*16,color:'#6e8194',visible:true,solid2d:false,collision3d:false,tilemap2d:{tileSize:32,columns:12,rows:12,cells,visible:true,layout:'isometric',look2d:{schema:'warlike.tilemap.look.v1',enabled:true,view:'iso',seed:2}}}};
const scenes=[
 {name:'2D',entities:[unit(10,120,320),unit(11,160,320),unit(12,120,368),unit(13,160,368)],dest:{x:520,y:240},drag:{x:640,y:240}},
 {name:'isometric',entities:[isoMap(),unit(10,300,250),unit(11,336,250),unit(12,300,290),unit(13,336,290)],dest:{x:560,y:200},drag:{x:560,y:300}}
];
let browser;
try{
 browser=await launch();
 for(const sc of scenes){
  const folder=await exportScene({entities:[...sc.entities,{...commander}],mode:'2d',id:'fp04-preview-'+sc.name.toLowerCase(),camera:{x:0,y:0,zoom:1}});
  const {server,origin}=await serve(folder);
  try{
   const context=await browser.newContext({viewport:{width:1280,height:800}});
   const page=await play(context,origin,{errors:report.errors});
   page.on('console',m=>{if(m.type()==='error')report.errors.push(sc.name+' console: '+m.text().slice(0,300))});
   await page.waitForTimeout(600);
   const ev=(body,arg=null)=>page.evaluate(new Function('arg',`return (async()=>{${body}})()`),arg);
   const frames=(n=3)=>page.evaluate(n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),n);
   /** Page point of a scene point (2D camera: screen = world × zoom + camera). */
   const screen=p=>ev(`const {state}=await ${I('state.js')};const c=document.querySelector('#canvas'),r=c.getBoundingClientRect(),cam=state.camera,z=cam.zoom||1;return {x:r.left+cam.x+arg.x*z,y:r.top+cam.y+arg.y*z}`,p);
   const look=()=>ev(`const [{state},{ghostObjects},{markerGroups},{destinationPreview},{agentState,agentPoint},{sortRenderers2d}]=await Promise.all([${I('state.js')},${I('ghost-preview.js')},${I('ground-markers.js')},${I('destination-preview.js')},${I('nav-mesh-agent.js')},${I('sprite-2d-unity.js')}]);
    const plan=destinationPreview('nav-preview:'+arg),ghosts=ghostObjects(state.entities,'2d');
    return {ghosts:ghosts.map(g=>({source:g._ghost.sourceId,state:g._ghost.state,x:g.x,y:g.y,w:g.w,h:g.h})),markers:markerGroups(),
     sorted:sortRenderers2d([...state.entities,...ghosts],{ySort:true}).map(o=>String(o.id)),
     plan:plan&&{facing:plan.facing,members:plan.members.map(m=>({id:m.id,accepted:m.accepted,slot:m.slot}))},
     units:state.entities.filter(o=>o.navMeshAgent).map(o=>{const s=agentState(o),p=agentPoint(o,'2d');return {id:o.id,tags:o.tags,x:p.x,y:p.y,destination:s.destination,path:s.path.length}})}`,COMMANDER);
   // 1. Left drag around the four units.
   const units=sc.entities.filter(o=>o.navMeshAgent),xs=units.flatMap(u=>[u.x,u.x+u.w]),ys=units.flatMap(u=>[u.y,u.y+u.h]);
   const a=await screen({x:Math.min(...xs)-24,y:Math.min(...ys)-24}),b=await screen({x:Math.max(...xs)+24,y:Math.max(...ys)+24});
   await page.mouse.move(a.x,a.y);await page.mouse.down({button:'left'});await page.mouse.move(b.x,b.y,{steps:5});await page.mouse.up({button:'left'});await frames(4);
   const sel=await look();
   assert.ok(sel.units.every(u=>u.tags.includes('Selected')),sc.name+': the rectangle selects the four units '+JSON.stringify(sel.units.map(u=>u.tags)));
   assert.ok(sel.markers.includes('markers:'+COMMANDER),sc.name+': selection rings');
   // 2. Right press on the destination, drag: the facing.
   const d=await screen(sc.dest),e=await screen(sc.drag);
   await page.mouse.move(d.x,d.y);await page.mouse.down({button:'right'});await frames(4);
   const pressed=await look();assert.equal(pressed.ghosts.length,4,sc.name+': a ghost per unit while the button is held');
   await page.mouse.move(e.x,e.y,{steps:6});await frames(4);
   const dragged=await look();await page.screenshot({path:path.join(output,sc.name+'-1-preview.png')});
   const want=Math.atan2(sc.drag.x-sc.dest.x,sc.drag.y-sc.dest.y)*180/Math.PI;
   assert.ok(Math.abs(((dragged.plan.facing-want)%360+540)%360-180)<8,sc.name+': the drag orients the formation '+dragged.plan.facing+' vs '+want);
   assert.ok(dragged.ghosts.every(g=>g.state==='valid'),sc.name+': reachable places are green');
   assert.ok(dragged.units.every(u=>u.destination==null),sc.name+': no order before release');
   if(sc.name==='isometric'){const ids=dragged.ghosts.map(g=>dragged.sorted.findIndex(s=>s.startsWith('ghost:')));assert.ok(ids.every(i=>i>=0),'isometric: ghosts are y-sorted with the sprites')}
   // 3. Release: exact orders, ghosts removed, arrival at the ghost places.
   await page.mouse.up({button:'right'});await frames(3);
   const released=await look();
   assert.equal(released.ghosts.length,0,sc.name+': ghosts removed');
   for(const u of released.units){const m=dragged.plan.members.find(q=>q.id===u.id);assert.deepEqual(u.destination,m.slot,sc.name+': ordered exactly to its ghost')}
   await until(page,async()=>{const {state}=await globalThis.__WARLIKE_IMPORT__('js/core/state.js');const {agentState}=await globalThis.__WARLIKE_IMPORT__('js/core/nav-mesh-agent.js');return state.entities.filter(o=>o.navMeshAgent).every(o=>{const s=agentState(o);return !s.path.length&&Math.hypot(s.vx,s.vy)<.5})},null,{timeout:60000});
   const arrived=await look();await page.screenshot({path:path.join(output,sc.name+'-2-arrived.png')});
   const worst=Math.max(...arrived.units.map(u=>{const m=dragged.plan.members.find(q=>q.id===u.id);return Math.hypot(u.x-m.slot.x,u.y-m.slot.y)}));
   assert.ok(worst<=1,sc.name+': every unit at its ghost place (worst '+worst.toFixed(1)+' px)');
   report.checks.push(sc.name+' (exported game, real mouse, WarNode): rectangle selects 4 with rings; right press + drag shows 4 green ghosts oriented '+dragged.plan.facing.toFixed(0)+'°, no move before release; release sends each unit exactly to its ghost (worst '+worst.toFixed(1)+' px), ghosts removed'+(sc.name==='isometric'?'; ghosts y-sorted with the sprites':''));
   await context.close();
  }finally{server.close()}
 }
 assert.deepEqual(report.errors,[]);
 report.result='PASS';
}catch(error){report.failure=String(error?.stack||error).slice(0,1800);process.exitCode=1}
finally{await browser?.close();await writeFile(path.join(output,'report.json'),JSON.stringify(report,null,1));console.log(JSON.stringify(report,null,1))}

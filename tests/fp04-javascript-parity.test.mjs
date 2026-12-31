// FP.04 parity: the isolated JavaScript (real Worker code) runs the same Destination Ghost Preview flow as the C#
// game script — rectangle selection with the mouse, right press for the preview, drag to orient, release to confirm.
import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';
import {defaultNavMeshAgent,agentState} from '../js/core/nav-mesh-agent.js';
import {destinationPreview,clearDestinationPreviews} from '../js/core/destination-preview.js';
import {ghostObjects,ghostGroups,clearAllGhosts} from '../js/core/ghost-preview.js';
import {markerGroups,clearAllMarkers} from '../js/core/ground-markers.js';

const JS=`let selected=[],anchor=null;
export function Update(ctx){
 if(ctx.Input.GetMouseButtonUp(0)){
  const a=ctx.Input.GetMouseButtonDownPosition(0),b=ctx.Input.mousePosition;
  selected=ctx.FindObjectsWithTag('Unit').filter(u=>{const s=ctx.Camera.ScreenPositionOf(u);return s&&s.x>=Math.min(a.x,b.x)&&s.x<=Math.max(a.x,b.x)&&s.y>=Math.min(a.y,b.y)&&s.y<=Math.max(a.y,b.y)});
  ctx.Set('selected',selected.length);ctx.Markers.Rings(selected,'#f2e3a0');
 }
 if(!selected.length)return;
 if(ctx.Input.GetMouseButtonDown(1))anchor=ctx.Input.MouseGround();
 if(ctx.Input.GetMouseButton(1)&&anchor){
  const g=ctx.Input.MouseGround()||anchor;let f={x:g.x-anchor.x,y:0,z:g.z-anchor.z};
  if(Math.hypot(f.x,f.z)<.75)f={x:0,y:0,z:0};
  ctx.Navigation.PreviewGroupDestination(selected,anchor,'line',1.4,f);ctx.Set('previews',ctx.Get('previews')+1);
 }
 if(ctx.Input.GetMouseButtonUp(1))ctx.Navigation.ConfirmGroupDestination();
}`;
// Screen ↔ world of the stand-in camera: 32 px per metre, centre (400, 300); a ray straight down.
const toScreen=(X,Z)=>({x:400+X*32,y:300+Z*32}),toWorld=(sx,sy)=>({x:(sx-400)/32,z:(sy-300)/32});

test('JavaScript (isolated Worker): select with a rectangle, preview, drag to orient, confirm exactly',async()=>{
 clearDestinationPreviews();clearAllGhosts();clearAllMarkers();
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=m=>replies.push(m);globalThis.addEventListener=(type,l)=>{if(type==='message')handler=l};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 try{
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const camera={id:1,name:'Main Camera',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:10,sceneCamera3d:{}};
  const ground={id:2,name:'Ground',type:'mesh3d',assetId:'primitive-cube',x:-6400,y:-6400,w:12800,h:64,depth3d:12800,elevation3d:-1,solid3d:true,collision3d:true};
  const units=[0,1,2,3].map(i=>({id:10+i,name:'U'+i,type:'mesh3d',tags:['Unit'],x:(i%2)*96-16,y:Math.floor(i/2)*96-16,w:32,h:64,depth3d:32,elevation3d:0,rotation:0,navMeshAgent:defaultNavMeshAgent()}));
  const commander={id:30,name:'Commander',x:0,y:0,w:16,h:16};
  const H=600,pointer={screenX:0,screenY:0,screenWidth:800,screenHeight:H,down:false,buttons:new Set(),pressed:new Set(),released:new Set(),pressedAt:new Map(),dx:0,dy:0,scroll:0};
  const entities=[camera,ground,...units,commander],globals={selected:0,previews:0};
  const ctx={mode:'3d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){},pointer,activeCamera3dId:1,camera2d:{x:0,y:0,zoom:1,width:800,height:H},
   screenPointToRay3d:(id,x,y)=>{const w=toWorld(x,y);return {origin:[w.x,10,w.z],direction:[0,-1,0]}},
   worldToScreenPoint3d:(id,p)=>{const s=toScreen(p.x,p.z);return {x:s.x,y:s.y,z:10}}};
  const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
  const component={scriptId:'js',language:'javascript',source:JS,enabled:true,values:{}};commander.webScripts=[component];
  sandbox.entries=[{entity:commander,component,entityIndex:entities.indexOf(commander),source:JS}];
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);validateScriptReply(reply,sandbox.entries);sandbox.apply(reply);return reply};
  const payload=sandbox.snapshot();payload.scripts=[{index:0,entityIndex:entities.indexOf(commander),source:JS,enabled:true,values:{},fields:{},started:false,awakened:false}];
  await send('prepare',payload);
  // A frame of the game with the mouse at a screen point (Unity bottom-left pixels) and button events.
  const frame=async(sx,sy,{down=[],up=[]}={})=>{
   pointer.screenX=sx;pointer.screenY=H-sy;pointer.pressed.clear();pointer.released.clear();
   for(const b of down){pointer.buttons.add(b);pointer.pressed.add(b);pointer.pressedAt.set(b,{x:sx,y:H-sy})}
   for(const b of up){pointer.buttons.delete(b);pointer.released.add(b)}
   sandbox.dt=.02;await send('update',sandbox.snapshot(.02));await send('late',sandbox.snapshot(.02));
   assert.equal(component.runtime?.error||'','');
  };
  // Rectangle around the four units (all near the origin).
  await frame(340,240,{down:[0]});await frame(460,360,{up:[0]});
  assert.equal(globals.selected,4,'rectangle selection');assert.ok(markerGroups().includes('markers:30'),'selection rings');
  // Right press 12 m east, drag 4 m further east: the formation faces +X.
  const d=toScreen(12,0),e=toScreen(16,0);
  await frame(d.x,d.y,{down:[1]});
  assert.equal(ghostObjects(entities,'3d').length,4,'ghosts as soon as the button is held');assert.ok(units.every(u=>agentState(u).destination==null),'no order');
  await frame((d.x+e.x)/2,d.y);await frame(e.x,e.y);
  const plan=destinationPreview('nav-preview:30');assert.ok(Math.abs(plan.facing+90)<1e-6,'facing east (+X = rotation -90 for a +Z model): '+plan.facing);
  assert.ok(plan.members.every(m=>m.accepted));assert.ok(Math.abs(plan.center.x-12*64)<1e-6,'anchored at the press point');
  for(const g of ghostObjects(entities,'3d')){const m=plan.members.find(q=>q.id===g._ghost.sourceId);assert.equal(g.x+g.w/2,m.slot.x);assert.equal(g._ghost.state,'valid')}
  await frame(e.x,e.y,{up:[1]});
  for(const u of units){const m=plan.members.find(q=>q.id===u.id);assert.deepEqual(agentState(u).destination,m.slot,'ordered exactly to its ghost')}
  assert.deepEqual(ghostGroups(),[]);assert.ok(!markerGroups().includes('nav-preview:30'));
  sandbox.stop();
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke;clearDestinationPreviews();clearAllGhosts();clearAllMarkers()}
});

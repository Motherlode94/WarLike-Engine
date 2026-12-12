// FP.06 — Placement Ghost Preview: a ghost of an object to place (building, wall, decor), green where it fits, red
// where it is blocked or refused by the game; Confirm places a copy exactly there after checking the place again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {previewPlacement,placementPreview,confirmPlacement,cancelPlacement,clearPlacementPreviews} from '../js/core/placement-preview.js';
import {ghostObjects,ghostGroups,clearAllGhosts} from '../js/core/ghost-preview.js';
import {markerGroups,markerStrips,clearAllMarkers} from '../js/core/ground-markers.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {stopRuntimeSession} from '../js/core/runtime-session.js';
const house=()=>({id:5,name:'House',type:'mesh3d',assetId:'primitive-cube',x:-1000,y:-1000,w:128,h:96,depth3d:128,elevation3d:0,rotation:0,color:'#c8a070'});
const rock=()=>({id:6,name:'Rock',type:'mesh3d',assetId:'primitive-cube',x:300,y:300,w:96,h:64,depth3d:96,elevation3d:0,color:'#777777'});
const reset=()=>{clearPlacementPreviews();clearAllGhosts();clearAllMarkers()};
const place=(src,plan)=>{const copy={...src,id:99,x:plan.probe.x,y:plan.probe.y,rotation:plan.probe.rotation,elevation3d:plan.probe.elevation3d};return copy};

test('FP.06 a free place is green, an overlapping one red (the editor brush rule), the game may refuse a place; nothing is created',()=>{
 reset();const h=house(),r=rock(),scene=[h,r],before=JSON.stringify(scene);
 const free=previewPlacement('k',scene,h,{x:0,y:0,elevation3d:0,rotation:30},'3d');
 assert.equal(free.valid,true);const [g]=ghostObjects(scene,'3d');assert.equal(g._ghost.state,'valid');assert.equal(g.rotation,30);assert.equal(g.x,0);
 assert.ok(markerGroups().includes('k')&&markerStrips(scene,'3d').length,'footprint outlined');
 const blocked=previewPlacement('k',scene,h,{x:300,y:300,elevation3d:0},'3d');
 assert.deepEqual([blocked.valid,blocked.reason,blocked.blockerId],[false,'blocked',6]);assert.equal(ghostObjects(scene,'3d')[0]._ghost.state,'invalid');
 const refused=previewPlacement('k',scene,h,{x:0,y:0},'3d',{allowed:false});assert.deepEqual([refused.valid,refused.reason],[false,'refused']);
 assert.equal(ghostObjects(scene,'3d').length,1,'one ghost per preview, updated');
 assert.equal(JSON.stringify(scene),before,'nothing created or moved');
});

test('FP.06 Confirm places exactly where shown; blocked meanwhile or shown red → nothing created; cancel',()=>{
 reset();const h=house(),scene=[h];
 previewPlacement('k',scene,h,{x:640,y:128,elevation3d:0,rotation:90},'3d');
 const ok=confirmPlacement('k',scene,place);assert.deepEqual([ok.copy.x,ok.copy.y,ok.copy.rotation],[640,128,90]);assert.deepEqual(ghostGroups(),[]);
 previewPlacement('k',scene,h,{x:0,y:0},'3d');scene.push(rock(),{...rock(),id:7,x:-20,y:-20});
 assert.deepEqual(confirmPlacement('k',scene,place),{copy:null,reason:'blocked'},'the scene changed: checked again, not created');
 previewPlacement('k',scene,h,{x:300,y:300},'3d');assert.equal(confirmPlacement('k',scene,place).copy,null,'shown red: not created');
 previewPlacement('k',scene,h,{x:2000,y:0},'3d');cancelPlacement('k');assert.equal(placementPreview('k'),null);assert.deepEqual(ghostGroups(),[]);
 previewPlacement('k',scene,h,{x:2000,y:0},'3d');stopRuntimeSession();assert.equal(placementPreview('k'),null,'Play stop clears previews');
});

test('FP.06 C#: Placement.Preview (snapped, turned) / GetPreviewPosition / Confirm (an Instantiate copy at the place shown)',()=>{
 reset();const h=house(),r=rock(),builder={id:30,name:'Builder',x:0,y:0,w:16,h:16,warScripts:[{scriptId:'B',name:'B.wls',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class B : MonoBehaviour {
 public bool free; public bool blocked; public float px; public float pz; public int made; public float cx; public float cz; public float cr;
 void Update(){
  if(made > 0) return;
  GameObject house = GameObject.Find("House");
  blocked = Placement.Preview(house, new Vector3(5.2f,0f,5.2f), 0f, 1f);
  free = Placement.Preview(house, new Vector3(12.4f,0f,3.6f), 45f, 1f);
  Vector3 p = Placement.GetPreviewPosition(); px = p.x; pz = p.z;
  GameObject copy = Placement.Confirm();
  if(copy != null){ made = 1; cx = copy.transform.position.x; cz = copy.transform.position.z; cr = copy.transform.eulerAngles.y; }
 }
}`;
 const scene=[h,r,builder],ctx={mode:'3d',entities:scene,project:{id:'fp06',scripts:[{id:'B',name:'B.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();if(rt.errors.length)throw Error(rt.errors.join('\n'));
 const f=builder.warScripts[0].runtime.fields;
 assert.equal(f.blocked,false,'over the rock: red');assert.equal(f.free,true);assert.deepEqual([f.px,f.pz],[12,4],'snapped on the 1 m grid');
 assert.equal(f.made,1);assert.deepEqual([f.cx,f.cz],[12,4],'the copy stands where the ghost was');assert.ok(Math.abs(f.cr-45)<1e-6,'turned as shown: '+f.cr);
 assert.equal(scene.length,4,'one copy');assert.deepEqual(ghostGroups(),[]);
});

// ---- Parity: isolated JavaScript (real Worker code) and WarNode, on the same stand-in camera and mouse.
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';
import {setScriptPointerContext} from '../js/core/script-pointer-snapshot.js';
import {resetSequences,updateSequences,sequenceInstructions} from '../js/core/logic-sequences.js';
import {actionFields,actionGroup} from '../js/core/blueprint-catalog.js';
const toScreen=(X,Z)=>({x:400+X*32,y:300+Z*32}),toWorld=(sx,sy)=>({x:(sx-400)/32,z:(sy-300)/32});
function world(){
 const camera={id:1,name:'Main Camera',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:10,sceneCamera3d:{}};
 const ground={id:2,name:'Ground',type:'mesh3d',assetId:'primitive-cube',x:-6400,y:-6400,w:12800,h:64,depth3d:12800,elevation3d:-1,solid3d:true,collision3d:true,placementIgnore:true};
 const H=600,pointer={screenX:0,screenY:0,screenWidth:800,screenHeight:H,down:false,buttons:new Set(),pressed:new Set(),released:new Set(),pressedAt:new Map()};
 const entities=[camera,ground,house(),rock(),{id:30,name:'Builder',x:0,y:0,w:16,h:16}];
 const live={mode:'3d',playing:true,entities,pointer,activeCamera3dId:1,camera2d:{x:0,y:0,zoom:1},globals:{},keys:new Set(),pressedKeys:new Set(),signal(){},log(){},
  screenPointToRay3d:(id,x,y)=>{const w=toWorld(x,y);return {origin:[w.x,10,w.z],direction:[0,-1,0]}},worldToScreenPoint3d:(id,p)=>({...toScreen(p.x,p.z),z:10})};
 const at=(X,Z)=>{const s=toScreen(X,Z);pointer.screenX=s.x;pointer.screenY=H-s.y};
 return {entities,live,pointer,at};
}

test('FP.06 JavaScript (isolated Worker): Placement.Preview under the mouse, Confirm creates the copy there',async()=>{
 reset();const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=m=>replies.push(m);globalThis.addEventListener=(type,l)=>{if(type==='message')handler=l};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 const JS=`export function Update(ctx){const house=ctx.FindObjectsWithTag('Model')[0];const hit=ctx.Input.MouseGround(),g=hit&&{...hit,y:0};
  if(ctx.Input.GetMouseButton(0)&&g)ctx.Placement.Preview(house,g,90,1);if(ctx.Input.GetMouseButtonUp(0))ctx.Placement.Confirm();}`;
 try{
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const {entities,live,pointer,at}=world();entities[2].tags=['Model'];const builder=entities[4];
  const sandbox=new IsolatedWebScripts();sandbox.ctx=live;
  const component={scriptId:'js',language:'javascript',source:JS,enabled:true,values:{}};builder.webScripts=[component];
  sandbox.entries=[{entity:builder,component,entityIndex:4,source:JS}];
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);validateScriptReply(reply,sandbox.entries);sandbox.apply(reply);return reply};
  const payload=sandbox.snapshot();payload.scripts=[{index:0,entityIndex:4,source:JS,enabled:true,values:{},fields:{},started:false,awakened:false}];
  await send('prepare',payload);
  const frame=async({down=[],up=[]}={})=>{pointer.pressed.clear();pointer.released.clear();for(const b of down){pointer.buttons.add(b);pointer.pressed.add(b)}for(const b of up){pointer.buttons.delete(b);pointer.released.add(b)}
   sandbox.dt=.02;await send('update',sandbox.snapshot(.02));await send('late',sandbox.snapshot(.02));assert.equal(component.runtime?.error||'','')};
  at(5.2,5.2);await frame({down:[0]});
  assert.equal(ghostObjects(entities,'3d')[0]?._ghost.state,'invalid','over the rock: red');
  at(12.4,3.6);await frame();const shown=placementPreview('placement:30');assert.equal(shown.valid,true);
  await frame({up:[0]});
  const copy=entities.find(o=>o.id!==5&&String(o.name).startsWith('House'));assert.ok(copy,'a copy was created');
  assert.deepEqual([copy.x,copy.y,copy.rotation],[shown.probe.x,shown.probe.y,shown.probe.rotation],'exactly where the ghost stood');
  assert.deepEqual(ghostGroups(),[]);
  sandbox.stop();
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke;reset()}
});

test('FP.06 WarNode: Placement · aperçu sous la souris / confirmer / annuler',()=>{
 for(const a of ['previewPlacementAtPointer','confirmPlacement','cancelPlacement']){assert.ok(sequenceInstructions.includes(a),a);assert.ok(Array.isArray(actionFields(a)));assert.equal(actionGroup(a),'Destination & aperçu')}
 reset();const {entities,live,at}=world(),builder=entities[4];setScriptPointerContext(()=>live);
 const run=instructions=>{resetSequences();builder.sequence={enabled:true,event:'start',conditions:[],instructions};updateSequences(.02,{playing:true,mode:'3d',entities,player:null,keys:new Set()})};
 try{
  at(5.2,5.2);run([{type:'previewPlacementAtPointer',otherId:5,grid:1,rotation:0,height:'0'}]);assert.equal(placementPreview('placement:30').valid,false,'red over the rock');
  run([{type:'confirmPlacement'}]);assert.equal(entities.length,5,'red: nothing created');
  at(12.4,3.6);run([{type:'previewPlacementAtPointer',otherId:5,grid:1,rotation:90,height:'0'}]);const shown=placementPreview('placement:30');assert.ok(shown.valid);
  run([{type:'confirmPlacement'}]);const copy=entities.at(-1);assert.equal(entities.length,6);assert.deepEqual([copy.x,copy.y,copy.rotation],[shown.probe.x,shown.probe.y,shown.probe.rotation]);
  run([{type:'previewPlacementAtPointer',otherId:5}]);run([{type:'cancelPlacement'}]);assert.equal(placementPreview('placement:30'),null);
 }finally{setScriptPointerContext(null);resetSequences();reset()}
});

// FP.04 — Destination Ghost Preview: FP.01 plan + FP.02 ghosts + FP.03 markers, confirmed exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultNavMeshAgent,agentState,updateNavMeshAgents,agentPoint} from '../js/core/nav-mesh-agent.js';
import {previewGroupDestination,confirmGroupDestination,cancelGroupDestination,destinationPreview,clearDestinationPreviews} from '../js/core/destination-preview.js';
import {ghostObjects,ghostGroups,clearAllGhosts} from '../js/core/ghost-preview.js';
import {markerStrips,markerGroups,clearAllMarkers,showMarkers} from '../js/core/ground-markers.js';
import {stopRuntimeSession} from '../js/core/runtime-session.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
const unit=(id,x,y)=>({id,name:'U'+id,type:'mesh3d',tags:['Unit'],x,y,w:32,h:64,depth3d:32,elevation3d:0,rotation:0,navMeshAgent:defaultNavMeshAgent()});
const squad=()=>[0,1,2,3,4,5].map(i=>unit(i+1,(i%3)*64,Math.floor(i/3)*64));
const reset=()=>{clearDestinationPreviews();clearAllGhosts();clearAllMarkers()};

test('FP.04 preview: a ghost per member at its future place, facing the formation, green; no order given',()=>{
 reset();const g=squad(),scene=[...g],before=JSON.stringify(scene);
 const plan=previewGroupDestination('p',scene,g,{x:900,y:600},'3d',{shape:'line',spacing:80,forward:{x:0,y:-1}});
 assert.equal(plan.members.length,6);assert.ok(plan.members.every(m=>m.accepted));
 const ghosts=ghostObjects(scene,'3d');assert.equal(ghosts.length,6);
 for(const gh of ghosts){const m=plan.members.find(q=>q.id===gh._ghost.sourceId);assert.equal(gh.x+16,m.slot.x);assert.equal(gh.y+16,m.slot.y);assert.equal(gh._ghost.state,'valid');assert.equal(gh.rotation,180,'faces forward (0,-1)')}
 assert.ok(markerStrips(scene,'3d').length>12,'rings, dashed lines and arrow');
 assert.equal(JSON.stringify(scene),before,'units untouched');assert.ok(g.every(o=>agentState(o).destination==null),'no order');
});

test('FP.04 dragging updates the same preview; confirm sends each unit exactly where its ghost stood, facing the drag',()=>{
 reset();const g=squad(),scene=[...g],center={x:900,y:600};
 previewGroupDestination('p',scene,g,center,'3d',{shape:'line',spacing:80});
 const plan=previewGroupDestination('p',scene,g,center,'3d',{shape:'line',spacing:80,forward:{x:1,y:0}});
 assert.equal(ghostGroups().length,1,'one preview, updated');assert.equal(destinationPreview('p'),plan);
 const shown=new Map(plan.members.map(m=>[m.id,m.slot]));
 const results=confirmGroupDestination('p',scene);
 assert.equal(results.filter(r=>r.accepted).length,6);
 for(const r of results)assert.deepEqual(r.destination,shown.get(r.id),'same place as its ghost');
 assert.deepEqual(ghostGroups(),[]);assert.deepEqual(markerGroups(),[],'preview removed');
 for(let i=0;i<900;i++)updateNavMeshAgents(scene,1/30,'3d');
 for(const o of g){const p=agentPoint(o,'3d'),s=shown.get(o.id);assert.ok(Math.hypot(p.x-s.x,p.y-s.y)<=4,'arrived (within the agents\' arrival tolerance: half a frame of travel) '+JSON.stringify([p,s]));assert.ok(Math.abs(((o.rotation-90)%360+540)%360-180)<1,'faces the drag direction: '+o.rotation)}
});

test('FP.04 unreachable places are shown red, not ordered; cancel gives no order',()=>{
 reset();const g=squad(),wall={id:99,name:'Wall',type:'mesh3d',x:600,y:-2000,w:64,h:4000,depth3d:4000,elevation3d:0,collider3d:{enabled:true},navMeshObstacle:{enabled:true,carve:true}};
 const scene=[...g,wall];const far=unit(7,-5000,0);far.navMeshAgent.areaMask=0;scene.push(far);
 const plan=previewGroupDestination('p',scene,[...g,far],{x:200,y:400},'3d',{shape:'grid',spacing:80});
 const refused=plan.members.filter(m=>!m.accepted);
 if(refused.length){const reds=ghostObjects(scene,'3d').filter(o=>o._ghost.state==='invalid');assert.equal(reds.length,refused.filter(m=>m.slot).length);assert.ok(markerStrips(scene,'3d').length)}
 cancelGroupDestination('p');assert.deepEqual(ghostGroups(),[]);assert.ok(scene.every(o=>!o.navMeshAgent||agentState(o).destination==null));
});

test('FP.04 markers follow their objects; Play stop removes previews, ghosts and markers',()=>{
 reset();const g=squad();showMarkers('sel',[{type:'ring',at:1,radius:20}]);
 const x0=markerStrips(g,'3d')[0].points[0][0];g[0].x+=100;assert.equal(markerStrips(g,'3d')[0].points[0][0],x0+100,'ring follows its unit');
 previewGroupDestination('p',g,g,{x:500,y:500},'3d');stopRuntimeSession();
 assert.deepEqual([ghostGroups(),markerGroups(),destinationPreview('p')],[[],[],null]);
});

test('FP.04 C#: PreviewGroupDestination / GetPreviewDestination / ConfirmGroupDestination; mouse press position',()=>{
 reset();const g=squad(),manager={id:20,name:'Commander',x:0,y:0,w:16,h:16,warScripts:[{scriptId:'C',name:'C.wls',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class C : MonoBehaviour {
 public int shown; public int sent; public float gx; public float gz; public float px; public float py;
 void Update(){
  GameObject[] units = GameObject.FindGameObjectsWithTag("Unit");
  if(Input.GetMouseButton(1)){
   shown = Navigation.PreviewGroupDestination(units, new Vector3(14f,0f,9f), "line", 1.25f, new Vector3(0f,0f,-1f));
   Vector3 d = Navigation.GetPreviewDestination(units[0]); gx = d.x; gz = d.z;
   Vector3 p = Input.GetMouseButtonDownPosition(1); px = p.x; py = p.y;
  }
  if(Input.GetMouseButtonUp(1)) sent = Navigation.ConfirmGroupDestination();
 }
}`;
 const pointer={screenX:300,screenY:200,screenWidth:800,screenHeight:600,buttons:new Set([1]),pressed:new Set([1]),released:new Set(),pressedAt:new Map([[1,{x:250,y:100}]])};
 const ctx={mode:'3d',entities:[...g,manager],project:{id:'fp04',scripts:[{id:'C',name:'C.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer,log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();if(rt.errors.length)throw Error(rt.errors.join('\n'));
 const f=manager.warScripts[0].runtime.fields;
 assert.equal(f.shown,6);assert.equal(ghostObjects(ctx.entities,'3d').length,6);assert.ok(g.every(o=>agentState(o).destination==null),'preview only');
 const plan=destinationPreview('nav-preview:20'),m=plan.members.find(q=>q.id===g[0].id);
 assert.ok(Math.abs(f.gx-m.slot.x/64)<1e-6&&Math.abs(f.gz-m.slot.y/64)<1e-6,'GetPreviewDestination in metres');
 assert.deepEqual([f.px,f.py],[250,500],'press position, Unity bottom-left origin');
 pointer.buttons.clear();pointer.pressed.clear();pointer.released.add(1);rt.update(.02,ctx);rt.late();if(rt.errors.length)throw Error(rt.errors.join('\n'));
 assert.equal(manager.warScripts[0].runtime.fields.sent,6);assert.deepEqual(agentState(g[0]).destination,m.slot,'exactly the previewed place');assert.deepEqual(ghostGroups(),[]);
});

test('FP.04 ghosts, rings and lines stand on the relief of the destination, not at the unit\'s height',()=>{
 reset();const t={id:900,type:'terrain3d',elevation3d:0,solid3d:true,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:3,size:20,height:4,offsetX:0,offsetZ:0,heights:[0,0,0,.25,.25,.25,.5,.5,.5]}};
 const g=[1,2].map(id=>{const o=unit(id,-64+id*64,-448);o.elevation3d=0;return o}),scene=[t,...g];
 const plan=previewGroupDestination('p',scene,g,{x:0,y:400},'3d',{shape:'line',spacing:96});
 assert.ok(plan.members.every(m=>m.accepted&&m.elevation>.5),JSON.stringify(plan.members.map(m=>m.elevation)));
 for(const gh of ghostObjects(scene,'3d')){const m=plan.members.find(q=>q.id===gh._ghost.sourceId);assert.equal(gh.elevation3d,m.elevation,'ghost on the ground there')}
 const rings=markerStrips(scene,'3d').filter(s=>s.points.length>2);
 assert.ok(rings.length&&rings.every(s=>s.points.every(p=>p[2]>.5*64)),'rings drawn at the destination height');
});

test('FP.05 the scene changes between Preview and Confirm: each place is checked again, never moved; an invalid place gives no order and keeps the previous one',()=>{
 reset();const g=squad(),scene=[...g];
 // Earlier orders, before the preview.
 for(const [i,o] of g.entries()){agentState(o).destination={x:-500-i,y:-500};agentState(o).path=[{x:-500-i,y:-500}]}
 const before=new Map(g.map(o=>[o.id,JSON.stringify(agentState(o))]));
 const plan=previewGroupDestination('p',scene,g,{x:900,y:600},'3d',{shape:'line',spacing:96,forward:{x:0,y:-1}});
 const shown=new Map(plan.members.map(m=>[m.id,{...m.slot}]));
 assert.ok(plan.members.every(m=>m.accepted));
 // The scene changes: a wall on member A's place, a body outside the group on member B's place.
 const [a,b]=plan.members;
 scene.push({id:90,name:'New wall',type:'mesh3d',x:a.slot.x-40,y:a.slot.y-40,w:80,h:128,depth3d:80,elevation3d:0,solid3d:true,collision3d:true});
 scene.push({id:91,name:'Visitor',type:'mesh3d',x:b.slot.x-16,y:b.slot.y-16,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()});
 const results=confirmGroupDestination('p',scene);
 const ra=results.find(r=>r.id===a.id),rb=results.find(r=>r.id===b.id);
 assert.deepEqual([ra.accepted,ra.reason,ra.destination],[false,'occupied',null],'wall on the place');
 assert.deepEqual([rb.accepted,rb.reason],[false,'occupied'],'a body outside the group on the place');
 for(const id of [a.id,b.id])assert.equal(JSON.stringify(agentState(g.find(o=>o.id===id))),before.get(id),'no new order, the previous one kept');
 const sent=results.filter(r=>r.accepted);assert.equal(sent.length,4);
 for(const r of sent){assert.deepEqual(r.destination,shown.get(r.id),'exactly the place shown');assert.deepEqual(agentState(g.find(o=>o.id===r.id)).destination,shown.get(r.id))}
 assert.deepEqual(ghostGroups(),[],'preview removed after Confirm');
});

test('FP.05 one solver: planFuturePositions (#733 API) is planGroupDestination with its own result shape',async()=>{
 const {planFuturePositions,planGroupDestination}=await import('../js/core/nav-mesh-agent.js');
 const g=squad(),opts={shape:'wedge',spacing:90,forward:{x:1,y:1}};
 const a=planFuturePositions(g,g,{x:700,y:300},'3d',opts),b=planGroupDestination(g,g,{x:700,y:300},'3d',opts);
 assert.deepEqual(a.results.map(r=>[r.id,r.accepted,r.destination,r.attempts]),b.members.map(m=>[m.id,m.accepted,m.destination,m.attempts]));
 assert.equal(a.headingDegrees,b.facing);assert.deepEqual(a.slots,b.slots);
});

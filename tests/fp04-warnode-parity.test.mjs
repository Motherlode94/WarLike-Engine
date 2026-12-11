// FP.04 parity: WarNode (Blueprint) nodes for the Destination Ghost Preview, on the live mouse and game camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetSequences,updateSequences,sequenceInstructions} from '../js/core/logic-sequences.js';
import {actionFields,labelFor,actionGroup} from '../js/core/blueprint-catalog.js';
import {setScriptPointerContext} from '../js/core/script-pointer-snapshot.js';
import {defaultNavMeshAgent,agentState} from '../js/core/nav-mesh-agent.js';
import {destinationPreview,clearDestinationPreviews} from '../js/core/destination-preview.js';
import {ghostObjects,ghostGroups,clearAllGhosts} from '../js/core/ghost-preview.js';
import {markerGroups,clearAllMarkers} from '../js/core/ground-markers.js';

const toScreen=(X,Z)=>({x:400+X*32,y:300+Z*32}),toWorld=(sx,sy)=>({x:(sx-400)/32,z:(sy-300)/32});
test('WarNode: select in a dragged rectangle, preview at the click oriented by the drag, confirm exactly',()=>{
 const nodes=['selectInDragRect','previewGroupAtPointer','confirmGroupDestination','cancelGroupDestination'];
 for(const a of nodes){assert.ok(sequenceInstructions.includes(a),a);assert.ok(Array.isArray(actionFields(a)));assert.equal(actionGroup(a),'Destination & aperçu');assert.ok(labelFor(a).length>8)}
 clearDestinationPreviews();clearAllGhosts();clearAllMarkers();
 const camera={id:1,name:'Main Camera',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:10,sceneCamera3d:{}};
 const ground={id:2,name:'Ground',type:'mesh3d',assetId:'primitive-cube',x:-6400,y:-6400,w:12800,h:64,depth3d:12800,elevation3d:-1,solid3d:true,collision3d:true};
 const units=[0,1,2].map(i=>({id:10+i,name:'U'+i,type:'mesh3d',tags:['Unit'],x:i*96-16,y:-16,w:32,h:64,depth3d:32,elevation3d:0,rotation:0,navMeshAgent:defaultNavMeshAgent()}));
 const far={id:20,name:'Far',type:'mesh3d',tags:['Unit'],x:4000,y:4000,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()};
 const commander={id:30,name:'Commander',x:0,y:0,w:16,h:16};
 const H=600,pointer={screenX:0,screenY:0,screenWidth:800,screenHeight:H,down:false,buttons:new Set(),pressed:new Set(),released:new Set(),pressedAt:new Map()};
 const entities=[camera,ground,...units,far,commander];
 const live={mode:'3d',entities,pointer,activeCamera3dId:1,camera2d:{x:0,y:0,zoom:1},screenPointToRay3d:(id,x,y)=>{const w=toWorld(x,y);return {origin:[w.x,10,w.z],direction:[0,-1,0]}},worldToScreenPoint3d:(id,p)=>({...toScreen(p.x,p.z),z:10})};
 setScriptPointerContext(()=>live);
 const mouse=(press,now,button)=>{pointer.pressedAt.set(button,{x:press.x,y:H-press.y});pointer.screenX=now.x;pointer.screenY=H-now.y};
 const run=instructions=>{resetSequences();commander.sequence={enabled:true,event:'start',conditions:[],instructions};updateSequences(.02,{playing:true,mode:'3d',entities,player:null,keys:new Set()})};
 try{
  mouse(toScreen(-2,-2),toScreen(6,2),0);run([{type:'selectInDragRect',value:'Unit',selectTag:'Selected',button:0,color:'#f2e3a0'}]);
  assert.deepEqual(units.map(u=>u.tags.includes('Selected')),[true,true,true]);assert.equal(far.tags.includes('Selected'),false,'outside the rectangle');
  assert.ok(markerGroups().includes('markers:30'),'rings under the selection');
  mouse(toScreen(12,0),toScreen(12,5),1);run([{type:'previewGroupAtPointer',value:'Selected',shape:'line',spacing:1.4,button:1,dragMin:.75}]);
  const plan=destinationPreview('nav-preview:30');assert.ok(plan,'preview shown');assert.equal(plan.members.length,3);
  assert.ok(Math.abs(plan.facing-0)<1e-6,'dragged towards +Z: facing 0°, got '+plan.facing);assert.ok(Math.abs(plan.center.x-12*64)<1e-6,'at the click');
  assert.equal(ghostObjects(entities,'3d').length,3);assert.ok(units.every(u=>agentState(u).destination==null),'no order yet');
  run([{type:'confirmGroupDestination'}]);
  for(const u of units)assert.deepEqual(agentState(u).destination,plan.members.find(m=>m.id===u.id).slot,'ordered exactly to its ghost');
  assert.deepEqual(ghostGroups(),[]);
  mouse(toScreen(12,0),toScreen(12,0),1);run([{type:'previewGroupAtPointer',value:'Selected'}]);assert.ok(destinationPreview('nav-preview:30'));
  run([{type:'cancelGroupDestination'}]);assert.equal(destinationPreview('nav-preview:30'),null);assert.deepEqual(ghostGroups(),[]);
 }finally{setScriptPointerContext(null);clearDestinationPreviews();clearAllGhosts();clearAllMarkers();resetSequences()}
});

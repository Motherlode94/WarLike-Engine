import test from 'node:test';
import assert from 'node:assert/strict';
import {componentChoices,addObjectComponent,removeObjectComponent} from '../js/core/component-definitions.js';
import {unityComponentCategory} from '../js/ui/component-browser.js';
import {componentMenuPath} from '../js/ui/component-menu-tree.js';
import {updateStandardComponents,resetStandardComponents,parseDirectorSignals,parseDirectorActivation,inspectPlayableDirector,defaultPlayableDirector} from '../js/core/unity-standard-components.js';
import {resetSequences,updateSequences,sequenceRuntime,sequenceEvents,sequenceConditions,sequenceInstructions,conditionPass} from '../js/core/logic-sequences.js';
import {actionFields,conditionFields,eventFields,labelFor} from '../js/core/blueprint-catalog.js';
import {cameraBasis3d,defaultSceneCamera} from '../js/core/scene-camera-3d.js';

const box=(id,x,y,extra={})=>({id,name:'#'+id,x,y,w:20,h:20,...extra});
const frame=(entities,player=null,mode='2d',dt=.1)=>updateStandardComponents(dt,{playing:true,mode,entities,player});
const tick=(entities,player=null,{mode='2d',keys=new Set(),dt=.1}={})=>updateSequences(dt,{playing:true,mode,entities,player,keys});

test('Unity components are listed in their Unity Add Component folders',()=>{
 const two=componentChoices('2d'),three=componentChoices('3d');
 for(const id of ['positionConstraint','rotationConstraint','scaleConstraint','lookAtConstraint','parentConstraint','playableDirector']){
  assert.ok(two.some(d=>d.id===id)&&three.some(d=>d.id===id),id);
 }
 assert.ok(three.some(d=>d.id==='constantForce')&&!two.some(d=>d.id==='constantForce'));
 assert.ok(two.some(d=>d.id==='constantForce2d')&&!three.some(d=>d.id==='constantForce2d'));
 const cat=id=>unityComponentCategory([...two,...three].find(d=>d.id===id));
 assert.equal(cat('lookAtConstraint'),'Constraints');
 assert.equal(cat('playableDirector'),'Playables');
 assert.deepEqual(componentMenuPath({id:'constantForce'},cat('constantForce')),['Physics','Forces']);
 assert.deepEqual(componentMenuPath({id:'constantForce2d'},cat('constantForce2d')),['Physics 2D','Forces']);
});

test('Constant Force adds its Rigidbody and blocks the Rigidbody removal',()=>{
 const o=box(1,0,0);
 assert.equal(addObjectComponent(o,'constantForce2d','2d'),true);
 assert.ok(o.rigidbody2d&&o.boxCollider2d);
 assert.equal(removeObjectComponent(o,'rigidbody2d'),false);
 const kinematic=box(2,0,0,{rigidbody2d:{enabled:true,bodyType:'kinematic',mass:1,vx:0,vy:0}});
 addObjectComponent(kinematic,'constantForce2d','2d');
 assert.equal(kinematic.rigidbody2d.bodyType,'kinematic','existing settings are retained');
});

test('Look At Constraint faces the target with the engine rotation convention',()=>{
 resetStandardComponents();
 const turret=box(1,0,0,{rotation:0,lookAtConstraint:{enabled:true,sourceId:2,weight:1,rotationOffset:0,maxDegreesPerSecond:0}});
 const target=box(2,100,0);
 frame([turret,target]);
 assert.equal(Math.round(turret.rotation),90,'2D sprite convention unchanged');
 target.x=0;target.y=-100;frame([turret,target]);
 assert.equal(Math.round(turret.rotation),0);
 turret.lookAtConstraint.maxDegreesPerSecond=90;target.y=100;for(let i=0;i<5;i++)frame([turret,target]);
 assert.equal(Math.round(Math.abs(turret.rotation)),45,'speed limited');
});

test('Look At Constraint aims a Unity-oriented 3D camera at its target (yaw and pitch)',()=>{
 resetStandardComponents();
 const camera=box(1,0,0,{w:20,h:20,depth3d:20,elevation3d:3,rotation:0,rotationX3d:0,sceneCamera3d:defaultSceneCamera(),lookAtConstraint:{enabled:true,sourceId:2,weight:1,rotationOffset:0,maxDegreesPerSecond:0}});
 assert.equal(camera.sceneCamera3d.orientation,'unity');
 for(const [x,y,elevation] of [[640,0,3],[0,640,0],[-320,-320,1],[200,640,6]]){
  const target=box(2,x,y,{w:20,h:20,depth3d:20,elevation3d:elevation});
  frame([camera,target],null,'3d');
  const f=cameraBasis3d(camera).forward,d=[(target.x-camera.x)/64,target.elevation3d-camera.elevation3d,(target.y-camera.y)/64],len=Math.hypot(...d);
  const dot=f[0]*d[0]/len+f[1]*d[1]/len+f[2]*d[2]/len;
  assert.ok(dot>.999,`camera forward ${f.map(v=>v.toFixed(2))} must point at ${d}`);
 }
});

test('Position and Parent Constraints keep the captured offset and follow rotation',()=>{
 resetStandardComponents();
 const leader=box(1,0,0,{rotation:0});
 const follower=box(2,50,0,{positionConstraint:{enabled:true,sourceId:1,weight:1,maintainOffset:true,offsetX:0,offsetY:0,offsetElevation:0,affectX:true,affectY:false,affectElevation:true}});
 const child=box(3,0,-40,{rotation:0,parentConstraint:{enabled:true,sourceId:1,weight:1,maintainOffset:true,offsetX:0,offsetY:0,offsetElevation:0,rotationOffset:0,affectPosition:true,affectRotation:true}});
 frame([leader,follower,child]);
 leader.x=100;leader.y=30;frame([leader,follower,child]);
 assert.deepEqual([follower.x,follower.y],[150,0],'only X is constrained');
 leader.rotation=90;frame([leader,follower,child]);
 assert.equal(Math.round(child.rotation),90);
 assert.deepEqual([Math.round(child.x),Math.round(child.y)],[140,30],'offset rotated clockwise around the parent');
});

test('weight blends from the rest pose and Scale Constraint keeps the centre',()=>{
 resetStandardComponents();
 const src=box(1,0,0);
 const half=box(2,0,0,{positionConstraint:{enabled:true,sourceId:1,weight:.5,maintainOffset:false,offsetX:0,offsetY:0,offsetElevation:0,affectX:true,affectY:true,affectElevation:true}});
 const grow=box(3,200,200,{scaleConstraint:{enabled:true,sourceId:1,weight:1,affectWidth:true,affectHeight:true,affectDepth:true}});
 frame([src,half,grow]);src.x=100;src.w=40;src.h=40;frame([src,half,grow]);
 assert.equal(half.x+half.w/2,10+(120-10)/2);
 assert.deepEqual([grow.w,grow.h,grow.x+grow.w/2,grow.y+grow.h/2],[40,40,210,210]);
});

test('Constant Force accelerates dynamic rigidbodies in 2D and 3D',()=>{
 resetStandardComponents();
 const body2d=box(1,0,0,{rigidbody2d:{enabled:true,bodyType:'dynamic',mass:2,vx:0,vy:0},constantForce2d:{enabled:true,forceX:100,forceY:50,relativeForward:0,relativeRight:0,ignoreMass:false}});
 frame([body2d]);
 assert.deepEqual([body2d.rigidbody2d.vx,body2d.rigidbody2d.vy],[5,-2.5]);
 const body3d=box(2,0,0,{type:'mesh3d',rotation:0,rigidbody3d:{enabled:true,kinematic:false,mass:1,vx:0,vy:0,vz:0},constantForce:{enabled:true,forceX:0,forceY:10,forceZ:0,relativeForward:2,relativeRight:0,ignoreMass:false}});
 frame([body3d],null,'3d');
 assert.equal(body3d.rigidbody3d.vy,1);
 assert.equal(Math.round(body3d.rigidbody3d.vz*1000)/1000,12.8,'forward is +Z at rotation 0');
 body3d.rigidbody3d.kinematic=true;const before=body3d.rigidbody3d.vy;frame([body3d],null,'3d');
 assert.equal(body3d.rigidbody3d.vy,before,'kinematic bodies are untouched');
});

test('Playable Director parses tracks and reports malformed entries',()=>{
 assert.deepEqual(parseDirectorSignals('2:b ; 0.5:a:x'),[{time:.5,signal:'a:x'},{time:2,signal:'b'}]);
 assert.deepEqual(parseDirectorActivation('1-2:7'),[{start:1,end:2,id:7}]);
 assert.deepEqual(inspectPlayableDirector(defaultPlayableDirector()),[]);
 assert.equal(inspectPlayableDirector({...defaultPlayableDirector(),signals:'oops',wrapMode:'bounce'}).length,2);
});

test('Playable Director signals drive Blueprint signal triggers, activation and stop event',()=>{
 resetSequences();
 const director=box(1,0,0,{playableDirector:{enabled:true,playOnAwake:true,duration:1,speed:1,wrapMode:'hold',signals:'0:go ; 0.55:door:open',activation:'0.3-0.6:3'}});
 const door=box(2,0,0,{sequence:{enabled:true,event:'signal',signal:'door:open',conditions:[],instructions:[{type:'setVariable',key:'doorOpened',value:1}]}});
 const prop=box(3,0,0);
 const watcher=box(4,0,0,{sequence:{enabled:true,event:'directorStopped',signal:'1',conditions:[],instructions:[{type:'setVariable',key:'timelineDone',value:1}]}});
 const scene=[director,door,prop,watcher];
 tick(scene);assert.equal(prop.visible,false,'outside its activation clip');
 for(let i=0;i<3;i++)tick(scene);
 assert.equal(prop.visible,true,'inside its activation clip');
 assert.equal(sequenceRuntime.globals.doorOpened,undefined);
 tick(scene);tick(scene);
 assert.equal(sequenceRuntime.globals.doorOpened,1,'signal marker at 0.55 s');
 for(let i=0;i<6;i++)tick(scene);
 assert.equal(sequenceRuntime.globals.timelineDone,1);
 assert.equal(prop.visible,false);
});

test('Game Creator style nodes are registered with labels and fields',()=>{
 for(const e of ['update','keyUp','becameVisible','becameInvisible','directorStopped'])assert.ok(sequenceEvents.includes(e)&&labelFor(e,'event')!==e,e);
 for(const c of ['hasComponent','isVisible','isPlayer','keyHeld','distanceToObjectLess','distanceToObjectGreater','directorPlaying','aboveElevation'])assert.ok(sequenceConditions.includes(c)&&Array.isArray(conditionFields(c)),c);
 for(const a of ['lookAtObject','rotateBy','translateBy','toggleVisibility','toggleActive','addForce','setVelocity','debugLog','waitRandom','restartSequence','stopSequence','playDirector','pauseDirector','stopDirector'])assert.ok(sequenceInstructions.includes(a)&&Array.isArray(actionFields(a)),a);
 assert.equal(new Set(sequenceInstructions).size,sequenceInstructions.length);
 assert.ok(eventFields('keyUp').some(f=>f.key==='key'));
});

test('Game Creator style conditions',()=>{
 const player=box(9,100,0);
 const o=box(1,0,0,{rigidbody2d:{enabled:true},visible:true,elevation3d:2});
 const ctx={player,entities:[o,player],keys:new Set([' '])};
 assert.equal(conditionPass({type:'hasComponent',value:'rigidbody2d'},o,ctx),true);
 assert.equal(conditionPass({type:'hasComponent',value:'collider2d'},o,ctx),false);
 assert.equal(conditionPass({type:'isPlayer'},o,ctx),false);
 assert.equal(conditionPass({type:'isPlayer',targetRole:'player'},o,ctx),true);
 assert.equal(conditionPass({type:'keyHeld',key:'space'},o,ctx),true);
 assert.equal(conditionPass({type:'distanceToObjectLess',otherId:0,value:150},o,ctx),true);
 assert.equal(conditionPass({type:'distanceToObjectGreater',otherId:9,value:150},o,ctx),false);
 assert.equal(conditionPass({type:'aboveElevation',value:1},o,ctx),true);
});

test('Transform, physics and debug instructions run on the target',()=>{
 resetSequences();
 const player=box(9,0,-200);
 const o=box(1,0,0,{rotation:0,rigidbody2d:{enabled:true,bodyType:'dynamic',mass:2,vx:0,vy:0},sequence:{enabled:true,event:'start',conditions:[],instructions:[
  {type:'lookAtObject',otherId:0,value:0},{type:'rotateBy',value:90},{type:'translateBy',x:0,y:10},
  {type:'addForce',x:10,y:0},{type:'toggleVisibility'},{type:'debugLog',value:'hello'}]}});
 const info=console.info;console.info=()=>{};try{tick([o,player],player)}finally{console.info=info}
 assert.equal(o.rotation,90);
 assert.deepEqual([Math.round(o.x),Math.round(o.y)+0],[10,0]);
 assert.equal(o.rigidbody2d.vx,5);
 assert.equal(o.visible,false);
 assert.ok(sequenceRuntime.trace.some(t=>t.type==='debugLog'&&t.message==='hello'));
});

test('On Update loops without stacking jobs; restart and stop control the flow',()=>{
 resetSequences();
 const o=box(1,0,0,{sequence:{enabled:true,event:'update',conditions:[],instructions:[{type:'addVariable',key:'frames',value:1},{type:'wait',value:.25}]}});
 for(let i=0;i<10;i++)tick([o]);
 assert.ok(sequenceRuntime.globals.frames>=3&&sequenceRuntime.globals.frames<=4,String(sequenceRuntime.globals.frames));
 assert.ok(sequenceRuntime.jobs.filter(j=>j.objectId===1).length<=1);
 resetSequences();
 const loop=box(2,0,0,{sequence:{enabled:true,event:'start',conditions:[],instructions:[{type:'addVariable',key:'loops',value:1},{type:'branch',conditions:[{type:'variable',key:'loops',operator:'>=',value:3}],thenInstructions:[{type:'stopSequence'}],elseInstructions:[]},{type:'restartSequence'}]}});
 for(let i=0;i<10;i++)tick([loop]);
 assert.equal(sequenceRuntime.globals.loops,3);
 assert.equal(sequenceRuntime.jobs.length,0);
});

test('keyUp and visibility triggers fire on the transition only',()=>{
 resetSequences();
 const o=box(1,0,0,{sequences:[
  {enabled:true,event:'keyUp',key:'e',conditions:[],instructions:[{type:'addVariable',key:'released',value:1}]},
  {enabled:true,event:'becameInvisible',conditions:[],instructions:[{type:'addVariable',key:'hidden',value:1}]}],sequence:null});
 tick([o],null,{keys:new Set(['e'])});tick([o],null,{keys:new Set(['e'])});
 assert.equal(sequenceRuntime.globals.released,undefined);
 tick([o]);tick([o]);
 assert.equal(sequenceRuntime.globals.released,1);
 o.visible=false;tick([o]);tick([o]);
 assert.equal(sequenceRuntime.globals.hidden,1);
});

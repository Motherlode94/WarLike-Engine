// Unity 3D physics components on the genuine Rapier WASM world: Box/Sphere/Capsule/Mesh Collider,
// Character Controller, Hinge/Fixed Joint, Wheel Collider, Articulation Body, Cloth, 3D contact messages
// and their WarScript API.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultRigidbody3d} from '../js/core/physics-3d.js';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {loadRapier3d,createRapierScene,stepRapierScene,disposeRapierScene,activateRapierQueries3d} from '../js/core/rapier-physics-3d.js';
import {createUnityPhysicsComponent,unityColliderShapes3d,setMeshColliderSource,clearMeshColliderSources,meshColliderTriangles3d,wheelState,wheelRapierSettings,triggerOnly3d} from '../js/core/unity-physics-3d.js';
import {CollisionFlags,defaultCharacterController,fitCharacterController,moveCharacter,simpleMoveCharacter,characterState} from '../js/core/character-controller-3d.js';
import {ContactEvents3d} from '../js/core/physics-contact-events-3d.js';
import {readPhysics3dScript,callPhysics3dScript} from '../js/core/script-api-physics-3d.js';
import {solidBody3d} from '../js/core/collision-3d.js';
import {stepCloth3d,clothVertices,clothTriangles,resetCloth3d,setClothMeshSource,clearClothMeshSources,prepareCloth3d,setClothMeshLoader} from '../js/core/cloth-3d.js';
import {addObjectComponent,componentChoices,webComponentDefinitions} from '../js/core/component-definitions.js';

const RAPIER=await loadRapier3d();
// x/y are scene pixels (64 px = 1 m), elevation3d metres; w/depth3d on the ground, h is the height.
const box=(id,props={})=>({id,name:'Object '+id,type:'mesh3d',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,collision3d:true,...props});
const ground=(props={})=>box(1,{name:'Ground',x:-640,y:-640,w:1280,depth3d:1280,h:32,elevation3d:-.5,boxCollider:createUnityPhysicsComponent('boxCollider'),...props});
const body=(extra={})=>({...defaultRigidbody3d(),restitution:0,...extra});
const run=(scene,seconds)=>{for(let i=0;i<Math.round(seconds*60);i++)stepRapierScene(scene,1/60)};

test('collider shapes fit the object bounds when their size is 0, like Unity on Add Component',()=>{
 const o=box(2,{w:128,h:64,depth3d:32,boxCollider:createUnityPhysicsComponent('boxCollider'),sphereCollider:createUnityPhysicsComponent('sphereCollider'),capsuleCollider:{...createUnityPhysicsComponent('capsuleCollider'),direction:'x'}});
 const [b,s,c]=unityColliderShapes3d(o);
 assert.deepEqual(b.half,{x:1,y:.5,z:.25});
 assert.equal(s.radius,1);
 assert.equal(c.direction,'x');assert.equal(c.radius,.25);assert.equal(c.halfHeight,.75);
 o.boxCollider.isTrigger=true;o.sphereCollider.isTrigger=true;o.capsuleCollider.isTrigger=true;
 assert.equal(triggerOnly3d(o),true);
});

test('a sphere with a Rigidbody falls and rests on a Box Collider floor',()=>{
 const ball=box(2,{elevation3d:3,sphereCollider:createUnityPhysicsComponent('sphereCollider'),rigidbody3d:body()});
 const scene=createRapierScene(RAPIER,[ground(),ball]);
 run(scene,2.5);
 assert.ok(Math.abs(ball.elevation3d)<.08,'bottom of the ball on the floor: '+ball.elevation3d);
 disposeRapierScene(scene);
});

test('Is Trigger lets bodies through and fires trigger enter/exit; a solid landing fires collision enter',()=>{
 const zone=box(3,{elevation3d:1,w:192,depth3d:192,h:64,x:-64,y:-64,boxCollider:{...createUnityPhysicsComponent('boxCollider'),isTrigger:true}});
 const ball=box(2,{elevation3d:4,sphereCollider:createUnityPhysicsComponent('sphereCollider'),rigidbody3d:body()});
 const entities=[ground(),zone,ball],scene=createRapierScene(RAPIER,entities),events=new ContactEvents3d(),seen=[];
 for(let i=0;i<180;i++){stepRapierScene(scene,1/60);for(const e of events.update(entities,scene))if(e.ownerId===2&&e.stage!=='stay')seen.push(e.kind+':'+e.stage+':'+e.otherId)}
 assert.ok(ball.elevation3d<.1,'the trigger does not stop the ball');
 assert.ok(seen.includes('trigger:enter:3'),seen.join());
 assert.ok(seen.includes('collision:enter:1'),seen.join());
 disposeRapierScene(scene);
});

test('a non-convex Mesh Collider is a real triangle mesh built from the GLB vertices',()=>{
 // A ramp: one quad rising along x, as a triangle list normalized to a unit box (the GLB loader's output).
 const v=(x,y,z)=>[x,y,z],quad=[...v(-.5,-.5,-.5),...v(.5,.5,-.5),...v(.5,.5,.5),...v(-.5,-.5,-.5),...v(.5,.5,.5),...v(-.5,-.5,.5)];
 setMeshColliderSource('ramp',new Float32Array(quad),[1,1,1]);
 const ramp=box(4,{assetId:'ramp',w:128,depth3d:128,h:64,meshCollider:createUnityPhysicsComponent('meshCollider')});
 const triangles=meshColliderTriangles3d(ramp);
 assert.ok(triangles,'triangles resolved from the model id');
 assert.equal(triangles.indices.length,6);
 const ball=box(2,{x:96,y:32,w:16,h:16,depth3d:16,elevation3d:2,sphereCollider:createUnityPhysicsComponent('sphereCollider'),rigidbody3d:body()});
 const scene=createRapierScene(RAPIER,[ramp,ball]);
 assert.deepEqual(scene.errors,[]);
 run(scene,.6);
 assert.ok(ball.elevation3d>.4,'the ball meets the high side of the slope, not the bounding box floor: '+ball.elevation3d);
 disposeRapierScene(scene);clearMeshColliderSources();
});

test('Character Controller climbs a step lower than Step Offset and is stopped by a wall',()=>{
 const player=box(5,{name:'Player',w:32,depth3d:32,h:96,elevation3d:0,characterController:defaultCharacterController()});
 player.characterController=fitCharacterController(player);
 assert.deepEqual([player.characterController.radius,player.characterController.height],[.25,1.5]);
 const step=box(6,{x:96,y:-64,w:128,depth3d:160,h:12,elevation3d:0,boxCollider:createUnityPhysicsComponent('boxCollider')});
 const wall=box(7,{x:320,y:-64,w:32,depth3d:160,h:256,elevation3d:0,boxCollider:createUnityPhysicsComponent('boxCollider')});
 const entities=[ground(),step,wall,player],scene=createRapierScene(RAPIER,entities);activateRapierQueries3d(scene);
 let flags=0,onStep=0;for(let i=0;i<180;i++){flags=moveCharacter(player,.05,-.05,0,entities,1/60);stepRapierScene(scene,1/60);if(player.x>120&&player.x<180)onStep=Math.max(onStep,player.elevation3d)}
 assert.ok(onStep>.15,'climbed on top of the 0.19 m step: '+onStep);
 assert.ok(player.x+player.w<=wall.x+2,'stopped before the wall: '+player.x);
 assert.ok(flags&CollisionFlags.Sides,'Sides flag against the wall');
 assert.equal(characterState(player).isGrounded,true);
 // SimpleMove applies gravity: from 1 m up the character lands on the step again.
 player.elevation3d=1;for(let i=0;i<90;i++)simpleMoveCharacter(player,0,0,entities,1/60);
 assert.equal(characterState(player).isGrounded,true);assert.ok(player.elevation3d<.3);
 disposeRapierScene(scene);
});

test('Hinge Joint motor turns the body around its axis; Fixed Joint keeps two bodies together',()=>{
 const door=box(8,{elevation3d:1,boxCollider:createUnityPhysicsComponent('boxCollider'),rigidbody3d:body({gravity:0}),hingeJoint3d:{...createUnityPhysicsComponent('hingeJoint3d'),axisX:0,axisY:1,axisZ:0,useMotor:true,targetVelocity:180,motorForce:500}});
 const a=box(9,{x:256,elevation3d:3,boxCollider:createUnityPhysicsComponent('boxCollider'),rigidbody3d:body()});
 const b=box(10,{x:320,elevation3d:3,boxCollider:createUnityPhysicsComponent('boxCollider'),rigidbody3d:body(),fixedJoint3d:{...createUnityPhysicsComponent('fixedJoint3d'),connectedId:9}});
 const scene=createRapierScene(RAPIER,[ground(),door,a,b]);
 assert.deepEqual(scene.errors,[]);
 const start={x:door.x,y:door.y};
 run(scene,.4);
 assert.ok(Math.abs(Number(door.rotation)||0)>20,'the door turned: '+door.rotation);
 assert.ok(Math.hypot(door.x-start.x,door.y-start.y)<4,'and stayed on its hinge');
 run(scene,2);
 assert.ok(Math.abs((b.x-a.x)-64)<3&&Math.abs(b.elevation3d-a.elevation3d)<.05,'fixed pair kept its offset');
 disposeRapierScene(scene);
});

test('Wheel Colliders turn a Rigidbody into a car: motor torque drives it, wheel state reports grounded and RPM',()=>{
 const car=box(11,{name:'Car',w:128,depth3d:256,h:32,elevation3d:.6,boxCollider:createUnityPhysicsComponent('boxCollider'),rigidbody3d:body({mass:800,gravity:9.81})});
 const wheel=(id,x,y)=>box(id,{parentId:11,x,y,w:24,depth3d:24,h:24,elevation3d:.4,wheelCollider:{...createUnityPhysicsComponent('wheelCollider'),radius:.35}});
 const wheels=[wheel(12,-12,0),wheel(13,116,0),wheel(14,-12,232),wheel(15,116,232)];
 const entities=[ground(),car,...wheels],scene=createRapierScene(RAPIER,entities);
 assert.equal(scene.vehicles.length,1);assert.equal(scene.vehicles[0].wheels.length,4);
 run(scene,1);
 assert.ok(wheels.every(w=>wheelState(w).isGrounded),'all four wheels on the ground');
 const start=car.y;
 for(const w of wheels)callPhysics3dScript(car,{mode:'3d',entities},'WheelCollider.SetMotorTorque',[w.id,400],1/60);
 run(scene,2);
 assert.ok(Math.abs(car.y-start)>32,'the car drove at least half a metre: '+(car.y-start));
 assert.ok(Math.abs(callPhysics3dScript(car,{mode:'3d',entities},'WheelCollider.RPM',[12],1/60))>1);
 const k=wheelRapierSettings({...createUnityPhysicsComponent('wheelCollider'),motorTorque:100,radius:.5,steerAngle:30},1000);
 assert.equal(k.engineForce,200);assert.ok(Math.abs(k.steering-Math.PI/6)<1e-9,'positive Steer Angle turns right, as in Unity');
 disposeRapierScene(scene);
});

test('the wheel objects follow their Wheel Colliders: suspension, steering and spin; the car turns right',()=>{
 const car=box(11,{name:'Car',w:128,depth3d:256,h:32,elevation3d:.6,boxCollider:createUnityPhysicsComponent('boxCollider'),rigidbody3d:body({mass:800,gravity:9.81})});
 const wheel=(id,x,y)=>box(id,{parentId:11,x,y,w:24,depth3d:24,h:24,elevation3d:.4,wheelCollider:{...createUnityPhysicsComponent('wheelCollider'),radius:.35}});
 const wheels=[wheel(12,-12,0),wheel(13,116,0),wheel(14,-12,232),wheel(15,116,232)];
 const scene=createRapierScene(RAPIER,[ground(),car,...wheels]);
 run(scene,1);
 const offset=wheels[0].x-car.x;
 for(const w of wheels)w.wheelCollider.motorTorque=150;
 wheels[0].wheelCollider.steerAngle=25;wheels[1].wheelCollider.steerAngle=25;
 const spin=[];for(let i=0;i<60;i++){stepRapierScene(scene,1/60);spin.push(wheels[2].rotationX3d)}
 // The axle direction does not depend on the spin: its heading against the chassis is the steering.
 const heading=o=>{const q=rotationQuaternion3d(o),x=1-2*(q.y*q.y+q.z*q.z),z=2*(q.x*q.z-q.w*q.y);return Math.atan2(z,x)*180/Math.PI};
 const steer=((heading(car)-heading(wheels[0]))%360+540)%360-180,rear=((heading(car)-heading(wheels[2]))%360+540)%360-180;
 assert.ok(Math.abs(Math.abs(steer)-25)<1,'front wheel steered 25° from the chassis: '+steer);
 assert.ok(Math.abs(rear)<1,'rear wheel straight: '+rear);
 assert.ok(new Set(spin.map(v=>Math.round(v))).size>10,'the rear wheel spins');
 assert.ok(Number(car.rotation)>1,'positive steer turns the car clockwise (right): '+car.rotation);
 assert.ok(Math.abs(wheels[0].elevation3d-.18)<.15,'wheel at the end of its suspension: '+wheels[0].elevation3d);
 assert.ok(Math.abs(wheels[0].x-car.x-offset)<20,'wheel stays with the chassis');
 disposeRapierScene(scene);
});

test('Character Controller slides down a slope steeper than Slope Limit and stands on a gentle one',()=>{
 const results={};
 for(const angle of [20,60]){
  const ramp=box(2,{x:-320,y:-160,w:640,depth3d:320,h:16,rotationZ3d:angle,boxCollider:createUnityPhysicsComponent('boxCollider')});
  const p=box(5,{x:16,y:-16,w:32,depth3d:32,h:96,elevation3d:2});p.characterController=fitCharacterController(p);
  const entities=[ground({elevation3d:-3}),ramp,p],scene=createRapierScene(RAPIER,entities);activateRapierQueries3d(scene);
  for(let i=0;i<120;i++){simpleMoveCharacter(p,0,0,entities,1/60);stepRapierScene(scene,1/60)}
  const start=p.x;for(let i=0;i<60;i++){simpleMoveCharacter(p,0,0,entities,1/60);stepRapierScene(scene,1/60)}
  results[angle]={moved:Math.abs(p.x-start)+Math.abs(16-start),z:p.elevation3d};
  disposeRapierScene(scene);
 }
 assert.ok(results[20].moved<2,'stands on 20°: '+JSON.stringify(results[20]));
 assert.ok(results[60].moved>64&&results[60].z<-2,'slid down 60° to the ground: '+JSON.stringify(results[60]));
});

test('Cloth simulates the object\'s own GLB mesh when it has one',async()=>{
 resetCloth3d();clearClothMeshSources();
 // A 6 × 6 quad grid as a triangle list, normalized to a unit square standing up (a curtain model).
 const corners=[],N=6,at=(i,j)=>[i/N-.5,.5-j/N,0];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)corners.push(...at(i,j),...at(i+1,j),...at(i,j+1),...at(i+1,j),...at(i+1,j+1),...at(i,j+1));
 const curtain=box(30,{assetId:'curtain',w:128,h:128,depth3d:4,elevation3d:1,cloth:{...createUnityPhysicsComponent('cloth'),pin:'top'}});
 // Before its model is loaded, the cloth waits (it does not fall back to a sheet of another shape).
 assert.equal(stepCloth3d([curtain],1/60),0);
 setClothMeshLoader(async id=>{assert.equal(id,'curtain');return {parts:[{vertices:corners.flatMap((v,i)=>i%3===2?[v,0,0,1]:[v])}],normalizedSize:[1,1,0]}});
 await prepareCloth3d([curtain]);
 assert.equal(stepCloth3d([curtain],1/60),1);
 for(let i=0;i<120;i++)stepCloth3d([curtain],1/60);
 const v=clothVertices(curtain);
 assert.equal(v.source,'mesh');assert.equal(v.points.length/3,(N+1)*(N+1),'welded into shared vertices');
 assert.equal(clothTriangles([curtain]).length/21,N*N*2,'drawn with the model\'s own triangles');
 let top=-Infinity,bottom=Infinity;for(let i=1;i<v.points.length;i+=3){top=Math.max(top,v.points[i]);bottom=Math.min(bottom,v.points[i])}
 assert.ok(Math.abs(top-3)<1e-3,'top edge pinned at 3 m: '+top);assert.ok(top-bottom>1.9,'hangs '+(top-bottom));
 clearClothMeshSources();
});

test('Articulation Body chain: an immovable root and a revolute link driven to its target angle',()=>{
 const root=box(16,{elevation3d:1,boxCollider:createUnityPhysicsComponent('boxCollider'),articulationBody:{...createUnityPhysicsComponent('articulationBody'),immovable:true}});
 const arm=box(17,{parentId:16,x:64,elevation3d:1,boxCollider:createUnityPhysicsComponent('boxCollider'),articulationBody:{...createUnityPhysicsComponent('articulationBody'),jointType:'revolute',anchorX:-.5,axisX:0,axisY:0,axisZ:1,driveTarget:-60,driveStiffness:2000,driveDamping:100,driveForceLimit:5000}});
 const scene=createRapierScene(RAPIER,[ground(),root,arm]);
 assert.deepEqual(scene.errors,[]);assert.equal(scene.articulations.length,1);
 run(scene,3);
 assert.ok(Math.abs(root.elevation3d-1)<1e-6,'root does not move');
 // Pivot at the root's right edge (1 m, 1.5 m): at −60° the arm centre is at (1.25 m, 1.067 m).
 assert.ok(Math.abs(arm.x-48)<3&&Math.abs(arm.elevation3d-.567)<.05,'driven to −60° around the pivot: '+arm.x+' '+arm.elevation3d);
 disposeRapierScene(scene);
});

test('WarScript controller API checks its component and reports grounded state',()=>{
 const o=box(18,{name:'Hero'});
 assert.throws(()=>readPhysics3dScript(o,{mode:'3d'},'controller.isGrounded'),/Character Controller/);
 assert.throws(()=>callPhysics3dScript(o,{mode:'2d',entities:[]},'controller.Move',[0,0,0],1/60),/3D/);
 o.characterController=defaultCharacterController();
 assert.equal(readPhysics3dScript(o,{mode:'3d'},'controller.isGrounded'),false);
 assert.throws(()=>callPhysics3dScript(o,{mode:'3d',entities:[o]},'controller.Move',[1,2],1/60),/x, y, z/);
 assert.throws(()=>callPhysics3dScript(o,{mode:'3d',entities:[o]},'WheelCollider.SetMotorTorque',[18,1],1/60),/Wheel Collider/);
});

test('Cloth hangs from its pinned edge and drapes over a Sphere Collider',()=>{
 resetCloth3d();
 const flag=box(19,{w:128,h:128,depth3d:4,elevation3d:2,cloth:{...createUnityPhysicsComponent('cloth'),resolution:10,pin:'top'}});
 for(let i=0;i<120;i++)stepCloth3d([flag],1/60);
 const p=clothVertices(flag).points;
 assert.ok(Math.abs(p[1]-4)<1e-6,'pinned top edge');
 assert.ok(Math.abs(p[90*3+1]-2)<.1,'bottom row hangs 2 m below: '+p[90*3+1]);
 assert.equal(clothTriangles([flag]).length/7,9*9*6);
 assert.equal(solidBody3d(flag),false,'the cloth object is not a solid box');
 const sheet=box(20,{w:128,h:4,depth3d:128,elevation3d:1,cloth:{...createUnityPhysicsComponent('cloth'),resolution:11,pin:'none'}});
 const ball=box(21,{x:32,y:32,sphereCollider:createUnityPhysicsComponent('sphereCollider')});
 for(let i=0;i<240;i++)stepCloth3d([sheet,ball],1/60);
 const q=clothVertices(sheet).points,c=(5*11+5)*3;
 assert.ok(q[c+1]>.8,'centre rests on the ball: '+q[c+1]);
 assert.ok(q[1]<q[c+1]-.5,'corners fall around it');
});

test('Add Component: Rigidbody brings a Box Collider; legacy Collider 3D stays readable but hidden',()=>{
 const o=box(22,{collision3d:undefined});
 addObjectComponent(o,'rigidbody3d','3d');
 assert.ok(o.boxCollider&&o.rigidbody3d);
 assert.equal(webComponentDefinitions.find(d=>d.id==='collider3d')?.legacy,true);
 const ids=componentChoices('3d').filter(d=>!d.legacy).map(c=>c.id);
 for(const id of ['characterController','boxCollider','sphereCollider','capsuleCollider','meshCollider','wheelCollider','terrainCollider','hingeJoint3d','fixedJoint3d','articulationBody','cloth'])assert.ok(ids.includes(id),id);
 assert.ok(!ids.includes('collider3d')&&!ids.includes('grab3d'));
});

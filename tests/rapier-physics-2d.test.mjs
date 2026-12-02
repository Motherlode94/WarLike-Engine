// Unity Physics 2D on the genuine Rapier 2D WASM world: rotating bodies, Freeze Rotation, real
// polygons, triggers, joints with motors and limits, one-way platforms, composite/tile/custom
// colliders, scripts' Move(), and the project setting that keeps older projects on the built-in solver.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loadRapier2d,createRapierScene2d,stepRapierScene2d,synchronizeRapierScene2d,disposeRapierScene2d,activateRapierQueries2d,rapierContactPairs2d,moveRapierBody2d} from '../js/core/rapier-physics-2d.js';
import {createUnityPhysics2dComponent as make} from '../js/core/unity-physics-2d.js';
import {defaultRigidbody2d,moveBody2d} from '../js/core/physics-2d.js';
import * as joints from '../js/core/physics-2d-unity.js';
import {freshGameProject,restoreGameProject,gameProject} from '../js/core/game-project.js';

const R=await loadRapier2d();
assert.ok(R,'Rapier 2D loads');
const o=(id,props={})=>({id,name:'Object '+id,type:'object',x:0,y:0,w:32,h:32,rotation:0,...props});
const floor=(props={})=>o(1,{name:'Sol',x:-800,y:200,w:1600,h:32,boxCollider2d:make('boxCollider2d'),...props});
const crate=(id,props={})=>o(id,{name:'Caisse '+id,rigidbody2d:{...defaultRigidbody2d(),restitution:0},boxCollider2d:make('boxCollider2d'),...props});
/** @param {any[]} entities @param {number} seconds */
function simulate(entities,seconds,{each}={}){
 const scene=createRapierScene2d(R,entities);assert.deepEqual(scene.errors,[]);
 for(let i=0;i<Math.round(seconds*60);i++){if(!synchronizeRapierScene2d(scene,entities))throw Error('rebuild');stepRapierScene2d(scene,entities,1/60);each?.(scene,i)}
 return scene;
}

test('a tilted crate lands on a corner, rotates flat and rests on the floor',()=>{
 const c=crate(2,{rotation:30}),scene=simulate([floor(),c],3);
 assert.ok(Math.abs(c.y+32-200)<.5,'on the floor: '+c.y);assert.ok(Math.abs(c.rotation%90)<.5||Math.abs(Math.abs(c.rotation%90)-90)<.5,'flat: '+c.rotation);
 assert.equal(c.grounded2d,true);disposeRapierScene2d(scene);
});

test('Freeze Rotation keeps a body upright; characters are upright by default',()=>{
 const frozen=crate(2,{rotation:30,rigidbody2d:{...defaultRigidbody2d(),freezeRotation:true}}),hero=o(3,{type:'player',x:100,rotation:0,w:32,h:64,rigidbody2d:defaultRigidbody2d(),capsuleCollider2d:make('capsuleCollider2d'),angular:0});
 hero.rigidbody2d.angularVelocity=200;
 const scene=simulate([floor(),frozen,hero],2);
 assert.equal(frozen.rotation,30);assert.equal(hero.rotation,0);disposeRapierScene2d(scene);
});

test('a ball rolls down a rotated ramp and turns as it rolls',()=>{
 const ramp=o(4,{name:'Rampe',x:-200,y:100,w:400,h:16,rotation:20,boxCollider2d:make('boxCollider2d')});
 const ball=crate(5,{x:-150,y:0,rigidbody2d:{...defaultRigidbody2d(),freezeRotation:false},boxCollider2d:undefined,circleCollider2d:make('circleCollider2d')});
 const scene=simulate([floor(),ramp,ball],1.5);
 assert.ok(ball.x>-60,'rolled down to the right: '+ball.x);assert.ok(Math.abs(ball.rotation)>90,'turned: '+ball.rotation);
 disposeRapierScene2d(scene);
});

test('a concave Polygon Collider 2D is solid where it is filled and open where it is not',()=>{
 // A U-shaped cup: the ball falls into the notch instead of resting on its bounding box.
 const cup=o(6,{name:'Coupe',x:0,y:100,w:96,h:64,polygonCollider2d:{...joints.defaultPolygonCollider2d(),points:'0,0 ; 16,0 ; 16,48 ; 80,48 ; 80,0 ; 96,0 ; 96,64 ; 0,64'}});
 const ball=crate(7,{x:40,y:0,w:16,h:16,boxCollider2d:undefined,circleCollider2d:make('circleCollider2d')});
 const scene=simulate([cup,ball],2);
 assert.ok(Math.abs(ball.y+16-148)<1,'rests in the notch at 148: '+(ball.y+16));disposeRapierScene2d(scene);
});

test('Is Trigger is a sensor: the body passes and the pair is a trigger; touching bodies are collisions',()=>{
 const zone=o(8,{name:'Zone',x:-40,y:80,w:120,h:40,boxCollider2d:{...make('boxCollider2d'),isTrigger:true}}),c=crate(2);
 const seen=new Set();
 const scene=simulate([floor(),zone,c],2,{each:s=>{for(const p of rapierContactPairs2d(s).values())seen.add(p.kind+':'+[p.a.name,p.b.name].sort().join('|'))}});
 assert.ok(seen.has('trigger:Caisse 2|Zone'),[...seen].join());assert.ok(seen.has('collision:Caisse 2|Sol'),[...seen].join());
 assert.ok(Math.abs(c.y+32-200)<.5);disposeRapierScene2d(scene);
});

test('Hinge Joint 2D: a plank turns around its pin with Use Motor; limits stop it',()=>{
 const plank=crate(9,{x:0,y:0,w:128,h:16,rigidbody2d:{...defaultRigidbody2d(),gravityScale:0,freezeRotation:false},hingeJoint2d:{...joints.defaultHingeJoint2d(),useMotor:true,motorSpeed:90,maxMotorTorque:100000}});
 let scene=simulate([plank],1);
 // Unity: a positive Motor Speed turns counter-clockwise on screen (WarLike's rotation is clockwise-positive).
 assert.ok(Math.abs(plank.rotation+90)<8,'about −90° (counter-clockwise) after 1 s: '+plank.rotation);
 assert.ok(Math.abs(plank.x)<1&&Math.abs(plank.y)<1,'still on its pin');disposeRapierScene2d(scene);
 // Several turns: the rotation keeps counting past 180° like Unity's Rigidbody 2D rotation.
 const spinner=crate(15,{w:128,h:16,rigidbody2d:{...defaultRigidbody2d(),gravityScale:0,freezeRotation:false},hingeJoint2d:{...joints.defaultHingeJoint2d(),useMotor:true,motorSpeed:270,maxMotorTorque:100000}});
 scene=simulate([spinner],2);assert.ok(Math.abs(spinner.rotation+540)<20,'1.5 turns: '+spinner.rotation);disposeRapierScene2d(scene);
 const limited=crate(10,{x:0,y:0,w:128,h:16,rigidbody2d:{...defaultRigidbody2d(),gravityScale:0,freezeRotation:false},hingeJoint2d:{...joints.defaultHingeJoint2d(),useMotor:true,motorSpeed:90,maxMotorTorque:100000,useLimits:true,lowerAngle:-10,upperAngle:30}});
 scene=simulate([limited],1.5);assert.ok(Math.abs(limited.rotation+30)<3,'stopped at the Upper Angle 30° (counter-clockwise): '+limited.rotation);disposeRapierScene2d(scene);
});

test('Slider Joint 2D moves along its axis with the motor, up to its limit; Distance Joint 2D (rope) holds a pendulum',()=>{
 const lift=crate(11,{rigidbody2d:{...defaultRigidbody2d(),gravityScale:0},sliderJoint2d:{...joints.defaultSliderJoint2d(),angle:90,useMotor:true,motorSpeed:200,useLimits:true,lowerTranslation:-64,upperTranslation:64}});
 let scene=simulate([lift],2);
 // angle 90° = up on screen; the motor drives along +axis until 64 px.
 assert.ok(Math.abs(lift.x)<.5&&Math.abs(Math.abs(lift.y)-64)<2,'64 px along the axis: '+lift.x+','+lift.y);disposeRapierScene2d(scene);
 // No Connected Body: the rope is tied where the bob starts (centre 112,16); Anchor X moves the tie 96 px left.
 const bob=crate(12,{x:96,y:0,rigidbody2d:{...defaultRigidbody2d(),freezeRotation:false},distanceJoint2d:{...joints.defaultDistanceJoint2d(),maxDistanceOnly:true,autoConfigureDistance:false,distance:96,anchorX:-96}});
 let longest=0,lowest=-Infinity;scene=simulate([bob],2,{each:()=>{longest=Math.max(longest,Math.hypot(bob.x+16-16,bob.y+16-16));lowest=Math.max(lowest,bob.y+16)}});
 assert.ok(longest<=96.5,'the rope does not stretch: '+longest);assert.ok(lowest>100,'the bob swings down: '+lowest);disposeRapierScene2d(scene);
});

test('Platform Effector 2D: a body jumps up through the platform and lands on it from above',()=>{
 const platform=o(13,{name:'Plateforme',x:-100,y:100,w:200,h:16,boxCollider2d:make('boxCollider2d'),platformEffector2d:joints.defaultPlatformEffector2d()});
 const jumper=crate(14,{x:0,y:150,rigidbody2d:{...defaultRigidbody2d(),vy:-700}});
 const scene=simulate([floor(),platform,jumper],2);
 assert.ok(Math.abs(jumper.y+32-100)<1,'standing on the platform after passing through it: '+jumper.y);disposeRapierScene2d(scene);
});

test('Composite, Tilemap and Custom Collider 2D become Rapier colliders',()=>{
 const level=o(20,{name:'Niveau',x:0,y:200,w:1,h:1,compositeCollider2d:make('compositeCollider2d'),rigidbody2d:{...defaultRigidbody2d(),bodyType:'static'}});
 const blocks=[0,1].map(i=>o(21+i,{parentId:20,x:-64+i*64,y:200,w:64,h:32,boxCollider2d:{...make('boxCollider2d'),usedByComposite:true}}));
 const tiles=o(30,{name:'Tuiles',x:200,y:200,w:1,h:1,tilemap2d:{tileSize:32,columns:4,rows:1,cells:{'0,0':'wall','1,0':'wall','2,0':'wall','3,0':'wall'},visible:true},tilemapCollider2d:make('tilemapCollider2d')});
 const shelf=o(40,{name:'Étagère',x:400,y:200,w:1,h:1,customCollider2d:{...make('customCollider2d'),shapes:'box 0,0 128,16'}});
 const a=crate(50,{x:-20,y:0}),b=crate(51,{x:240,y:0}),c=crate(52,{x:440,y:0});
 const scene=simulate([level,...blocks,tiles,shelf,a,b,c],2);
 for(const body of [a,b,c])assert.ok(Math.abs(body.y+32-200)<.5,body.name+': '+body.y);
 disposeRapierScene2d(scene);
});

test("scripts' Move() sweeps through Rapier: stopped by a wall, grounded on the floor",()=>{
 const wall=o(60,{name:'Mur',x:100,y:100,w:32,h:100,boxCollider2d:make('boxCollider2d')}),hero=crate(61,{x:0,y:168,rigidbody2d:{...defaultRigidbody2d(),bodyType:'kinematic'}});
 const entities=[floor(),wall,hero],scene=createRapierScene2d(R,entities);activateRapierQueries2d(scene);
 const result=moveBody2d(hero,200,0,entities);
 assert.ok(hero.x+32<=100.5&&hero.x+32>=99,'stopped at the wall: '+hero.x);assert.equal(result.blockedX,true);
 const down=moveRapierBody2d(scene,hero,0,20);assert.equal(down.grounded,true);
 disposeRapierScene2d(scene);
 // Without the Rapier scene active, moveBody2d is the built-in sweep again.
 hero.x=0;moveBody2d(hero,200,0,entities);assert.ok(hero.x+32<=100.5);
});

test('teleports and velocity changes by scripts reach the world; a new component rebuilds it',()=>{
 const c=crate(2),entities=[floor(),c],scene=createRapierScene2d(R,entities);
 c.x=300;c.rigidbody2d.vx=120;assert.equal(synchronizeRapierScene2d(scene,entities),true);
 stepRapierScene2d(scene,entities,1/60);assert.ok(c.x>300&&c.x<303,'teleported then moving right: '+c.x);
 c.circleCollider2d=make('circleCollider2d');assert.equal(synchronizeRapierScene2d(scene,entities),false,'a new collider rebuilds the world');
 disposeRapierScene2d(scene);
});

test('older projects keep the built-in 2D solver; new ones use Rapier 2D',()=>{
 assert.equal(freshGameProject().physics2d,'rapier');
 restoreGameProject({...freshGameProject(),physics2d:undefined});assert.equal(gameProject.physics2d,'builtin','saved before Rapier 2D: built-in');
 restoreGameProject({...freshGameProject(),physics2d:'rapier'});assert.equal(gameProject.physics2d,'rapier');
 restoreGameProject(freshGameProject());
});

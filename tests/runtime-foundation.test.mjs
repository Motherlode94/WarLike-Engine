import test from 'node:test';
import assert from 'node:assert/strict';
import {moveBody3d,collisionBox3d,boxesOverlap3d,solidBody3d,raycastScene3d} from '../js/core/collision-3d.js';
import {stepPhysics3d,defaultRigidbody3d} from '../js/core/physics-3d.js';
import {resolveCameraBoom} from '../js/core/play-camera.js';
import {gameplayKeys,gameplayInputBlocked} from '../js/core/gameplay-input.js';
import {gameSession} from '../js/core/game-session.js';
const box=(id,x=0,y=0,extra={})=>({id,type:'mesh3d',x,y,w:32,h:64,depth3d:32,elevation3d:0,...extra});
const player=extra=>box(1,0,0,{type:'player',playable3d:true,...extra});
const floor=()=>box(99,-300,-300,{w:600,depth3d:600,h:16,elevation3d:-.25});
const close=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);

test('shared sweep catches subpixel walls at high speed and slides on the other axis',()=>{
 const p=player(),wall=box(2,80,-500,{w:.2,depth3d:1000,h:300});
 const contact=moveBody3d(p,5000,120,0,[p,wall]);close(p.x,48);close(p.y,120);assert.equal(contact.blockedX,true);assert.equal(contact.blockedY,false);
});
test('spawn penetration is resolved and inactive or hidden actors never become ghost walls',()=>{
 const p=player({x:70}),wall=box(2,80,-30,{w:20,depth3d:100,h:128});moveBody3d(p,0,0,0,[p,wall]);assert.equal(boxesOverlap3d(collisionBox3d(p),collisionBox3d(wall)),false);
 for(const flag of [{sequenceEnabled:false},{_sequenceDestroyed:true},{_hiddenInVehicle:true},{_hiddenInHouse:true},{collision3d:false}]){const disabled={...wall,...flag};assert.equal(solidBody3d(disabled),false);p.x=0;moveBody3d(p,200,0,0,[p,disabled]);close(p.x,200)}
});
test('rigid bodies cannot tunnel through thin walls or raised platforms',()=>{
 const body=box(1,0,0,{rigidbody3d:{...defaultRigidbody3d(),vx:100000,gravity:0,restitution:0}}),wall=box(2,100,-10,{w:1,depth3d:100,h:100});stepPhysics3d([body,wall],.1);assert.ok(body.x+body.w<=100.001);
 body.x=0;body.elevation3d=20;Object.assign(body.rigidbody3d,{vx:0,vy:-10000,gravity:15});const platform=box(3,-100,-100,{w:300,depth3d:300,h:1,elevation3d:2});stepPhysics3d([body,platform],.1);close(body.elevation3d,2+1/64);assert.equal(body.grounded3d,true);
});
test('aimed fire hits the nearest real box and respects disabled obstacles',()=>{
 const enemy=box(2,-16,300),wall=box(3,-100,150,{w:200,h:200,depth3d:1}),origin=[0,.7,0],direction=[0,0,1],target=o=>o===enemy;
 assert.equal(raycastScene3d(origin,direction,[enemy,wall],{target}).entity,wall);wall.sequenceEnabled=false;assert.equal(raycastScene3d(origin,direction,[enemy,wall],{target}).entity,enemy);assert.equal(raycastScene3d([2,.7,0],direction,[enemy],{target}),null);
});
test('camera contracts immediately even very near a wall and returns smoothly',()=>{
 const target=[0,1,0],desired=[0,1,10],wall={x:0,y:1,z:.25,w:4,h:4,d:.02},hit=resolveCameraBoom(target,desired,[wall],{previousDistance:10,dt:1/60});assert.ok(hit.distance<.1,'minimum fraction must not put the camera behind a near wall');
 const clear=resolveCameraBoom(target,desired,[],{previousDistance:hit.distance,dt:1/60});assert.ok(clear.distance>hit.distance&&clear.distance<2);const reset=resolveCameraBoom(target,desired,[]);close(reset.distance,10);
});

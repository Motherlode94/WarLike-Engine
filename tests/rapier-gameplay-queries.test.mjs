import test from 'node:test';
import assert from 'node:assert/strict';
import RAPIER from '@dimforge/rapier3d-compat';
import {createRapierScene,activateRapierQueries3d,disposeRapierScene,stepRapierScene,synchronizeRapierScene} from '../js/core/rapier-physics-3d.js';
import {moveBody3d,raycastScene3d} from '../js/core/collision-3d.js';
import {collisionBackend3d} from '../js/core/collision-backend-3d.js';
await RAPIER.init();
const box=(id,x,y,w=32,h=96,d=32,extra={})=>({id,type:'mesh3d',x,y,w,h,depth3d:d,elevation3d:0,solid3d:true,collision3d:true,...extra});
const ground=()=>box(99,-1000,-1000,2000,16,2000,{elevation3d:-.25,tags:['ai-walkable']});
const run=(entities,fn)=>{const s=createRapierScene(RAPIER,entities);activateRapierQueries3d(s);stepRapierScene(s,1/60);try{fn(s)}finally{disposeRapierScene(s);assert.equal(collisionBackend3d(),null)}};
test('ray queries use rotated collider geometry, offsets and nearest occlusion',()=>{
 const wall=box(1,100,0,16,128,192,{rotation:45}),target=box(2,240,80),all=[wall,target];
 run(all,()=>{const hit=raycastScene3d([0,.75,1.5],[1,0,0],all,{target:o=>o===target});assert.equal(hit.entity,wall);assert.ok(hit.distance>1&&hit.distance<2);wall.sequenceEnabled=false;assert.equal(raycastScene3d([0,.75,1.5],[1,0,0],all,{target:o=>o===target}).entity,target);});
 const offset=box(3,100,0,32,64,32,{collider3d:{shape:'box',offsetZ:2}});
 run([offset],()=>{assert.equal(raycastScene3d([0,.5,.25],[1,0,0],[offset]),null);assert.equal(raycastScene3d([0,.5,2.25],[1,0,0],[offset]).entity,offset)});
});
test('disposing Play restores built-in collision ownership and leaves independent scenes untouched',()=>{
 const actor=box(1,0,0),wall=box(2,80,-40,16,128,120);
 run([actor,wall],()=>{const foreign={...actor};moveBody3d(foreign,100,0,0,[foreign,wall]);assert.equal(foreign.x,48);assert.equal(actor.x,0)});
});
test('vehicle orientation and exit placement use the actual collider volume',()=>{
 const car=box(1,0,0,32,64,128),wall=box(2,75,-40,16,200,210);
 run([car,wall,ground()],()=>{const backend=collisionBackend3d();assert.equal(backend.canPlace(car,{rotation:0}),true);assert.equal(backend.canPlace(car,{rotation:90}),false);assert.equal(backend.canPlace(car,{x:150,rotation:90}),true)});
});
test('filtered collision sets preserve allied pass-through without bypassing scenery',()=>{
 const mover=box(1,0,0),ally=box(2,50,0),wall=box(3,140,-40,16,128,120),all=[mover,ally,wall,ground()];
 run(all,()=>{for(let i=0;i<40;i++)moveBody3d(mover,4,0,0,[mover,wall]);assert.ok(mover.x>75&&mover.x+mover.w<141)});
});

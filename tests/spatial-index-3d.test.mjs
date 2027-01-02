import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpatialIndex3d} from '../js/core/spatial-index-3d.js';
import {stepPhysics3d,defaultRigidbody3d} from '../js/core/physics-3d.js';
const body=(x,y,other={})=>({x,y,w:32,h:32,depth3d:32,elevation3d:0,type:'mesh3d',collision3d:true,...other});
test('spatial index returns nearby objects without distant scene objects',()=>{
 const nearby=body(0,0),far=body(9999,9999);
 const index=createSpatialIndex3d([nearby,far],{cellSize:64});
 assert.ok(index.query(body(12,12)).includes(nearby));
 assert.ok(!index.query(body(12,12)).includes(far));
});
test('spatial hash correctly indexes an obstacle spanning multiple buckets',()=>{
 const wall=body(60,60,{w:300,depth3d:220});
 assert.ok(createSpatialIndex3d([wall],{cellSize:64}).query(body(315,220)).includes(wall));
});
test('spatial hash includes oversized scenery even when it spans many cells',()=>{
 const huge=body(-10000,-10000,{w:50000,depth3d:50000});
 assert.ok(createSpatialIndex3d([huge],{cellSize:64}).query(body(400,400)).includes(huge));
});
test('long scenery over the cell cap is returned by queries without cell expansion',()=>{
 // 40 x 40 cells at the default size: over the 256-cell expansion cap, so the
 // shape must come back through the overflow set, and exact radius filtering
 // must still be able to exclude it.
 const river=body(0,0,{w:5000,depth3d:5000});
 const index=createSpatialIndex3d([river]);
 assert.ok(index.query(body(2500,2500)).includes(river));
 assert.deepEqual(index.queryRadius({x:20000,y:20000},100),[]);
 assert.equal(index.queryRadius({x:2500,y:2500},100).length,1);
});
test('moving body cannot pass through an oversized overflow wall',()=>{
 const mover=body(0,2490,{rigidbody3d:{...defaultRigidbody3d(),vx:1000,gravity:0,restitution:0}});
 const wall=body(400,0,{w:5000,depth3d:5000,solid3d:true});
 stepPhysics3d([mover,wall],.05);
 assert.ok(mover.x+32<=wall.x);
});
test('stepPhysics3d without dynamic bodies leaves the scene untouched',()=>{
 const still=body(10,10,{solid3d:true});
 const kinematic=body(50,50,{rigidbody3d:{...defaultRigidbody3d(),kinematic:true,vy:-5}});
 stepPhysics3d([still,kinematic],.05);
 assert.equal(still.x,10);assert.equal(kinematic.x,50);assert.equal(kinematic.elevation3d,0);
});
test('moving body cannot pass through static wall after broadphase integration',()=>{
 const mover=body(0,0,{rigidbody3d:{...defaultRigidbody3d(),vx:1000,gravity:0,restitution:0}});
 const wall=body(37,0,{solid3d:true});
 stepPhysics3d([mover,wall],.05);
 assert.ok(mover.x+32<=wall.x);
});

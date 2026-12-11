import test from 'node:test';
import assert from 'node:assert/strict';
import {castRoundedBox,distanceToRoundedBox,roundedBox3d,roundedBox2d,castSpheres,capsuleSpheres,castBox} from '../js/core/physics-queries.js';

const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const vec=(x,y,z)=>({x,y,z});
// A wall: box 2 m wide, 2 m high, 0.2 m deep, centred at z = 5.
const wall={center:vec(0,1,5),q:{x:0,y:0,z:0,w:1},half:vec(1,1,.1),radius:0};

test('ray against a box: distance, surface normal and contact point',()=>{
 const hit=castRoundedBox(vec(0,1,0),vec(0,0,1),100,wall);
 assert.ok(near(hit.distance,4.9));assert.deepEqual(hit.normal,{x:0,y:0,z:-1});assert.ok(near(hit.point.z,4.9));
 assert.equal(castRoundedBox(vec(3,1,0),vec(0,0,1),100,wall),null,'passes beside');
 assert.equal(castRoundedBox(vec(0,1,0),vec(0,0,1),4,wall),null,'max distance respected');
});

test('ray against a rotated box: the normal follows the rotation (slopes, ramps)',()=>{
 // Box rotated 45° about X: its top face is a 45° slope.
 const s=Math.sin(Math.PI/8),c=Math.cos(Math.PI/8),ramp={center:vec(0,0,0),q:{x:s,y:0,z:0,w:c},half:vec(1,1,1),radius:0};
 const hit=castRoundedBox(vec(0,5,0),vec(0,-1,0),100,ramp);
 assert.ok(hit,'hit from above');
 const angle=Math.acos(hit.normal.y)*180/Math.PI;assert.ok(near(angle,45,1e-6),'surface angle 45°: '+angle);
});

test('sphere cast is exact: it stops at distance minus radius, on edges and corners too',()=>{
 const face=castRoundedBox(vec(0,1,0),vec(0,0,1),100,wall,.5);
 assert.ok(near(face.distance,4.4),'face: '+face.distance);assert.ok(near(face.point.z,4.9),'contact on the wall surface');
 // Past the corner of the wall (x = 1): a ray would miss, the 0.5 m sphere grazes the edge.
 assert.equal(castRoundedBox(vec(1.3,1,0),vec(0,0,1),100,wall),null);
 const edge=castRoundedBox(vec(1.3,1,0),vec(0,0,1),100,wall,.5);
 assert.ok(edge,'sphere grazes the vertical edge');const expected=4.9-Math.sqrt(.25-.09);assert.ok(near(edge.distance,expected,1e-6),edge.distance+' vs '+expected);
 assert.ok(edge.normal.x>0&&edge.normal.z<0,'normal points out of the edge');
});

test('capsule colliders (Character Controller) and capsule casts',()=>{
 const o={id:1,x:0,y:0,w:64,h:128,depth3d:64,elevation3d:0,characterController:{height:2,radius:.5}};
 const cap=roundedBox3d(o);
 assert.equal(cap.radius,.5);assert.equal(cap.half.y,.5);
 const side=castRoundedBox(vec(-5,cap.center.y+.4,cap.center.z),vec(1,0,0),100,cap);
 assert.ok(near(side.distance,5-.5-cap.center.x+0,1e-6)||near(side.distance,cap.center.x-.5+5,1e-6),'hits the side of the capsule: '+side.distance);
 // A capsule cast (p1,p2,r) down onto a floor: the bottom sphere touches first.
 const floor={center:vec(0,-.5,0),q:{x:0,y:0,z:0,w:1},half:vec(10,.5,10),radius:0};
 const hit=castSpheres(capsuleSpheres(vec(0,3,0),vec(0,4,0),.4),.4,vec(0,-1,0),100,floor);
 assert.ok(near(hit.distance,3-.4),'stops when the lower cap reaches the floor: '+hit.distance);assert.deepEqual(hit.normal,{x:0,y:1,z:0});
});

test('ledge and step detection: a downward ray finds the top of an obstacle and its height',()=>{
 const step={center:vec(0,.25,2),q:{x:0,y:0,z:0,w:1},half:vec(1,.25,.5),radius:0};
 const top=castRoundedBox(vec(0,2,2),vec(0,-1,0),5,step);
 assert.ok(near(top.point.y,.5),'step top at 0.5 m');assert.deepEqual(top.normal,{x:0,y:1,z:0},'walkable (flat)');
 assert.equal(castRoundedBox(vec(0,2,3),vec(0,-1,0),5,step),null,'beyond the ledge: no ground there');
});

test('box casts: a box swept against a wall stops at its half depth',()=>{
 const hit=castBox(vec(0,1,0),vec(.5,.5,.5),undefined,vec(0,0,1),100,wall);
 assert.ok(near(hit.distance,4.4),'front face of the box reaches the wall: '+hit.distance);
 assert.ok(near(hit.normal.x,0)&&near(hit.normal.y,0)&&near(hit.normal.z,-1),'wall normal');
});

test('box casts keep their corners and edges (no inscribed-sphere approximation)',()=>{
 const I={x:0,y:0,z:0,w:1};
 // A small box obstacle at (0.45, 0.45, 5): inside the swept volume of a unit cube moving +Z from the origin.
 const small={center:vec(.45,.45,5),q:I,half:vec(.02,.02,.02),radius:0};
 const hit=castBox(vec(0,0,0),vec(.5,.5,.5),I,vec(0,0,1),10,small);
 assert.ok(hit&&near(hit.distance,4.48),'corner of the swept box touches it: '+hit?.distance);
 assert.equal(castBox(vec(0,0,0),vec(.5,.5,.5),I,vec(0,0,1),10,{...small,center:vec(.6,.45,5)}),null,'just outside: missed');
 // Rotated 45° about Y, the cube's edge leads: it reaches a wall sooner by (√2 − 1)·0.5.
 const s=Math.sin(Math.PI/8),c=Math.cos(Math.PI/8),turned={x:0,y:s,z:0,w:c};
 const edge=castBox(vec(0,1,0),vec(.5,.5,.5),turned,vec(0,0,1),100,wall);
 assert.ok(near(edge.distance,4.9-Math.SQRT1_2,1e-6),'edge first: '+edge.distance);
 // Against a sphere collider: exact (the sphere touches the box face).
 const ball={center:vec(0,0,5),q:I,half:vec(0,0,0),radius:.5};
 assert.ok(near(castBox(vec(0,0,0),vec(.5,.5,.5),I,vec(0,0,1),10,ball).distance,4));
 // …and at a corner: the sphere touches the box's corner, later than its face would.
 const off={...ball,center:vec(.8,.8,5)},corner=castBox(vec(0,0,0),vec(.5,.5,.5),I,vec(0,0,1),10,off);
 assert.ok(corner&&near(corner.distance,4.5-Math.sqrt(.25-.18),1e-6),'corner contact: '+corner?.distance);
 // Starting inside: distance 0.
 assert.equal(castBox(vec(0,0,5),vec(.5,.5,.5),I,vec(0,0,1),10,ball).distance,0);
});

test('distance to colliders (overlap tests) and 2D rounded colliders',()=>{
 assert.ok(near(distanceToRoundedBox(vec(0,1,3),wall),1.9));assert.ok(distanceToRoundedBox(vec(0,1,5),wall)<0,'inside');
 const circle=roundedBox2d({x:64,y:64,w:64,h:64,circleCollider2d:{radius:32}},true);
 assert.ok(near(circle.radius,.5)&&near(circle.center.x,1.5)&&near(circle.center.y,-1.5),JSON.stringify(circle));
 const hit=castRoundedBox(vec(0,-1.5,0),vec(1,0,0),10,circle);assert.ok(near(hit.distance,1),'2D ray meets the circle');
 const box2=roundedBox2d({x:0,y:0,w:128,h:64,boxCollider2d:{sizeX:128,sizeY:64}},false);
 assert.ok(near(box2.half.x,1)&&near(box2.half.y,.5)&&box2.radius===0);
});

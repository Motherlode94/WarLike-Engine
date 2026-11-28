import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPhysics2d,moveBody2d,defaultRigidbody2d,defaultCollider2d} from '../js/core/physics-2d.js';
import {boxSegmentPush,colliderSegments2d,resetPhysics2dUnity} from '../js/core/physics-2d-unity.js';
import {sortRenderers2d,applySpriteMask2d} from '../js/core/sprite-2d-unity.js';
import {componentChoices} from '../js/core/component-definitions.js';

const body=(extra={})=>({id:1,type:'object',x:0,y:0,w:20,h:20,collider2d:defaultCollider2d(),rigidbody2d:{...defaultRigidbody2d(),...extra.rb},...extra});
const run=(entities,seconds)=>{for(let t=0;t<seconds;t+=.05)stepPhysics2d(entities,.05)};

test('15 Physics 2D components and 2 rendering components are registered (2D only)',()=>{
 const ids=['edgeCollider2d','polygonCollider2d','platformEffector2d','surfaceEffector2d','pointEffector2d','buoyancyEffector2d','fixedJoint2d','hingeJoint2d','sliderJoint2d','targetJoint2d','frictionJoint2d','relativeJoint2d','wheelJoint2d','sortingGroup','spriteMask'];
 for(const id of ids){assert.ok(componentChoices('2d').some(d=>d.id===id),id);assert.ok(!componentChoices('3d').some(d=>d.id===id),id)}
});

test('Edge Collider 2D: a falling body lands on a sloped line',()=>{
 resetPhysics2dUnity();
 const ground={id:2,type:'object',x:0,y:200,w:1,h:1,edgeCollider2d:{enabled:true,points:'-100,0 ; 300,-100',edgeRadius:0}};
 const b=body({x:40,y:0});
 run([b,ground],2);
 const cx=b.x+10,lineY=200-(cx+100)/400*100;
 assert.ok(b.y+20<=lineY+1&&b.y+20>lineY-12,'rests on the slope: bottom '+(b.y+20)+' line '+lineY);
 assert.equal(colliderSegments2d(ground).length,1);
 assert.equal(colliderSegments2d({...ground,polygonCollider2d:{enabled:true,points:'0,0;10,0;10,10'}}).length,4,'polygon closes the loop');
});

test('Platform Effector 2D: jump through from below, land from above',()=>{
 const platform={id:2,type:'object',x:0,y:100,w:200,h:10,collider2d:defaultCollider2d(),platformEffector2d:{enabled:true,useOneWay:true}};
 const b=body({x:50,y:130});
 const up=moveBody2d(b,0,-60,[b,platform]);assert.equal(up.blockedY,false,'passes upward');assert.equal(b.y,70);
 const down=moveBody2d(b,0,40,[b,platform]);assert.equal(down.grounded,true,'lands on top');assert.equal(b.y,80);
});

test('Surface, Point and Buoyancy effectors move bodies',()=>{
 const belt={id:2,type:'object',x:0,y:100,w:400,h:10,collider2d:defaultCollider2d(),surfaceEffector2d:{enabled:true,speed:100,forceScale:1}};
 const b=body({x:50,y:80});run([b,belt],1);assert.ok(b.x>100,'carried by the conveyor: '+b.x);
 const magnet={id:3,type:'object',x:0,y:0,w:400,h:400,collider2d:{...defaultCollider2d(),isTrigger:true},pointEffector2d:{enabled:true,forceMagnitude:-2000,forceMode:'constant'}};
 const c=body({x:300,y:190,rb:{gravity:0}});run([c,magnet],.3);assert.ok(c.rigidbody2d.vx<0,'attracted toward centre');
 const water={id:4,type:'object',x:0,y:100,w:400,h:400,collider2d:{...defaultCollider2d(),isTrigger:true},buoyancyEffector2d:{enabled:true,surfaceLevel:0,density:2,linearDrag:1}};
 const d=body({x:100,y:150});run([d,water],2);assert.ok(d.y<150,'floats up: '+d.y);
});

test('Joints: Hinge keeps its length, Slider stays on its axis, Target pulls',()=>{
 resetPhysics2dUnity();
 const pendulum=body({x:90,y:0,hingeJoint2d:{enabled:true,connectedId:0,anchorX:-80,anchorY:0}});
 run([pendulum],1);const dx=pendulum.x+10-20,dy=pendulum.y+10-10;assert.ok(Math.abs(Math.hypot(dx,dy)-80)<1.5,'pendulum length '+Math.hypot(dx,dy));assert.ok(pendulum.y>5,'swings down');
 resetPhysics2dUnity();
 const lift=body({x:0,y:0,rb:{gravity:0,vx:50},sliderJoint2d:{enabled:true,connectedId:0,angle:90,useLimits:true,lowerTranslation:-30,upperTranslation:30,useMotor:true,motorSpeed:100}});
 run([lift],1);assert.ok(Math.abs(lift.x)<1e-6,'no sideways motion');assert.ok(Math.abs(lift.y-30)<1e-6,'motor up to the limit: '+lift.y);
 resetPhysics2dUnity();
 const drone=body({x:0,y:0,rb:{gravity:0},targetJoint2d:{enabled:true,targetX:300,targetY:100,frequency:3,dampingRatio:1,maxForce:1e6}});
 run([drone],3);assert.ok(Math.hypot(drone.x+10-300,drone.y+10-100)<5,'reaches its target');
});

test('Sorting Group keeps its sprites together; Sprite Mask clips by Mask Interaction',()=>{
 const group={id:1,sortingGroup:{enabled:true,sortingOrder:5}},arm={id:2,parentId:1,spriteRenderer2d:{sortingOrder:-10}},body2={id:3,parentId:1,spriteRenderer2d:{sortingOrder:2}};
 const tree={id:4,spriteRenderer2d:{sortingOrder:3}},cloud={id:5,spriteRenderer2d:{sortingOrder:9}};
 assert.deepEqual(sortRenderers2d([cloud,body2,tree,arm,group]).map(o=>o.id),[4,1,2,3,5]);
 const calls=[];const ctx={save(){calls.push('save')},restore(){},translate(){},rotate(){},beginPath(){calls.push('begin')},rect(){calls.push('rect')},ellipse(){calls.push('ellipse')},moveTo(){},clip(rule){calls.push('clip:'+(rule||''))}};
 const mask={id:6,x:0,y:0,w:50,h:50,spriteMask:{enabled:true,shape:'ellipse'}};
 assert.equal(applySpriteMask2d(ctx,{spriteRenderer2d:{maskInteraction:'none'}},[mask],{left:0,top:0,right:10,bottom:10}),false);
 applySpriteMask2d(ctx,{spriteRenderer2d:{maskInteraction:'visibleOutsideMask'}},[mask],{left:0,top:0,right:10,bottom:10});
 assert.ok(calls.includes('ellipse')&&calls.includes('clip:evenodd'));
});

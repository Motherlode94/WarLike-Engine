import test from 'node:test';
import assert from 'node:assert/strict';
import {localPose2d,setLocalPose2d,resetLocalTransform,snapshotPose2d,propagatePose2d,localInspectorPose} from '../js/core/local-transform-editor.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('child local reset aligns its center and rotation with its parent without resizing',()=>{const p={id:1,x:100,y:200,w:100,h:50,rotation:90},c={id:2,parentId:1,x:20,y:30,w:20,h:10,rotation:10};resetLocalTransform([p,c],c,'2d');assert.deepEqual([c.x,c.y,c.rotation,c.w,c.h],[140,220,90,20,10]);const l=localPose2d(c,p);near(l.x,0);near(l.y,0);near(l.rotation,0)});
test('parent rotation and translation propagate to nested descendants',()=>{const p={id:1,x:0,y:0,w:20,h:20},c={id:2,parentId:1,x:20,y:0,w:20,h:20},g={id:3,parentId:2,x:40,y:0,w:20,h:20};const before=snapshotPose2d(p);p.x=100;p.rotation=90;propagatePose2d([p,c,g],p,before);near(c.x,100);near(c.y,20);near(g.x,100);near(g.y,40);near(g.rotation,90)});
test('editing local position uses rotated parent axes',()=>{const p={id:1,x:0,y:0,w:20,h:20,rotation:90},c={id:2,parentId:1,x:0,y:0,w:20,h:20};setLocalPose2d([p,c],c,{x:40,y:0,rotation:0});near(c.x,0);near(c.y,40);near(c.rotation,90)});
test('3D local reset uses parent matrix rather than world origin',()=>{const p={id:1,x:128,y:64,elevation3d:2,rotation:45,w:64,h:64},c={id:2,parentId:1,x:320,y:192,elevation3d:3,w:64,h:64};resetLocalTransform([p,c],c,'3d');near(c.x,p.x);near(c.y,p.y);near(c.elevation3d,p.elevation3d);near(c.rotation,p.rotation);const l=localInspectorPose([p,c],c,'3d');near(l.x,0);near(l.rotation,0)});

test('parent uniform scale propagates size and distance to descendants',()=>{const p={id:1,x:0,y:0,w:20,h:20},c={id:2,parentId:1,x:20,y:0,w:10,h:10};const before=snapshotPose2d(p);p.w=40;p.h=40;propagatePose2d([p,c],p,before);near(c.w,20);near(c.h,20);near(c.x,40);near(c.y,0)});

import {inspectorLocalScale,resetTransformComplete} from '../js/core/local-transform-editor.js';
test('complete reset restores local unit scale relative to scaled parent',()=>{const p={id:1,x:0,y:0,w:128,h:128,scaleBase:{w:64,h:64}},c={id:2,parentId:1,x:10,y:20,w:32,h:32,scaleBase:{w:64,h:64}};resetTransformComplete([p,c],c,'2d');assert.deepEqual(inspectorLocalScale([p,c],c,'2d'),{w:1,h:1});near(c.x+c.w/2,p.x+p.w/2);near(c.y+c.h/2,p.y+p.h/2)});

import test from 'node:test';
import assert from 'node:assert/strict';
import {localPose2d,setLocalPose2d,resetLocalTransform,snapshotPose2d,propagatePose2d,localInspectorPose} from '../js/core/local-transform-editor.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('child local reset aligns its center and rotation with its parent without resizing',()=>{const p={id:1,x:100,y:200,w:100,h:50,rotation:90},c={id:2,parentId:1,x:20,y:30,w:20,h:10,rotation:10};resetLocalTransform([p,c],c,'2d');assert.deepEqual([c.x,c.y,c.rotation,c.w,c.h],[140,220,90,20,10]);const l=localPose2d(c,p);near(l.x,0);near(l.y,0);near(l.rotation,0)});
test('parent rotation and translation propagate to nested descendants',()=>{const p={id:1,x:0,y:0,w:20,h:20},c={id:2,parentId:1,x:20,y:0,w:20,h:20},g={id:3,parentId:2,x:40,y:0,w:20,h:20};const before=snapshotPose2d(p);p.x=100;p.rotation=90;propagatePose2d([p,c,g],p,before);near(c.x,100);near(c.y,20);near(g.x,100);near(g.y,40);near(g.rotation,90)});
test('editing local position uses rotated parent axes',()=>{const p={id:1,x:0,y:0,w:20,h:20,rotation:90,scaleBase:{w:20,h:20}},c={id:2,parentId:1,x:0,y:0,w:20,h:20};setLocalPose2d([p,c],c,{x:40,y:0,rotation:0});near(c.x,0);near(c.y,40);near(c.rotation,90)});
test('3D local reset uses parent matrix rather than world origin',()=>{const p={id:1,x:128,y:64,elevation3d:2,rotation:45,w:64,h:64},c={id:2,parentId:1,x:320,y:192,elevation3d:3,w:64,h:64};resetLocalTransform([p,c],c,'3d');near(c.x,p.x);near(c.y,p.y);near(c.elevation3d,p.elevation3d);near(c.rotation,p.rotation);const l=localInspectorPose([p,c],c,'3d');near(l.x,0);near(l.rotation,0)});

test('parent uniform scale propagates size and distance to descendants',()=>{const p={id:1,x:0,y:0,w:20,h:20},c={id:2,parentId:1,x:20,y:0,w:10,h:10};const before=snapshotPose2d(p);p.w=40;p.h=40;propagatePose2d([p,c],p,before);near(c.w,20);near(c.h,20);near(c.x,40);near(c.y,0)});

import {inspectorLocalScale,resetTransformComplete} from '../js/core/local-transform-editor.js';
test('complete reset restores local unit scale relative to scaled parent',()=>{const p={id:1,x:0,y:0,w:128,h:128,scaleBase:{w:64,h:64}},c={id:2,parentId:1,x:10,y:20,w:32,h:32,scaleBase:{w:64,h:64}};resetTransformComplete([p,c],c,'2d');assert.deepEqual(inspectorLocalScale([p,c],c,'2d'),{w:1,h:1});near(c.x+c.w/2,p.x+p.w/2);near(c.y+c.h/2,p.y+p.h/2)});

import {captureHierarchyPhysics2d,propagateHierarchyPhysics2d} from '../js/core/local-transform-editor.js';
test('physics parent translation moves passive child exactly once',()=>{const p={id:1,x:0,y:0,w:64,h:64},c={id:2,parentId:1,x:64,y:0,w:32,h:32},g={id:3,parentId:2,x:96,y:0,w:16,h:16};const all=[p,c,g],before=captureHierarchyPhysics2d(all);p.x+=24;propagateHierarchyPhysics2d(all,before);near(c.x,88);near(g.x,120)});
test('independent dynamic child remains world authoritative',()=>{const p={id:1,x:0,y:0,w:64,h:64},c={id:2,parentId:1,x:64,y:0,w:32,h:32,rigidbody2d:{enabled:true,bodyType:'dynamic'}};const all=[p,c],before=captureHierarchyPhysics2d(all);p.x+=24;c.y+=8;propagateHierarchyPhysics2d(all,before);near(c.x,64);near(c.y,8)});
test('nested uniform scaling retains local scale after persistence',()=>{const p={id:1,x:0,y:0,w:64,h:64,scaleBase:{w:64,h:64}},c={id:2,parentId:1,x:64,y:0,w:32,h:32,scaleBase:{w:32,h:32}},g={id:3,parentId:2,x:96,y:0,w:16,h:16,scaleBase:{w:16,h:16}};const all=[p,c,g],before=snapshotPose2d(p);p.w=128;p.h=128;propagatePose2d(all,p,before);const restored=JSON.parse(JSON.stringify(all));assert.deepEqual(inspectorLocalScale(restored,restored[1],'2d'),{w:1,h:1});assert.deepEqual(inspectorLocalScale(restored,restored[2],'2d'),{w:1,h:1})});

test('complete reset aligns custom child pivot with parent pivot at unit local scale',()=>{const p={id:1,x:10,y:20,w:128,h:128,rotation:90,scaleBase:{w:64,h:64},spriteRenderer2d:{pivotX:0,pivotY:1}},c={id:2,parentId:1,x:100,y:100,w:32,h:32,rotation:15,scaleBase:{w:64,h:64},spriteRenderer2d:{pivotX:.25,pivotY:.75}};resetTransformComplete([p,c],c,'2d');const local=localPose2d(c,p);near(local.x,0);near(local.y,0);near(local.rotation,0);assert.deepEqual(inspectorLocalScale([p,c],c,'2d'),{w:1,h:1});near(c.x+c.w*.25,p.x);near(c.y+c.h*.75,p.y+p.h)});

import {setHierarchySize3d} from '../js/core/local-transform-editor.js';
test('3D parent scale propagates to nested offsets without changing child mesh dimensions',()=>{const p={id:1,x:0,y:0,w:64,h:64,depth3d:64},c={id:2,parentId:1,x:64,y:0,w:64,h:64,depth3d:64},g={id:3,parentId:2,x:128,y:0,w:64,h:64,depth3d:64};setHierarchySize3d([p,c,g],p,{w:128});near(c.x,128);near(g.x,256);near(c.w,64);near(c.worldMatrix3d[0],2);near(g.worldMatrix3d[0],2);setHierarchySize3d([p,c,g],p,{w:64});near(c.x,64);near(g.x,128);near(g.worldMatrix3d[0],1)});

test('serialized affine hierarchy retains inherited scale after rehydration',()=>{const p={id:1,x:0,y:0,w:64,h:64,depth3d:64},c={id:2,parentId:1,x:64,y:0,w:64,h:64,depth3d:64,rotation:45};setHierarchySize3d([p,c],p,{w:128});const saved=JSON.parse(JSON.stringify([p,c]));const before=[...saved[1].worldMatrix3d];setHierarchySize3d(saved,saved[0],{w:128});for(let i=0;i<16;i++)near(saved[1].worldMatrix3d[i],before[i])});

import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
test('canonical roundtrip preserves authored affine dimensions across repeated loads',()=>{const p={id:1,x:0,y:0,w:64,h:64,depth3d:64},c={id:2,parentId:1,x:64,y:0,w:64,h:64,depth3d:64};setHierarchySize3d([p,c],p,{w:128});let scene=[p,c];for(let i=0;i<3;i++){scene=runtimeEntities(canonicalScene(scene));near(scene[1].w,64);near(scene[1].worldMatrix3d[0],2);near(scene[1].x,128)}});

test('scaled rotated parent converts child local position both ways',()=>{const p={id:1,x:0,y:0,w:128,h:192,rotation:90,scaleBase:{w:64,h:64}},c={id:2,parentId:1,x:0,y:0,w:32,h:32};setLocalPose2d([p,c],c,{x:10,y:20,rotation:15});near(c.x+c.w/2,4);near(c.y+c.h/2,116);const pose=localPose2d(c,p);near(pose.x,10);near(pose.y,20);near(pose.rotation,15)});


import {rootMeshInspectorPose3d,setLocalInspectorPose} from '../js/core/local-transform-editor.js';
import {sizeForScale} from '../js/core/transform-scale.js';
test('root Plane Transform displays its centre and scales without shifting the pivot',()=>{
 const o={id:1,type:'mesh3d',assetId:'primitive-platform',x:0,y:0,elevation3d:0,w:640,h:16,depth3d:640,scaleBase:{w:640,h:16,depth3d:640}};
 const all=[o],before=JSON.stringify(o),pose=localInspectorPose(all,o,'3d');
 near(pose.x,320);near(pose.y,320);near(pose.elevation3d,.25);assert.equal(JSON.stringify(o),before);
 setLocalInspectorPose(all,o,'3d',{...pose,x:0,y:0,elevation3d:0});
 for(const key of ['w','depth3d'])setHierarchySize3d(all,o,{[key]:sizeForScale(o,'3d',key,10)},{keepRootPivot:true});
 near(o.w,6400);near(o.depth3d,6400);near(o.x,-3200);near(o.y,-3200);
 const after=rootMeshInspectorPose3d(o);near(after.x,0);near(after.y,0);near(after.elevation3d,0);near(o.elevation3d,-.25);
 setHierarchySize3d(all,o,{h:32},{keepRootPivot:true});near(rootMeshInspectorPose3d(o).elevation3d,0);near(o.elevation3d,-.5);
 resetTransformComplete(all,o,'3d');near(o.w,640);near(o.depth3d,640);near(o.h,16);near(rootMeshInspectorPose3d(o).x,0);near(rootMeshInspectorPose3d(o).y,0);near(rootMeshInspectorPose3d(o).elevation3d,0);
});
test('root mesh scale keeps nonzero visual pivot and leaves saved dimensions readable',()=>{
 const o={id:1,type:'mesh3d',assetId:'primitive-cube',x:128,y:-96,elevation3d:3,w:64,h:64,depth3d:64};
 const old=rootMeshInspectorPose3d(o);setHierarchySize3d([o],o,{w:128,h:192,depth3d:32},{keepRootPivot:true});
 const now=rootMeshInspectorPose3d(o);for(const k of ['x','y','elevation3d'])near(now[k],old[k]);
 assert.deepEqual(rootMeshInspectorPose3d(JSON.parse(JSON.stringify(o))),now);
});


test('Plane top and upright model base agree at Y=0 regardless of scale',()=>{
 const floor={id:1,type:'mesh3d',assetId:'primitive-platform',x:-320,y:-320,w:640,h:16,depth3d:640,elevation3d:-.25};
 const unit={id:2,type:'mesh3d',model3dId:'test-glb',x:-32,y:-32,w:64,h:128,depth3d:64,elevation3d:0};
 const all=[floor,unit];near(rootMeshInspectorPose3d(floor).elevation3d,0);near(rootMeshInspectorPose3d(unit).elevation3d,0);
 setHierarchySize3d(all,unit,{w:128,h:256,depth3d:128},{keepRootPivot:true});near(unit.elevation3d,0);near(rootMeshInspectorPose3d(unit).elevation3d,0);
 setHierarchySize3d(all,floor,{h:64},{keepRootPivot:true});near(floor.elevation3d,-1);near(floor.elevation3d+floor.h/64,unit.elevation3d);
 const old=JSON.stringify(all);for(const o of all)rootMeshInspectorPose3d(o);assert.equal(JSON.stringify(all),old,'reading an existing project does not move its objects');
});

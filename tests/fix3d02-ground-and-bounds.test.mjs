import test from 'node:test';
import assert from 'node:assert/strict';
import {objectBounds3d,view3d} from '../js/core/viewport-3d-shared.js';
import {createPicking3d,placeNewAssetOnSupport3d} from '../js/core/viewport-3d-picking.js';
import {glbVisualScale3d} from '../js/core/glb-visual-transform-3d.js';
import {boneSocketPoint3d} from '../js/core/scene-graph-v2.js';
import {state} from '../js/core/state.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {setMeshColliderSource,meshColliderTriangles3d} from '../js/core/unity-physics-3d.js';
import {colliderPosition3d} from '../js/core/collider-3d.js';

test('authored GLB thickness survives visual bounds; primitives keep historical bounds',()=>{
 const o={id:1,type:'mesh3d',model3dId:'fixture',x:0,y:0,w:25,h:20,depth3d:4,elevation3d:2};
 const b=objectBounds3d(o);
 assert.deepEqual([b.w,b.h,b.d],[25/64,20/64,4/64]);
 assert.deepEqual([b.x,b.y,b.z],[25/128,2+20/128,4/128]);
 const size=[1,.8,.16];assert.deepEqual(glbVisualScale3d(b,size).map((v,i)=>v*size[i]),[25/64,20/64,4/64]);
 assert.equal(objectBounds3d({...o,depth3d:0}).d,0);
 const primitive=objectBounds3d({...o,model3dId:undefined});assert.equal(primitive.d,.25);
});
test('default insertion uses support in world metres and leaves explicit/no-support poses alone',()=>{
 const o={id:1,type:'mesh3d',model3dId:'fixture',x:0,y:0,w:64,h:128,depth3d:32,elevation3d:0};
 assert.equal(placeNewAssetOnSupport3d(o,(x,z)=>{assert.deepEqual([x,z],[.5,.25]);return {point:[x,-2,z],normal:[0,1,0]}}),true);
 assert.equal(o.elevation3d,-2);
 assert.equal(placeNewAssetOnSupport3d(o,()=>{throw Error('explicit pose queried')}),false);
 const empty={...o,elevation3d:0};assert.equal(placeNewAssetOnSupport3d(empty,()=>null),false);assert.equal(empty.elevation3d,0);
 assert.equal(placeNewAssetOnSupport3d({...empty,parentId:2},()=>{throw Error('parent queried')}),false);
});
test('vertical insertion ray finds real slab top at arbitrary height, ignores hidden and inactive surfaces',()=>{
 const old=state.entities,oldSupport=view3d.supportAt3d,oldGeometry=view3d.placementGeometryFor,oldSurface=view3d.surfaceAt,oldGround=view3d.groundAt,oldPick=view3d.pickAt;
 try{
  createPicking3d({canvas:{},host:{},buttons:{},realGlbBuffers:new Map(),animatedHitVertices:new Map()});
  const slab=prefab3d('primitive-platform',2,-64,-64);
  Object.assign(slab,{w:128,h:16,depth3d:128,elevation3d:0});
  state.entities=[slab];
  assert.ok(Math.abs(view3d.supportAt3d(0,0).point[1]-.25)<1e-8);
  slab.elevation3d=-3;assert.ok(Math.abs(view3d.supportAt3d(0,0).point[1]+2.75)<1e-8);
  assert.equal(view3d.supportAt3d(20,20),null);
  state.entities.push({...slab,id:3,elevation3d:10,editorHidden:true},{...slab,id:4,elevation3d:12,enabled:false});
  assert.ok(Math.abs(view3d.supportAt3d(0,0).point[1]+2.75)<1e-8);
 }finally{state.entities=old;Object.assign(view3d,{supportAt3d:oldSupport,placementGeometryFor:oldGeometry,surfaceAt:oldSurface,groundAt:oldGround,pickAt:oldPick});}
});
test('bone sockets use the exact nonuniform GLB scale and render centre',()=>{
 const bone=[1,0,0,0,0,1,0,0,0,0,1,0,.25,.25,.25,1];
 const geometry={normalizationScale:1,normalizationCenter:[0,0,0],normalizedSize:[1,1,1]};
 const box={x:0,y:2,z:0,w:2,h:4,d:8},q={x:0,y:0,z:0,w:1};
 assert.deepEqual(boneSocketPoint3d({},bone,geometry,box,q),[.5,3,2]);
});

test('flat and thin mesh collider fits match exact visual dimensions, without adding thickness',()=>{
 for(const size of [[1,0,1],[1,.8,.16]]){
  const o={id:1,type:'mesh3d',model3dId:'fix3d02-mesh-'+size.join('-'),x:128,y:-64,w:9,h:.2,depth3d:11,elevation3d:2,rotation:81,rotationX3d:37,rotationZ3d:-29};
  const vertex=new Float32Array([size[0]/2,size[1]/2,size[2]/2,-size[0]/2,0,0,0,0,-size[2]/2]);
  setMeshColliderSource(o.model3dId,vertex,size);
  const mesh=meshColliderTriangles3d(o),bounds=objectBounds3d(o),scale=glbVisualScale3d(bounds,size),center=colliderPosition3d(o);
  assert.deepEqual([bounds.x,bounds.y,bounds.z],[center.x,center.y,center.z]);
  for(let i=0;i<vertex.length;i++)assert.ok(Math.abs(mesh.vertices[i]-vertex[i]*scale[i%3])<1e-7);
  if(mesh.offset)assert.ok(Math.hypot(mesh.offset.x,mesh.offset.y,mesh.offset.z)<1e-10);
 }
});

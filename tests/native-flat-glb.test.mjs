import test from 'node:test';
import assert from 'node:assert/strict';
import {flatGlbFixture} from './flat-glb-fixtures.mjs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {glbVisualScale3d,glbVisualPlacement3d,glbUniformScale3d} from '../js/core/glb-visual-transform-3d.js';
import {placementSupport3d} from '../js/core/scene-graph-v2.js';
import {raycastTriangles3d} from '../js/core/viewport-3d-picking.js';
import {objectBounds3d} from '../js/core/viewport-3d-shared.js';
import {rotationQuaternion3d,colliderPosition3d} from '../js/core/collider-3d.js';
import {setMeshColliderSource,meshColliderTriangles3d} from '../js/core/unity-physics-3d.js';
import {calibrateModelScene3d} from '../js/core/model-calibration-3d.js';
import {modelToWorld,worldToModel} from '../js/core/skeletal-animation.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
const rotate=(v,q)=>{const t=[2*(q.y*v[2]-q.z*v[1]),2*(q.z*v[0]-q.x*v[2]),2*(q.x*v[1]-q.y*v[0])];return [v[0]+q.w*t[0]+q.y*t[2]-q.z*t[1],v[1]+q.w*t[1]+q.z*t[0]-q.x*t[2],v[2]+q.w*t[2]+q.x*t[1]-q.y*t[0]]};
const near=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-5,JSON.stringify({a,b})));

test('all three flat axes retain exact zero bounds, useful triangles, UVs and PBR maps',()=>{
 for(const axis of [0,1,2]){
  const g=parseGlb(flatGlbFixture({axis}));assert.equal(g.normalizedSize[axis],0);assert.equal(g.sourceSize[axis],0);assert.equal(g.triangleCount,2);
  assert.deepEqual(g.materialWarnings,[]);const p=g.parts[0];assert(p.texture);assert.deepEqual(Object.keys(p.materialMaps).sort(),['emissive','metallicRoughness','normal','occlusion']);
  for(let i=axis;i<p.vertices.length;i+=6)assert.equal(p.vertices[i],0);
  assert(p.vertices.every(Number.isFinite));assert(p.texcoords.every(Number.isFinite));
 }
});

test('fitting excludes null axes and rejects invalid dimensions without dividing by zero',()=>{
 const box={x:1,y:2,z:3,w:4,h:0,d:6};assert.deepEqual(glbVisualScale3d(box,[1,0,2]),[4,3,3]);assert.equal(glbUniformScale3d(box,[1,0,2]),3);
 assert.deepEqual(glbVisualScale3d({...box,h:3},[1,2,3]),[4,1.5,2]);
 for(const size of [[0,0,0],[-1,1,0],[NaN,1,1],[Infinity,0,1]])assert.throws(()=>glbVisualScale3d(box,size));
 assert.throws(()=>glbVisualScale3d({...box,w:-1},[1,0,1]));assert.throws(()=>glbVisualPlacement3d({...box,x:NaN},0,[1,0,1]));
});

test('render placement, exact triangle picking and mesh colliders agree after XYZ rotations and nonuniform resizing',()=>{
 for(const axis of [0,1,2])for(const angles of [[0,0,0],[37,81,-29],[-80,125,48]]){
  const g=parseGlb(flatGlbFixture({axis})),o={id:1,type:'mesh3d',model3dId:'flat-check-'+axis,x:128,y:-64,w:9,h:.2,depth3d:11,elevation3d:2,rotationX3d:angles[0],rotation:angles[1],rotationZ3d:angles[2]};
  const q=rotationQuaternion3d(o),box=objectBounds3d(o),p=glbVisualPlacement3d(box,o.elevation3d,g.normalizedSize),world=v=>rotate(v.map((n,i)=>n*p.scale[i]),q).map((n,i)=>n+p.position[i]);
  const normal=rotate([0,1,2].map(a=>a===axis?1:0),q),origin=p.position.map((v,i)=>v+normal[i]*3),direction=normal.map(v=>-v);
  const hit=raycastTriangles3d(origin,direction,g.parts[0].vertices,world);assert(hit);near(hit.point,p.position);
  setMeshColliderSource(o.model3dId,new Float32Array(Array.from({length:6},(_,i)=>Array.from(g.parts[0].vertices.slice(i*6,i*6+3))).flat()),g.normalizedSize);
  const collider=meshColliderTriangles3d(o),center=colliderPosition3d(o);
  for(let i=0;i<collider.vertices.length;i+=3){const point=rotate(Array.from(collider.vertices.slice(i,i+3)).map((v,k)=>v+([collider.offset?.x||0,collider.offset?.y||0,collider.offset?.z||0][k])),q).map((n,k)=>n+([center.x,center.y,center.z][k]));near(point,world(Array.from(g.parts[0].vertices.slice(i*2,i*2+3))))}
  assert(collider.vertices.every(Number.isFinite));const support=placementSupport3d(o,[0,1,0],{box,parts:g.parts,normalizedSize:g.normalizedSize});assert(Number.isFinite(support.minimum));
 }
});

test('calibration supports a planar model without adding geometry or silently enabling a box collider',()=>{
 const g=parseGlb(flatGlbFixture()),o={id:1,name:'Surface',type:'mesh3d',model3dId:'plane',meshShape:'glb',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,collision3d:false};
 const before=JSON.stringify(o),vertices=g.parts[0].vertices.slice(),result=calibrateModelScene3d([o],1,g,{axis:'longest',metres:4,enableCollider:false});
 assert.deepEqual(result.dimensionsMetres,[4,0,4]);assert.equal(result.entities[0].collision3d,false);assert.equal(JSON.stringify(o),before);assert.deepEqual(g.parts[0].vertices,vertices);
 assert.throws(()=>calibrateModelScene3d([o],1,g,{axis:'height',metres:4,enableCollider:false}),/plat/);
 assert.throws(()=>calibrateModelScene3d([o],1,g,{metres:4,enableCollider:true}),/Boîte automatique/);
});

test('flat vegetation motion and model/world conversions remain finite and invertible',()=>{
 const g=parseGlb(flatGlbFixture({animated:true})),owner={x:64,y:128,w:128,h:0,depth3d:128,elevation3d:1,rotation:42,rotationX3d:15,rotationZ3d:-12};
 const point=[.2,0,.4];near(worldToModel(owner,g,modelToWorld(owner,g,point)),point);
 const placement=glbVisualPlacement3d(objectBounds3d(owner),owner.elevation3d,g.normalizedSize),expected=rotate(point.map((v,i)=>v/g.normalizationScale*placement.scale[i]),rotationQuaternion3d(owner)).map((v,i)=>v+placement.position[i]);near(modelToWorld(owner,g,point),expected);
 const posed=deformGlbParts(g,sampleRigPose(g.rig,g.rig.animations.find(c=>c.name==='Sway'),.5));assert(posed.every(a=>a.every(Number.isFinite)));assert.notDeepEqual(posed[0],g.parts[0].vertices);
 assert(Math.max(...Array.from(posed[0]).map(Math.abs))<3);
});

test('point clouds, collinear triangles, repeated indices and collapsed/nonfinite GLBs are rejected',()=>{
 for(const invalid of ['point','line','indices','nan'])assert.throws(()=>parseGlb(flatGlbFixture({invalid})));
 assert.throws(()=>parseGlb(flatGlbFixture({node:{scale:[1e-300,1e-300,1e-300]}})),/triangle/);
 assert.throws(()=>parseGlb(flatGlbFixture({node:{scale:[0,1,0]}})),/triangle/);
 const g=parseGlb(flatGlbFixture({zeroNormals:true}));assert(g.parts[0].vertices.every(Number.isFinite));
});


test('Rapier static triangle colliders hit the rendered plane at exact distance for every flat axis and XYZ orientation',async()=>{
 const {loadRapier3d,createRapierScene,raycastRapierScene3d,disposeRapierScene}=await import('../js/core/rapier-physics-3d.js');
 const R=await loadRapier3d();assert(R);
 for(const axis of [0,1,2])for(const angles of [[0,0,0],[37,81,-29],[-80,125,48]]){
  const g=parseGlb(flatGlbFixture({axis})),o={id:1,name:'Flat static surface',type:'mesh3d',model3dId:'rapier-flat-'+axis,x:128,y:-64,w:9,h:.2,depth3d:11,elevation3d:2,rotationX3d:angles[0],rotation:angles[1],rotationZ3d:angles[2],collision3d:true,meshCollider:{enabled:true,convex:false}};
  setMeshColliderSource(o.model3dId,new Float32Array(Array.from({length:6},(_,i)=>Array.from(g.parts[0].vertices.slice(i*6,i*6+3))).flat()),g.normalizedSize);
  const p=glbVisualPlacement3d(objectBounds3d(o),o.elevation3d,g.normalizedSize),normal=rotate([0,1,2].map(a=>a===axis?1:0),rotationQuaternion3d(o));
  const scene=createRapierScene(R,[o]);try{
   assert.deepEqual(scene.errors,[]);assert.equal(scene.actors.size,1);
   for(const side of [-1,1]){
    const origin=p.position.map((v,i)=>v+normal[i]*3*side),direction=normal.map(v=>-v*side);
    const hit=raycastRapierScene3d(scene,origin,direction,[o],{target:()=>true});assert(hit);assert(Math.abs(hit.distance-3)<1e-5);
    near([hit.point.x/64,hit.point.z/64,hit.point.y/64],p.position);
   }
  }finally{disposeRapierScene(scene)}
 }
});


test('Rapier flat collider follows rotations during Play and immediate queries without rebuilding or adding thickness',async()=>{
 const {loadRapier3d,createRapierScene,synchronizeRapierScene,raycastRapierScene3d,disposeRapierScene}=await import('../js/core/rapier-physics-3d.js');
 const R=await loadRapier3d();
 for(const axis of [0,1,2])for(const synchronize of [false,true]){
  const g=parseGlb(flatGlbFixture({axis})),o={id:1,name:'Rotating flat surface',type:'mesh3d',model3dId:'rotating-flat-'+axis,x:128,y:-64,w:9,h:.2,depth3d:11,elevation3d:2,rotationX3d:0,rotation:0,rotationZ3d:90,collision3d:true,meshCollider:{enabled:true,convex:false}};
  setMeshColliderSource(o.model3dId,new Float32Array(Array.from({length:6},(_,i)=>Array.from(g.parts[0].vertices.slice(i*6,i*6+3))).flat()),g.normalizedSize);
  const scene=createRapierScene(R,[o]);try{assert.deepEqual(scene.errors,[]);const collider=scene.actors.get(1).collider;
   for(const angles of [[0,0,0],[37,81,-29],[-80,125,48],[0,0,90]]){
    [o.rotationX3d,o.rotation,o.rotationZ3d]=angles;if(synchronize)assert.equal(synchronizeRapierScene(scene,[o]),true);
    const p=glbVisualPlacement3d(objectBounds3d(o),o.elevation3d,g.normalizedSize),normal=rotate([0,1,2].map(a=>a===axis?1:0),rotationQuaternion3d(o));
    const hit=raycastRapierScene3d(scene,p.position.map((v,i)=>v+normal[i]*3),normal.map(v=>-v),[o],{target:()=>true});assert(hit);assert(Math.abs(hit.distance-3)<1e-5);near([hit.point.x/64,hit.point.z/64,hit.point.y/64],p.position);assert.equal(scene.actors.get(1).collider,collider);
   }
  }finally{disposeRapierScene(scene)}
 }
});


test('a zero-scale GLB node preserves the actual rotated surface normal for PBR lighting',()=>{
 const angle=.7,g=parseGlb(flatGlbFixture({axis:1,node:{scale:[1,0,1],rotation:[Math.sin(angle/2),0,0,Math.cos(angle/2)]}}));
 assert.equal(g.triangleCount,2);
 for(let i=3;i<g.parts[0].vertices.length;i+=6)near(Array.from(g.parts[0].vertices.slice(i,i+3)),[0,Math.cos(angle),Math.sin(angle)]);
});

test('OPT.02 unchanged immediate queries skip propagation, script moves still update the collider',async()=>{
 const {loadRapier3d,createRapierScene,raycastRapierScene3d,disposeRapierScene}=await import('../js/core/rapier-physics-3d.js');
 const R=await loadRapier3d();assert(R);
 const o={id:1,name:'Query box',type:'mesh3d',meshShape:'box',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,collision3d:true};
 const scene=createRapierScene(R,[o]);
 try{
  assert.deepEqual(scene.errors,[]);assert.equal(scene.actors.size,1);
  const original=scene.world.propagateModifiedBodyPositionsToColliders.bind(scene.world);
  let calls=0;
  scene.world.propagateModifiedBodyPositionsToColliders=()=>{calls++;return original()};
  const ray=x=>raycastRapierScene3d(scene,[x,4,.5],[0,-1,0],[o],{target:()=>true});
  assert.equal(ray(.5)?.entity,o);assert.equal(ray(.5)?.entity,o);assert.equal(calls,0);
  o.x+=192;
  assert.equal(ray(3.5)?.entity,o);assert.equal(calls,1);
  assert.equal(ray(.5),null);assert.equal(calls,1);
  o.rotation=35;
  assert.equal(ray(3.5)?.entity,o);assert.equal(calls,2);
  assert.equal(ray(3.5)?.entity,o);assert.equal(calls,2);
 }finally{disposeRapierScene(scene)}
});

test('OPT.03 nearest-hit raycasts preserve ordering, distance and exclusion with real Rapier colliders',async()=>{
 const {loadRapier3d,createRapierScene,raycastRapierScene3d,disposeRapierScene}=await import('../js/core/rapier-physics-3d.js');
 const R=await loadRapier3d();assert(R);
 const box=(id,x)=>({id,name:'Query box '+id,type:'mesh3d',meshShape:'box',x,y:0,w:64,h:64,depth3d:64,elevation3d:0,collision3d:true});
 const nearBox=box(1,128),farBox=box(2,512);
 const scene=createRapierScene(R,[nearBox,farBox]);
 try{
  assert.deepEqual(scene.errors,[]);assert.equal(scene.actors.size,2);
  const ray=(entities,options={})=>raycastRapierScene3d(scene,[0,.5,.5],[3,0,0],entities,{target:()=>true,...options});
  const first=ray([nearBox,farBox]),reverse=ray([farBox,nearBox]);
  assert.equal(first?.entity,nearBox);assert.equal(reverse?.entity,nearBox);
  assert.ok(Math.abs(first.distance-2)<1e-5);assert.equal(reverse.distance,first.distance);
  assert.ok(Math.abs(first.point.x-128)<1e-3);
  assert.equal(ray([nearBox,farBox],{exclude:nearBox})?.entity,farBox);
  assert.equal(ray([nearBox,farBox],{maxDistance:1}),null);
  assert.equal(ray([nearBox,farBox],{maxDistance:-1}),null);
  assert.equal(ray([nearBox,farBox],{maxDistance:NaN}),null);
 }finally{disposeRapierScene(scene)}
});

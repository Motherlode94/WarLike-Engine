import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {calibrateModelScene3d} from '../js/core/model-calibration-3d.js';
import {colliderGeometry3d} from '../js/core/collider-3d.js';
import {placementSupport3d,composeTransformMatrix} from '../js/core/scene-graph-v2.js';
import {defaultRigidbody3d} from '../js/core/physics-3d.js';
import {loadRapier3d,createRapierScene,stepRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
const models=warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack');
const geometry=asset=>{const b=readFileSync(new URL('../'+asset.url,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const lowest=(o,g)=>o.elevation3d+o.h/128+placementSupport3d(o,[0,1,0],g).minimum;

test('all 28 catalogue models (23 GLBs + 5 composite variants) calibrate to explicit dimensions with proportional geometry and automatic colliders',()=>{
 for(const asset of models){
  const g=geometry(asset),source=prefab3d(asset.id,71,120,240);source.legacyUnknown={keep:true};source.rotation=37;
  const before=structuredClone(source),result=calibrateModelScene3d([source],71,g,{metres:8,enableCollider:true}),o=result.entities[0];
  assert.deepEqual(source,before);near(Math.max(o.w,o.h,o.depth3d)/64,8);
  for(let i=0;i<3;i++)near(result.dimensionsMetres[i]/g.normalizedSize[i],8/Math.max(...g.normalizedSize));
  near(o.x+o.w/2,source.x+source.w/2);near(o.y+o.depth3d/2,source.y+source.depth3d/2);near(lowest(o,{}),lowest(source,g));
  assert.deepEqual(o.legacyUnknown,{keep:true});assert.equal(o.model3dId,asset.id);assert.deepEqual(o.animatorGraph,source.animatorGraph);
  const c=colliderGeometry3d(o);for(const [field,k] of [['w','w'],['h','h'],['d','depth3d']])near(c[field],o[k]/64);
  o.w*=2;o.h*=2;o.depth3d*=2;near(colliderGeometry3d(o).w,o.w/64);
  const saved=JSON.parse(JSON.stringify(result.entities));assert.deepEqual(saved,result.entities);
 }
});
test('height, width and depth references restore source proportions without guessing real-world dimensions',()=>{
 const asset=models.find(a=>a.tacticalFamily==='Ground'),g=geometry(asset),source=prefab3d(asset.id);source.h*=3;
 for(const [axis,index] of [['width',0],['height',1],['depth',2]]){const r=calibrateModelScene3d([source],source.id,g,{axis,metres:2.5,enableCollider:false});near(r.dimensionsMetres[index],2.5);assert.equal(r.entities[0].collider3d.enabled,false);assert.equal(r.entities[0].collision3d,false);near(lowest(r.entities[0],g),lowest(source,g))}
});
test('rotated collision boxes remain above the original support plane and repeat calibration does not drift',()=>{
 const asset=models.find(a=>a.tacticalFamily==='Ground'),g=geometry(asset),source=prefab3d(asset.id);Object.assign(source,{rotation:35,rotationX3d:17,rotationZ3d:-11,elevation3d:2});
 const first=calibrateModelScene3d([source],source.id,g,{metres:6}).entities[0];near(lowest(first,{}),lowest(source,g));
 const again=calibrateModelScene3d([first],first.id,g,{metres:6}).entities[0];for(const key of ['x','y','w','h','depth3d','elevation3d'])near(first[key],again[key]);
 // Already-calibrated active boxes use the same contact support on a repeat.
 const upright=prefab3d(asset.id),a=calibrateModelScene3d([upright],upright.id,g,{metres:6}).entities;
 const b=calibrateModelScene3d(a,upright.id,g,{metres:6}).entities;for(const key of ['x','y','w','h','depth3d','elevation3d'])near(a[0][key],b[0][key]);
});
test('hierarchy, stable IDs, scripts and unrelated saved objects survive a calibration',()=>{
 const asset=models.find(a=>a.tacticalFamily==='Ground'),g=geometry(asset),root=prefab3d(asset.id,1,0,0);
 const child={id:2,parentId:1,type:'object',name:'Socket',x:20,y:10,w:4,h:4,depth3d:4,elevation3d:1,custom:{value:8}},other={id:3,type:'object',name:'Unrelated',x:500,y:900,w:50,h:50,depth3d:50,warScripts:[{source:'Update() {}'}]};
 const source=[root,child,other],before=structuredClone(source),r=calibrateModelScene3d(source,1,g,{metres:4});
 assert.deepEqual(source,before);assert.deepEqual(r.entities.map(o=>o.id),[1,2,3]);assert.equal(r.entities[1].parentId,1);assert.deepEqual(r.entities[1].custom,child.custom);assert.deepEqual(r.entities[2],other);assert.notEqual(r.entities[1].x,child.x);
});
test('invalid targets, geometry, hierarchy and incompatible active colliders leave caller data untouched',()=>{
 const asset=models[0],g=geometry(asset),source=prefab3d(asset.id),before=structuredClone(source);
 for(const metres of [NaN,Infinity,-2,0,.001,10001])assert.throws(()=>calibrateModelScene3d([source],source.id,g,{metres}));
 assert.throws(()=>calibrateModelScene3d([source],source.id,{...g,normalizedSize:[1,NaN,1]},{metres:3}));
 assert.throws(()=>calibrateModelScene3d([{...source,characterController:{enabled:true}}],source.id,g,{metres:3}),/collider actif/);
 const affine={...source,worldMatrix3d:composeTransformMatrix([0,0,0],[0,0,0],[2,1,1]),matrixReference3d:composeTransformMatrix([0,0,0],[0,0,0],[1,1,1])};
 assert.throws(()=>calibrateModelScene3d([affine],source.id,g,{metres:3}),/affine/);
 assert.deepEqual(source,before);
});
test('Rapier uses the calibrated box: actual tank falls and rests on the floor at its visual base',async()=>{
 const asset=models.find(a=>a.id==='warlike-tactical-modern-battle-tank'),g=geometry(asset),source=prefab3d(asset.id,2);
 const entity=calibrateModelScene3d([source],2,g,{metres:8}).entities[0];entity.elevation3d=3;entity.rigidbody3d={...defaultRigidbody3d(),restitution:0,friction:.5};
 const floor={id:1,type:'mesh3d',x:-1280,y:-1280,w:2560,h:64,depth3d:2560,elevation3d:-1,collision3d:true,collider3d:{enabled:true,shape:'box',width:0,height:0,depth:0}};
 const R=await loadRapier3d(),scene=createRapierScene(R,[floor,entity]);
 try{for(let i=0;i<240;i++)stepRapierScene(scene,1/60);assert.ok(Math.abs(entity.elevation3d)<.05,'base '+entity.elevation3d);assert.equal(entity.model3dId,asset.id);near(colliderGeometry3d(entity).w,8)}finally{disposeRapierScene(scene)}
});

test('tiny calibrated models reject an active box below the physics minimum without changing the source',()=>{
 const asset=models.find(a=>a.id==='warlike-tactical-modern-battle-tank'),g=geometry(asset),source=prefab3d(asset.id),before=structuredClone(source);
 assert.throws(()=>calibrateModelScene3d([source],source.id,g,{metres:.01,enableCollider:true}),/0,015625/);
 assert.deepEqual(source,before);
 const disabled=calibrateModelScene3d([source],source.id,g,{metres:.01,enableCollider:false}).entities[0];assert.equal(disabled.collision3d,false);near(disabled.w/64,.01);
 const minimum=calibrateModelScene3d([source],source.id,g,{axis:'depth',metres:1/64,enableCollider:true}).entities[0];near(colliderGeometry3d(minimum).d,minimum.depth3d/64);near(lowest(minimum,{}),lowest(source,g));
});
test('resizing a legacy tiny automatic box preserves the actual clamped physical contact plane',()=>{
 const asset=models.find(a=>a.id==='warlike-tactical-modern-battle-tank'),g=geometry(asset),source=prefab3d(asset.id);Object.assign(source,{w:.64,h:.24,depth3d:.23,elevation3d:2,collision3d:true,rotationX3d:15});
 source.collider3d={enabled:true,shape:'box',width:0,height:0,depth:0,offsetX:0,offsetY:0,offsetZ:0};
 const before=source.elevation3d+source.h/128+placementSupport3d(source,[0,1,0],{box:colliderGeometry3d(source)}).minimum;
 const next=calibrateModelScene3d([source],source.id,g,{metres:4}).entities[0];near(lowest(next,{}),before);
});

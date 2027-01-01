import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain,applyTerrainBrush,terrainSurfaceMesh3d} from '../js/core/gaia-terrain-sculpt.js';
import {heightfieldAt3d,validTerrainHeightfield} from '../js/core/gaia-terrain-physics.js';
const sample=()=>({id:2,name:'Terrain',type:'mesh3d',x:-640,y:-640,w:1280,depth3d:1280,h:16,elevation3d:0,collision3d:true});
test('Gaia editable terrain stays in native collision schema and starts flat',()=>{
 const o=sample(),t=initializeEditableTerrain(o);
 assert.equal(t.resolution,33);
 assert(validTerrainHeightfield(t));
 assert.equal(heightfieldAt3d(t,0,0),0);
 assert.equal(initializeEditableTerrain(o),t);
});
test('raise, lower, smooth, flatten and layer painting retain serializable terrain data',()=>{
 const o=sample(),t=initializeEditableTerrain(o,{resolution:9,maxHeight:8});
 assert(applyTerrainBrush(o,{x:0,z:0,mode:'raise',radius:4,strength:2})>0);
 assert(heightfieldAt3d(t,0,0)>0);
 const raised=heightfieldAt3d(t,0,0);
 applyTerrainBrush(o,{x:0,z:0,mode:'lower',radius:3,strength:.4});
 assert(heightfieldAt3d(t,0,0)<raised);
 applyTerrainBrush(o,{x:0,z:0,mode:'smooth',radius:5,strength:.8});
 applyTerrainBrush(o,{x:0,z:0,mode:'flatten',radius:2,strength:1,targetHeight:3});
 assert.equal(heightfieldAt3d(t,0,0),3);
 assert(applyTerrainBrush(o,{x:0,z:0,mode:'paint',radius:3,layer:'rock'})>0);
 const restored=JSON.parse(JSON.stringify(o));
 assert(validTerrainHeightfield(restored.terrainHeightfield));
 assert.equal(heightfieldAt3d(restored.terrainHeightfield,0,0),3);
 assert(restored.terrainHeightfield.paint.includes('rock'));
});
test('terrain mesh emits finite vertex geometry and paint colors for shared PBR renderer',()=>{
 const o=sample(),t=initializeEditableTerrain(o,{resolution:5});
 applyTerrainBrush(o,{mode:'raise',x:0,z:0,strength:1,radius:7});
 applyTerrainBrush(o,{mode:'paint',x:0,z:0,layer:'sand',radius:7});
 const mesh=terrainSurfaceMesh3d(t);
 assert.equal(mesh.vertices.length,(5-1)*(5-1)*6*6);
 assert.equal(mesh.colors.length,(5-1)*(5-1)*6*4);
 assert(mesh.vertices.every(Number.isFinite));
 assert(mesh.colors.every(Number.isFinite));
});

import {loadRapier3d,createRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
test('sculpted Gaia terrain builds a real Rapier triangle mesh collider',async()=>{
 const rapier=await loadRapier3d();assert(rapier,'Native Rapier must load');
 const o=sample();initializeEditableTerrain(o,{resolution:9,maxHeight:8});
 applyTerrainBrush(o,{mode:'raise',x:0,z:0,radius:6,strength:3});
 const scene=createRapierScene(rapier,[o]);
 try{
  const actor=scene.actors.get(o.id);
  assert(actor?.collider,'Terrain must have a native collider');
  const ray=new rapier.Ray({x:0,y:12,z:0},{x:0,y:-1,z:0});
  const hit=actor.collider.castRay(ray,30,true);
  assert(hit!==null&&hit>=0&&hit<12,'Ray from above must intersect sculpted hill');
 }finally{disposeRapierScene(scene)}
});

test('terrain tiles preserve every authored triangle, normal and colour, including uneven edges',()=>{
 const t=initializeEditableTerrain(sample(),{resolution:51,maxHeight:12});
 t.heights[18*t.resolution+22]=.9;
 t.paint[4]='rock';
 const original=terrainSurfaceMesh3d(t),packed=terrainSurfaceMesh3d(t,null,true);
 const triangles=m=>{
  const rows=[];
  for(let i=0;i<m.vertices.length/6;i+=3)rows.push([...m.vertices.subarray(i*6,i*6+18),...m.colors.subarray(i*4,i*4+12)].join(','));
  return rows.sort();
 };
 assert.deepEqual(triangles(packed),triangles(original));
 let next=0;
 for(const tile of packed.tiles){
  assert.equal(tile.first,next);
  for(let i=tile.first;i<tile.first+tile.count;i++){
   const [x,y,z]=packed.vertices.subarray(i*6,i*6+3);
   assert.ok(Math.hypot(x-tile.x,y-tile.y,z-tile.z)<=tile.radius);
  }
  next+=tile.count;
 }
 assert.equal(next,original.vertices.length/6);
});

test('compact rendering preserves height samples, slopes, and painted terrain',()=>{
 const t=initializeEditableTerrain(sample(),{resolution:65,maxHeight:8});
 const flat=terrainSurfaceMesh3d(t,null,true,true);
 assert.equal(flat.vertices.length/18,16*16*2);
 t.heights[65*2+2]=.75;
 t.paint[65*2+6]='rock';
 const copy=structuredClone(t),result=terrainSurfaceMesh3d(t,null,true,true);
 assert.equal(result.tiles[0].count,4*4*6);
 assert.equal(result.tiles[1].count,4*4*6);
 assert.equal(result.tiles[2].count,6);
 assert.ok(result.vertices.some((v,i)=>i%6===1&&v===6));
 assert.deepEqual(t,copy);
 assert.equal(terrainSurfaceMesh3d(t).vertices.length/18,64*64*2);
});

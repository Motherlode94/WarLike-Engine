import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {terrainBiomePresets} from '../js/core/gaia-terrain-generator.js';
import {planGaiaTerrain} from '../js/core/gaia-nature-panel.js';
import {createRoadSpline,roadHeightAt,roadSplineEntity,roadSurfaceGeometry3d} from '../js/core/gaia-road-spline.js';
import {roadStreetscapeBuffers3d} from '../js/core/gaia-road-streetscape.js';
import {createRiver,carveRiverBed,riverProfile,riverEntity,softenRiverBanks} from '../js/core/gaia-water.js';
import {loadRapier3d,createRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
import {portableGaiaSceneEntity} from '../js/core/gaia-scene-portability.js';

function tile(height){
 const o={id:1,type:'terrain3d',x:-1280,y:-1280,w:2560,depth3d:2560,h:1280,enabled:true,collision3d:true,elevation3d:0};
 const t=initializeEditableTerrain(o,{resolution:41,maxHeight:20});
 for(let i=0;i<t.heights.length;i++)t.heights[i]=height(i%41-20,Math.floor(i/41)-20)/20;
 return o;
}
const line=[{x:0,z:-17},{x:0,z:17}];
const section=o=>o.terrainHeightfield.heights.slice(820,861).map(h=>20*h);

test('a high bank eases into the plateau without flattening the cliff or changing the water level',()=>{
 const o=tile(x=>x<0?15:5),river=createRiver(line,{width:6});
 const levels=()=>riverProfile(river,[o]).map(p=>p.surface),before=levels();
 assert(carveRiverBed(river,[o])>0);
 const h=section(o);
 assert.equal(h[10],15);assert.equal(h[30],5);
 assert(h[12]>12&&h[15]<6.1&&h[20]<4);
 for(let i=11;i<16;i++)assert(h[i-1]-h[i]<5);
 assert.deepEqual(levels(),before);assert.equal(carveRiverBed(river,[o]),0);
});

test('explicit repair recognises legacy slopes and leaves manual edits, paint and bed untouched',()=>{
 const o=tile(x=>x<0?15:5),t=o.terrainHeightfield,r=createRiver(line,{width:6});
 const i=820+12;
 t.heights[i]=Math.round((4.65+.15+5*Math.tan(28*Math.PI/180))/20*1e4)/1e4;
 t.heights[i+1]=.47;
 const before=structuredClone(t),rev=o.terrainRevision3d;
 assert.equal(softenRiverBanks(r,[o]),1);
 assert(t.heights[i]>.6);assert.equal(o.terrainRevision3d,rev+1);
 before.heights[i]=t.heights[i];assert.deepEqual(t,before);
 assert.equal(softenRiverBanks(r,[o]),0);
});

test('cross slope, shifted tile and intentional clearance are respected at road and pavement vertices',()=>{
 const o=tile(x=>10+.35*x);o.elevation3d=-3;
 const saved=structuredClone(o),r=createRoadSpline(line,{width:8,elevationOffset:.07});
 const mesh=roadSurfaceGeometry3d(r,[o]);
 for(const p of mesh.vertices)assert(Math.abs(p.y-(7+.35*p.x+.07))<1e-6);
 const {sidewalks}=roadStreetscapeBuffers3d(r,[o]);
 for(let i=0;i<sidewalks.positions.length;i+=3){
  const [x,y]=sidewalks.positions.subarray(i,i+2);
  assert(Math.abs(y-(7+.35*x+.07+.12))<1e-5);
 }
 const raised=roadSurfaceGeometry3d({...r,elevationOffset:2},[o]);
 for(const p of raised.vertices)assert(Math.abs(p.y-(9+.35*p.x))<1e-6);
 assert.deepEqual(o,saved);
});

test('interior ridge and triangle diagonal match the rendered terrain',()=>{
 const o=tile((x,z)=>x===0&&z===0?8:3);
 assert.equal(roadHeightAt([o],.5,.5),5.5);
 const mesh=roadSurfaceGeometry3d(createRoadSpline(line,{width:6}),[o]);
 assert(mesh.vertices.some(p=>Math.abs(p.x)<1e-7&&Math.abs(p.z)<1e-7&&p.y>8));
 assert(mesh.vertices.filter(p=>Math.abs(p.x)>2).every(p=>p.y<3.1));
});

test('Rapier wheel rays meet the road at both sides and centre of a cross slope',async()=>{
 const api=await loadRapier3d(),o=tile(x=>10+.35*x);o.elevation3d=2;
 const road=roadSplineEntity(2,createRoadSpline(line,{width:8}));
 const world=createRapierScene(api,[o,road]);
 try{
  assert.deepEqual(world.errors,[]);
  for(const x of [-3,0,3]){
   const ray=new api.Ray({x,y:25,z:.3},{x:0,y:-1,z:0});
   const hit=id=>world.actors.get(id).collider.castRay(ray,50,true);
   assert(Math.abs(hit(1)-hit(2)-.05)<1e-4);
  }
 }finally{disposeRapierScene(world)}
});

test('each procedural biome generates portable seeded terrain without touching the scene',()=>{
 const o=tile(()=>5),water=riverEntity(2,createRiver(line)),scene=[o,water],saved=structuredClone(scene);
 for(const biome of Object.keys(terrainBiomePresets)){
  const settings={biome,seed:77,size:40,cover:.7};
  const {draft,instances}=planGaiaTerrain(o,settings,scene);
  const same=planGaiaTerrain(o,settings,scene);
  assert.deepEqual(draft,same.draft);assert.deepEqual(instances,same.instances);
  assert.equal(draft.terrainNature3d.seed,77);assert.equal(draft.terrainScatter3d.seed,77);
  const restored=portableGaiaSceneEntity({...o,...JSON.parse(JSON.stringify(draft))},o.id);
  assert.deepEqual(restored.terrainHeightfield,draft.terrainHeightfield);
  assert.deepEqual(restored.terrainScatter3d,draft.terrainScatter3d);
 }
 assert.deepEqual(scene,saved);
 const plan=seed=>planGaiaTerrain(o,{seed,cover:0,size:40},scene);
 assert.notDeepEqual(plan(34).draft.terrainHeightfield.heights,plan(35).draft.terrainHeightfield.heights);
 assert.equal(plan(35).instances.total,0);
});

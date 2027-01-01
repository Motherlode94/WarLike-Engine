import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {planGaiaBuildings,settlementProfiles,cityFootprintCrossesRoad} from '../js/core/gaia-city-builder.js';
import {createRoadSpline,roadSplineEntity} from '../js/core/gaia-road-spline.js';
import {createLake,createRiver,lakeEntity,riverEntity} from '../js/core/gaia-water.js';
import {planGaiaTerrain} from '../js/core/gaia-nature-panel.js';
import {scatterInstances} from '../js/core/gaia-scatter.js';

function flat(){
 const tile={id:1,type:'terrain3d',x:-3200,y:-3200,w:6400,depth3d:6400,elevation3d:7,enabled:true};
 initializeEditableTerrain(tile,{resolution:65,maxHeight:100}).heights.fill(.1);
 return tile;
}
const center=b=>({x:(b.x+b.w/2)/64,z:(b.y+b.depth3d/2)/64,r:Math.hypot(b.w,b.depth3d)/128});
const settings={seed:31,profile:'city',limit:12,firstId:100};
const across=[{x:-49,z:0},{x:49,z:0}];

test('the four layouts work without roads and produce repeatable native objects, with no duplicate second batch',()=>{
 const t=flat(),before=structuredClone(t);
 for(const profile of Object.keys(settlementProfiles)){
  const opts={...settings,profile},batch=planGaiaBuildings(t,[t],opts);
  assert.equal(batch.length,12);
  assert.deepEqual(batch,planGaiaBuildings(t,[t],opts));
  assert.notDeepEqual(batch,planGaiaBuildings(t,[t],{...opts,seed:32}));
  assert.deepEqual(planGaiaBuildings(t,[t,...batch],{...opts,firstId:112}),[]);
  for(const [i,b] of batch.entries()){
   assert.equal(b.id,100+i);assert.equal(b.type,'mesh3d');assert.equal(b.collision3d,true);
   assert.equal(b.elevation3d,17);assert.equal(b.citySourceRoadId,undefined);
   assert.equal(b.assetId,'building-'+settlementProfiles[profile].assets[i%settlementProfiles[profile].assets.length]);
   const {x,z,r}=center(b);
   assert(Math.max(Math.abs(x),Math.abs(z))+r<=50);
   for(const other of batch.slice(0,i)){
    const c=center(other);assert(Math.hypot(x-c.x,z-c.z)>=r+c.r+1);
   }
  }
 }
 assert.deepEqual(t,before);
});

test('road parcels respect sidewalks, other roads, rivers, lakes and already occupied space',()=>{
 const t=flat(),road=roadSplineEntity(2,createRoadSpline(across));
 road.roadStreetscape3d={sidewalkWidth:5};
 const side=roadSplineEntity(3,createRoadSpline([{x:0,z:-49},{x:0,z:49}]));
 const river=riverEntity(4,createRiver([{x:25,z:-49},{x:25,z:49}],{width:7}));
 const lake=lakeEntity(5,createLake({x:-24,z:12,level:19,radius:12}));
 const scene=[t,road,side,river,lake],opts={...settings,limit:40};
 const built=planGaiaBuildings(t,scene,opts);
 assert(built.length>=5);
 const blocker={...built[0],id:99,rotation:45};scene.push(blocker);
 const before=structuredClone(scene),lots=planGaiaBuildings(t,scene,opts);
 assert(lots.length>0);
 for(const b of lots){
  assert([2,3].includes(b.citySourceRoadId));
  assert(!cityFootprintCrossesRoad(b,road.roadSpline,{shoulder:5}));
  assert(!cityFootprintCrossesRoad(b,side.roadSpline));
  const {x,z,r}=center(b),c=center(blocker);
  assert(Math.abs(x-25)>3.5+r);assert(Math.hypot(x+24,z-12)>12+r);
  assert(Math.hypot(x-c.x,z-c.z)>=r+c.r+1);
 }
 assert.deepEqual(scene,before);
});

test('no lots on steep terrain or submerged land and no unbounded requested counts',()=>{
 const t=flat(),h=t.terrainHeightfield;
 h.heights=h.heights.map((_,i)=>(i%65)/64);
 assert.deepEqual(planGaiaBuildings(t,[t],settings),[]);
 h.heights.fill(.1);
 const lake=lakeEntity(6,createLake({x:0,z:0,level:19,radius:100}));
 assert.deepEqual(planGaiaBuildings(t,[t,lake],settings),[]);
 for(const limit of [0,2.1,41,Infinity])assert.throws(()=>planGaiaBuildings(t,[t],{...settings,limit}));
 assert.throws(()=>planGaiaBuildings(t,[t],{...settings,profile:'unknown'}));
});

test('terrain preview is opt-in and excludes planned properties from scatter before a single scene edit',()=>{
 const t=flat(),scene=[t,roadSplineEntity(302,createRoadSpline(across))],saved=structuredClone(scene);
 const opts={seed:8,size:100,height:2,cover:1};
 const initial=planGaiaTerrain(t,opts,scene);
 assert.deepEqual(initial.buildings,[]);
 const {draft,buildings,instances}=planGaiaTerrain(t,{...opts,profile:'village',limit:4,firstId:2},scene);
 assert.deepEqual(buildings.map(b=>b.id),[303,304,305,306]);
 assert.deepEqual(draft,initial.draft);
 assert.deepEqual(instances,scatterInstances(draft,[draft,scene[1],...buildings]));
 assert.deepEqual(scene,saved);
});

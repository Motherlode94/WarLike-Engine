import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {heightfieldAt3d,validTerrainHeightfield} from '../js/core/gaia-terrain-physics.js';
import {generateTerrainRelief} from '../js/core/gaia-terrain-generator.js';
import {createRiver,editRiver,riverEntity,riverProfile,carveRiverBed,riverMesh,validRiver,createLake,lakeEntity,lakeFlood,lakeMesh,validLake,refreshWaterFootprint,waterGroundAt,WATER_STRIDE} from '../js/core/gaia-water.js';
import {fillTerrainScatter,scatterInstances,scatterObstacleSignature} from '../js/core/gaia-scatter.js';

const terrain=(size=20)=>({id:2,name:'Terrain',type:'mesh3d',x:-size*32,y:-size*32,w:size*64,depth3d:size*64,h:16,elevation3d:0,collision3d:true});
const valley=()=>{const o=terrain();generateTerrainRelief(o,{preset:'valley',size:160,height:30,seed:4});return o};
const line=[{x:-75,z:-10},{x:-20,z:5},{x:30,z:-5},{x:75,z:8}];

test('a river is saved data that survives save and reopen; invalid edits are refused',()=>{
 const river=createRiver(line,{width:8,depth:1.5,style:'tropical'});
 assert(validRiver(river));
 const e=riverEntity(7,river),reopened=JSON.parse(JSON.stringify(e));
 assert(validRiver(reopened.gaiaRiver3d));assert.deepEqual(reopened.gaiaRiver3d,river);
 assert.equal(e.collision3d,false,'water is not a solid body');
 assert.throws(()=>createRiver([{x:0,z:0}]),/deux points/);
 assert.throws(()=>createRiver([{x:0,z:0},{x:0,z:0}]),/deux points/);
 const wider=editRiver(river,{action:'settings',width:500,depth:2,style:'nope'});
 assert.equal(wider.width,80);assert.equal(wider.depth,2);assert.equal(wider.style,'tropical');
 assert.equal(editRiver(river,{action:'append',point:{x:90,z:0}}).points.length,5);
 assert.deepEqual(river.points.length,4,'edits never change the original');
});

test('the water surface never rises downstream and carving the bed again changes nothing',()=>{
 const o=valley(),river=createRiver(line,{width:8,depth:1.4});
 const before=riverProfile(river,[o]);
 for(let i=1;i<before.length;i++)assert(before[i].surface<=before[i-1].surface+1e-9,'downhill only');
 const carved=carveRiverBed(river,[o]);
 assert(carved>50,'the bed was dug');assert(validTerrainHeightfield(o.terrainHeightfield));
 const after=riverProfile(river,[o]);
 assert.deepEqual(after.map(p=>p.surface),before.map(p=>p.surface),'carving keeps the water level');
 assert.equal(carveRiverBed(river,[o]),0,'a second carve is a no-op');
 // The middle of the bed is about `depth` under the surface; sand is painted there.
 const mid=after[Math.floor(after.length/2)],ground=heightfieldAt3d(o.terrainHeightfield,mid.x,mid.z);
 assert(mid.surface-ground>1.1&&mid.surface-ground<1.6,'bed depth '+(mid.surface-ground));
 const t=o.terrainHeightfield,n=t.resolution,ix=Math.round(((mid.x-t.offsetX)/t.size+.5)*(n-1)),iz=Math.round(((mid.z-t.offsetZ)/t.size+.5)*(n-1));
 assert.equal(t.paint[iz*n+ix],'sand');
 // Far from the river nothing moved.
 const far=valley();assert.equal(heightfieldAt3d(o.terrainHeightfield,0,70),heightfieldAt3d(far.terrainHeightfield,0,70));
});

test('the ribbon mesh is finite, deeper in the middle, and a cliff becomes a waterfall',()=>{
 const o=valley(),river=createRiver(line,{width:8});carveRiverBed(river,[o]);
 const mesh=riverMesh(river,[o]);
 assert(mesh.count>500&&mesh.data.length===mesh.count*WATER_STRIDE);
 assert(mesh.data.every(Number.isFinite));
 let middle=0,edge=0;for(let i=0;i<mesh.count;i++){const across=Math.abs(mesh.data[i*WATER_STRIDE+6]),depth=mesh.data[i*WATER_STRIDE+8];if(across<1)middle=Math.max(middle,depth);else if(across>4.5)edge=Math.max(edge,depth)}
 assert(middle>1,'deep in the middle');
 const cliff=terrain();generateTerrainRelief(cliff,{preset:'cliffs',size:160,height:50,seed:4});
 const t=cliff.terrainHeightfield,n=t.resolution;let hi=0,lo=0;
 for(let i=0;i<n*n;i++){const x=i%n,z=Math.floor(i/n);if(x<n*.2||x>n*.8||z<n*.2||z>n*.8)continue;if(!hi||t.heights[i]>t.heights[hi])hi=i;if(!lo||t.heights[i]<t.heights[lo])lo=i}
 const P=i=>({x:t.offsetX-t.size/2+(i%n)*t.size/(n-1),z:t.offsetZ-t.size/2+Math.floor(i/n)*t.size/(n-1)});
 const fall=riverMesh(createRiver([P(hi),P(lo)],{width:6}),[cliff]);
 assert(fall.falls>0,'the drop over the cliff is a waterfall');
});

test('on ground already at the heightfield base the water stays visible above it',()=>{
 const o=terrain(60);initializeEditableTerrain(o);
 const profile=riverProfile(createRiver([{x:-20,z:0},{x:20,z:0}],{width:4,depth:1}),[o]);
 assert(profile.every(p=>p.surface>0));
 assert.throws(()=>riverProfile(createRiver([{x:500,z:0},{x:600,z:0}]),[o]),/terrain Gaia/);
});

test('a lake fills only the connected basin under its level, inside its reach',()=>{
 const o=valley(),t=o.terrainHeightfield,n=t.resolution;
 let lo=0;for(let i=0;i<n*n;i++)if(t.heights[i]<t.heights[lo])lo=i;
 const x=t.offsetX-t.size/2+(lo%n)*t.size/(n-1),z=t.offsetZ-t.size/2+Math.floor(lo/n)*t.size/(n-1),ground=waterGroundAt([o],x,z);
 const lake=createLake({x,z,level:ground+2,radius:40});assert(validLake(lake));
 const flood=lakeFlood(lake,o);assert(flood.count>10);
 for(let i=0;i<flood.wet.length;i++)if(flood.wet[i]){
  assert(t.heights[i]*t.height<lake.level);
  assert(Math.hypot(flood.x0+(i%n)*flood.spacing-x,flood.z0+Math.floor(i/n)*flood.spacing-z)<=40);
 }
 const mesh=lakeMesh(lake,[o]);assert(mesh.count>0&&mesh.data.every(Number.isFinite));assert.equal(mesh.flooded,flood.count);
 assert.equal(lakeMesh(createLake({x,z,level:ground-1}),[o]).flooded,0,'a level under the ground fills nothing');
 const e=refreshWaterFootprint(lakeEntity(9,lake),[o]);
 assert(e.w/64<=82&&e.depth3d/64<=82,'the footprint covers the water, not the whole reach');
 assert.equal(e.elevation3d,Math.round((lake.level-.5)*100)/100);
 assert.deepEqual(JSON.parse(JSON.stringify(e)).gaiaLake3d,lake);
});

test('vegetation does not grow in the river bed nor in the lake',()=>{
 const o=valley();fillTerrainScatter(o,{kind:'grass',density:9});fillTerrainScatter(o,{kind:'tree',density:9});
 const river=createRiver(line,{width:10});carveRiverBed(river,[o]);
 const t=o.terrainHeightfield,n=t.resolution;let lo=0;for(let i=0;i<n*n;i++)if(t.heights[i]<t.heights[lo])lo=i;
 const x=t.offsetX-t.size/2+(lo%n)*t.size/(n-1),z=t.offsetZ-t.size/2+Math.floor(lo/n)*t.size/(n-1);
 const lake=createLake({x,z,level:waterGroundAt([o],x,z)+3,radius:30});
 const entities=[o,riverEntity(5,river),lakeEntity(6,lake)];
 assert.notEqual(scatterObstacleSignature(entities),scatterObstacleSignature([o]));
 const profile=riverProfile(river,[o]),flood=lakeFlood(lake,o),wet=[];
 for(let i=0;i<flood.wet.length;i++)if(flood.wet[i])wet.push([flood.x0+(i%n)*flood.spacing,flood.z0+Math.floor(i/n)*flood.spacing]);
 for(const chunk of Object.values(scatterInstances(o,entities).kinds).flat())for(let i=0;i<chunk.count;i++){
  const px=chunk.data[i*14],pz=chunk.data[i*14+2];
  assert(profile.every(p=>Math.hypot(p.x-px,p.z-pz)>5-.8),'nothing in the river');
  assert(wet.every(([wx,wz])=>Math.hypot(wx-px,wz-pz)>.3),'nothing in the lake');
 }
});

import {waterPhase,waterTemperature,createWaterQuery,setActiveWaterQuery,DEFAULT_WATER_TEMPERATURE} from '../js/core/gaia-water.js';
import {moveBody3d,SWIM_SPEED} from '../js/core/collision-3d.js';
import {portableGaiaSceneEntity} from '../js/core/gaia-scene-portability.js';
const basin=()=>{const o=valley(),t=o.terrainHeightfield,n=t.resolution;let lo=0;for(let i=0;i<n*n;i++)if(t.heights[i]<t.heights[lo])lo=i;
 const x=t.offsetX-t.size/2+(lo%n)*t.size/(n-1),z=t.offsetZ-t.size/2+Math.floor(lo/n)*t.size/(n-1);return {o,x,z,ground:waterGroundAt([o],x,z)}};

test('water temperature: older data is 15 °C; ice at 0 °C, floes up to 4 °C, steam from 60 °C',()=>{
 const old={...createRiver(line)};delete old.temperature;
 assert(validRiver(old),'rivers saved before temperatures stay valid');assert.equal(waterTemperature(old),DEFAULT_WATER_TEMPERATURE);
 assert.deepEqual(waterPhase(15),{frozen:false,ice:0,steam:0});
 assert.equal(waterPhase(0).frozen,true);assert.equal(waterPhase(-10).ice,1);
 assert(waterPhase(2).ice>0&&!waterPhase(2).frozen);
 assert(waterPhase(80).steam>0&&waterPhase(100).steam===1);
 assert.equal(editRiver(createRiver(line),{action:'settings',temperature:-500}).temperature,-60);
 assert.equal(createLake({x:0,z:0,level:1,temperature:90}).temperature,90);
 assert(!validRiver({...createRiver(line),temperature:'cold'}));
});

test('the water query finds the surface over rivers and lakes, and nothing on dry land',()=>{
 const {o,x,z,ground}=basin(),lake=createLake({x,z,level:ground+2,radius:30});
 const river=createRiver(line,{width:8});carveRiverBed(river,[o]);
 const q=createWaterQuery([o,lakeEntity(5,lake),riverEntity(6,river)]);
 assert.equal(q.count,2);
 assert.equal(q.at(x,z).level,lake.level);
 const mid=riverProfile(river,[o])[20];assert(Math.abs(q.at(mid.x,mid.z).level-mid.surface)<.05);
 assert.equal(q.at(mid.x-mid.tangent.z*20,mid.z+mid.tangent.x*20),null);
});

test('a character in deep water swims: slower, floats with its head out, can jump out; frozen water is ice',()=>{
 const {o,x,z,ground}=basin(),lake=createLake({x,z,level:ground+3,radius:30}),water=lakeEntity(5,lake);
 const player={id:9,name:'Joueur',type:'player',x:x*64-16,y:z*64-16,w:32,h:115,depth3d:32,elevation3d:ground,collision3d:true};
 const entities=[o,water,player];
 setActiveWaterQuery(createWaterQuery(entities));
 try{
  const start=player.x,result=moveBody3d(player,64,0,-30,entities);
  assert(result.swimming,'swimming');assert(Math.abs(player.x-start-64*SWIM_SPEED)<1e-6,'slower in water');
  assert(player.elevation3d>ground,'pushed up instead of sinking');
  for(let i=0;i<60;i++)moveBody3d(player,0,0,-20,entities);
  const float=lake.level-115/64*.6;assert(Math.abs(player.elevation3d-float)<.3,'floats at the surface');
  assert(moveBody3d(player,0,0,-20,entities).grounded,'can jump from the surface');
  const jump=player.elevation3d;moveBody3d(player,0,0,40,entities);assert(player.elevation3d>jump);
  // Ice: no swimming.
  water.gaiaLake3d={...lake,temperature:-5};setActiveWaterQuery(createWaterQuery(entities));
  assert(!moveBody3d(player,10,0,-5,entities).swimming);assert.equal(player.swimming3d,false);
 }finally{setActiveWaterQuery(null)}
});

test('scene files keep rivers and lakes, including unreadable water data',()=>{
 const river=riverEntity(4,createRiver(line)),copy=portableGaiaSceneEntity(JSON.parse(JSON.stringify(river)),4);
 assert.deepEqual(copy.gaiaRiver3d,river.gaiaRiver3d);assert.equal(copy.type,'water');assert.equal(copy.collision3d,false);
 const strange={id:3,name:'Eau future',type:'water',gaiaRiver3d:{schema:'warlike.water.river.v9',spline:'?'}};
 const kept=portableGaiaSceneEntity(strange,3);
 assert.deepEqual(kept.gaiaRiver3d,strange.gaiaRiver3d);assert(kept.w>0&&kept.h>0);
});

import {loadRapier3d,createRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
test('a frozen lake is solid ice in Play (Rapier); liquid water has no collider',async()=>{
 const rapier=await loadRapier3d();assert(rapier);
 const {o,x,z,ground}=basin(),lake=createLake({x,z,level:ground+2,radius:30,temperature:-8}),water=lakeEntity(5,lake);
 const scene=createRapierScene(rapier,[o,water]);
 try{
  assert(scene.actors.get(water.id),'ice collider');
  scene.world.step?.();
  const hit=scene.world.castRayAndGetNormal(new rapier.Ray({x,y:lake.level+5,z},{x:0,y:-1,z:0}),20,true);
  assert(hit&&Math.abs((hit.toi??hit.timeOfImpact)-5)<.05,'the ray stops on the ice');
 }finally{disposeRapierScene(scene)}
 const liquid=createRapierScene(rapier,[o,lakeEntity(5,{...lake,temperature:12})]);
 try{assert(!liquid.actors.get(5))}finally{disposeRapierScene(liquid)}
});

import {waterContact,createWaterInteraction,MAX_RIPPLES,buoyancy3d} from '../js/core/gaia-water-interaction.js';
import {stepPhysics3d} from '../js/core/physics-3d.js';
const crate=(x,z,elevation,extra={})=>({id:30,name:'Caisse',type:'mesh3d',x:x*64-32,y:z*64-32,w:64,h:64,depth3d:64,elevation3d:elevation,collision3d:true,...extra});

test('objects make rings: a splash when they fall in, a wake when they move, nothing when ice',()=>{
 const {o,x,z,ground}=basin(),lake=lakeEntity(5,createLake({x,z,level:ground+3,radius:30}));
 const q=createWaterQuery([o,lake]),box=crate(x,z,ground+5);
 assert.equal(waterContact(box,q),null,'above the water');
 box.elevation3d=lake.gaiaLake3d.level-.5;assert(waterContact(box,q).submerged>.4);
 assert.equal(waterContact({...box,lightType:'point'},q),null,'lights do not touch water');
 const fx=createWaterInteraction(),splashes=[];
 box.elevation3d=ground+5;fx.update([box],q,0);
 box.elevation3d=lake.gaiaLake3d.level-.5;
 let ripples=fx.update([box],q,.1,{onSplash:(object,contact,strength)=>splashes.push(strength)});
 assert.equal(ripples.length,1);assert.equal(splashes.length,1);assert(splashes[0]>.45);
 for(let i=1;i<=20;i++){box.x+=64*.1;ripples=fx.update([box],q,.1+i*.05)}
 assert(ripples.length>=3,'wake behind a moving object');
 assert(ripples.length<=MAX_RIPPLES);
 assert.equal(fx.update([box],q,10).length,0,'rings fade out');
 const frozen=lakeEntity(5,{...lake.gaiaLake3d,temperature:-3});assert.equal(waterContact(box,createWaterQuery([o,frozen])),null);
 // An object already in the water when the scene loads does not splash.
 const quiet=createWaterInteraction(),none=[];quiet.update([crate(x,z,lake.gaiaLake3d.level-.5)],q,0,{onSplash:()=>none.push(1)});assert.equal(none.length,0);
 assert.deepEqual(buoyancy3d(0,15),{lift:0,horizontalDrag:0,verticalDrag:0});
});

test('a Rigidbody floats on a lake, sinks with buoyancy 0, and stands on ice',()=>{
 const {o,x,z,ground}=basin(),level=ground+4,lake=lakeEntity(5,createLake({x,z,level,radius:30}));
 const floating=crate(x,z,level+1,{rigidbody3d:{enabled:true,kinematic:false,mass:1,gravity:15,vx:0,vy:0,vz:0}});
 const stone=crate(x+.01,z,level+1,{id:31,collision3d:false,rigidbody3d:{enabled:true,kinematic:false,mass:1,gravity:15,buoyancy:0,vx:0,vy:0,vz:0}});
 const entities=[o,lake,floating,stone];
 setActiveWaterQuery(createWaterQuery(entities));
 try{
  for(let i=0;i<300;i++)stepPhysics3d(entities,1/60);
  const submerged=level-floating.elevation3d;
  assert(submerged>.4&&submerged<.8,'floats about 60 % under: '+submerged.toFixed(2));
  assert(Math.abs(floating.rigidbody3d.vy)<.2,'settled');
  assert(stone.elevation3d<level-1.5,'a stone sinks');
 }finally{setActiveWaterQuery(null)}
});

test('in Rapier too, a dynamic body floats on the water',async()=>{
 const rapier=await loadRapier3d();
 const {o,x,z,ground}=basin(),level=ground+4,lake=lakeEntity(5,createLake({x,z,level,radius:30}));
 const box=crate(x,z,level+1.5,{rigidbody3d:{enabled:true,kinematic:false,mass:1,gravity:15,vx:0,vy:0,vz:0}});
 const entities=[o,lake,box],scene=createRapierScene(rapier,entities);
 setActiveWaterQuery(createWaterQuery(entities));
 try{
  const {stepRapierScene}=await import('../js/core/rapier-physics-3d.js');
  for(let i=0;i<360;i++)stepRapierScene(scene,1/60);
  const y=scene.actors.get(box.id).body.translation().y;
  assert(y>level-1&&y<level+.5,'floating at '+y.toFixed(2)+' for a level of '+level.toFixed(2));
 }finally{setActiveWaterQuery(null);disposeRapierScene(scene)}
});

import {lakeFloods} from '../js/core/gaia-water.js';
test('a lake floods across the border of adjacent terrain tiles',()=>{
 const a={...terrain(20),id:2},b={...terrain(20),id:3,x:-640+1280};initializeEditableTerrain(a);initializeEditableTerrain(b);
 const lake=createLake({x:0,z:0,level:.5,radius:30});
 const [fa,fb]=lakeFloods(lake,[a,b]);
 assert(fa.count>0&&fb.count>0,'both tiles are under water');
 assert(fb.count>fb.wet.length*.9,'the flat second tile is flooded up to the reach');
 assert(fa.touchesEdge||fb.touchesEdge,'the water reaches the outer edge');
 const q=createWaterQuery([a,b,lakeEntity(5,lake)]);
 assert.equal(q.at(25,0).level,.5,'swimming and underwater work on the second tile');
 assert(lakeMesh(lake,[a,b]).flooded===fa.count+fb.count);
 // A disabled tile is not flooded.
 assert.equal(lakeFloods(lake,[a,{...b,enabled:false}])[1],null);
});

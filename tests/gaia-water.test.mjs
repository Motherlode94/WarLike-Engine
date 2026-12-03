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

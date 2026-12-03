import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain,applyTerrainBrush,terrainSurfaceMesh3d,terrainLayers} from '../js/core/gaia-terrain-sculpt.js';
import {validTerrainHeightfield,heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {terrainReliefPresets,generateTerrainRelief,autoPaintTerrain,terrainSlopeAt,reliefSettings} from '../js/core/gaia-terrain-generator.js';
import {terrainNatureLook} from '../js/core/gaia-terrain-look.js';
import {scatterKindIds,paintTerrainScatter,fillTerrainScatter,scatterInstances,scatterColliders,scatterMesh,validTerrainScatter,ensureTerrainScatter,scatterObstacleSignature} from '../js/core/gaia-scatter.js';
import {createRoadSpline,roadSplineEntity} from '../js/core/gaia-road-spline.js';

const terrain=(size=20)=>({id:2,name:'Terrain',type:'mesh3d',x:-size*32,y:-size*32,w:size*64,depth3d:size*64,h:16,elevation3d:0,collision3d:true});
const count=instances=>Object.values(instances.kinds).flat().reduce((sum,chunk)=>sum+chunk.count,0);
const positions=instances=>Object.values(instances.kinds).flat().flatMap(chunk=>Array.from({length:chunk.count},(_,i)=>[chunk.data[i*14],chunk.data[i*14+2]]));

test('every relief preset writes a valid, deterministic Gaia heightfield that survives save and reopen',()=>{
 for(const preset of terrainReliefPresets){
  const a=terrain(),b=terrain();
  const result=generateTerrainRelief(a,{preset,size:120,height:30,seed:9});
  generateTerrainRelief(b,{preset,size:120,height:30,seed:9});
  const t=a.terrainHeightfield;
  assert(validTerrainHeightfield(t),preset);
  assert.equal(t.size,120);assert.equal(t.height,30);assert.equal(result.resolution,61);
  assert.deepEqual(t.heights,b.terrainHeightfield.heights,preset+' must be deterministic');
  assert(Math.max(...t.heights)===1,preset+' reaches the full height');
  assert(Math.abs(Math.min(...t.heights)*30-4)<.01,preset+' keeps 4 m under the lowest ground for river beds');
  assert(a.terrainRevision3d>0);
  const reopened=JSON.parse(JSON.stringify(a));
  assert(validTerrainHeightfield(reopened.terrainHeightfield));
  assert.equal(heightfieldAt3d(reopened.terrainHeightfield,10,-7),heightfieldAt3d(t,10,-7));
  assert.deepEqual(terrainNatureLook(reopened.terrainNature3d),a.terrainNature3d);
 }
 const other=terrain();generateTerrainRelief(other,{preset:'mountains',size:120,height:30,seed:10});
 const same=terrain();generateTerrainRelief(same,{preset:'mountains',size:120,height:30,seed:9});
 assert.notDeepEqual(other.terrainHeightfield.heights,same.terrainHeightfield.heights,'another seed gives another relief');
});

test('resizing keeps the terrain centred and invalid settings fall back to safe values',()=>{
 const o={...terrain(),x:640,y:1280};
 generateTerrainRelief(o,{preset:'hills',size:200,height:20});
 assert.equal(o.w,200*64);assert.equal(o.depth3d,200*64);
 assert.equal(o.x+o.w/2,640+640);assert.equal(o.y+o.depth3d/2,1280+640);
 assert.equal(o.terrainHeightfield.offsetX,(o.x/64)+100);
 const s=reliefSettings({preset:'volcano',height:9999,seed:-4,erosion:'x',terraces:99});
 assert.equal(s.preset,'mountains');assert.equal(s.height,320);assert.equal(s.seed,1);assert.equal(s.erosion,.4);assert.equal(s.terraces,16);
});

test('cliffs are stepped and taller than the meadow below them',()=>{
 const o=terrain();generateTerrainRelief(o,{preset:'cliffs',size:160,height:40,seed:4});
 const t=o.terrainHeightfield,n=t.resolution;let steep=0,flat=0;
 for(let z=1;z<n-1;z++)for(let x=1;x<n-1;x++){const s=terrainSlopeAt(t,x,z);if(s>40)steep++;if(s<8)flat++}
 assert(steep>n*2,'cliff walls exist');assert(flat>n*n*.25,'meadows and ledges exist');
});

test('automatic paint follows slope and altitude; snow only when asked',()=>{
 const o=terrain();generateTerrainRelief(o,{preset:'mountains',size:160,height:60,seed:2});
 assert(autoPaintTerrain(o)>0);
 const t=o.terrainHeightfield,n=t.resolution;
 for(let z=1;z<n-1;z+=3)for(let x=1;x<n-1;x+=3){
  const s=terrainSlopeAt(t,x,z),p=t.paint[z*n+x];
  if(s>50)assert.equal(p,'rock');
  if(s<10)assert.notEqual(p,'rock');
 }
 assert(!t.paint.includes('snow'),'no snow by default');
 autoPaintTerrain(o,{snowLine:.8});
 assert(t.paint.includes('snow'));
 assert(terrainLayers.includes('snow'));
 // The brush can paint every layer, including the new snow.
 assert(applyTerrainBrush(o,{mode:'paint',x:0,z:0,radius:6,layer:'sand'})>0);
});

test('older terrains keep exactly the historical mesh; the nature look only changes normals and colours',()=>{
 const o=terrain();initializeEditableTerrain(o,{resolution:9});
 applyTerrainBrush(o,{mode:'raise',x:0,z:0,radius:6,strength:2});
 applyTerrainBrush(o,{mode:'paint',x:3,z:3,radius:3,layer:'rock'});
 const before=terrainSurfaceMesh3d(o.terrainHeightfield),again=terrainSurfaceMesh3d(o.terrainHeightfield,null);
 assert.deepEqual(before.vertices,again.vertices);assert.deepEqual(before.colors,again.colors);
 assert.deepEqual(Array.from(before.colors.slice(0,4)).map(v=>Math.round(v*100)/100),[.38,.61,.3,1]);
 const look=terrainSurfaceMesh3d(o.terrainHeightfield,{seed:3});
 assert.equal(look.vertices.length,before.vertices.length);
 for(let i=0;i<before.vertices.length;i+=6)for(let k=0;k<3;k++)assert.equal(look.vertices[i+k],before.vertices[i+k],'positions unchanged');
 assert.notDeepEqual(look.colors,before.colors);
 assert(look.colors.every(Number.isFinite)&&look.vertices.every(Number.isFinite));
 assert.equal(terrainNatureLook({enabled:false}),null);
});

test('scatter: brush and fill save a small density grid, instances are deterministic and follow the relief',()=>{
 const o=terrain();generateTerrainRelief(o,{preset:'hills',size:100,height:8,seed:5});
 assert(paintTerrainScatter(o,{kind:'tree',x:0,z:0,radius:20,density:9})>0);
 assert(fillTerrainScatter(o,{kind:'grass',density:4})>0);
 assert(validTerrainScatter(o.terrainScatter3d));
 assert(JSON.stringify(o.terrainScatter3d).length<12000,'saved data stays small');
 const a=scatterInstances(o,[o]),b=scatterInstances(o,[o]);
 assert(count(a)>100);assert.deepEqual(positions(a),positions(b));
 const trees=a.kinds.tree.flatMap(c=>Array.from({length:c.count},(_,i)=>c.data.slice(i*14,i*14+14)));
 assert(trees.length>5);
 for(const d of trees){
  assert(Math.hypot(d[0],d[2])<=20+100/50+1,'trees stay under the brush');
  const ground=heightfieldAt3d(o.terrainHeightfield,d[0],d[2]);assert(Math.abs(d[1]-(ground-.15*d[4]))<1e-3,'planted on the ground');
 }
 // Sculpting moves them with the ground, without being saved again.
 applyTerrainBrush(o,{mode:'raise',x:0,z:0,radius:30,strength:4});
 const raised=scatterInstances(o,[o]).kinds.tree[0].data[1];
 assert(raised>a.kinds.tree[0].data[1]);
 // Erasing one corner does not move the instances elsewhere.
 const grassBefore=positions({kinds:{grass:a.kinds.grass}}).filter(([x,z])=>x<-20);
 paintTerrainScatter(o,{kind:'grass',x:40,z:40,radius:10,erase:true});
 const grassAfter=positions({kinds:{grass:scatterInstances(o,[o]).kinds.grass}});
 const kept=new Set(grassAfter.map(p=>p.join()));
 assert(grassBefore.every(p=>kept.has(p.join())));
 assert(grassAfter.every(([x,z])=>Math.hypot(x-40,z-40)>10-2.5));
 // Clearing a kind empties it.
 fillTerrainScatter(o,{kind:'tree',density:0});
 assert.equal(scatterInstances(o,[o]).kinds.tree,undefined);
});

test('scatter keeps roads and scene objects clear, respects the slope rules and the caps',()=>{
 const o=terrain();generateTerrainRelief(o,{preset:'hills',size:120,height:2,seed:1,erosion:0});
 fillTerrainScatter(o,{kind:'grass',density:9});fillTerrainScatter(o,{kind:'tree',density:9});
 const road=roadSplineEntity(20,createRoadSpline([{x:-50,z:0},{x:50,z:0}],{width:8}));
 const house={id:21,name:'Maison',type:'mesh3d',x:20*64,y:20*64,w:10*64,depth3d:10*64,h:6*64,collision3d:true};
 const all=[o,road,house],instances=scatterInstances(o,all);
 for(const [x,z] of positions(instances)){
  if(x>-48&&x<48)assert(Math.abs(z)>4.5,'nothing grows on the road');
  assert(!(x>20.5&&x<29.5&&z>20.5&&z<29.5),'nothing grows inside the house');
 }
 assert.notEqual(scatterObstacleSignature(all),scatterObstacleSignature([o]));
 assert(count(instances)<=40000+4000);
 const steep=terrain();generateTerrainRelief(steep,{preset:'cliffs',size:120,height:60,seed:4});autoPaintTerrain(steep);
 fillTerrainScatter(steep,{kind:'tree',density:9});
 const trees=scatterInstances(steep,[steep]).kinds.tree;
 for(const chunk of trees)for(let i=0;i<chunk.count;i++){
  const x=chunk.data[i*14],z=chunk.data[i*14+2],t=steep.terrainHeightfield,n=t.resolution;
  const ix=Math.round(((x-t.offsetX)/t.size+.5)*(n-1)),iz=Math.round(((z-t.offsetZ)/t.size+.5)*(n-1));
  assert.notEqual(t.paint[iz*n+ix],'rock','no broadleaf tree on bare rock');
 }
});

test('unreadable scatter data is kept untouched with an explicit error',()=>{
 const o=terrain();initializeEditableTerrain(o);
 o.terrainScatter3d={schema:'warlike.terrain.scatter.v9',layers:'future'};
 const saved=JSON.stringify(o.terrainScatter3d);
 assert.throws(()=>paintTerrainScatter(o,{kind:'grass',x:0,z:0}),/illisibles/);
 assert.equal(JSON.stringify(o.terrainScatter3d),saved);
 assert.deepEqual(scatterInstances(o,[o]).kinds,{});
 const fresh=terrain();initializeEditableTerrain(fresh);assert.equal(ensureTerrainScatter(fresh).layers.length,0);
});

test('procedural vegetation meshes are finite and colliders exist only for trunks and rocks',()=>{
 for(const kind of scatterKindIds){const m=scatterMesh(kind);assert(m.vertices.length>0&&m.vertices.length/6===m.colors.length/4,kind);assert(m.vertices.every(Number.isFinite),kind)}
 const o=terrain();generateTerrainRelief(o,{preset:'hills',size:80,height:4,seed:2});
 for(const kind of scatterKindIds)fillTerrainScatter(o,{kind,density:5});
 const colliders=scatterColliders(scatterInstances(o,[o]));
 assert(colliders.length>0);
 assert(colliders.every(c=>['tree','pine','rock'].includes(c.kind)&&c.radius>0&&c.height>0));
});

import {loadRapier3d,createRapierScene,disposeRapierScene} from '../js/core/rapier-physics-3d.js';
test('in Play, a scattered tree trunk is a real Rapier collider on the terrain body',async()=>{
 const rapier=await loadRapier3d();assert(rapier,'Native Rapier must load');
 const o=terrain(60);initializeEditableTerrain(o);
 paintTerrainScatter(o,{kind:'tree',x:0,z:0,radius:12,density:9});
 const colliders=scatterColliders(scatterInstances(o,[o]));
 assert(colliders.length>0);
 const tree=colliders[0],scene=createRapierScene(rapier,[o]);
 try{
  const actor=scene.actors.get(o.id);
  assert(actor.extraColliders.length===colliders.length,'one collider per trunk');
  scene.world.step?.();
  const ray=new rapier.Ray({x:tree.x-6,y:tree.y+1,z:tree.z},{x:1,y:0,z:0});
  const hit=scene.world.castRay(ray,12,true);
  assert(hit,'the trunk blocks a horizontal ray');
  assert(Math.abs((hit.toi??hit.timeOfImpact)-(6-tree.radius))<.25,'hit at the trunk surface');
 }finally{disposeRapierScene(scene)}
});

import {keepObjectsOnTerrain} from '../js/core/gaia-terrain-generator.js';
test('objects keep their height above the new relief; the sun and children are left alone',()=>{
 const o=terrain();initializeEditableTerrain(o);
 const camera={id:5,name:'Main Camera',x:640,y:640,w:32,depth3d:32,elevation3d:2},sun={id:6,lightType:'directional',x:0,y:0,elevation3d:10},child={id:7,parentId:5,x:640,y:640,elevation3d:1},far={id:8,x:640*40,y:0,elevation3d:3};
 const before=structuredClone(o.terrainHeightfield);
 generateTerrainRelief(o,{preset:'mountains',size:60,height:30,seed:3});
 assert.equal(keepObjectsOnTerrain(o,[o,camera,sun,child,far],before),1);
 const ground=heightfieldAt3d(o.terrainHeightfield,(640+16)/64,(640+16)/64);
 assert(Math.abs(camera.elevation3d-(ground+2))<1e-3,'camera stays 2 m above the ground');
 assert.equal(sun.elevation3d,10);assert.equal(child.elevation3d,1);assert.equal(far.elevation3d,3);
});

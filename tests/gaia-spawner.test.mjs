import test from 'node:test';
import assert from 'node:assert/strict';
import {get3dAsset} from '../js/assets/catalog-3d.js';
import {gaiaSpawnerSettings,defaultGaiaSpawner,spawnerItemFor,spawnerInstances,spawnerColliders,spawnerEntity,natureColliders,biomeSpawners,gaiaBiomes,gaiaBiomeIds,plantedColor,SPAWNER_STRIDE,SPAWNER_LIMIT} from '../js/core/gaia-spawner.js';
import {createGaiaWorld,gaiaWorldIds} from '../js/core/gaia-world-presets.js';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {heightfieldAt3d} from '../js/core/gaia-terrain-physics.js';
import {createRoadSpline,roadSplineEntity} from '../js/core/gaia-road-spline.js';
import {calculateAgentPath,defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';

const terrain=(size=100,shape=()=>0)=>{const o={id:1,name:'Terrain',type:'mesh3d',x:-size*32,y:-size*32,w:size*64,h:16,depth3d:size*64,elevation3d:0,collision3d:true,solid3d:true};const t=initializeEditableTerrain(o,{maxHeight:40});const n=t.resolution;for(let z=0;z<n;z++)for(let x=0;x<n;x++)t.heights[z*n+x]=shape(x/(n-1),z/(n-1));return o};
const oak=()=>spawnerItemFor(get3dAsset('warlike-kit2-oak-tree'));
const spawner=(rules={},more={})=>{const s=defaultGaiaSpawner(3);return spawnerEntity(2,'S',{...s,...more,items:more.items||[oak()],rules:{...s.rules,...rules}})};
const points=r=>r.chunks.flatMap(c=>Array.from({length:c.count},(_,i)=>[...c.data.subarray(i*SPAWNER_STRIDE,(i+1)*SPAWNER_STRIDE)]));

test('the same rules always plant the same trees, on the ground',()=>{
 const ground=terrain(100,(x,z)=>.1*Math.sin(x*6)*Math.cos(z*5)+.1),s=spawner(),a=points(spawnerInstances(s,[ground,s])),b=points(spawnerInstances(structuredClone(s),[ground,s]));
 assert.ok(a.length>60);assert.deepEqual(a,b);for(const p of a){const y=heightfieldAt3d(ground.terrainHeightfield,p[0],p[2]);assert.ok(Math.abs(p[1]-(y-.02*p[3]))<1e-3)}
 const c=points(spawnerInstances(spawner({}, {seed:4}),[ground]));assert.notDeepEqual(a.map(p=>p[0]),c.map(p=>p[0]));
});
test('spacing, slope, altitude and ground rules are respected',()=>{
 const flat=terrain(),near=points(spawnerInstances(spawner({density:20,spacing:4}),[flat]));
 for(let i=0;i<near.length;i++)for(let k=0;k<i;k++)assert.ok(Math.hypot(near[i][0]-near[k][0],near[i][2]-near[k][2])>=3.999);
 const hill=terrain(100,x=>x<.5?0:(x-.5)*2),low=points(spawnerInstances(spawner({slopeMax:15,density:5}),[hill]));assert.ok(low.length>20&&low.every(p=>p[0]<2),'nothing on the slope');
 const high=points(spawnerInstances(spawner({slopeMax:80,heightMin:20,density:5}),[hill]));assert.ok(high.length>5&&high.every(p=>p[0]>20),'only above 20 m');
 flat.terrainHeightfield.paint=flat.terrainHeightfield.paint.map((_,i)=>i%flat.terrainHeightfield.resolution<flat.terrainHeightfield.resolution/2?'grass':'rock');
 assert.ok(points(spawnerInstances(spawner({layers:['grass']}),[flat])).every(p=>p[0]<1.5),'only on grass');assert.equal(spawnerInstances(spawner({layers:[]}),[flat]).total,0);
});
test('roads and objects stay clear, and moving the area does not move what stays inside',()=>{
 const flat=terrain(),road=roadSplineEntity(5,createRoadSpline([{x:-50,z:0},{x:0,z:0},{x:50,z:0}],{width:6})),house={id:6,name:'House',type:'mesh3d',x:20*64,y:20*64,w:640,h:320,depth3d:640,elevation3d:0};
 const p=points(spawnerInstances(spawner({density:8,spacing:1,roadMargin:3}),[flat,road,house]));assert.ok(p.length>100);assert.ok(p.every(q=>Math.abs(q[2])>5),'6 m road and 3 m beside it');assert.ok(p.every(q=>Math.hypot(q[0]-25,q[2]-25)>7),'the house is clear');
 const circle=spawner({edge:0,spacing:0},{shape:'circle',radius:20}),moved=structuredClone(circle);moved.x+=5*64;const a=points(spawnerInstances(circle,[flat])),b=new Set(points(spawnerInstances(moved,[flat])).map(q=>q[0]+':'+q[2]));
 assert.ok(a.every(q=>Math.hypot(q[0],q[2])<=20));assert.ok(a.filter(q=>Math.hypot(q[0]-5,q[2])<=20).every(q=>b.has(q[0]+':'+q[2])));
});
test('trunks and rocks block the physics and the NavMesh; grass does not',()=>{
 const flat=terrain(),s=spawner({density:3}),list=spawnerColliders(spawnerInstances(s,[flat]));assert.ok(list.length>50&&list.every(c=>c.terrainId===1&&c.radius>.05&&c.height>2));
 const flowers=spawner({}, {items:[spawnerItemFor(get3dAsset('free-nature-kit-flower-purplea'))]});assert.equal(spawnerColliders(spawnerInstances(flowers,[flat])).length,0);
 const entities=[flat,s];assert.equal(natureColliders(entities).length,list.length);assert.equal(natureColliders(entities),natureColliders(entities),'computed once for all the orders');
 flat.terrainRevision3d++;assert.notEqual(natureColliders(entities),list);
 const agent={id:9,name:'A',type:'mesh3d',x:-40*64,y:0,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:{...defaultNavMeshAgent(),radius:.3}};assert.ok(calculateAgentPath([...entities,agent],agent,{x:40*64,y:0},'3d'),'a way through the forest');
});
test('saved data is bounded, another version is left alone, and the count is limited',()=>{
 assert.equal(gaiaSpawnerSettings({schema:'later'}),null);const s=gaiaSpawnerSettings({schema:'warlike.gaia.spawner.v1',seed:'x',rules:{density:1e9,slopeMin:50,slopeMax:10,layers:['lava','rock']},items:[null,{assetId:'a',height:-3},{assetId:5}]});
 assert.equal(s.rules.density,200);assert.equal(s.rules.slopeMax,50);assert.deepEqual(s.rules.layers,['rock']);assert.equal(s.items.length,1);assert.equal(s.items[0].height,.05);
 const r=spawnerInstances(spawner({density:200,spacing:0}),[terrain(200)]);assert.equal(r.total,SPAWNER_LIMIT);assert.equal(r.limited,true);
 assert.equal(spawnerInstances(spawner({}, {enabled:false}),[terrain()]).total,0);assert.equal(spawnerInstances(spawner(),[]).total,0);
});
test('every biome uses models that exist, and every world is complete and reproducible',()=>{
 for(const id of gaiaBiomeIds)for(const s of gaiaBiomes[id].spawners)for(const a of s.ids)assert.ok(get3dAsset(a),id+': '+a);
 assert.equal(biomeSpawners('pine',()=>null).length,0,'a Library without these models plants nothing');
 for(const id of gaiaWorldIds){const make=()=>createGaiaWorld(id,{size:160,seed:11,firstId:10,assetFor:get3dAsset}),w=make();assert.deepEqual(make(),w);assert.equal(new Set(w.entities.map(e=>e.id)).size,w.entities.length);assert.equal(w.nextId,10+w.entities.length);assert.ok(w.terrain.terrainHeightfield);
  const planted=w.entities.filter(e=>e.gaiaSpawner3d).reduce((n,e)=>n+spawnerInstances(e,w.entities).total,0);assert.ok(planted>150,id+': '+planted);assert.deepEqual(JSON.parse(JSON.stringify(w.entities)),w.entities,'plain saved data')}
});
test('the foliage colour changes leaves only',()=>{
 assert.notDeepEqual(plantedColor([.16,.79,.67,1],'#4f9440'),[.16,.79,.67,1]);assert.deepEqual(plantedColor([.89,.51,.34,1],'#4f9440'),[.89,.51,.34,1]);assert.deepEqual(plantedColor([.72,.89,.91,1],'#4f9440'),[.72,.89,.91,1]);assert.deepEqual(plantedColor([.16,.79,.67,1],''),[.16,.79,.67,1]);
});

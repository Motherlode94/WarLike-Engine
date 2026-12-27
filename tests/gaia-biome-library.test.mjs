import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeEditableTerrain} from '../js/core/gaia-terrain-sculpt.js';
import {addBiome,paintBiome,updateBiome} from '../js/core/gaia-biome-map.js';
import {defaultGaiaSpawner,spawnerEntity,spawnerItemFor} from '../js/core/gaia-spawner.js';
import {exportBiome,importBiome,readBiome,keepBiome,biomeLibrary,forgetBiome,BIOME_LIBRARY_KEY} from '../js/core/gaia-biome-library.js';
import {createEnvironment} from '../js/core/gaia-environment.js';
import {createRoadSpline,roadSplineEntity} from '../js/core/gaia-road-spline.js';
import {gaiaPlanting,natureColliders} from '../js/core/gaia-planting.js';
import {get3dAsset} from '../js/assets/catalog-3d.js';

const terrain=()=>{const o={id:1,name:'T',type:'mesh3d',x:-6400,y:-6400,w:12800,h:16,depth3d:12800,elevation3d:0,enabled:true,collision3d:true,solid3d:true},t=initializeEditableTerrain(o,{maxHeight:40});t.heights.fill(.25);t.paint=Array(t.heights.length).fill('grass');return o};
const authored=()=>{const ground=terrain(),biome=addBiome(ground,{name:'Bois noir',preset:'pine',color:'#112233'});updateBiome(ground,biome.id,{ground:{base:'soil',rockSlope:21}});
 const s=spawnerEntity(3,'Sapins noirs',{...defaultGaiaSpawner(5),biome:biome.id,items:[{...spawnerItemFor(get3dAsset('free-nature-kit-tree-pinetalla')),height:9},{...spawnerItemFor(get3dAsset('free-nature-kit-grass')),assetId:'my-own-model'}]});return {ground,biome,entities:[ground,s]}};
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),m}};

test('a biome travels to another project with its ground and its plants',()=>{
 const {ground,biome,entities}=authored(),doc=JSON.parse(JSON.stringify(exportBiome(ground,biome.id,entities)));assert.equal(doc.spawners[0].spawner.biome,undefined,'no trace of the first terrain');
 const other=terrain();addBiome(other,{name:'Déjà là'});const made=importBiome(other,JSON.stringify(doc),{nextId:50,assetFor:get3dAsset});
 assert.equal(made.biome.id,'biome-2');assert.equal(made.biome.color,'#112233');assert.equal(made.biome.ground.base,'soil');assert.equal(made.biome.ground.rockSlope,21);
 assert.deepEqual(made.entities.map(o=>o.id),[50,51]);assert.equal(made.nextId,52);assert.equal(made.entities[1].parentId,50);assert.equal(made.entities[1].gaiaSpawner3d.biome,'biome-2');assert.equal(made.entities[1].gaiaSpawner3d.items[0].height,9);
 assert.deepEqual(made.missing,['my-own-model'],'named, and kept');assert.equal(made.entities[1].gaiaSpawner3d.items.length,2);
 assert.deepEqual(exportBiome(other,'biome-2',made.entities),doc,'and leaves again identical');
});
test('the library keeps, replaces and forgets; what it cannot read is never erased',()=>{
 const {ground,biome,entities}=authored(),doc=exportBiome(ground,biome.id,entities),s=memory();assert.equal(keepBiome(doc,s),'added');assert.equal(keepBiome({...doc,color:'#445566'},s),'replaced');assert.equal(biomeLibrary(s).length,1);assert.equal(biomeLibrary(s)[0].doc.color,'#445566');
 const later=JSON.parse(s.m.get(BIOME_LIBRARY_KEY));later.push({key:'futur',doc:{schema:'warlike.gaia.biome.v9'}});s.m.set(BIOME_LIBRARY_KEY,JSON.stringify(later));assert.equal(biomeLibrary(s).length,1);keepBiome({...doc,name:'Autre'},s);assert.ok(s.m.get(BIOME_LIBRARY_KEY).includes('biome.v9'),'a later entry stays');
 assert.equal(forgetBiome('bois noir',s),true);assert.equal(biomeLibrary(s).length,1);s.m.set(BIOME_LIBRARY_KEY,'{broken');assert.throws(()=>keepBiome(doc,s),/conservée/);assert.equal(s.m.get(BIOME_LIBRARY_KEY),'{broken');
 for(const bad of ['nope','{}',{schema:'warlike.gaia.biome.v9'},null,[]])assert.throws(()=>readBiome(bad));const wild=readBiome({schema:'warlike.gaia.biome.v1',name:'x'.repeat(500),color:'red',spawners:[null,{spawner:{schema:'other'}}]});assert.equal(wild.name.length,60);assert.equal(wild.spawners.length,0);
});
test('the environment says what a place is, and null when it does not know',()=>{
 gaiaPlanting.clear();const {ground,biome,entities}=authored();paintBiome(ground,{biome:biome.id,x:-50,z:-50,radius:30});const road=roadSplineEntity(20,createRoadSpline([{x:20,z:-80},{x:20,z:80}],{width:6}));
 const zone={id:30,name:'Clearing',type:'mesh3d',x:40*64,y:40*64,w:640,h:64,depth3d:640,enabled:true,isTrigger:true,tags:['Quiet']},list=[...entities,road,zone],before=JSON.stringify(list),env=createEnvironment(list);
 const forest=env.sample({x:-50,z:-50},{radius:12});assert.equal(forest.altitude,10);assert.equal(forest.slope,0);assert.equal(forest.surface,'grass');assert.equal(forest.biome.name,'Bois noir');assert.ok(Math.abs(forest.temperature-(7-.065))<1e-9);assert.equal(forest.humidity,.6);assert.ok(forest.vegetation.count>0&&forest.vegetation.tall>0);assert.equal(forest.water,null);
 const trunk=natureColliders(list)[0],near=env.sample({x:trunk.x,z:trunk.z});assert.equal(near.obstacle.distance,0);assert.ok(near.obstacles>=1);
 const street=env.sample({x:20,z:0});assert.equal(street.road.onRoad,true);assert.equal(street.road.entityId,20);assert.equal(street.biome,null);assert.equal(street.temperature,null,'no biome, no climate');assert.ok(Math.abs(env.sample({x:33,z:0}).road.distance-10)<.2);
 assert.deepEqual(env.sample({x:45,z:45}).zones,[{id:30,name:'Clearing',tags:['Quiet']}]);assert.deepEqual(street.zones,[]);
 const outside=env.sample({x:900,z:900});assert.equal(outside.altitude,null);assert.equal(outside.surface,null);assert.equal(JSON.stringify(list),before,'read only');assert.throws(()=>env.sample({x:NaN,z:0}));
});

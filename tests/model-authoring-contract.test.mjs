import test from 'node:test';
import assert from 'node:assert/strict';
import {assets3d,prefab3d} from '../js/assets/catalog-3d.js';
import {catalog} from '../js/assets/catalog.js';
import {state} from '../js/core/state.js';
import {findPlayerActor} from '../js/core/player-actor.js';
import {addObjectComponent} from '../js/core/component-definitions.js';
const behaviorKeys=['team','aiFaction','threatIntel','playable3d','controller2d','controller3d','vehicleConfig','vehicleController','groundVehiclePhysics','aircraftPhysics','stats','inventory','ai','weaponSystem','weaponDamage','elementEnabled','buildState','houseDoorOpen','hp','behavior'];
test('every 3D catalog family creates appearance and optional collision without gameplay behavior',()=>{
 const categories=new Set();
 for(const asset of assets3d){if(categories.has(asset.category))continue;categories.add(asset.category);const model=prefab3d(asset.id,10);assert(model,asset.id);for(const key of behaviorKeys)assert.equal(model[key],undefined,asset.id+' '+key);assert.equal(findPlayerActor([model]),null);assert.equal(model.animationAuto,false)}
 assert(categories.has('Characters'));assert(categories.has('Vehicles'));assert(categories.has('Buildings'));
});
test('2D model families do not acquire health, AI, weapon, pickup or building behavior',async()=>{
 globalThis.document??={dispatchEvent(){},querySelector(){return {replaceChildren(){},append(){},classList:{toggle(){}},disabled:false}},createElement(){return {classList:{toggle(){}},textContent:''}}};globalThis.CustomEvent??=class extends Event{constructor(type,opts){super(type);this.detail=opts?.detail}};
 const {addPrefab}=await import('../js/core/scene.js');state.playing=false;
 for(const category of ['Characters','Monsters','Vehicles','Weapons','Buildings','Elements','Props']){
  const asset=catalog.find(a=>a.category===category);assert(asset,category);state.entities=[];state.nextId=1;addPrefab(asset.id);const model=state.entities[0];for(const key of behaviorKeys)assert.equal(model[key],undefined,category+' '+key);assert.equal(findPlayerActor([model],{mode:'2d'}),null);
 }
});

test('raw prefabs keep their absence of gameplay after JSON scene import',async()=>{
 const {addPrefab,importScene}=await import('../js/core/scene.js');state.playing=false;state.entities=[];state.nextId=1;
 for(const category of ['Characters','Monsters','Vehicles','Weapons','Buildings','Elements','Props'])addPrefab(catalog.find(a=>a.category===category).id);
 const data=JSON.stringify({entities:state.entities});await importScene({text:async()=>data});
 for(const model of state.entities)for(const key of behaviorKeys)assert.equal(model[key],undefined,model.assetId+' '+key);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultVehicleController} from '../js/core/vehicle-controller.js';
import {prefab3d} from '../js/assets/catalog-3d.js';
import {defaultArcadeTuning,stepArcadeVehicle} from '../js/core/arcade-driving.js';

test('vehicle models carry geometry and colliders without a driving profile',()=>{
 for(const id of ['vehicle-jeep','vehicle-sports','vehicle-truck','vehicle-tank','vehicle-buggy','vehicle-bike','vehicle-tractor']){const model=prefab3d(id,7);assert.ok(model,id);assert.equal(model.vehicleConfig,undefined);assert.equal(model.vehicleController,undefined);assert.equal(model.maxSpeed,undefined);assert.ok(model.collider3d);}
});
test('explicit vehicle controllers determine performance independently from the model',()=>{
 const motorcycle=prefab3d('vehicle-bike'),tractor=prefab3d('vehicle-tractor');
 motorcycle.vehicleController={...defaultVehicleController(),maxSpeed:300,acceleration:250};tractor.vehicleController={...defaultVehicleController(),maxSpeed:90,acceleration:80};
 const fast=stepArcadeVehicle({speed:0,steer:0,rotation:0},{throttle:1,steer:0},.1,motorcycle.vehicleController),slow=stepArcadeVehicle({speed:0,steer:0,rotation:0},{throttle:1,steer:0},.1,tractor.vehicleController);assert.ok(fast.speed>slow.speed);
});
test('non-vehicle objects do not inherit vehicle controls',()=>{
 for(const id of ['primitive-cube','building-house','nature-oak']){
  const object=prefab3d(id);
  assert.equal(object?.vehicleConfig,undefined);
  assert.equal(object?.maxSpeed,undefined);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {addObjectComponent,resetObjectComponent,removeObjectComponent,componentRemovalBlockers,componentChoices} from '../js/core/component-definitions.js';
import {defaultHelicopterPhysics} from '../js/core/aircraft-flight-physics.js';
import {defaultGroundVehiclePhysics} from '../js/core/ground-vehicle-rapier.js';
import {inspectPlatformMotion} from '../js/core/physics-2d.js';
import {inventoryAdd,inventoryRemove,inventoryCount,equipItem} from '../js/core/gameplay-components.js';
import {resetNativeComponent} from '../js/core/csharp-inspector.js';
import {componentBrowserMatches,componentSearchScore,rankComponentBrowserOptions,orderComponentBrowserOptions} from '../js/ui/component-browser.js';

test('resetting a component keeps the invariants of the components that depend on it',()=>{
 const heli={id:1,type:'mesh3d'};
 addObjectComponent(heli,'aircraftPhysics','3d');heli.aircraftPhysics={...defaultHelicopterPhysics(),enabled:true};
 addObjectComponent(heli,'aircraftLandingGear','3d');
 assert.equal(resetObjectComponent(heli,'aircraftLandingGear'),true);
 assert.equal(heli.aircraftLandingGear.kind,'helicopter','landing gear stays matched to the airframe');
 assert.equal(resetObjectComponent(heli,'rigidbody3d'),true);
 assert.deepEqual([heli.rigidbody3d.mass,heli.rigidbody3d.kinematic,heli.rigidbody3d.lockRotations,heli.rigidbody3d.enabled],[heli.aircraftPhysics.mass,false,false,true]);
 heli.aircraftPhysics.maxThrust=1;
 assert.equal(resetObjectComponent(heli,'aircraftPhysics'),true);
 assert.equal(heli.aircraftPhysics.kind,'helicopter','reset restores defaults of the same airframe type');
 assert.deepEqual(heli.aircraftPhysics,{...defaultHelicopterPhysics(),enabled:true});
 assert.equal(heli.rigidbody3d.mass,heli.aircraftPhysics.mass);

 const truck={id:2,type:'mesh3d'};addObjectComponent(truck,'groundVehiclePhysics','3d');
 truck.groundVehiclePhysics=defaultGroundVehiclePhysics('truck');truck.rigidbody3d.mass=truck.groundVehiclePhysics.mass;
 resetObjectComponent(truck,'groundVehiclePhysics');
 assert.equal(truck.groundVehiclePhysics.kind,'truck');assert.equal(truck.rigidbody3d.mass,truck.groundVehiclePhysics.mass);
 resetObjectComponent(truck,'rigidbody3d');
 assert.equal(truck.rigidbody3d.mass,truck.groundVehiclePhysics.mass);assert.equal(truck.rigidbody3d.lockRotations,false);

 // A plain body still resets to plain defaults.
 const crate={id:3};addObjectComponent(crate,'rigidbody3d','3d');crate.rigidbody3d.mass=50;crate.rigidbody3d.lockRotations=false;
 const fresh=componentChoices('3d').find(d=>d.id==='rigidbody3d').create();
 resetObjectComponent(crate,'rigidbody3d');assert.deepEqual(crate.rigidbody3d,fresh);
});
test('a moving platform keeps its kinematic body through reset and blocks its removal',()=>{
 for(const [mode,body,collider] of [['3d','rigidbody3d','collider3d'],['2d','rigidbody2d','collider2d']]){
  const platform={id:1,x:0,y:0,w:64,h:16};
  assert.equal(addObjectComponent(platform,'platformMotion',mode),true);
  assert.deepEqual(inspectPlatformMotion(platform.platformMotion,platform,{mode}),[]);
  assert.equal(resetObjectComponent(platform,body),true);
  assert.deepEqual(inspectPlatformMotion(platform.platformMotion,platform,{mode}),[],mode+' platform still valid after Rigidbody reset');
  assert.deepEqual(componentRemovalBlockers(platform,body),['platformMotion']);
  assert.equal(removeObjectComponent(platform,body),false);
  assert.equal(removeObjectComponent(platform,collider),false);
  assert.equal(removeObjectComponent(platform,'platformMotion'),true);
  assert.equal(removeObjectComponent(platform,body),true,'body can be removed once the platform is gone');
 }
});
test('inventory operations accept every stored shape and never throw on old data',()=>{
 const legacyMap={inventory:{ammo:35,armor:0,medkits:0}};
 assert.equal(inventoryCount(legacyMap,'ammo'),35);
 assert.equal(inventoryAdd(legacyMap,'medkits',2),true);
 assert.deepEqual(legacyMap.inventory,{ammo:35,armor:0,medkits:2},'legacy map keeps its shape');
 assert.equal(inventoryRemove(legacyMap,'ammo',5),true);assert.equal(inventoryCount(legacyMap,'ammo'),30);
 assert.equal(inventoryRemove(legacyMap,'ammo',31),false);
 assert.equal(inventoryAdd(legacyMap,'capacity',1),false,'reserved keys are not item IDs');
 assert.equal(inventoryAdd(legacyMap,'__proto__',1),false);

 const itemMap={inventory:{items:{potion:2}}};
 assert.equal(inventoryAdd(itemMap,'potion',1),true);assert.deepEqual(itemMap.inventory,{items:{potion:3}});
 assert.equal(equipItem(itemMap,'potion','weapon'),true);

 const truncated={inventory:{capacity:1}};
 assert.equal(inventoryAdd(truncated,'key',1),true);assert.deepEqual(truncated.inventory.items,[{id:'key',count:1}]);
 assert.equal(inventoryAdd(truncated,'coin',1),false,'capacity still applies');

 const damaged={inventory:{items:[null,{id:'a'},{id:'b',count:'3'}]}};
 assert.equal(inventoryCount(damaged,'b'),3);
 assert.equal(inventoryAdd(damaged,'a',2),true);assert.equal(inventoryCount(damaged,'a'),2);
 assert.equal(inventoryRemove(damaged,'b',3),true);assert.equal(inventoryCount(damaged,'b'),0);
 assert.equal(equipItem(damaged,'missing','weapon'),false);

 const modern={};
 assert.equal(inventoryAdd(modern,'sword',1),true);assert.equal(equipItem(modern,'sword','weapon'),true);
 assert.equal(inventoryRemove(modern,'sword',1),true);
 assert.deepEqual(modern.inventory,{capacity:16,items:[],equipment:{weapon:null,armor:null}});
});
test('resetting a data component keeps its kind and runtime',()=>{
 const defaults={Roleplay:{money:50,reputation:0},Health:{regen:0}};
 assert.deepEqual(resetNativeComponent({kind:'Roleplay',runtime:'web',money:9000,enabled:false},defaults),{kind:'Roleplay',money:50,reputation:0,runtime:'web'});
 assert.deepEqual(resetNativeComponent({kind:'Health',regen:40},defaults),{kind:'Health',regen:0});
 assert.deepEqual(resetNativeComponent({kind:'Unknown',x:1},defaults),{kind:'Unknown'});
 const first=resetNativeComponent({kind:'Roleplay'},defaults);first.money=1;assert.equal(defaults.Roleplay.money,50,'defaults are never shared');
});
test('Add Component search ranks name matches first and keeps every match',()=>{
 const options=componentChoices('3d'),query='joint';
 const matches=options.filter(o=>componentBrowserMatches(o,query)),ranked=rankComponentBrowserOptions(matches,query);
 assert.equal(ranked.length,matches.length);
 assert.deepEqual([...ranked].sort((a,b)=>a.id.localeCompare(b.id)),[...matches].sort((a,b)=>a.id.localeCompare(b.id)));
 const scores=ranked.map(o=>componentSearchScore(o,query));
 assert.deepEqual(scores,[...scores].sort((a,b)=>a-b),'results are sorted by relevance');
 assert.ok(componentSearchScore(ranked[0],query)<=2,'best result matches by name');
 assert.equal(componentSearchScore({name:'Caméra de jeu'},'camera'),1,'accents are ignored');
 assert.equal(componentSearchScore({name:'Rigidbody 3D'},'rigidbody 3d'),0);
 assert.equal(componentSearchScore({name:'Spring Joint'},'joint'),2);
 assert.equal(componentSearchScore({name:'Rigidbody 3D'},'body'),3);
 assert.equal(componentSearchScore({name:'Stats'},'santé'),4);
 assert.deepEqual(rankComponentBrowserOptions(options,'').map(o=>o.id),orderComponentBrowserOptions(options).map(o=>o.id),'no query keeps the usual order');
});
test('scene import keeps the data of an extension component registered after a first import',async()=>{
 const {carryRegisteredComponents,registeredComponentIds}=await import('../js/core/component-import.js');
 const {registerWarLikeComponent}=await import('../js/core/component-definitions.js');
 const {unregisterComponentManifest}=await import('../js/core/component-registry.js');
 assert.equal(registeredComponentIds().has('lateProbe'),false);
 const id=registerWarLikeComponent({id:'lateProbe',name:'Late Probe',category:'Tests',properties:{power:{type:'number'}},defaults:{power:1}});
 try{
  const target={};
  assert.deepEqual(carryRegisteredComponents({lateProbe:{power:7}},target),['lateProbe']);
  assert.deepEqual(target.lateProbe,{power:7});
 }finally{unregisterComponentManifest(id)}
 assert.equal(registeredComponentIds().has('lateProbe'),false,'unregistered components leave the cache');
});

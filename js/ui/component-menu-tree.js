// Component menu information architecture: real entries only.
// Unity-inspired hierarchy, not a promise of equivalent engines or packages.
const rootByCategory={
 'Animation':'Animation','Audio':'Audio','Constraints':'Constraints','Effects':'Effects',
 'Event':'Event','Input':'Input','Layout':'Layout','Mesh':'Mesh',
 'Miscellaneous':'Miscellaneous','Navigation':'Navigation',
 'Physics 2D':'Physics 2D','Physics':'Physics','Playables':'Playables',
 'Rendering':'Rendering','Scripts':'Scripts','Tilemap':'Tilemap',
 'UI Toolkit':'UI Toolkit','UI':'UI','Video':'Video','Visual Effects':'Visual Effects',
 'Movement':'Movement','Gameplay':'Gameplay','Vehicles':'Vehicles'
};
export const componentMenuRoots=Object.freeze([
 'Animation','Audio','Constraints','Effects','Event','Input','Layout','Mesh',
 'Miscellaneous','Navigation','Physics 2D','Physics','Playables','Rendering',
 'Scripts','Tilemap','UI Toolkit','UI','Video','Visual Effects',
 'Movement','Gameplay','Vehicles'
]);
const overrides={
 animatorGraph:['Animation','Animator'],spriteAnimation2d:['Animation','2D'],
 audio:['Audio','Sources'],audioListener:['Audio','Sources'],audioReverbZone:['Audio','Zones'],
 audioLowPassFilter:['Audio','Filters'],audioHighPassFilter:['Audio','Filters'],audioEchoFilter:['Audio','Filters'],audioDistortionFilter:['Audio','Filters'],audioReverbFilter:['Audio','Filters'],audioChorusFilter:['Audio','Filters'],
 joint3d:['Physics','Joints'],springJoint3d:['Physics','Joints'],characterJoint3d:['Physics','Joints'],configurableJoint3d:['Physics','Joints'],joint2d:['Physics 2D','Joints'],
 constantForce:['Physics','Forces'],constantForce2d:['Physics 2D','Forces'],
 effector2d:['Physics 2D','Effectors'],collider2d:['Physics 2D','Colliders'],
 edgeCollider2d:['Physics 2D','Colliders'],polygonCollider2d:['Physics 2D','Colliders'],platformEffector2d:['Physics 2D','Effectors'],surfaceEffector2d:['Physics 2D','Effectors'],pointEffector2d:['Physics 2D','Effectors'],buoyancyEffector2d:['Physics 2D','Effectors'],areaEffector2d:['Physics 2D','Effectors'],
 fixedJoint2d:['Physics 2D','Joints'],hingeJoint2d:['Physics 2D','Joints'],sliderJoint2d:['Physics 2D','Joints'],targetJoint2d:['Physics 2D','Joints'],frictionJoint2d:['Physics 2D','Joints'],relativeJoint2d:['Physics 2D','Joints'],wheelJoint2d:['Physics 2D','Joints'],distanceJoint2d:['Physics 2D','Joints'],springJoint2d:['Physics 2D','Joints'],
 sortingGroup:['Rendering','Sorting'],spriteMask:['Rendering','Sprites'],
 rigidbody2d:['Physics 2D','Rigidbodies'],
 collider3d:['Physics','Colliders'],rigidbody3d:['Physics','Rigidbodies'],
 grab3d:['Physics','Interactions'],'data-Rigidbody':['Physics','Rigidbodies'],
 fxEmitter:['Effects','Particle Effects'],
 cameraRig:['Input','Camera Controls'],inputActions:['Input','Actions'],
 sceneCamera3d:['Rendering','Cameras'],camera2d:['Rendering','Cameras'],pixelPerfectCamera2d:['Rendering','Cameras'],
 light:['Rendering','Lighting'],environmentProbe3d:['Rendering','Lighting'],
 spriteRenderer2d:['Rendering','Sprites'],tilemap2d:['Tilemap','Tilemaps'],
 uiCanvas:['Layout','Canvas'],uiRect:['Layout','Rect Transform'],uiElement:['Layout','Elements'],
 webScripts:['Scripts','Web'],warScripts:['Scripts','WarScript'],
 vehicleController:['Vehicles','Controllers'],groundVehiclePhysics:['Vehicles','Physics'],aircraftPhysics:['Vehicles','Aircraft'],aircraftSystems:['Vehicles','Aircraft'],aircraftLandingGear:['Vehicles','Aircraft'],'data-VehicleController':['Vehicles','Controllers'],
 controller2d:['Movement','Player'],controller3d:['Movement','Player'],
 animalController:['Gameplay','Animals'],
 simStock:['Gameplay','Simulation'],simMachine:['Gameplay','Simulation'],simMarket:['Gameplay','Simulation'],
 battleRoyaleZone:['Gameplay','Battle Royale'],battleRoyaleCombatant:['Gameplay','Battle Royale'],
 platformerEnemy:['Gameplay','Plateforme'],platformerHazard:['Gameplay','Plateforme'],platformerAttack:['Gameplay','Plateforme'],platformerLives:['Gameplay','Plateforme'],
 fpsWeapon:['Gameplay','FPS'],fpsLoadout:['Gameplay','FPS'],fpsGrenades:['Gameplay','FPS'],fpsPickup:['Gameplay','FPS'],fpsWaveSpawner:['Gameplay','FPS'],
 ai:['Navigation','Agents'],navigationAgent:['Navigation','Agents'],
 tacticalUnit:['Navigation','RTS'],'data-TacticalSquad':['Navigation','RTS'],
 rtsResource:['Navigation','RTS'],rtsHarvester:['Navigation','RTS'],rtsDepot:['Navigation','RTS'],rtsProduction:['Navigation','RTS'],rtsHeadquarters:['Navigation','RTS'],rtsCommander:['Navigation','RTS'],rtsMinimap:['Navigation','RTS'],rtsCamera:['Navigation','RTS'],rtsBuildable:['Navigation','RTS'],rtsBuilder:['Navigation','RTS'],rtsConstruction:['Navigation','RTS'],rtsTech:['Navigation','RTS'],
 'data-FollowActor':['Navigation','Following']
};
export function componentMenuPath(option,category){
 if(!option||typeof option.id!=='string')throw new TypeError('Component entry required');
 const root=Object.hasOwn(rootByCategory,category)?rootByCategory[category]:'Miscellaneous';
 return Object.hasOwn(overrides,option.id)?[...overrides[option.id]]:[root];
}
export function componentMenuChildren(options,category,pathOf){
 const matches=options.filter(o=>pathOf(o)[0]===category);
 const groups=[...new Set(matches.map(o=>pathOf(o)[1]).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const direct=matches.filter(o=>pathOf(o).length===1);
 return {groups,direct};
}

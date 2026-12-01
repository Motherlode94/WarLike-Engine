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
 effector2d:['Physics 2D','Effectors'],collider2d:['Physics 2D','Colliders'],'collider2d-circle':['Physics 2D','Colliders'],'collider2d-capsule':['Physics 2D','Colliders'],
 edgeCollider2d:['Physics 2D','Colliders'],polygonCollider2d:['Physics 2D','Colliders'],platformEffector2d:['Physics 2D','Effectors'],surfaceEffector2d:['Physics 2D','Effectors'],pointEffector2d:['Physics 2D','Effectors'],buoyancyEffector2d:['Physics 2D','Effectors'],areaEffector2d:['Physics 2D','Effectors'],
 fixedJoint2d:['Physics 2D','Joints'],hingeJoint2d:['Physics 2D','Joints'],sliderJoint2d:['Physics 2D','Joints'],targetJoint2d:['Physics 2D','Joints'],frictionJoint2d:['Physics 2D','Joints'],relativeJoint2d:['Physics 2D','Joints'],wheelJoint2d:['Physics 2D','Joints'],distanceJoint2d:['Physics 2D','Joints'],springJoint2d:['Physics 2D','Joints'],
 sortingGroup:['Rendering','Sprites'],spriteMask:['Rendering','Sprites'],
 rigidbody2d:['Physics 2D','Rigidbodies'],
 collider3d:['Physics','Colliders'],'collider3d-sphere':['Physics','Colliders'],'collider3d-capsule':['Physics','Colliders'],rigidbody3d:['Physics','Rigidbodies'],
 grab3d:['Physics','Interactions'],'data-Rigidbody':['Physics','Rigidbodies'],
 fxEmitter:['Effects','Particles'],particleSystem:['Effects','Particles'],particleSystemForceField:['Effects','Particles'],windZone:['Miscellaneous'],
 lineRenderer:['Effects','Lines & Trails'],trailRenderer:['Effects','Lines & Trails'],halo:['Effects','Halos & Flares'],lensFlare:['Effects','Halos & Flares'],
 cameraRig:['Input','Camera Controls'],inputActions:['Input','Actions'],
 sceneCamera3d:['Rendering','Cameras'],camera2d:['Rendering','Cameras'],pixelPerfectCamera2d:['Rendering','Cameras'],
 light:['Rendering','Lighting'],environmentProbe3d:['Rendering','Lighting'],meshShadows:['Rendering','Lighting'],
 volume:['Rendering','Environment'],sky:['Rendering','Environment'],weather:['Rendering','Environment'],lodGroup:['Rendering','Optimization'],billboard:['Miscellaneous'],
 spriteRenderer2d:['Rendering','Sprites'],tilemap2d:['Tilemap','Tilemaps'],
 uiCanvas:['Layout','Canvas'],uiRect:['Layout','Rect Transform'],uiElement:['Layout','Elements'],
 webScripts:['Scripts','Web'],warScripts:['Scripts','WarScript'],
 vehicleController:['Vehicles','Controllers'],groundVehiclePhysics:['Vehicles','Physics'],aircraftPhysics:['Vehicles','Aircraft'],aircraftSystems:['Vehicles','Aircraft'],aircraftLandingGear:['Vehicles','Aircraft'],'data-VehicleController':['Vehicles','Controllers'],
 controller2d:['Movement'],controller3d:['Movement'],platformMotion:['Movement'],'data-AutoRotate':['Movement'],'data-LinearMotion':['Movement'],
 animalController:['Gameplay','Personnage'],stats:['Gameplay','Personnage'],inventory:['Gameplay','Personnage'],characterSelect:['Gameplay','Personnage'],superhero:['Gameplay','Personnage'],rpgProgression:['Gameplay','Personnage'],'data-Roleplay':['Gameplay','Personnage'],'data-RpgProgression':['Gameplay','Personnage'],
 combat:['Gameplay','Combat'],combatDefense:['Gameplay','Combat'],'data-Weapon':['Gameplay','Combat'],'data-Damageable':['Gameplay','Combat'],'data-Health':['Gameplay','Combat'],'data-Projectile':['Gameplay','Combat'],'data-AmmoPickup':['Gameplay','Combat'],'data-HealthPickup':['Gameplay','Combat'],
 spawnPoint:['Gameplay','Règles de partie'],'data-SpawnPoint':['Gameplay','Règles de partie'],'data-Team':['Gameplay','Règles de partie'],'data-Score':['Gameplay','Règles de partie'],'data-Respawn':['Gameplay','Règles de partie'],'data-DeathmatchRules':['Gameplay','Règles de partie'],'data-KillZone':['Gameplay','Règles de partie'],'data-ObjectiveZone':['Gameplay','Règles de partie'],'data-RacingRules':['Gameplay','Règles de partie'],
 adventure:['Gameplay','Aventure'],adventureInteractable:['Gameplay','Aventure'],
 survival:['Gameplay','Survie'],survivalNode:['Gameplay','Survie'],survivalWorld:['Gameplay','Survie'],
 horrorSettings:['Gameplay','Horreur'],horrorHideConfig:['Gameplay','Horreur'],horrorFearConfig:['Gameplay','Horreur'],horrorAiConfig:['Gameplay','Horreur'],
 paranormalDetector:['Gameplay','Paranormal'],paranormalManifestation:['Gameplay','Paranormal'],paranormalPossession:['Gameplay','Paranormal'],paranormalAtmosphere:['Gameplay','Paranormal'],paranormalEvidence:['Gameplay','Paranormal'],paranormalHauntedObject:['Gameplay','Paranormal'],paranormalHunt:['Gameplay','Paranormal'],paranormalSanity:['Gameplay','Paranormal'],paranormalSpirit:['Gameplay','Paranormal'],
 simStock:['Gameplay','Simulation'],simMachine:['Gameplay','Simulation'],simMarket:['Gameplay','Simulation'],simulationNode:['Gameplay','Simulation'],'data-SimulationEconomy':['Gameplay','Simulation'],'data-FourXEmpire':['Gameplay','Simulation'],
 battleRoyaleZone:['Gameplay','Battle Royale'],battleRoyaleCombatant:['Gameplay','Battle Royale'],
 platformerEnemy:['Gameplay','Plateforme'],platformerHazard:['Gameplay','Plateforme'],platformerAttack:['Gameplay','Plateforme'],platformerLives:['Gameplay','Plateforme'],
 fpsWeapon:['Gameplay','FPS'],fpsLoadout:['Gameplay','FPS'],fpsGrenades:['Gameplay','FPS'],fpsPickup:['Gameplay','FPS'],fpsWaveSpawner:['Gameplay','FPS'],
 ai:['Navigation','Agents'],navigationAgent:['Navigation','Agents'],worldPoliceConfig:['Navigation','Agents'],worldInfectedConfig:['Navigation','Agents'],vehiclePursuit:['Navigation','Agents'],
 navMeshSurface:['Navigation','NavMesh'],navMeshObstacle:['Navigation','NavMesh'],navMeshLink:['Navigation','NavMesh'],
 tacticalUnit:['Gameplay','RTS'],'data-TacticalSquad':['Gameplay','RTS'],
 rtsResource:['Gameplay','RTS'],rtsHarvester:['Gameplay','RTS'],rtsDepot:['Gameplay','RTS'],rtsProduction:['Gameplay','RTS'],rtsHeadquarters:['Gameplay','RTS'],rtsCommander:['Gameplay','RTS'],rtsMinimap:['Gameplay','RTS'],rtsCamera:['Gameplay','RTS'],rtsBuildable:['Gameplay','RTS'],rtsBuilder:['Gameplay','RTS'],rtsConstruction:['Gameplay','RTS'],rtsTech:['Gameplay','RTS'],
 'data-FollowActor':['Navigation','Following']
};
export function componentMenuPath(option,category){
 if(!option||typeof option.id!=='string')throw new TypeError('Component entry required');
 // An entry may carry its own place, when it depends on the project mode.
 if(Array.isArray(option.menuPath)&&option.menuPath.length&&option.menuPath.length<=2&&option.menuPath.every(part=>typeof part==='string'&&part))return [...option.menuPath];
 const root=Object.hasOwn(rootByCategory,category)?rootByCategory[category]:'Miscellaneous';
 return Object.hasOwn(overrides,option.id)?[...overrides[option.id]]:[root];
}
// Unity lists the components of a category directly, in alphabetical order, with no folder in between.
// Only the WarLike game categories, far larger, keep one folder per genre.
export const componentFolderCategories=Object.freeze(['Gameplay']);
// A folder is only worth a click when it holds at least two entries: a lone
// component is listed directly in its category, in alphabetical order.
// With {flat:true} every component of the category is listed directly.
export function componentMenuChildren(options,category,pathOf,{flat=false}={}){
 const matches=options.filter(o=>pathOf(o)[0]===category),counts=new Map();
 if(!flat)for(const o of matches){const group=pathOf(o)[1];if(group)counts.set(group,(counts.get(group)||0)+1)}
 const groups=[...counts].filter(([,count])=>count>1).map(([group])=>group).sort((x,y)=>x.localeCompare(y,'fr'));
 const direct=matches.filter(o=>!groups.includes(pathOf(o)[1])).sort((x,y)=>String(x.name||x.id).localeCompare(String(y.name||y.id),'fr',{numeric:true}));
 return {groups,direct,counts:Object.fromEntries(groups.map(group=>[group,counts.get(group)]))};
}
// Entries of one folder, alphabetical.
export function componentMenuGroupItems(options,category,group,pathOf){
 return options.filter(o=>{const path=pathOf(o);return path[0]===category&&path[1]===group}).sort((x,y)=>String(x.name||x.id).localeCompare(String(y.name||y.id),'fr',{numeric:true}));
}

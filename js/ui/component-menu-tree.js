// Component menu information architecture: real entries only.
// Unity-inspired hierarchy, not a promise of equivalent engines or packages.
const rootByCategory={
 'Animation':'Animation','Audio':'Audio','Constraints':'Constraints','Effects':'Effects',
 'Event':'Event','Input':'Input','Layout':'Layout','Mesh':'Mesh',
 'Miscellaneous':'Miscellaneous','Navigation':'Navigation',
 'Physics 2D':'Physics 2D','Physics':'Physics','Playables':'Playables',
 'Rendering':'Rendering','Scripts':'Scripts','Tilemap':'Tilemap',
 'UI Toolkit':'UI Toolkit','UI':'UI','Video':'Video','Visual Effects':'Visual Effects'
};
export const componentMenuRoots=Object.freeze([
 'Animation','Audio','Constraints','Effects','Event','Input','Layout','Mesh',
 'Miscellaneous','Navigation','Physics 2D','Physics','Playables','Rendering',
 'Scripts','Tilemap','UI Toolkit','UI','Video','Visual Effects'
]);
const overrides={
 animatorGraph:['Animation','Animator'],spriteAnimation2d:['Animation','2D'],
 audio:['Audio','Sources'],audioListener:['Audio','Sources'],audioReverbZone:['Audio','Zones'],
 audioLowPassFilter:['Audio','Filters'],audioHighPassFilter:['Audio','Filters'],audioEchoFilter:['Audio','Filters'],audioDistortionFilter:['Audio','Filters'],audioReverbFilter:['Audio','Filters'],audioChorusFilter:['Audio','Filters'],
 joint3d:['Physics','Joints'],hingeJoint3d:['Physics','Joints'],fixedJoint3d:['Physics','Joints'],springJoint3d:['Physics','Joints'],characterJoint3d:['Physics','Joints'],configurableJoint3d:['Physics','Joints'],joint2d:['Physics 2D','Joints'],
 constantForce:['Physics','Forces'],constantForce2d:['Physics 2D','Forces'],
 effector2d:['Physics 2D','Effectors'],collider2d:['Physics 2D','Colliders'],boxCollider2d:['Physics 2D','Colliders'],circleCollider2d:['Physics 2D','Colliders'],capsuleCollider2d:['Physics 2D','Colliders'],compositeCollider2d:['Physics 2D','Colliders'],customCollider2d:['Physics 2D','Colliders'],tilemapCollider2d:['Physics 2D','Colliders'],
 edgeCollider2d:['Physics 2D','Colliders'],polygonCollider2d:['Physics 2D','Colliders'],platformEffector2d:['Physics 2D','Effectors'],surfaceEffector2d:['Physics 2D','Effectors'],pointEffector2d:['Physics 2D','Effectors'],buoyancyEffector2d:['Physics 2D','Effectors'],areaEffector2d:['Physics 2D','Effectors'],
 fixedJoint2d:['Physics 2D','Joints'],hingeJoint2d:['Physics 2D','Joints'],sliderJoint2d:['Physics 2D','Joints'],targetJoint2d:['Physics 2D','Joints'],frictionJoint2d:['Physics 2D','Joints'],relativeJoint2d:['Physics 2D','Joints'],wheelJoint2d:['Physics 2D','Joints'],distanceJoint2d:['Physics 2D','Joints'],springJoint2d:['Physics 2D','Joints'],
 sortingGroup:['Rendering','Sprites'],spriteMask:['Rendering','Sprites'],
 rigidbody2d:['Physics 2D','Rigidbodies'],
 collider3d:['Physics','Colliders'],boxCollider:['Physics','Colliders'],sphereCollider:['Physics','Colliders'],capsuleCollider:['Physics','Colliders'],meshCollider:['Physics','Colliders'],wheelCollider:['Physics','Colliders'],terrainCollider:['Physics','Colliders'],rigidbody3d:['Physics','Rigidbodies'],
 'data-Rigidbody':['Physics','Rigidbodies'],
 fxEmitter:['Effects','Particles'],particleSystem:['Effects','Particles'],particleSystemForceField:['Effects','Particles'],windZone:['Miscellaneous'],placementFootprint:['Navigation'],
 lineRenderer:['Effects','Lines & Trails'],trailRenderer:['Effects','Lines & Trails'],halo:['Effects','Halos & Flares'],lensFlare:['Effects','Halos & Flares'],
 cameraRig:['Input','Camera Controls'],inputActions:['Input','Actions'],
 sceneCamera3d:['Rendering','Cameras'],camera2d:['Rendering','Cameras'],pixelPerfectCamera2d:['Rendering','Cameras'],
 light:['Rendering','Lighting'],environmentProbe3d:['Rendering','Lighting'],meshShadows:['Rendering','Lighting'],
 volume:['Rendering','Environment'],sky:['Rendering','Environment'],weather:['Rendering','Environment'],lodGroup:['Rendering','Optimization'],billboard:['Miscellaneous'],
 spriteRenderer2d:['Rendering','Sprites'],tilemap2d:['Tilemap','Tilemaps'],
 uiCanvas:['Layout','Canvas'],uiRect:['Layout','Rect Transform'],uiElement:['Layout','Elements'],uiTextPro:['Layout','WarTextMesh'],
 webScripts:['Scripts','Web'],warScripts:['Scripts','WarScript'],
 navMeshSurface:['Navigation','NavMesh'],navMeshObstacle:['Navigation','NavMesh'],navMeshLink:['Navigation','NavMesh'],waraiAgent:['Navigation']
};
export function componentMenuPath(option,category){
 if(!option||typeof option.id!=='string')throw new TypeError('Component entry required');
 // An entry may carry its own place, when it depends on the project mode.
 if(Array.isArray(option.menuPath)&&option.menuPath.length&&option.menuPath.length<=2&&option.menuPath.every(part=>typeof part==='string'&&part))return [...option.menuPath];
 const root=Object.hasOwn(rootByCategory,category)?rootByCategory[category]:'Miscellaneous';
 return Object.hasOwn(overrides,option.id)?[...overrides[option.id]]:[root];
}
// Unity lists the components of a category directly, in alphabetical order, with no folder in between.
export const componentFolderCategories=Object.freeze([]);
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

import {solidBody3d,activeBody3d,supportBody3d} from './collision-3d.js';
import {configurableJointKind} from './unity-misc-components.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {gaiaPlanting,scatterBlockers,blockingPlans,chunkColliders} from './gaia-planting.js';
import {gaiaSpawners,SPAWNER_CHUNK} from './gaia-spawner.js';
import {validRiver,validLake,riverMesh,lakeMesh,waterPhase,waterTemperature,WATER_STRIDE,activeWaterQuery} from './gaia-water.js';
import {buoyancy3d} from './gaia-water-interaction.js';
import {terrainSurfaceMesh3d} from './gaia-terrain-sculpt.js';
import {validRoadSpline,roadSurfaceBuffers3d} from './gaia-road-spline.js';
import {roadStreetscapeBuffers3d} from './gaia-road-streetscape.js';
import {validRoadJunction,roadJunctionBuffers3d,roadJunctionPlateaus3d} from './gaia-road-junctions.js';
import {updateAffineEditorPose3d,affineCorrection3d,hasAffinePose,syncAffineReference3d} from './scene-graph-v2.js';
import {characterBody3d,colliderGeometry3d,colliderPosition3d,rotationQuaternion3d,quaternionEuler3d,affineBoxHull3d,affineHullSignature3d} from './collider-3d.js';
import {installCollisionBackend3d,releaseCollisionBackend3d} from './collision-backend-3d.js';
import {unityColliderShapes3d,hasUnityCollider3d,meshColliderTriangles3d,meshColliderOffset3d,wheelRapierSettings,wheelState,articulationLinks} from './unity-physics-3d.js';
let activeScene=null;
export const activeRapierScene3d=()=>activeScene;
let rapier=null,initPromise=null,loadError=null;
export const rapierStatus=()=>({ready:!!rapier,error:loadError});
export async function loadRapier3d(){
 if(rapier)return rapier;if(initPromise)return initPromise;
 initPromise=(async()=>{try{const module=await import('@dimforge/rapier3d-compat');const api=module.default||module;await api.init();rapier=api;loadError=null;return api}catch(error){loadError=String(error?.message||error);return null}finally{initPromise=null}})();return initPromise;
}
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,n(v)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
// Unity: a Wheel Collider is a suspension ray of its chassis, never a body of its own; a Terrain
// Collider that is turned off removes the terrain's collision.
// Gaia water is not solid, except frozen: then its ice can be walked on.
const frozenWater=o=>(validRiver(o.gaiaRiver3d)||validLake(o.gaiaLake3d))&&waterPhase(waterTemperature(o.gaiaRiver3d||o.gaiaLake3d)).frozen;
const included=o=>(o.gaiaRiver3d||o.gaiaLake3d)?o.enabled!==false&&frozenWater(o):(o.roadSpline||o.roadJunction3d)?o.enabled!==false&&o.collision3d!==false:activeBody3d(o)&&o.collision3d!==false&&o.collider3d?.enabled!==false&&!on(o.wheelCollider)&&!(o.terrainCollider&&o.terrainCollider.enabled===false)&&(solidBody3d(o)||characterBody3d(o)||hasUnityCollider3d(o)||on(o.articulationBody));
// An Articulation Body moves under physics, except the immovable root of its chain.
const articulated=o=>on(o.articulationBody)&&!(o.articulationBody.immovable===true);
// Unity Rigidbody rotates freely; WarLike's legacy body locks its rotation unless asked. A Hinge Joint needs it to turn.
// A car chassis (ancestor of a Wheel Collider) must pitch, roll and turn on its wheels.
let chassisIds=new Set();
const freeRotation=o=>o.rigidbody3d?.lockRotations===false||articulated(o)||on(o.hingeJoint3d)||chassisIds.has(o.id);
/** @param {any[]} entities */
function wheelChassisIds(entities){
 const byId=new Map(entities.map(o=>[o.id,o])),ids=new Set();
 for(const o of entities){if(!on(o.wheelCollider))continue;let p=byId.get(o.parentId),guard=0;while(p&&guard++<32){ids.add(p.id);p=byId.get(p.parentId)}}
 return ids;
}
const dynamic=o=>(!!o.rigidbody3d?.enabled&&!o.rigidbody3d.kinematic||articulated(o))&&!characterBody3d(o)&&!o.ai?.enabled;
const bodyConfig=o=>JSON.stringify([dynamic(o),characterBody3d(o),o.rigidbody3d,o.collider3d,o.characterController,o.boxCollider,o.sphereCollider,o.capsuleCollider,o.meshCollider,o.terrainCollider,o.hingeJoint3d,o.fixedJoint3d,o.articulationBody,o.controller3d,o.joint3d??o.characterJoint3d??o.configurableJoint3d,!!o.ai?.enabled,o.terrainHeightfield?o.terrainRevision3d||0:null,o.terrainHeightfield&&o.terrainScatter3d?o.terrainScatter3d.revision??0:null,o.roadSpline?o.roadSpline:null,o.roadJunction3d?o.roadJunction3d:null,o.roadStreetscape3d||null,o.gaiaRiver3d||o.gaiaLake3d||null].map((v,i)=>i===2&&v?Object.fromEntries(Object.entries(v).filter(([k])=>!['vx','vy','vz'].includes(k))):v));
const scenePosition=o=>({x:n(o.x),y:n(o.y),z:n(o.elevation3d)});
const terrainPose=o=>(o.roadSpline||o.roadJunction3d||o.gaiaRiver3d||o.gaiaLake3d)?{x:0,y:0,z:0}:o.terrainHeightfield&&validTerrainHeightfield(o.terrainHeightfield)?{x:o.terrainHeightfield.offsetX,y:n(o.elevation3d),z:o.terrainHeightfield.offsetZ}:colliderPosition3d(o);
const velocity=o=>({x:n(o.rigidbody3d?.vx),y:n(o.rigidbody3d?.vy),z:n(o.rigidbody3d?.vz)});
const changed=(a,b)=>Object.keys(a).some(k=>Math.abs(a[k]-n(b?.[k]))>1e-5);
const skippedColliderSignature=o=>bodyConfig(o)+'|'+JSON.stringify(affineCorrection3d(o)?.map(v=>Math.round(v*1e5)/1e5)||null);
const affineColliderData=(o,g,pos,rotation)=>{
 // Gameplay scripts may teleport/rotate actors before the viewport redraw.
 // Keep the visual reference and collider transformation in sync immediately.
 syncAffineReference3d(o);
 const correction=affineCorrection3d(o);
 if(!correction)return null;
 if(g.shape!=='box')throw Error('Collider sous shear : seuls les BoxColliders disposent pour le moment d’une forme exacte. Convertis ce collider en boîte ou crée un compound adapté.');
 const points=affineBoxHull3d(correction,g,pos,rotation);
 return {points,signature:affineHullSignature3d(points)};
};

function controllerFor(world,o){
 if(!world.createCharacterController)return null;
 // Unity Character Controller: Slope Limit, Step Offset, Skin Width. Older scenes keep their controller data.
 const cc=o.characterController&&o.characterController.enabled!==false?o.characterController:null;
 const c=cc?{skinWidth:Math.min(.1,n(cc.skinWidth,.08)),slopeLimit:cc.slopeLimit??45,slideAngle:Math.min(89,n(cc.slopeLimit,45)+5),stepHeight:Math.max(0,n(cc.stepOffset,.3)),stepMinWidth:.002,snapToGround:Math.max(.05,n(cc.stepOffset,.3)),pushBodies:true,mass:70}:o.controller3d||{};
 const controller=world.createCharacterController(clamp(c.skinWidth??.01,.001,.1));
 controller.setMaxSlopeClimbAngle(clamp(c.slopeLimit??45,0,85)*Math.PI/180);controller.setMinSlopeSlideAngle(clamp(c.slideAngle??50,0,89)*Math.PI/180);
 controller.setSlideEnabled(true);if(n(c.stepHeight,.28)>0)controller.enableAutostep(clamp(c.stepHeight??.28,0,.6),clamp(c.stepMinWidth??.12,.001,1),false);
 if(n(c.snapToGround,.2)>0)controller.enableSnapToGround(clamp(c.snapToGround??.2,0,1));
 controller.setApplyImpulsesToDynamicBodies(c.pushBodies!==false);controller.setCharacterMass(Math.max(.1,n(c.mass,70)));return controller;
}
// One Unity collider as a Rapier collider description, in body-local metres.
function unityColliderDesc(RAPIER,shape,o,isDynamic){
 let desc,meshOffset=null;
 if(shape.kind==='box')desc=RAPIER.ColliderDesc.cuboid(shape.half.x,shape.half.y,shape.half.z);
 else if(shape.kind==='sphere')desc=RAPIER.ColliderDesc.ball(shape.radius);
 else if(shape.kind==='capsule'){
  desc=RAPIER.ColliderDesc.capsule(shape.halfHeight,shape.radius);
  const r=Math.SQRT1_2;if(shape.direction==='x')desc.setRotation?.({x:0,y:0,z:r,w:r});else if(shape.direction==='z')desc.setRotation?.({x:r,y:0,z:0,w:r});
 }else{
  const mesh=meshColliderTriangles3d(o);meshOffset=mesh.offset;
  // Unity: a non-convex Mesh Collider cannot move under physics; it is made convex, as Unity requires.
  if(shape.convex||isDynamic){
   if(typeof RAPIER.ColliderDesc.convexHull!=='function')throw Error('Mesh Collider convexe : convex hull Rapier indisponible.');
   desc=RAPIER.ColliderDesc.convexHull(mesh.vertices);if(!desc)throw Error('Mesh Collider : enveloppe convexe impossible (maillage plat ?).');
  }else{
   if(typeof RAPIER.ColliderDesc.trimesh!=='function')throw Error('Mesh Collider : trimesh Rapier indisponible.');
   desc=RAPIER.ColliderDesc.trimesh(mesh.vertices,mesh.indices);
  }
 }
 desc.setTranslation?.(shape.center.x+(meshOffset?.x||0),shape.center.y+(meshOffset?.y||0),shape.center.z+(meshOffset?.z||0));
 desc.setFriction?.(shape.friction);desc.setRestitution?.(shape.bounciness);
 if(shape.isTrigger){desc.setSensor?.(true);if(RAPIER.ActiveCollisionTypes?.ALL!=null)desc.setActiveCollisionTypes?.(RAPIER.ActiveCollisionTypes.ALL)}
 return {desc,shape,flatMesh:meshOffset!==null};
}
// A joint whose Connected Body is empty holds the object to the world, at its place when Play starts.
function worldAnchorBody(world,RAPIER,o){const p=colliderPosition3d(o);return world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x,p.y,p.z))}
const unitAxis=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return {x:x/l,y:y/l,z:z/l}};
// Anchor given relative to the object, expressed relative to another body's centre (both unrotated at Play).
const anchorOn=(from,to,anchor)=>{const a=colliderPosition3d(from),b=colliderPosition3d(to);return {x:a.x+anchor.x-b.x,y:a.y+anchor.y-b.y,z:a.z+anchor.z-b.z}};
export function createRapierScene(RAPIER,entities,gravity=15){
 if(!RAPIER?.World)throw Error('Rapier 3D not initialized');
 const world=new RAPIER.World({x:0,y:-Math.max(0,gravity),z:0}),actors=new Map(),joints=new Map(),errors=[],skipped=new Map();
 chassisIds=wheelChassisIds(entities);
 for(const o of entities){
  if(!included(o))continue;
  if(o.gaiaRiver3d||o.gaiaLake3d){
   try{
    const tiles=entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
    const mesh=validRiver(o.gaiaRiver3d)?riverMesh(o.gaiaRiver3d,tiles):lakeMesh(o.gaiaLake3d,tiles);
    if(!mesh.count){skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
    const positions=new Float32Array(mesh.count*3),indices=new Uint32Array(mesh.count);
    for(let i=0;i<mesh.count;i++){positions[i*3]=mesh.data[i*WATER_STRIDE];positions[i*3+1]=mesh.data[i*WATER_STRIDE+1];positions[i*3+2]=mesh.data[i*WATER_STRIDE+2];indices[i]=i}
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,0,0));
    const colliderDesc=RAPIER.ColliderDesc.trimesh(positions,indices);colliderDesc.setFriction?.(.05);colliderDesc.setRestitution?.(0);
    const collider=world.createCollider(colliderDesc,body);
    actors.set(o.id,{body,collider,controller:null,entity:o,geometry:null,width:n(o.w,32)/64,depth:n(o.h,32)/64,height:n(o.h,32)/64,isDynamic:false,isKinematic:false,isCharacter:false,config:bodyConfig(o),affineHullSignature:null,lastPosition:scenePosition(o),lastVelocity:velocity(o),lastRotation:{x:0,y:0,z:0,w:1}});
   }catch(error){errors.push(o.name+' : glace sans collision — '+String(error.message||error));skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)})}
   continue;
  }
  if(o.roadJunction3d){
   if(!validRoadJunction(o.roadJunction3d)){errors.push(o.name+' : carrefour invalide');skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
   try{
    const roads=entities.filter(e=>e.roadSpline),tiles=entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
    const mesh=roadJunctionBuffers3d(o.roadJunction3d,roads,tiles);
    const body=world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0,0,0));
    const colliderDesc=RAPIER.ColliderDesc.trimesh(mesh.positions,mesh.indices);
    colliderDesc.setFriction?.(clamp(o.roadFriction??1.1,0,2));colliderDesc.setRestitution?.(0);
    const collider=world.createCollider(colliderDesc,body);
    actors.set(o.id,{body,collider,controller:null,entity:o,geometry:null,width:n(o.w,32)/64,depth:n(o.h,32)/64,height:n(o.h,32)/64,isDynamic:false,isKinematic:false,isCharacter:false,config:bodyConfig(o),affineHullSignature:null,lastPosition:scenePosition(o),lastVelocity:velocity(o),lastRotation:{x:0,y:0,z:0,w:1}});
   }catch(error){errors.push(o.name+' : carrefour sans collision — '+String(error.message||error));skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)})}
   continue;
  }
  if(o.roadSpline){
   if(!validRoadSpline(o.roadSpline)){errors.push(o.name+' : tracé de route invalide');skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
   if(typeof RAPIER.ColliderDesc.trimesh!=='function'){errors.push(o.name+' : trimesh Rapier indisponible');skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
   try{
    const tiles=entities.filter(t=>validTerrainHeightfield(t.terrainHeightfield)&&t.enabled!==false);
    // Same plateaus as the renderer: the collider is the triangles that are drawn.
    const plateaus=roadJunctionPlateaus3d(o,entities),mesh=roadSurfaceBuffers3d(o.roadSpline,tiles,{plateaus});
    const desc=RAPIER.RigidBodyDesc.fixed().setTranslation(0,0,0);
    const body=world.createRigidBody(desc);
    const colliderDesc=RAPIER.ColliderDesc.trimesh(mesh.positions,mesh.indices);
    colliderDesc.setFriction?.(clamp(o.roadFriction??1.1,0,2));colliderDesc.setRestitution?.(0);
    const collider=world.createCollider(colliderDesc,body);
    const junctions=entities.filter(e=>e.enabled!==false&&e.roadJunction3d?.roadIds?.includes(o.id)).map(e=>e.roadJunction3d);
    const street=roadStreetscapeBuffers3d(o.roadSpline,tiles,junctions,{...o.roadStreetscape3d,plateaus});
    // Raised pedestrian pavement and the curb are physical surfaces; painted
    // crosswalk stripes are intentionally visual-only, not separate colliders.
    const streetColliders=[street.sidewalks,street.curbs].filter(m=>m.indices.length).map(mesh=>{
     const desc=RAPIER.ColliderDesc.trimesh(mesh.positions,mesh.indices);
     desc.setFriction?.(.95);desc.setRestitution?.(0);
     return world.createCollider(desc,body);
    });
    actors.set(o.id,{body,collider,streetColliders,controller:null,entity:o,geometry:null,width:n(o.w,32)/64,depth:n(o.depth3d,o.h||32)/64,height:n(o.h,32)/64,isDynamic:false,isKinematic:false,isCharacter:false,config:bodyConfig(o),affineHullSignature:null,lastPosition:scenePosition(o),lastVelocity:velocity(o),lastRotation:{x:0,y:0,z:0,w:1}});
   }catch(error){errors.push(o.name+' : route sans collision — '+String(error.message||error));skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)})}
   continue;
  }
  const g=colliderGeometry3d(o),pos=terrainPose(o),isCharacter=characterBody3d(o),isDynamic=dynamic(o),isKinematic=isCharacter||o.rigidbody3d?.kinematic===true;
  const desc=(isDynamic?RAPIER.RigidBodyDesc.dynamic():isKinematic&&RAPIER.RigidBodyDesc.kinematicPositionBased?RAPIER.RigidBodyDesc.kinematicPositionBased():RAPIER.RigidBodyDesc.fixed()).setTranslation(pos.x,pos.y,pos.z);
  const rotation=rotationQuaternion3d(o);desc.setRotation?.(rotation);
  if(isDynamic&&o.rigidbody3d?.enabled){const v=velocity(o);desc.setLinvel(v.x/64,v.y,v.z/64);desc.setCcdEnabled?.(o.rigidbody3d.ccd!==false);desc.setGravityScale?.(Math.max(0,n(o.rigidbody3d.gravity,15))/Math.max(.001,gravity));if(!freeRotation(o))desc.lockRotations?.()}
  else if(isDynamic){const a=o.articulationBody;desc.setLinearDamping?.(Math.max(0,n(a.linearDamping,.05)));desc.setAngularDamping?.(Math.max(0,n(a.angularDamping,.05)));desc.setGravityScale?.(9.81/Math.max(.001,gravity))}
  // A sheared box is an exact convex polyhedron. Never fall back to a regular
  // cuboid when a custom affine shape cannot be built.
  let affine=null;
  try{affine=affineColliderData(o,g,pos,rotation)}catch(error){errors.push(o.name+' : collision désactivée — '+error.message);skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
  if(affine&&typeof RAPIER.ColliderDesc.convexHull!=='function'){
   errors.push(o.name+' : collision désactivée — ce runtime Rapier ne prend pas en charge les convex hulls sous shear.');skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue;
  }
  let terrainGeometry=null;
  if(o.terrainHeightfield&&validTerrainHeightfield(o.terrainHeightfield)){
   if(typeof RAPIER.ColliderDesc.trimesh!=='function'){
    errors.push(o.name+' : ce runtime Rapier ne prend pas en charge les terrains triangulés.');
    skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue;
   }
   const surface=terrainSurfaceMesh3d(o.terrainHeightfield),src=surface.vertices,vertexCount=src.length/6;
   const vertices=new Float32Array(vertexCount*3),indices=new Uint32Array(vertexCount);
   for(let i=0;i<vertexCount;i++){vertices[i*3]=src[i*6];vertices[i*3+1]=src[i*6+1];vertices[i*3+2]=src[i*6+2];indices[i]=i}
   terrainGeometry={vertices,indices};
  }
  // Unity colliders (Box, Sphere, Capsule, Mesh): one Rapier collider each, on the same body.
  const unityShapes=isCharacter||terrainGeometry||affine?[]:unityColliderShapes3d(o);
  let unityDescs=null;
  if(unityShapes.length){
   try{unityDescs=unityShapes.map(shape=>unityColliderDesc(RAPIER,shape,o,isDynamic))}
   catch(error){errors.push(o.name+' : collision désactivée — '+String(error.message||error));skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
  }
  const colliderDesc=unityDescs?unityDescs[0].desc:terrainGeometry?RAPIER.ColliderDesc.trimesh(terrainGeometry.vertices,terrainGeometry.indices):
   affine?RAPIER.ColliderDesc.convexHull(affine.points):g.shape==='capsule'?RAPIER.ColliderDesc.capsule(g.halfHeight,g.radius):g.shape==='sphere'?RAPIER.ColliderDesc.ball(g.radius):RAPIER.ColliderDesc.cuboid(g.w/2,g.h/2,g.d/2);
  if(!colliderDesc){errors.push(o.name+' : collision désactivée — impossible de créer le convex hull du collider affine.');skipped.set(o.id,{entity:o,signature:skippedColliderSignature(o)});continue}
  const body=world.createRigidBody(desc);
  // Offset was already baked into affine hull vertices.
  const mass=Math.max(.01,n(o.rigidbody3d?.enabled?o.rigidbody3d.mass:o.articulationBody?.mass,1));
  let collider,extraColliders=[],flatMeshBindings=[];
  if(unityDescs){
   // Unity splits the body's mass among its colliders; a Rigidbody's material is the colliders' own.
   const colliders=unityDescs.map(({desc,shape,flatMesh})=>{if(isDynamic)desc.setMass?.(mass/unityDescs.length);const collider=world.createCollider(desc,body);if(flatMesh)flatMeshBindings.push({collider,center:shape.center});return collider});
   collider=colliders[0];extraColliders=colliders.slice(1);
  }else{
   if(!affine&&!terrainGeometry)colliderDesc.setTranslation?.(g.offset.x,g.offset.y,g.offset.z);
   colliderDesc.setRestitution?.(clamp(o.rigidbody3d?.restitution??.2,0,1));colliderDesc.setFriction?.(clamp(o.terrainCollider?.friction??o.rigidbody3d?.friction??.82,0,2));if(isDynamic)colliderDesc.setMass?.(mass);
   collider=world.createCollider(colliderDesc,body);
   // Gaia scatter: tree trunks and rocks block characters and vehicles in Play.
   if(terrainGeometry&&typeof RAPIER.ColliderDesc.cylinder==='function'){
    const pose=terrainPose(o);
    for(const c of scatterBlockers(entities,{refresh:true}).filter(c=>c.terrainId===o.id)){
     const desc=RAPIER.ColliderDesc.cylinder(c.height/2,Math.max(.05,c.radius));
     desc.setTranslation?.(c.x-pose.x,c.y-pose.y+c.height/2,c.z-pose.z);desc.setFriction?.(.7);
     extraColliders.push(world.createCollider(desc,body));
    }
   }
  }
  const controller=isCharacter||o.ai?.enabled?controllerFor(world,o):null;
  actors.set(o.id,{body,collider,extraColliders,flatMeshBindings,controller,entity:o,geometry:g,width:n(o.w,32)/64,depth:n(o.depth3d,o.h||32)/64,height:n(o.h,32)/64,isDynamic,isKinematic,isCharacter,config:bodyConfig(o),affineHullSignature:affine?.signature||null,lastPosition:scenePosition(o),lastVelocity:velocity(o),lastRotation:rotation});
 }
 for(const o of entities){const j=o.joint3d;if(!j||j.enabled===false)continue;const a=actors.get(o.id),b=actors.get(Number(j.targetId));if(!a||!b||a===b){errors.push(o.name+' : cible d’articulation invalide.');continue}
  try{
   const anchor={x:n(j.anchorX),y:n(j.anchorY),z:n(j.anchorZ)},target={x:n(j.targetAnchorX),y:n(j.targetAnchorY),z:n(j.targetAnchorZ)},q={x:0,y:0,z:0,w:1};let desc;
   if(j.kind==='fixed')desc=RAPIER.JointData.fixed(anchor,q,target,q);
   else if(j.kind==='ball')desc=RAPIER.JointData.spherical(anchor,target);
   else{const axis={x:n(j.axisX),y:n(j.axisY,1),z:n(j.axisZ)},length=Math.hypot(axis.x,axis.y,axis.z);if(!length)throw Error('Axe nul.');for(const key of ['x','y','z'])axis[key]/=length;desc=RAPIER.JointData.revolute(anchor,target,axis)}
   const joint=world.createImpulseJoint(desc,a.body,b.body,true);joint.setContactsEnabled?.(false);
   if(j.kind==='hinge'&&j.limitsEnabled)joint.setLimits(Math.min(n(j.minAngle,-90),n(j.maxAngle,90))*Math.PI/180,Math.max(n(j.minAngle,-90),n(j.maxAngle,90))*Math.PI/180);joints.set(o.id,joint);
  }catch(error){errors.push(o.name+' : '+error.message)}
 }
 // Unity Character Joint (ball) and Configurable Joint (locked axes → Rapier joint).
 for(const o of entities){
  for(const key of ['characterJoint3d','configurableJoint3d']){
   const j=o[key];if(!j||j.enabled===false)continue;const a=actors.get(o.id),b=actors.get(Number(j.connectedId));
   if(!a||!b||a===b){errors.push(o.name+' : Connected Body invalide ('+key+').');continue}
   try{
    const anchor={x:n(j.anchorX),y:n(j.anchorY),z:n(j.anchorZ)},target={x:n(j.targetAnchorX),y:n(j.targetAnchorY),z:n(j.targetAnchorZ)},q={x:0,y:0,z:0,w:1};
    const mapped=key==='characterJoint3d'?{kind:'ball'}:configurableJointKind(j);let desc;
    if(mapped.kind==='fixed')desc=RAPIER.JointData.fixed(anchor,q,target,q);
    else if(mapped.kind==='ball')desc=RAPIER.JointData.spherical(anchor,target);
    else if(mapped.kind==='hinge')desc=RAPIER.JointData.revolute(anchor,target,{x:mapped.axis[0],y:mapped.axis[1],z:mapped.axis[2]});
    else if(mapped.kind==='prismatic')desc=RAPIER.JointData.prismatic(anchor,target,{x:mapped.axis[0],y:mapped.axis[1],z:mapped.axis[2]});
    else throw Error('combinaison d’axes non prise en charge (Locked/Free) : fixe, rotule, charnière 1 axe ou glissière 1 axe.');
    const joint=world.createImpulseJoint(desc,a.body,b.body,true);joint.setContactsEnabled?.(false);joints.set(o.id+':'+key,joint);
   }catch(error){errors.push(o.name+' : '+error.message)}
  }
 }
 // Unity Hinge Joint and Fixed Joint: Connected Body 0 = the world.
 for(const o of entities){
  for(const key of ['hingeJoint3d','fixedJoint3d']){
   const j=o[key];if(!on(j))continue;const a=actors.get(o.id);
   if(!a){errors.push(o.name+' : '+key+' sans corps physique (ajoute un Rigidbody et un Collider).');continue}
   const other=n(j.connectedId)>0?entities.find(e=>e.id===n(j.connectedId)):null,b=other?actors.get(other.id):null;
   if(other&&(!b||b===a)){errors.push(o.name+' : Connected Body invalide ('+key+').');continue}
   try{
    const anchor={x:n(j.anchorX),y:n(j.anchorY),z:n(j.anchorZ)},q={x:0,y:0,z:0,w:1};
    const targetBody=b?b.body:worldAnchorBody(world,RAPIER,o),target=other?anchorOn(o,other,anchor):anchor;
    let desc;
    if(key==='fixedJoint3d')desc=RAPIER.JointData.fixed(anchor,q,target,q);
    else desc=RAPIER.JointData.revolute(anchor,target,unitAxis(n(j.axisX,1),n(j.axisY),n(j.axisZ)));
    const joint=world.createImpulseJoint(desc,a.body,targetBody,true);joint.setContactsEnabled?.(j.enableCollision===true);
    if(key==='hingeJoint3d'){
     if(j.useLimits)joint.setLimits(Math.min(n(j.minAngle,-90),n(j.maxAngle,90))*Math.PI/180,Math.max(n(j.minAngle,-90),n(j.maxAngle,90))*Math.PI/180);
     if(j.useMotor)joint.configureMotorVelocity(-n(j.targetVelocity)*Math.PI/180,Math.max(0,n(j.motorForce,10)));
     else if(j.useSpring)joint.configureMotorPosition(-n(j.targetPosition)*Math.PI/180,Math.max(0,n(j.spring,10)),Math.max(0,n(j.damper,1)));
    }
    joints.set(o.id+':'+key,joint);
   }catch(error){errors.push(o.name+' : '+error.message)}
  }
 }
 // Unity Wheel Colliders: the suspension rays of their chassis (nearest ancestor with a Rigidbody).
 const vehicles=[];
 if(typeof world.createVehicleController==='function'){
  const byId=new Map(entities.map(o=>[o.id,o])),groups=new Map();
  for(const o of entities){
   if(!on(o.wheelCollider)||!activeBody3d(o))continue;
   let chassis=byId.get(o.parentId),guard=0;while(chassis&&!(actors.get(chassis.id)?.isDynamic)&&guard++<32)chassis=byId.get(chassis.parentId);
   if(!chassis){errors.push(o.name+' : Wheel Collider sans châssis (un parent avec Rigidbody 3D dynamique).');continue}
   if(!groups.has(chassis.id))groups.set(chassis.id,[]);groups.get(chassis.id).push(o);
  }
  for(const [chassisId,wheels] of groups){
   const chassis=actors.get(chassisId),controller=world.createVehicleController(chassis.body);
   try{controller.indexUpAxis=1;controller.setIndexForwardAxis=2;controller.indexForwardAxis=2}catch{}
   const chassisMass=chassis.body.mass?.()||n(chassis.entity.rigidbody3d?.mass,1);
   wheels.forEach((w,i)=>{
    const settings=wheelRapierSettings(w.wheelCollider,chassisMass),c=w.wheelCollider;
    const connection=anchorOn(w,chassis.entity,{x:n(c.centerX),y:n(c.centerY),z:n(c.centerZ)});
    controller.addWheel(connection,{x:0,y:-1,z:0},{x:-1,y:0,z:0},settings.restLength,settings.radius);
    controller.setWheelSuspensionStiffness(i,settings.stiffness);controller.setWheelSuspensionCompression(i,settings.damping);controller.setWheelSuspensionRelaxation(i,settings.damping);
    controller.setWheelFrictionSlip(i,settings.frictionSlip);controller.setWheelSideFrictionStiffness(i,settings.sideStiffness);controller.setWheelMaxSuspensionTravel?.(i,settings.restLength);
   });
   // Each wheel's authored orientation relative to the chassis, kept under the steering and spin shown in Play.
   const chassisRotation=rotationQuaternion3d(chassis.entity),inverse={x:-chassisRotation.x,y:-chassisRotation.y,z:-chassisRotation.z,w:chassisRotation.w};
   const rest=wheels.map(w=>mulQuat(inverse,rotationQuaternion3d(w)));
   vehicles.push({controller,chassis,wheels,chassisMass,rest});
  }
 }
 // Unity Articulation Bodies: reduced-coordinate chains (Rapier multibody joints) along the hierarchy.
 const articulations=[];
 for(const {body:o,parent} of articulationLinks(entities)){
  if(!parent)continue;const a=actors.get(parent.id),b=actors.get(o.id);
  if(!a||!b){errors.push(o.name+' : Articulation Body sans collider utilisable.');continue}
  try{
   const c=o.articulationBody,anchor={x:n(c.anchorX),y:n(c.anchorY),z:n(c.anchorZ)},inParent=anchorOn(o,parent,anchor),q={x:0,y:0,z:0,w:1};
   const axis=unitAxis(n(c.axisX,1),n(c.axisY),n(c.axisZ)),type=['fixed','prismatic','revolute','spherical'].includes(c.jointType)?c.jointType:'revolute';
   const desc=type==='fixed'?RAPIER.JointData.fixed(inParent,q,anchor,q):type==='spherical'?RAPIER.JointData.spherical(inParent,anchor):type==='prismatic'?RAPIER.JointData.prismatic(inParent,anchor,axis):RAPIER.JointData.revolute(inParent,anchor,axis);
   if(c.useLimits&&(type==='revolute'||type==='prismatic')){const scale=type==='revolute'?Math.PI/180:1;desc.limitsEnabled=true;desc.limits=[Math.min(n(c.lowerLimit),n(c.upperLimit))*scale,Math.max(n(c.lowerLimit),n(c.upperLimit))*scale]}
   const joint=typeof world.createMultibodyJoint==='function'?world.createMultibodyJoint(desc,a.body,b.body,true):world.createImpulseJoint(desc,a.body,b.body,true);
   joint.setContactsEnabled?.(false);joints.set(o.id+':articulationBody',joint);
   articulations.push({entity:o,parent,child:b,parentActor:a,type,axis,start:null});
  }catch(error){errors.push(o.name+' : '+error.message)}
 }
 world.propagateModifiedBodyPositionsToColliders?.();
 const colliderEntities=new Map();
 for(const r of actors.values()){if(r.collider)colliderEntities.set(r.collider.handle,r.entity);for(const extra of r.extraColliders||[])colliderEntities.set(extra.handle,r.entity)}
 activeScene={world,actors,joints,skipped,errors,chassisIds,vehicles,articulations,api:RAPIER,entityCount:entities.length,entities:new Set(entities),colliderEntities,nature:gaiaSpawners(entities).length&&typeof RAPIER.ColliderDesc.cylinder==='function'?{list:entities,chunks:new Map(),time:0,next:0,terrains:new Map(entities.filter(t=>t.terrainHeightfield).map(t=>[t.id,t]))}:null};
 if(activeScene.nature){gaiaPlanting.sync(entities);loadNatureColliders3d(activeScene,true)}
 return activeScene;
}
/**
 * The trunks and rocks of the Gaia spawners exist in the physics world only around what can touch them — bodies that move
 * and rays — by chunks of 32 m, and leave when nothing has been near for a while. A forest of any size costs the same.
 */
const NATURE_REACH=20,NATURE_KEEP=8;
function natureChunk3d(scene,plan,x,z){
 if(!plan.covers(x,z))return;const nature=scene.nature,key=plan.id+':'+x+':'+z,kept=nature.chunks.get(key),chunk=gaiaPlanting.chunk(plan,x,z);
 if(kept){kept.used=nature.time;if(kept.chunk===chunk)return;scene.world.removeRigidBody(kept.body);for(const h of kept.handles)scene.colliderEntities.delete(h)}
 const list=chunkColliders(plan,chunk),RAPIER=scene.api,body=scene.world.createRigidBody(RAPIER.RigidBodyDesc.fixed()),handles=[],colliders=[];
 for(const c of list){const terrain=nature.terrains.get(c.terrainId),actor=scene.actors.get(c.terrainId);if(!terrain||!actor)continue;const desc=RAPIER.ColliderDesc.cylinder(c.height/2,Math.max(.05,c.radius));desc.setTranslation?.(c.x,c.y+c.height/2,c.z);desc.setFriction?.(.7);const collider=scene.world.createCollider(desc,body);handles.push(collider.handle);colliders.push({collider,terrain,low:c.y,x:c.x,z:c.z,radius:c.radius,height:c.height});scene.colliderEntities.set(collider.handle,terrain)}
 nature.chunks.set(key,{chunk,body,handles,colliders,used:nature.time,plan:plan.id,x,z});
}
export function loadNatureColliders3d(scene,now=false){
 const nature=scene?.nature;if(!nature)return;if(!now&&nature.time<nature.next)return;nature.next=nature.time+.15;
 gaiaPlanting.follow(nature.list,gaiaSpawners(nature.list),{playing:true});const plans=blockingPlans(gaiaPlanting),wanted=new Set();
 for(const r of scene.actors.values()){if(!r.isDynamic&&!r.isKinematic&&!r.isCharacter)continue;const p=r.body.translation(),v=r.isDynamic?r.body.linvel():null,reach=NATURE_REACH+(v?Math.min(60,Math.hypot(v.x,v.z)*.5):0)+Math.max(r.width,r.depth)/2;
  for(let z=Math.floor((p.z-reach)/SPAWNER_CHUNK);z<=Math.floor((p.z+reach)/SPAWNER_CHUNK);z++)for(let x=Math.floor((p.x-reach)/SPAWNER_CHUNK);x<=Math.floor((p.x+reach)/SPAWNER_CHUNK);x++)wanted.add(x+':'+z)}
 for(const key of wanted){const [x,z]=key.split(':').map(Number);for(const plan of plans)natureChunk3d(scene,plan,x,z)}
 for(const [key,c] of nature.chunks)if(nature.time-c.used>NATURE_KEEP||!plans.some(p=>p.id===c.plan)){scene.world.removeRigidBody(c.body);for(const h of c.handles)scene.colliderEntities.delete(h);nature.chunks.delete(key)}
}
/** Nearest trunk or rock on a ray, planting the chunks it crosses if nobody had been there. */
function rayNature3d(scene,origin,unit,maxDistance){
 const nature=scene.nature,plans=blockingPlans(gaiaPlanting);let distance=maxDistance,entity=null;if(!plans.length)return null;
 const visited=new Set(),flat=Math.hypot(unit.x,unit.z),end=Math.min(maxDistance,1000),step=flat>1e-6?SPAWNER_CHUNK/4/flat:Infinity;
 for(let d=0;;d=Math.min(end,d+step)){const px=origin[0]+unit.x*d,pz=origin[2]+unit.z*d;
  // A plant leans over the edge of its chunk by its radius at most: the neighbours within 4 m are read as well.
  for(const ex of [-4,4])for(const ez of [-4,4]){const x=Math.floor((px+ex)/SPAWNER_CHUNK),z=Math.floor((pz+ez)/SPAWNER_CHUNK),key=x+':'+z;if(visited.has(key))continue;visited.add(key);
   for(const plan of plans){if(!plan.covers(x,z))continue;for(const c of chunkColliders(plan,gaiaPlanting.chunk(plan,x,z))){const hit=rayCylinder(origin,unit,c,distance);if(hit!==null){distance=hit;entity=nature.terrains.get(c.terrainId)||null}}}}
  if(d>=end||d>distance)break}
 return entity?{entity,distance}:null;
}
/** Distance to an upright cylinder (its foot at c.y), or null — also from inside: who stands against a trunk still shoots. */
function rayCylinder(o,u,c,max){
 const dx=o[0]-c.x,dz=o[2]-c.z,a=u.x*u.x+u.z*u.z,b=dx*u.x+dz*u.z,k=dx*dx+dz*dz-c.radius*c.radius,top=c.y+c.height;if(k<=0&&o[1]>=c.y&&o[1]<=top)return null;let best=null;
 if(a>1e-12){const q=b*b-a*k;if(q>=0){const t=(-b-Math.sqrt(q))/a,y=o[1]+u.y*t;if(t>=0&&t<=max&&y>=c.y&&y<=top)best=t}}
 if(Math.abs(u.y)>1e-9)for(const h of [c.y,top]){const t=(h-o[1])/u.y;if(t>=0&&t<=max&&(best===null||t<best)&&(dx+u.x*t)**2+(dz+u.z*t)**2<=c.radius*c.radius)best=t}
 return best;
}
// Activate only for a live 3D Play session. Independent physics tests and 2D
// previews must not accidentally acquire this world's collision ownership.
export function activateRapierQueries3d(scene){
 installCollisionBackend3d({owner:scene,name:'rapier',
  owns:o=>scene.entities.has(o),ownsEntities:entities=>entities.length>0&&entities.every(o=>scene.entities.has(o)),
  move:(o,x,y,z,options)=>moveRapierBody3d(scene,o,x,y,z,options),
  canPlace:(o,pose,options)=>canPlaceRapierBody3d(scene,o,pose,options),
  raycast:(origin,direction,entities,options)=>raycastRapierScene3d(scene,origin,direction,entities,options)});
}
export function synchronizeRapierScene(scene,entities){
 // Validate membership once, without an extra filtered array or repeated inclusion tests.
 const current=new Map();let count=0;
 for(const o of entities){current.set(o.id,o);if(included(o))count++}
 if(current.size!==scene.entityCount||count!==scene.actors.size+(scene.skipped?.size||0))return false;
 for(const [id,r] of scene.skipped||[]){const o=current.get(id);if(o!==r.entity||!included(o)||skippedColliderSignature(o)!==r.signature)return false;}
 for(const [id,r] of scene.actors){const o=current.get(id);if(o!==r.entity||!included(o)||bodyConfig(o)!==r.config)return false;
  if(o.roadSpline||o.roadJunction3d||o.gaiaRiver3d||o.gaiaLake3d)continue;
  if(Math.abs(n(o.w,32)/64-r.width)+Math.abs(n(o.h,32)/64-r.height)+Math.abs(n(o.depth3d,o.h||32)/64-r.depth)>1e-5)return false;
  const pos=terrainPose(o),rotation=rotationQuaternion3d(o);
  let affine=null;
  // Ordinary TRS colliders do not need geometry construction for the affine check.
  try{if(hasAffinePose(o)||r.affineHullSignature)affine=affineColliderData(o,colliderGeometry3d(o),pos,rotation)}catch{return false}
  // If the authored affine shape changes, rebuild the physics shape. A pose
  // translation alone keeps the same body-local vertex hull.
  if((affine?.signature||null)!==r.affineHullSignature)return false;
  if(!r.isDynamic||changed(scenePosition(o),r.lastPosition)){
   if(changed(pos,r.body.translation())){r.body.setTranslation(pos,true);if(r.isKinematic)r.body.setNextKinematicTranslation?.(pos)}
  }
  if(changed(rotation,r.lastRotation)){refreshFlatMeshOffsets3d(r);r.body.setRotation?.(rotation,true);r.body.setNextKinematicRotation?.(rotation);r.lastRotation=rotation}
  if(r.isDynamic&&changed(velocity(o),r.lastVelocity)){const v=velocity(o);r.body.setLinvel({x:v.x/64,y:v.y,z:v.z/64},true);r.lastVelocity=v}
  r.lastPosition=scenePosition(o);
 }
 scene.world.propagateModifiedBodyPositionsToColliders?.();return true;
}
export function moveRapierCharacter3d(scene,o,dx,dy,dz,{ignore=null,entities=null,preview=false,slide=true}={}){
 const r=scene?.actors.get(o.id);if(!r?.controller||!r.collider)return null;
 const requested={x:n(dx)/64,y:n(dz)/64,z:n(dy)/64},position=colliderPosition3d(o);
 // Scripts, doors, vehicles and AI may have moved since the frame began.
 // Update all current collider poses before any controller or ray query.
 refreshRapierQueryPoses3d(scene);
 r.body.setTranslation(position,true);scene.world.propagateModifiedBodyPositionsToColliders?.();
 const allowed=entities?new Set(entities):null;
 if(slide===false)r.controller.setSlideEnabled?.(false);
 try{
  r.controller.computeColliderMovement(r.collider,requested,scene.api.QueryFilterFlags?.EXCLUDE_SENSORS,undefined,collider=>{
   const other=scene.colliderEntities.get(collider.handle);
   return !!other&&other!==ignore&&included(other)&&(!allowed||allowed.has(other));
  });
 }finally{if(slide===false)r.controller.setSlideEnabled?.(true)}
 const raw=r.controller.computedMovement(),v={x:raw.x,y:raw.y,z:raw.z};
 // The most upward contact normal: the ground under the character (Slope Limit is judged on it).
 let groundNormal=null;
 for(let i=0,count=n(r.controller.numComputedCollisions?.());i<count;i++){const hit=r.controller.computedCollision(i),normal=hit?.normal1;if(normal&&normal.y>.05&&(!groundNormal||normal.y>groundNormal.y))groundNormal={x:normal.x,y:normal.y,z:normal.z}}
 // Rapier can drift through a flat support when repeatedly moving a stationary
 // kinematic capsule. Correct only against a real support under the destination;
 // sloped/rotated surfaces remain entirely under Rapier's control.
 if(requested.y<=0&&v.y<0){
  // Look for a support whose top lies anywhere between where the character stands and where Rapier would
  // put it: a large step (slow frame, or the first move before Rapier's queries know the scene) must not
  // carry it through the top of a flat support, where it would stay embedded.
  const drop=-v.y,destination={...o,x:n(o.x)+v.x*64,y:n(o.y)+v.z*64,elevation3d:n(o.elevation3d)-drop/2};
  const support=supportBody3d(destination,entities||[...scene.actors.values()].map(actor=>actor.entity),drop*32+2.3);
  if(support&&!n(support.rotationX3d)&&!n(support.rotationZ3d)&&!hasAffinePose(support)){
   const top=n(support.elevation3d)+n(support.h,32)/64;
   v.y=Math.max(v.y,top-n(o.elevation3d));
  }
 }
 if(preview)return {movement:{x:v.x*64,y:v.z*64,z:v.y*64}};
 const p={x:position.x+v.x,y:position.y+v.y,z:position.z+v.z};
 r.body.setTranslation(p,true);r.body.setNextKinematicTranslation?.(p);
 o.x+=v.x*64;o.y+=v.z*64;o.elevation3d=n(o.elevation3d)+v.y;o.grounded3d=r.controller.computedGrounded();r.lastPosition=scenePosition(o);
 scene.world.propagateModifiedBodyPositionsToColliders?.();
 return {blockedX:Math.abs(v.x-requested.x)>.001,blockedY:Math.abs(v.z-requested.z)>.001,blockedZ:Math.abs(v.y-requested.y)>.001,grounded:o.grounded3d,ceiling:requested.y>0&&v.y<requested.y-.001,groundNormal,hits:[]};
}
// Flat geometry stays unchanged. Its presentation-origin correction is a
// collider-local translation, refreshed for both the frame sync and immediate queries.
function refreshFlatMeshOffsets3d(actor){
 if(!actor.flatMeshBindings?.length)return;
 const offset=meshColliderOffset3d(actor.entity);if(!offset)return;
 for(const {collider,center} of actor.flatMeshBindings)collider.setTranslationWrtParent({x:center.x+offset.x,y:center.y+offset.y,z:center.z+offset.z});
}
function refreshRapierQueryPoses3d(scene){
 // Keep checking live entities: scripts can mutate transforms between queries,
 // even in the same frame. Only skip propagation when no pose was modified.
 let dirty=false;
 for(const r of scene.actors.values()){
  const o=r.entity;if(!included(o))continue;
  const position=terrainPose(o),rotation=rotationQuaternion3d(o);
  if(changed(position,r.body.translation())){r.body.setTranslation(position,true);dirty=true}
  if(changed(rotation,r.lastRotation)){refreshFlatMeshOffsets3d(r);r.body.setRotation(rotation,true);r.lastRotation=rotation;dirty=true}
 }
 if(dirty)scene.world.propagateModifiedBodyPositionsToColliders?.();
}
export function canPlaceRapierBody3d(scene,o,pose,{ignore=null}={}){
 refreshRapierQueryPoses3d(scene);
 const candidate={...o,...pose},g=colliderGeometry3d(candidate),p=colliderPosition3d(candidate),q=rotationQuaternion3d(candidate),skin=.005;
 const shape=g.shape==='capsule'?new scene.api.Capsule(g.halfHeight,Math.max(.001,g.radius-skin)):g.shape==='sphere'?new scene.api.Ball(Math.max(.001,g.radius-skin)):new scene.api.Cuboid(Math.max(.001,g.w/2-skin),Math.max(.001,g.h/2-skin),Math.max(.001,g.d/2-skin));
 const v=g.offset,t={x:2*(q.y*v.z-q.z*v.y),y:2*(q.z*v.x-q.x*v.z),z:2*(q.x*v.y-q.y*v.x)};
 const position={x:p.x+v.x+q.w*t.x+q.y*t.z-q.z*t.y,y:p.y+v.y+q.w*t.y+q.z*t.x-q.x*t.z,z:p.z+v.z+q.w*t.z+q.x*t.y-q.y*t.x};
 for(const r of scene.actors.values())if(r.entity!==o&&r.entity!==ignore&&included(r.entity)&&r.collider.intersectsShape(shape,position,q))return false;
 return true;
}
export function moveRapierBody3d(scene,o,dx,dy,dz,options={}){
 const free={blockedX:false,blockedY:false,blockedZ:false,grounded:false,ceiling:false,hits:[]};
 if(!activeBody3d(o))return free;
 const r=scene.actors.get(o.id);
 if(o.collision3d===false||o.collider3d?.enabled===false||!r){
  // A collider rejected for shear must not quietly revert to an AABB.
  if(scene.skipped.has(o.id))return {...free,blockedX:true,blockedY:true,blockedZ:true};
  if(options.preview)return {...free,movement:{x:n(dx),y:n(dy),z:n(dz)}};
  o.x=n(o.x)+n(dx);o.y=n(o.y)+n(dy);o.elevation3d=n(o.elevation3d)+n(dz)/64;return free;
 }
 if(!r.controller){
  r.controller=scene.world.createCharacterController(.01);
  r.controller.setSlideEnabled(true);r.controller.setApplyImpulsesToDynamicBodies(false);
  // Arcade vehicles keep their authored steering. This controller sweeps their
  // oriented box; it does not introduce suspension or character autosteps.
 }
 return moveRapierCharacter3d(scene,o,dx,dy,dz,options);
}
export function raycastRapierScene3d(scene,origin,direction,entities,{exclude=null,maxDistance=45,target=()=>false}={}){
 const length=Math.hypot(...direction);if(!Number.isFinite(length)||!length||!Number.isFinite(maxDistance)||maxDistance<0)return null;
 refreshRapierQueryPoses3d(scene);
 const unit={x:direction[0]/length,y:direction[1]/length,z:direction[2]/length};
 const ray=new scene.api.Ray({x:origin[0],y:origin[1],z:origin[2]},unit);
 let nearest=null,distance=maxDistance;
 for(const o of entities){
  const isTarget=target(o);
  if(o===exclude||!activeBody3d(o)||(!solidBody3d(o)&&!isTarget))continue;
  const r=scene.actors.get(o.id);
  // Collider-local cast avoids the query pipeline's one-step latency when an
  // interaction opens a door immediately before a shot.
  let hit=-1;
  if(r&&included(o))hit=r.collider.castRay(ray,distance,true);
  else if(isTarget&&!scene.skipped.has(o.id)){
   const g=colliderGeometry3d(o),p=colliderPosition3d(o),q=rotationQuaternion3d(o);
   const shape=g.shape==='capsule'?new scene.api.Capsule(g.halfHeight,g.radius):g.shape==='sphere'?new scene.api.Ball(g.radius):new scene.api.Cuboid(g.w/2,g.h/2,g.d/2);
   const v=g.offset,t={x:2*(q.y*v.z-q.z*v.y),y:2*(q.z*v.x-q.x*v.z),z:2*(q.x*v.y-q.y*v.x)};
   const offset={x:v.x+q.w*t.x+q.y*t.z-q.z*t.y,y:v.y+q.w*t.y+q.z*t.x-q.x*t.z,z:v.z+q.w*t.z+q.x*t.y-q.y*t.x};
   hit=shape.castRay(ray,{x:p.x+offset.x,y:p.y+offset.y,z:p.z+offset.z},q,distance,true);
  }
  if(hit>=0&&hit<=distance){distance=hit;nearest=o;}
 }
 if(scene.nature){const tree=rayNature3d(scene,origin,unit,distance);if(tree&&tree.entity!==exclude&&entities.includes(tree.entity)){distance=tree.distance;nearest=tree.entity}}
 return nearest?{entity:nearest,distance,point:{x:(origin[0]+unit.x*distance)*64,y:(origin[2]+unit.z*distance)*64,z:(origin[1]+unit.y*distance)*64}}:null;
}
// Articulation drive (Unity ArticulationDrive): force = stiffness × (target − position) − damping × velocity,
// clamped to Force Limit, applied along the joint axis between the link and its parent.
function quatRotate(q,v){const t={x:2*(q.y*v.z-q.z*v.y),y:2*(q.z*v.x-q.x*v.z),z:2*(q.x*v.y-q.y*v.x)};return {x:v.x+q.w*t.x+q.y*t.z-q.z*t.y,y:v.y+q.w*t.y+q.z*t.x-q.x*t.z,z:v.z+q.w*t.z+q.x*t.y-q.y*t.x}}
function relativeAngle(a,b,axis){
 // Twist of b relative to a around the axis (radians), from the relative quaternion.
 const conj={x:-a.x,y:-a.y,z:-a.z,w:a.w},r={w:conj.w*b.w-conj.x*b.x-conj.y*b.y-conj.z*b.z,x:conj.w*b.x+conj.x*b.w+conj.y*b.z-conj.z*b.y,y:conj.w*b.y-conj.x*b.z+conj.y*b.w+conj.z*b.x,z:conj.w*b.z+conj.x*b.y-conj.y*b.x+conj.z*b.w};
 const p=r.x*axis.x+r.y*axis.y+r.z*axis.z;return 2*Math.atan2(p,r.w);
}
/** Inertia of a body about a world axis, from its principal inertia frame. @param {any} body @param {{x:number,y:number,z:number}} axis */
function axisInertia(body,axis){
 const principal=body.principalInertia?.(),frame=body.principalInertiaLocalFrame?.();
 if(!principal)return Math.max(1e-4,n(body.mass?.(),1)*.1);
 const world=frame?mulQuat(body.rotation(),frame):body.rotation();
 const local=quatRotate({x:-world.x,y:-world.y,z:-world.z,w:world.w},axis);
 return Math.max(1e-6,principal.x*local.x*local.x+principal.y*local.y*local.y+principal.z*local.z*local.z);
}
function mulQuat(a,b){return {w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z,x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w}}
const axisAngle=(/** @type {{x:number,y:number,z:number}} */a,/** @type {number} */angle)=>{const s=Math.sin(angle/2);return {x:a.x*s,y:a.y*s,z:a.z*s,w:Math.cos(angle/2)}};
/** The wheel object follows its Wheel Collider, like Unity's WheelCollider.GetWorldPose applied to the wheel:
 * at the end of the suspension, steered around the suspension direction and spun around its axle.
 * @param {any} v vehicle @param {number} i wheel index @param {any} w wheel entity @param {number} length suspension length @param {number} spin radians */
function placeWheel(v,i,w,length,spin){
 const body=v.chassis.body,t=body.translation(),q=body.rotation(),connection=v.controller.wheelChassisConnectionPointCs?.(i);if(!connection)return;
 const local={x:connection.x,y:connection.y-length,z:connection.z},world=quatRotate(q,local);
 const width=n(w.w,24)/64,height=n(w.h,24)/64,depth=n(w.depth3d,w.h||24)/64;
 w.x=(t.x+world.x-width/2)*64;w.y=(t.z+world.z-depth/2)*64;w.elevation3d=t.y+world.y-height/2;
 const steer=axisAngle({x:0,y:-1,z:0},n(v.controller.wheelSteering?.(i))),roll=axisAngle({x:1,y:0,z:0},n(spin));
 Object.assign(w,quaternionEuler3d(mulQuat(mulQuat(q,mulQuat(steer,roll)),v.rest?.[i]||{x:0,y:0,z:0,w:1})));
}
/** Replace this step's drive force/torque on a body (cleared and set again every step). @param {any} body @param {'Force'|'Torque'} kind @param {{x:number,y:number,z:number}} axis @param {number} amount */
function push(body,kind,axis,amount){body['reset'+kind+'s']?.(true);body['add'+kind]?.({x:axis.x*amount,y:axis.y*amount,z:axis.z*amount},true)}
/** Unity Articulation drive: a spring-damper toward Target, solved implicitly (stable at any stiffness, like
 * PhysX drives) and capped by Force Limit. Revolute: degrees around the axis; prismatic: metres along it.
 * @param {any} link @param {number} dt */
export function driveArticulation(link,dt){
 const c=link.entity.articulationBody;if(!on(c)||!(n(c.driveStiffness)>0||n(c.driveDamping)>0))return;
 const parent=link.parentActor.body,child=link.child.body,limit=Math.max(0,n(c.driveForceLimit,1000));
 const k=Math.max(0,n(c.driveStiffness)),d=Math.max(0,n(c.driveDamping));
 const pr=parent.rotation(),cr=child.rotation(),worldAxis=quatRotate(pr,link.axis);
 // Implicit Euler: Δv = dt·(k·error − d·v) / (m + dt·d + dt²·k), with m the effective mass along the drive.
 const implicit=(/** @type {number} */mass,/** @type {number} */error,/** @type {number} */speed)=>{
  const dv=dt*(k*error-d*speed)/(mass+dt*d+dt*dt*k);
  return Math.max(-limit*dt,Math.min(limit*dt,mass*dv));
 };
 if(link.type==='revolute'){
  link.start??=relativeAngle(pr,cr,link.axis);
  let error=n(c.driveTarget)*Math.PI/180-(relativeAngle(pr,cr,link.axis)-link.start);
  error=Math.atan2(Math.sin(error),Math.cos(error));
  const pw=parent.angvel(),cw=child.angvel(),speed=(cw.x-pw.x)*worldAxis.x+(cw.y-pw.y)*worldAxis.y+(cw.z-pw.z)*worldAxis.z;
  const parentFree=parent.isDynamic?.()!==false&&parent.bodyType?.()!==1;
  const inertia=parentFree?1/(1/axisInertia(child,worldAxis)+1/axisInertia(parent,worldAxis)):axisInertia(child,worldAxis);
  // Multibody links take user forces (their velocity is rebuilt from the joint coordinates, so impulses are lost).
  const torque=implicit(inertia,error,speed)/dt;
  push(child,'Torque',worldAxis,torque);if(parentFree)push(parent,'Torque',worldAxis,-torque);
 }else if(link.type==='prismatic'){
  const pp=parent.translation(),cp=child.translation();const along=(cp.x-pp.x)*worldAxis.x+(cp.y-pp.y)*worldAxis.y+(cp.z-pp.z)*worldAxis.z;link.start??=along;
  const pv=parent.linvel(),cv=child.linvel(),speed=(cv.x-pv.x)*worldAxis.x+(cv.y-pv.y)*worldAxis.y+(cv.z-pv.z)*worldAxis.z;
  const parentFree=parent.isDynamic?.()!==false&&parent.bodyType?.()!==1;
  const mc=Math.max(1e-4,n(child.mass?.(),1)),mp=Math.max(1e-4,n(parent.mass?.(),1)),mass=parentFree?1/(1/mc+1/mp):mc;
  const force=implicit(mass,n(c.driveTarget)-(along-link.start),speed)/dt;
  push(child,'Force',worldAxis,force);if(parentFree)push(parent,'Force',worldAxis,-force);
 }
}
export function stepRapierScene(scene,dt){
 const t=Math.min(.05,Math.max(0,n(dt)));if(!t)return;scene.world.timestep=t;
 if(scene.nature){scene.nature.time+=t;loadNatureColliders3d(scene)}
 // Wheel Colliders: torques and steer angle read from the components every step (scripts change them).
 for(const v of scene.vehicles||[]){
  v.wheels.forEach((w,i)=>{if(!on(w.wheelCollider))return;const k=wheelRapierSettings(w.wheelCollider,v.chassisMass);
   v.controller.setWheelEngineForce(i,k.engineForce);v.controller.setWheelBrake(i,k.brake);v.controller.setWheelSteering(i,k.steering)});
  v.controller.updateVehicle(t);
 }
 for(const a of scene.articulations||[])driveArticulation(a,t);
 // Gaia water: dynamic bodies float (lift for their submerged share) and are slowed by the water.
 const water=activeWaterQuery();
 if(water?.count)for(const r of scene.actors.values()){
  if(!r.isDynamic||r.isCharacter||!r.body)continue;
  const p=r.body.translation(),wet=water.at(p.x,p.z);if(!wet||wet.phase.frozen)continue;
  const half=Math.max(.05,r.height/2),submerged=(wet.level-(p.y-half))/(half*2);if(submerged<=0)continue;
  const mass=n(r.body.mass?.(),1),v=r.body.linvel(),g=Math.abs(n(scene.world.gravity?.y,-15))*n(r.body.gravityScale?.(),1);
  const k=buoyancy3d(submerged,g,r.entity.rigidbody3d?.buoyancy);
  r.body.applyImpulse({x:-v.x*k.horizontalDrag*mass*t,y:(k.lift-v.y*k.verticalDrag)*mass*t,z:-v.z*k.horizontalDrag*mass*t},true);
 }
 scene.world.step();
 for(const v of scene.vehicles||[])v.wheels.forEach((w,i)=>{
  const state=wheelState(w),rotation=n(v.controller.wheelRotation(i)),radius=Math.max(.01,n(w.wheelCollider.radius,.5));
  state.rpm=(rotation-state.rotation)/t/(2*Math.PI)*60;state.rotation=rotation;state.isGrounded=!!v.controller.wheelIsInContact(i);
  const length=n(v.controller.wheelSuspensionLength(i),radius),rest=Math.max(.001,n(w.wheelCollider.suspensionDistance,.3));state.suspensionCompression=Math.max(0,Math.min(1,1-length/rest));
  placeWheel(v,i,w,length,rotation);
 });
 for(const r of scene.actors.values()){if(!r.isDynamic)continue;const {body,entity:o,width,depth,height}=r,p=body.translation(),v=body.linvel();const oldAffine=Array.isArray(o.worldMatrix3d)?[...o.worldMatrix3d]:null,oldReference=Array.isArray(o.matrixReference3d)?[...o.matrixReference3d]:null;o.x=(p.x-width/2)*64;o.y=(p.z-depth/2)*64;o.elevation3d=p.y-height/2;
  if(o.rigidbody3d){o.rigidbody3d.vx=v.x*64;o.rigidbody3d.vy=v.y;o.rigidbody3d.vz=v.z*64;r.lastVelocity=velocity(o)}
  if(freeRotation(o)&&body.rotation){const rotation=body.rotation();Object.assign(o,quaternionEuler3d(rotation));r.lastRotation=rotation}
  if(oldAffine&&oldReference)updateAffineEditorPose3d(o,oldAffine,oldReference);
  r.lastPosition=scenePosition(o);
 }
 // The rigidbody pose is now synchronized. Report resting support in the
 // same public grounded3d field as the built-in solver. Evaluate after all
 // actors moved, otherwise dynamic-on-dynamic supports depend on loop order.
 const supports=[...scene.actors.values()].map(actor=>actor.entity);
 for(const actor of scene.actors.values())if(actor.isDynamic){
  const o=actor.entity;
  o.grounded3d=!!supportBody3d(o,supports,.3);
 }
}
export function disposeRapierScene(scene){releaseCollisionBackend3d(scene);if(activeScene===scene)activeScene=null;scene?.world?.free?.();scene?.actors?.clear?.();scene?.skipped?.clear?.();scene?.joints?.clear?.()}

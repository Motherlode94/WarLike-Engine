// @ts-check
// Unity Physics (3D) components that WarLike did not have yet:
//   Character Controller (see character-controller-3d.js), Box / Sphere / Capsule / Mesh / Wheel /
//   Terrain Collider, Hinge Joint, Fixed Joint, Articulation Body, Cloth (see cloth-3d.js).
// Sizes and positions are metres; Center is relative to the object's bounds centre, as the other
// WarLike 3D colliders. Rapier runs them (rapier-physics-3d.js); the built-in solver keeps its boxes.
import {fitCharacterController,defaultCharacterController} from './character-controller-3d.js';
import {glbVisualScale3d} from './glb-visual-transform-3d.js';
import {rotationQuaternion3d} from './collider-3d.js';

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;

export const defaultBoxCollider=()=>({enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,sizeX:0,sizeY:0,sizeZ:0,friction:.6,bounciness:0});
export const defaultSphereCollider=()=>({enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,radius:0,friction:.6,bounciness:0});
export const defaultCapsuleCollider=()=>({enabled:true,isTrigger:false,centerX:0,centerY:0,centerZ:0,radius:0,height:0,direction:'y',friction:.6,bounciness:0});
export const defaultMeshCollider=()=>({enabled:true,convex:false,isTrigger:false,friction:.6,bounciness:0});
export const defaultWheelCollider=()=>({enabled:true,mass:20,radius:.5,wheelDampingRate:.25,suspensionDistance:.3,centerX:0,centerY:0,centerZ:0,spring:35000,damper:4500,targetPosition:.5,forwardStiffness:1,sidewaysStiffness:1,motorTorque:0,brakeTorque:0,steerAngle:0});
export const defaultTerrainCollider=()=>({enabled:true,friction:.6,bounciness:0});
export const defaultHingeJoint3d=()=>({enabled:true,connectedId:0,anchorX:0,anchorY:0,anchorZ:0,axisX:1,axisY:0,axisZ:0,useLimits:false,minAngle:-90,maxAngle:90,useMotor:false,targetVelocity:90,motorForce:10,useSpring:false,spring:10,damper:1,targetPosition:0,enableCollision:false});
export const defaultFixedJoint3d=()=>({enabled:true,connectedId:0,enableCollision:false});
export const defaultArticulationBody=()=>({enabled:true,immovable:false,mass:1,jointType:'revolute',anchorX:0,anchorY:0,anchorZ:0,axisX:1,axisY:0,axisZ:0,useLimits:false,lowerLimit:-90,upperLimit:90,driveTarget:0,driveStiffness:0,driveDamping:0,driveForceLimit:1000,linearDamping:.05,angularDamping:.05});
export const defaultCloth=()=>({enabled:true,resolution:14,pin:'top',stretchingStiffness:1,bendingStiffness:.4,damping:.1,useGravity:true,externalAccelerationX:0,externalAccelerationY:0,externalAccelerationZ:0,randomAccelerationX:0,randomAccelerationY:0,randomAccelerationZ:0,collideWithColliders:true,friction:.5,color:'#c8584a',worldVelocityScale:.5});

const center={centerX:'Center X · m',centerY:'Center Y · m',centerZ:'Center Z · m'};
const material={friction:'Material · Friction (0–1)',bounciness:'Material · Bounciness (0–1)'};
export const unityPhysicsLabels=Object.freeze({
 characterController:{enabled:'Actif',slopeLimit:'Slope Limit · °',stepOffset:'Step Offset · m',skinWidth:'Skin Width · m',minMoveDistance:'Min Move Distance · m',...center,radius:'Radius · m',height:'Height · m',detectCollisions:'Detect Collisions'},
 boxCollider:{enabled:'Actif',isTrigger:'Is Trigger',...center,sizeX:'Size X · m (0 = taille de l’objet)',sizeY:'Size Y · m (0 = taille de l’objet)',sizeZ:'Size Z · m (0 = taille de l’objet)',...material},
 sphereCollider:{enabled:'Actif',isTrigger:'Is Trigger',...center,radius:'Radius · m (0 = ajusté à l’objet)',...material},
 capsuleCollider:{enabled:'Actif',isTrigger:'Is Trigger',...center,radius:'Radius · m (0 = ajusté)',height:'Height · m (0 = hauteur de l’objet)',direction:'Direction',...material},
 meshCollider:{enabled:'Actif',convex:'Convex',isTrigger:'Is Trigger (Convex seulement)',...material},
 wheelCollider:{enabled:'Actif',mass:'Mass · kg',radius:'Radius · m',wheelDampingRate:'Wheel Damping Rate',suspensionDistance:'Suspension Distance · m',...center,spring:'Suspension Spring · Spring (N/m)',damper:'Suspension Spring · Damper',targetPosition:'Suspension Spring · Target Position (0–1)',forwardStiffness:'Forward Friction · Stiffness',sidewaysStiffness:'Sideways Friction · Stiffness',motorTorque:'Motor Torque · N·m',brakeTorque:'Brake Torque · N·m',steerAngle:'Steer Angle · °'},
 terrainCollider:{enabled:'Actif',...material},
 hingeJoint3d:{enabled:'Actif',connectedId:'Connected Body · ID (0 = le monde)',anchorX:'Anchor X · m',anchorY:'Anchor Y · m',anchorZ:'Anchor Z · m',axisX:'Axis X',axisY:'Axis Y',axisZ:'Axis Z',useLimits:'Use Limits',minAngle:'Limits · Min °',maxAngle:'Limits · Max °',useMotor:'Use Motor',targetVelocity:'Motor · Target Velocity °/s',motorForce:'Motor · Force',useSpring:'Use Spring',spring:'Spring · Spring',damper:'Spring · Damper',targetPosition:'Spring · Target Position °',enableCollision:'Enable Collision'},
 fixedJoint3d:{enabled:'Actif',connectedId:'Connected Body · ID (0 = le monde)',enableCollision:'Enable Collision'},
 articulationBody:{enabled:'Actif',immovable:'Immovable (racine fixée)',mass:'Mass · kg',jointType:'Articulation Joint Type',anchorX:'Anchor X · m',anchorY:'Anchor Y · m',anchorZ:'Anchor Z · m',axisX:'Axis X',axisY:'Axis Y',axisZ:'Axis Z',useLimits:'Motion · Limited',lowerLimit:'Lower Limit (° ou m)',upperLimit:'Upper Limit (° ou m)',driveTarget:'Drive · Target (° ou m)',driveStiffness:'Drive · Stiffness',driveDamping:'Drive · Damping',driveForceLimit:'Drive · Force Limit',linearDamping:'Linear Damping',angularDamping:'Angular Damping'},
 cloth:{enabled:'Actif',resolution:'Résolution du maillage (points par côté)',pin:'Contraintes · bord fixé',stretchingStiffness:'Stretching Stiffness (0–1)',bendingStiffness:'Bending Stiffness (0–1)',damping:'Damping (0–1)',useGravity:'Use Gravity',externalAccelerationX:'External Acceleration X',externalAccelerationY:'External Acceleration Y',externalAccelerationZ:'External Acceleration Z',randomAccelerationX:'Random Acceleration X',randomAccelerationY:'Random Acceleration Y',randomAccelerationZ:'Random Acceleration Z',collideWithColliders:'Collisions · Sphere et Capsule Colliders',friction:'Friction (0–1)',color:'Couleur du tissu',worldVelocityScale:'World Velocity Scale (0–1)'}
});
export const unityPhysicsOptions=Object.freeze({
 capsuleCollider:{direction:[['x','X-Axis'],['y','Y-Axis'],['z','Z-Axis']]},
 articulationBody:{jointType:[['fixed','Fixed Joint'],['prismatic','Prismatic Joint'],['revolute','Revolute Joint'],['spherical','Spherical Joint']]},
 cloth:{pin:[['top','Bord haut'],['corners','Deux coins hauts'],['left','Bord gauche'],['none','Aucun (tombe librement)']]}
});
export const unityPhysicsComponentIds=Object.freeze(['characterController','boxCollider','sphereCollider','capsuleCollider','meshCollider','wheelCollider','terrainCollider','hingeJoint3d','fixedJoint3d','articulationBody','cloth']);

/** Component data fitted to the object when added, as Unity fits a new collider to the mesh bounds.
 * @param {string} id @param {any} object */
export function createUnityPhysicsComponent(id,object){
 if(id==='characterController')return object?fitCharacterController(object):defaultCharacterController();
 /** @type {Record<string,()=>any>} */
 const factories={boxCollider:defaultBoxCollider,sphereCollider:defaultSphereCollider,capsuleCollider:defaultCapsuleCollider,meshCollider:defaultMeshCollider,wheelCollider:defaultWheelCollider,terrainCollider:defaultTerrainCollider,hingeJoint3d:defaultHingeJoint3d,fixedJoint3d:defaultFixedJoint3d,articulationBody:defaultArticulationBody,cloth:defaultCloth};
 return factories[id]?.()??null;
}

/** Object bounds in metres (width x, height y, depth z). @param {any} o */
const extent=o=>({x:Math.max(.015625,n(o.w,32)/64),y:Math.max(.015625,n(o.h,32)/64),z:Math.max(.015625,n(o.depth3d,o.h||32)/64)});

/**
 * @typedef {{component:string,kind:'box'|'sphere'|'capsule'|'mesh',isTrigger:boolean,center:{x:number,y:number,z:number},
 *   half?:{x:number,y:number,z:number},radius?:number,halfHeight?:number,direction?:'x'|'y'|'z',convex?:boolean,friction:number,bounciness:number}} ColliderShape3d
 */
/** The Unity colliders of an object (empty when it only has the WarLike Collider 3D or none).
 * @param {any} o @returns {ColliderShape3d[]} */
export function unityColliderShapes3d(o){
 /** @type {ColliderShape3d[]} */const shapes=[];if(!o)return shapes;
 const e=extent(o),c=(/** @type {any} */v)=>({x:n(v.centerX),y:n(v.centerY),z:n(v.centerZ)}),mat=(/** @type {any} */v)=>({friction:Math.min(2,Math.max(0,n(v.friction,.6))),bounciness:Math.min(1,Math.max(0,n(v.bounciness)))});
 if(on(o.boxCollider)){const b=o.boxCollider;shapes.push({component:'boxCollider',kind:'box',isTrigger:b.isTrigger===true,center:c(b),half:{x:(n(b.sizeX)>0?n(b.sizeX):e.x)/2,y:(n(b.sizeY)>0?n(b.sizeY):e.y)/2,z:(n(b.sizeZ)>0?n(b.sizeZ):e.z)/2},...mat(b)})}
 if(on(o.sphereCollider)){const s=o.sphereCollider;shapes.push({component:'sphereCollider',kind:'sphere',isTrigger:s.isTrigger===true,center:c(s),radius:n(s.radius)>0?n(s.radius):Math.max(e.x,e.y,e.z)/2,...mat(s)})}
 if(on(o.capsuleCollider)){
  const s=o.capsuleCollider,direction=['x','y','z'].includes(s.direction)?s.direction:'y';
  const along=/** @type {any} */(e)[direction],across=Math.min(...['x','y','z'].filter(k=>k!==direction).map(k=>/** @type {any} */(e)[k]));
  const height=n(s.height)>0?n(s.height):along,radius=Math.min(n(s.radius)>0?n(s.radius):across/2,height/2);
  shapes.push({component:'capsuleCollider',kind:'capsule',isTrigger:s.isTrigger===true,center:c(s),radius,halfHeight:Math.max(0,height/2-radius),direction,...mat(s)});
 }
 if(on(o.meshCollider)){const m=o.meshCollider;shapes.push({component:'meshCollider',kind:'mesh',isTrigger:m.isTrigger===true&&m.convex===true,convex:m.convex===true,center:{x:0,y:0,z:0},...mat(m)})}
 return shapes;
}
/** @param {any} o */
export const hasUnityCollider3d=o=>unityColliderShapes3d(o).length>0;
/** Every Unity collider of the object is a trigger: it never blocks a move. @param {any} o */
export function triggerOnly3d(o){const shapes=unityColliderShapes3d(o);return shapes.length>0&&shapes.every(s=>s.isTrigger)}

// ---- Mesh Collider geometry -----------------------------------------------------------------
// The GLB of the object, placed exactly as the renderer draws it (per-axis fit to the bounds).
// Loaded before the physics world is built (prepareMeshColliders3d), then read synchronously.
/** @type {Map<string,{status:'ready',vertices:Float32Array,normalizedSize:number[]}|{status:'error',message:string}>} */
const meshSources=new Map();
/** @type {((id:string)=>Promise<any>)|null} */
let geometryLoader=null;
/** The GLB loader (real-models-3d.js getModelGeometry), injected so this module stays free of asset code. @param {(id:string)=>Promise<any>} loader */
export function setMeshColliderLoader(loader){geometryLoader=loader}
/** @param {any} o */
const meshSourceId=o=>String(o.model3dId||o.assetId||'');
/** Load the meshes of every Mesh Collider of the scene. @param {any[]} entities */
export async function prepareMeshColliders3d(entities){
 const ids=[...new Set((entities||[]).filter(o=>on(o.meshCollider)&&meshSourceId(o)).map(meshSourceId))].filter(id=>!meshSources.has(id));
 await Promise.all(ids.map(async id=>{
  if(!geometryLoader){meshSources.set(id,{status:'error',message:'chargeur de modèles indisponible'});return}
  try{
   const data=await geometryLoader(id),parts=data?.parts||[],count=parts.reduce((/** @type {number} */t,/** @type {any} */p)=>t+p.vertices.length/6,0);
   if(!count)throw Error('modèle sans triangles');
   const vertices=new Float32Array(count*3);let k=0;
   for(const part of parts)for(let i=0;i<part.vertices.length;i+=6){vertices[k++]=part.vertices[i];vertices[k++]=part.vertices[i+1];vertices[k++]=part.vertices[i+2]}
   meshSources.set(id,{status:'ready',vertices,normalizedSize:data.normalizedSize||[1,1,1]});
  }catch(error){meshSources.set(id,{status:'error',message:String(/** @type {any} */(error)?.message||error)})}
 }));
}
/** Register already-parsed geometry (tests, procedural meshes). @param {string} id @param {Float32Array} vertices triangle list, xyz @param {number[]} [normalizedSize] */
export function setMeshColliderSource(id,vertices,normalizedSize=[1,1,1]){meshSources.set(String(id),{status:'ready',vertices,normalizedSize})}
export function clearMeshColliderSources(){meshSources.clear()}
/** Collider-local correction for a flat mesh's visual handle origin. Re-evaluate after rotation. @param {any} o */
export function meshColliderOffset3d(o){
 const source=meshSources.get(meshSourceId(o));
 if(source?.status!=='ready'||!source.normalizedSize.includes(0))return null;
 const delta=(Math.max(.2,n(o.h,32)/64)-n(o.h,32)/64)/2;
 const q=rotationQuaternion3d(o),x=-q.x,y=-q.y,z=-q.z,w=q.w;
 const t=[-2*z*delta,0,2*x*delta];
 return {x:w*t[0]+y*t[2],y:delta+z*t[0]-x*t[2],z:w*t[2]-y*t[0]};
}
/** Triangle list of the object's mesh, in metres, relative to the body centre; apply the returned collider-local offset separately.
 * @param {any} o @returns {{vertices:Float32Array,indices:Uint32Array,offset:{x:number,y:number,z:number}|null}} */
export function meshColliderTriangles3d(o){
 const id=meshSourceId(o);
 if(!id)throw Error('Mesh Collider sans maillage : ajoute un modèle GLB à l’objet ou utilise un Box Collider.');
 const source=meshSources.get(id);
 if(!source)throw Error('Mesh Collider : maillage '+id+' pas encore chargé.');
 if(source.status==='error')throw Error('Mesh Collider : '+source.message);
 // A flat model (a plane) has a normalized size of 0 on one axis: its vertices are all 0 there.
 const e=extent(o),flat=source.normalizedSize.includes(0),fit=(/** @type {number} */size,/** @type {number} */normalized)=>normalized>1e-6?size/normalized:1;
 // Flat GLBs use the same visual handle bounds as objectBounds3d. The source
 // vertices stay exactly planar; only the body's local origin offset is fitted.
 const scale=flat?glbVisualScale3d({w:Math.max(.25,n(o.w,32)/64),h:Math.max(.2,n(o.h,32)/64),d:Math.max(.25,n(o.depth3d,n(o.w,32)*.8)/64)},source.normalizedSize):[fit(e.x,source.normalizedSize[0]),fit(e.y,source.normalizedSize[1]),fit(e.z,source.normalizedSize[2])];
 const vertices=new Float32Array(source.vertices.length),indices=new Uint32Array(source.vertices.length/3);
 for(let i=0;i<source.vertices.length;i++)vertices[i]=source.vertices[i]*scale[i%3];
 for(let i=0;i<indices.length;i++)indices[i]=i;
 return {vertices,indices,offset:meshColliderOffset3d(o)};
}

// ---- Wheel Collider runtime values (read by scripts) ---------------------------------------
/** @param {any} o @returns {{isGrounded:boolean,rpm:number,rotation:number,suspensionCompression:number}} */
export function wheelState(o){o._wheelCollider??={isGrounded:false,rpm:0,rotation:0,suspensionCompression:0};return o._wheelCollider}

/** Rapier suspension values for a Unity Wheel Collider on a chassis of `chassisMass` kg.
 * Rapier (as Bullet) multiplies stiffness and damping by the chassis mass; Unity's are in N/m and N·s/m.
 * @param {any} w @param {number} chassisMass */
export function wheelRapierSettings(w,chassisMass){
 const mass=Math.max(.1,n(chassisMass,1)),radius=Math.max(.01,n(w.radius,.5));
 return {radius,restLength:Math.max(.001,n(w.suspensionDistance,.3)),stiffness:Math.max(0,n(w.spring,35000))/mass,damping:Math.max(0,n(w.damper,4500))/mass,
  engineForce:n(w.motorTorque)/radius,brake:Math.max(0,n(w.brakeTorque))/radius/Math.max(1,mass/20),steering:n(w.steerAngle)*Math.PI/180,
  frictionSlip:Math.max(0,n(w.forwardStiffness,1))*10.5,sideStiffness:Math.max(0,n(w.sidewaysStiffness,1))};
}

/** Articulation chains: each Articulation Body and the nearest ancestor that has one. @param {any[]} entities */
export function articulationLinks(entities){
 const byId=new Map((entities||[]).map(o=>[o.id,o])),links=[];
 for(const o of entities||[]){
  if(!on(o.articulationBody))continue;
  let parent=byId.get(o.parentId),guard=0;
  while(parent&&!on(parent.articulationBody)&&guard++<64)parent=byId.get(parent.parentId);
  links.push({body:o,parent:parent&&on(parent.articulationBody)?parent:null});
 }
 return links;
}

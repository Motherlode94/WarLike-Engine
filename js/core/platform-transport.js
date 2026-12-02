// @ts-check
// PHY.02 — Transport on moving platforms, for platforms moved outside the solver: a script
// (transform.position, Translate, MovePosition on a kinematic body), an animation or a Timeline.
// Each physics frame compares every Kinematic Rigidbody (2D) / kinematic Rigidbody (3D) with where
// it stood after the previous frame, and moves the bodies that rested on it by the same amount.
// Riders: Dynamic Rigidbody 2D; in 3D, dynamic Rigidbodies and Character Controllers. Stacks travel
// together, walls still stop riders, a body going up (a jump) is not carried. Translation only.
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
import {platformRiders2d,carryRiders2d,colliderRect2d,solidCollider2d} from './physics-2d.js';
import {activeBody3d,solidBody3d,supportBody3d,moveBody3d} from './collision-3d.js';
import {characterBody3d} from './collider-3d.js';

const n=(/** @type {any} */v)=>Number.isFinite(Number(v))?Number(v):0;
// Beyond this, the platform was placed elsewhere (respawn, teleport): nothing is carried.
const TELEPORT_2D=512,TELEPORT_3D=8;
/** @type {WeakMap<object,{x:number,y:number,z:number}>} */
const last2d=new WeakMap(),last3d=new WeakMap();

const kinematic2d=(/** @type {SceneObject} */o)=>o.rigidbody2d?.enabled===true&&o.rigidbody2d.bodyType==='kinematic'&&o.platformMotion?.enabled!==true&&o.enabled!==false&&!o._sequenceDestroyed;
const kinematic3d=(/** @type {SceneObject} */o)=>o.rigidbody3d?.enabled===true&&o.rigidbody3d.kinematic===true&&o.platformMotion?.enabled!==true&&!characterBody3d(o)&&activeBody3d(o);

/** Moves the riders of 2D kinematic platforms moved since the last call. @param {SceneObject[]} entities */
export function transportMovedPlatforms2d(entities){
 for(const platform of entities){
  if(!kinematic2d(platform))continue;
  const before=last2d.get(platform);if(!before||!solidCollider2d(platform))continue;
  const dx=n(platform.x)-before.x,dy=n(platform.y)-before.y;
  if(!(Math.abs(dx)+Math.abs(dy)>1e-9)||Math.hypot(dx,dy)>TELEPORT_2D)continue;
  const now=colliderRect2d(platform),riders=platformRiders2d(platform,entities,{...now,x:now.x-dx,y:now.y-dy});
  carryRiders2d(riders,dx,dy,entities,platform);
 }
}
/** Remembers where each 2D kinematic platform stands at the end of a physics frame. @param {SceneObject[]} entities */
export function rememberPlatforms2d(entities){for(const o of entities)if(kinematic2d(o))last2d.set(o,{x:n(o.x),y:n(o.y),z:0})}

const rider3d=(/** @type {SceneObject} */o)=>{
 if(!activeBody3d(o)||o.platformMotion?.enabled===true)return false;
 const rb=o.rigidbody3d,character=characterBody3d(o);
 if(!character&&!(rb?.enabled&&!rb.kinematic))return false;
 return n(character?o._verticalVelocity:rb?.vy)<=1/64;
};
/** Moves the riders of 3D kinematic platforms moved since the last call. @param {SceneObject[]} entities */
export function transportMovedPlatforms3d(entities){
 for(const platform of entities){
  if(!kinematic3d(platform)||!solidBody3d(platform))continue;
  const before=last3d.get(platform);if(!before)continue;
  const dx=n(platform.x)-before.x,dy=n(platform.y)-before.y,dz=n(platform.elevation3d)-before.z;
  if(!(Math.abs(dx)+Math.abs(dy)+Math.abs(dz)*64>1e-9)||Math.hypot(dx/64,dy/64,dz)>TELEPORT_3D)continue;
  // Where the platform stood: riders rested on that top. Stacked riders rest on a carried rider.
  const ghost=/** @type {SceneObject} */({...platform,x:before.x,y:before.y,elevation3d:before.z});
  /** @type {SceneObject[]} */
  const riders=[];let bases=[ghost];
  const candidates=entities.filter(o=>o!==platform&&rider3d(o)&&!descendantOf(o,platform,entities));
  while(bases.length){const next=[];for(const o of candidates){if(riders.includes(o))continue;const support=supportBody3d(o,bases,2.3);if(support){riders.push(o);next.push(o)}}bases=next}
  if(!riders.length)continue;
  const travelling=new Set([platform,...riders]),obstacles=entities.filter(o=>!travelling.has(o));
  for(const rider of riders){moveBody3d(rider,dx,dy,dz*64,[rider,...obstacles],{recover:false});if(characterBody3d(rider))rider.grounded3d=true}
 }
}
/** @param {SceneObject[]} entities */
export function rememberPlatforms3d(entities){for(const o of entities)if(kinematic3d(o))last3d.set(o,{x:n(o.x),y:n(o.y),z:n(o.elevation3d)})}

/** @param {SceneObject} o @param {SceneObject} root @param {SceneObject[]} entities */
function descendantOf(o,root,entities){const seen=new Set();let id=o.parentId;while(id!=null&&!seen.has(id)){if(id===root.id)return true;seen.add(id);id=entities.find(e=>e.id===id)?.parentId}return false}

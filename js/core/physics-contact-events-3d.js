// @ts-check
// Unity 3D contact messages: OnCollisionEnter / Stay / Exit and OnTriggerEnter / Stay / Exit.
// With Rapier, contacts come from its narrow phase (touching manifolds) and sensor intersections.
// With the built-in physics, the colliders' boxes are compared (an approximation, noted in the docs).
// As in Unity, a pair is reported only when one of the two moves under physics or by a Character
// Controller; two static colliders never send messages.
import {collisionBox3d,boxesOverlap3d,activeBody3d} from './collision-3d.js';
import {hasUnityCollider3d,triggerOnly3d} from './unity-physics-3d.js';

/** @typedef {{kind:'collision'|'trigger',stage:'enter'|'stay'|'exit',ownerId:number,otherId:number,otherName:string,dimension:'3d'}} ContactEvent3d */
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;
/** @param {any} o */
const mover=o=>on(o.rigidbody3d)&&!o.rigidbody3d.kinematic||on(o.characterController)||on(o.articulationBody)&&o.articulationBody.immovable!==true||o.rigidbody3d?.kinematic===true&&on(o.rigidbody3d);
/** @param {any} o */
const hasCollider=o=>hasUnityCollider3d(o)||on(o.characterController)||on(o.collider3d)||on(o.rigidbody3d);
/** @param {any} o */
const isTrigger=o=>triggerOnly3d(o)||o.collider3d?.isTrigger===true;
const key=(/** @type {string} */kind,/** @type {number} */a,/** @type {number} */b)=>kind+':'+Math.min(a,b)+':'+Math.max(a,b);

export class ContactEvents3d{
 constructor(){/** @type {Map<string,{kind:'collision'|'trigger',a:any,b:any}>} */this.previous=new Map()}
 reset(){this.previous.clear()}
 /** @param {any[]} entities @param {any} [rapierScene] @returns {ContactEvent3d[]} */
 update(entities,rapierScene=null){
  const current=rapierScene?this.rapierPairs(rapierScene):this.boxPairs(entities||[]);
  /** @type {ContactEvent3d[]} */const events=[];
  const emit=(/** @type {{kind:'collision'|'trigger',a:any,b:any}} */pair,/** @type {'enter'|'stay'|'exit'} */stage)=>{
   for(const [self,other] of [[pair.a,pair.b],[pair.b,pair.a]])events.push({kind:pair.kind,stage,ownerId:self.id,otherId:other.id,otherName:String(other.name||other.type||'GameObject'),dimension:'3d'});
  };
  for(const [k,pair] of current)emit(pair,this.previous.has(k)?'stay':'enter');
  for(const [k,pair] of this.previous)if(!current.has(k))emit(pair,'exit');
  this.previous=current;return events.slice(0,256);
 }
 /** @param {any} scene */
 rapierPairs(scene){
  /** @type {Map<string,{kind:'collision'|'trigger',a:any,b:any}>} */const pairs=new Map();
  const world=scene.world,owner=(/** @type {any} */collider)=>scene.colliderEntities.get(collider.handle);
  for(const r of scene.actors.values()){
   const a=r.entity;if(!mover(a)||!activeBody3d(a))continue;
   for(const collider of [r.collider,...(r.extraColliders||[])]){
    if(!collider)continue;
    world.intersectionPairsWith?.(collider,(/** @type {any} */other)=>{const b=owner(other);if(b&&b!==a&&activeBody3d(b))pairs.set(key('trigger',a.id,b.id),{kind:'trigger',a,b})});
    world.contactPairsWith?.(collider,(/** @type {any} */other)=>{
     const b=owner(other);if(!b||b===a||!activeBody3d(b))return;
     let touching=false;world.contactPair?.(collider,other,(/** @type {any} */manifold)=>{if(manifold.numContacts()>0)touching=true});
     if(touching&&!pairs.has(key('trigger',a.id,b.id)))pairs.set(key('collision',a.id,b.id),{kind:'collision',a,b});
    });
   }
  }
  return pairs;
 }
 /** @param {any[]} entities */
 boxPairs(entities){
  /** @type {Map<string,{kind:'collision'|'trigger',a:any,b:any}>} */const pairs=new Map();
  const objects=entities.filter(o=>activeBody3d(o)&&o.id!=null&&o.collision3d!==false&&hasCollider(o));
  const grow=(/** @type {any} */box,/** @type {number} */d)=>({x:box.x-d,y:box.y-d,z:box.z-d,w:box.w+2*d,d:box.d+2*d,h:box.h+2*d});
  for(const a of objects){
   if(!mover(a))continue;const ab=collisionBox3d(a);
   for(const b of objects){
    if(b===a||mover(b)&&b.id<a.id)continue;
    const trigger=isTrigger(a)||isTrigger(b);
    if(!boxesOverlap3d(trigger?ab:grow(ab,1.5),collisionBox3d(b)))continue;
    const kind=trigger?'trigger':'collision';pairs.set(key(kind,a.id,b.id),{kind,a,b});
   }
  }
  return pairs;
 }
}
export const physicsContactEvents3d=new ContactEvents3d();

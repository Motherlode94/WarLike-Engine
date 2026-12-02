// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {{kind:'trigger'|'collision',a:SceneObject,b:SceneObject}} ContactPair2d */
/** @typedef {{kind:string,stage:'enter'|'stay'|'exit',ownerId:number,otherId:number,otherName:string}} ContactEvent2d */
// Deterministic 2D contact state machine for Engine Play and Web exports.
// Tracks collider pairs across completed simulation frames, not editor frames.
import {solidCollider2d,collisionLayersAllow2d} from './physics-2d.js';
import {tilemapColliders2d} from './tilemap-2d.js';
import {colliderShape2d,colliderSeparation2d,collider2dOf} from './collider-shapes-2d.js';
import {compositeParts2d,unitySegments2d} from './unity-physics-2d.js';
import {boxSegmentPush,segmentColliders2d} from './physics-2d-unity.js';
import {activeRapierScene2d,rapierContactPairs2d} from './rapier-physics-2d.js';
/**
 * @param {SceneObject} o
 */
const box=o=>colliderShape2d(o);
/**
 * @param {any} a
 * @param {any} b
 * @returns {boolean}
 */
const touches=(a,b)=>colliderSeparation2d(a,b)<=.12;
/**
 * @param {any} a
 * @param {any} b
 * @returns {boolean}
 */
const overlaps=(a,b)=>colliderSeparation2d(a,b)<-1e-5;
/**
 * @param {SceneObject} e
 * @returns {boolean}
 */
const involved=e=>e.enabled!==false&&!e._sequenceDestroyed&&collider2dOf(e)?.enabled!==false;
/**
 * @param {SceneObject} e
 * @returns {boolean}
 */
const dynamic=e=>e.type==='player'||e.type==='character'||e.controller2d||e.rigidbody2d?.enabled||e.playable2d;
/**
 * @param {string} kind
 * @param {number} a
 * @param {number} b
 * @returns {string}
 */
const key=(kind,a,b)=>kind+':'+Math.min(a,b)+':'+Math.max(a,b);
export class ContactEvents2d {
 constructor(){/** @type {Map<string,ContactPair2d>} */this.previous=new Map();}
 reset(){this.previous.clear();}
 /**
  * @param {SceneObject[]|null|undefined} entities
  * @returns {ContactEvent2d[]}
  */
 update(entities){
  // Objects with a body shape; tiles, composite rectangles and segment colliders are checked separately.
  const objects=(entities||[]).filter(e=>involved(e)&&e.id!=null&&!e.tilemap2d&&(collider2dOf(e)||solidCollider2d(e)||!(e.compositeCollider2d||e.customCollider2d||e.tilemapCollider2d||e.edgeCollider2d||e.polygonCollider2d)));
  const solids=objects.filter(e=>solidCollider2d(e));
  const cells=[...tilemapColliders2d((entities||[]).filter(involved)),...compositeParts2d((entities||[]).filter(involved))];
  const solidSegments=segmentColliders2d(entities||[],null),triggerSegments=unitySegments2d(entities||[],null,{triggers:true});
  // Rapier 2D: the contacts and sensor overlaps of the physics world itself (rotated shapes included).
  const rapier=activeRapierScene2d();
  /** @type {Map<string,ContactPair2d>} */
  const current=rapier?rapierContactPairs2d(rapier):new Map();
  /** @type {ContactEvent2d[]} */
  const events=[];
  if(!rapier)for(let i=0;i<objects.length;i++){
   const a=objects[i],ab=box(a);
   for(let j=i+1;j<objects.length;j++){
    const b=objects[j];if(!dynamic(a)&&!dynamic(b)||!collisionLayersAllow2d(a,b))continue;
    const trigger=collider2dOf(a)?.isTrigger||collider2dOf(b)?.isTrigger;
    if(trigger?!overlaps(ab,box(b)):!(solidCollider2d(a)&&solidCollider2d(b)&&touches(ab,box(b))))continue;
    const kind=trigger?'trigger':'collision',k=key(kind,a.id,b.id);
    current.set(k,{kind,a,b});
   }
   if(!dynamic(a))continue;
   const aTrigger=!!collider2dOf(a)?.isTrigger,owner=(/** @type {number} */id,/** @type {any} */fallback)=>(entities||[]).find(e=>e.id===id)||fallback;
   for(const cell of cells){
    if(cell.id===a.id||!collisionLayersAllow2d(a,cell))continue;
    // A trigger tile or composite (or a trigger body) reports OnTrigger…; solid ones OnCollision…
    const trigger=cell.collider2d.isTrigger||aTrigger;
    if(trigger?!overlaps(ab,box(cell)):!touches(ab,box(cell)))continue;
    const kind=trigger?'trigger':'collision',k=key(kind,a.id,cell.id);
    if(!current.has(k))current.set(k,{kind,a,b:owner(cell.id,cell)});
   }
   // Edge, Polygon and Custom Collider 2D, composite outlines: touching (solid) or crossing (trigger).
   const grown={x:ab.x-.12,y:ab.y-.12,w:ab.w+.24,h:ab.h+.24};
   for(const [list,kind] of /** @type {Array<[any[],'collision'|'trigger']>} */([[aTrigger?[]:solidSegments,'collision'],[triggerSegments,'trigger']])){
    for(const seg of list){
     if(seg.owner===a||seg.owner.id==null||!boxSegmentPush(kind==='trigger'?ab:grown,seg))continue;
     const k=key(kind,a.id,seg.owner.id);if(!current.has(k))current.set(k,{kind,a,b:seg.owner});
    }
   }
  }
  const emit=(/** @type {ContactPair2d} */pair,/** @type {'enter'|'stay'|'exit'} */stage)=>{
   for(const [self,other] of [[pair.a,pair.b],[pair.b,pair.a]]){
    events.push({kind:pair.kind,stage,ownerId:self.id,otherId:other.id,otherName:String(other.name||other.type||'GameObject')});
   }
  };
  for(const [k,pair] of current)emit(pair,this.previous.has(k)?'stay':'enter');
  for(const [k,pair] of this.previous)if(!current.has(k))emit(pair,'exit');
  this.previous=current;return events.slice(0,256);
 }
}
export const physicsContactEvents2d=new ContactEvents2d();

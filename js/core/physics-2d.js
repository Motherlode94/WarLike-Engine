// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {import('../../types/scene-object').Box2D} Box2D */
/**
 * @typedef {{blockedX:boolean,blockedY:boolean,grounded:boolean,ceiling:boolean,hits:number[],movement?:{x:number,y:number,z:number}}} MoveResult2d
 */
import {moveBody3d,solidBody3d,supportBody3d,activeBody3d} from './collision-3d.js';
import {primeUnityJoints2d,isOneWay2d,oneWayBlocks2d,resolveSegments2d,applyEffectors2d,surfaceCarry2d,solveUnityJoints2d} from './physics-2d-unity.js';
import {colliderShape2d,colliderDepenetration2d,colliderSweep2d,collider2dOf} from './collider-shapes-2d.js';
import {compositeParts2d,colliderLayers2d} from './unity-physics-2d.js';
import {collisionBackend2d} from './collision-backend-2d.js';
import {applyPhysicsTools2d,solveJoint2d} from './physics-tools-2d.js';
export {colliderShape2d} from './collider-shapes-2d.js';
import {getAsset} from '../assets/catalog.js';
import {tilemapColliders2d} from './tilemap-2d.js';
/**
 * @param {unknown} v
 * @param {number} [d]
 * @returns {number}
 */
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
/**
 * @param {number} v
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const defaultCollider2d=()=>({enabled:true,shape:'box',radius:0,isTrigger:false,offsetX:0,offsetY:0,width:0,height:0,layer:0,mask:4294967295});
// linearDamping, angularDamping, freezeRotation and angularVelocity are used by Rapier 2D (the built-in solver does not rotate bodies).
export const defaultRigidbody2d=()=>({enabled:true,bodyType:'dynamic',mass:1,gravity:980,gravityScale:1,restitution:0,friction:.8,vx:0,vy:0,linearDamping:0,angularDamping:.05,angularVelocity:0});
export const defaultController2d=()=>({mode:'auto',walkSpeed:190,sprintSpeed:295,jumpSpeed:430,coyoteTime:.1,jumpBuffer:.12});
/**
 * @param {SceneObject|null|undefined} o
 * @returns {boolean}
 */
export const actor2d=o=>!!o?.controller2d||o?.type==='player'||o?.type==='character'||getAsset(o?.assetId)?.category==='Characters';
/**
 * @param {SceneObject|null|undefined} player
 * @param {SceneObject[]} entities
 * @returns {'platformer'|'topDown'}
 */
export function controllerMode2d(player,entities){
 const mode=player?.controller2d?.mode;
 if(mode==='platformer'||mode==='topDown')return mode;
 return getAsset(player?.assetId)?.pack==='platformer-art-deluxe'||entities.some(o=>{const a=getAsset(o.assetId);return a?.pack==='platformer-art-deluxe'&&a.category==='Terrain'})?'platformer':'topDown';
}
// Older colliders without a shape remain axis-aligned boxes.
/**
 * @param {SceneObject} o
 * @returns {Box2D}
 */
export function colliderRect2d(o){const {x,y,w,h}=colliderShape2d(o);return {x,y,w,h}}
// Layer 0..31 and unsigned bit mask. Older scenes without these fields collide normally.
/**
 * @param {SceneObject} a
 * @param {SceneObject} b
 * @returns {boolean}
 */
export function collisionLayersAllow2d(a,b){
 const layer=(/** @type {SceneObject} */o)=>{const v=colliderLayers2d(o).layer;return v>=0&&v<32?v:0};
 const mask=(/** @type {SceneObject} */o)=>{const v=colliderLayers2d(o).mask;return v>=0&&v<=4294967295?v>>>0:4294967295};
 return !!(mask(a)&(1<<layer(b)))&&!!(mask(b)&(1<<layer(a)));
}
/**
 * @param {SceneObject|null|undefined} o
 * @returns {boolean}
 */
export function solidCollider2d(o){
 if(!o||o.enabled===false||o._sequenceDestroyed||o.sequenceEnabled===false||o.lightType||o.audioEnabled)return false;
 if(o.tilemap2d)return false; // Solid cells are individual collision rectangles.
 const c=collider2dOf(o);
 // Edge, Polygon, Custom, Composite and Tilemap Collider 2D (and colliders merged into a composite)
 // collide through their own segments or cells, not through a box of the object.
 if(!c&&(o.edgeCollider2d||o.polygonCollider2d||o.customCollider2d||o.compositeCollider2d||o.tilemapCollider2d||o.boxCollider2d||o.circleCollider2d||o.capsuleCollider2d))return false;
 if(o.collision2d===false)return false; // Explicit 2D opt-out, independent of 3D collision flags.
 if(c)return c.enabled!==false&&!c.isTrigger;
 if(o.collision3d===false)return false;
 if(o.collision3d===true||o.solid2d===true||o.type==='object')return true;
 const a=getAsset(o.assetId);
 if(a?.category==='Terrain')return a.pack!=='tiny-dungeon'||['free-tiny-dungeon-tile-0014','free-tiny-dungeon-tile-0028'].includes(a.id);
 if(a?.category==='Buildings')return o.buildCollision!==false&&!['construction','destroyed'].includes(o.buildState);
 return a?.category==='Props'&&(/crate|barrel|wall|sandbag|fence|rock|stone|palisade|barrier|box/i.test(a.id));
}
/**
 * @param {SceneObject} body
 * @param {number} dx
 * @param {number} dy
 * @param {SceneObject[]} entities
 * @param {{preview?:boolean}} [options]
 * @returns {MoveResult2d}
 */
export function moveBody2d(body,dx,dy,entities,{preview=false}={}){
 // Play on Rapier 2D: the sweep goes through the physics world (rotated shapes, polygons, joints).
 const backend=collisionBackend2d();if(backend?.owns(body)&&entities.includes(body))return backend.move(body,dx,dy,{preview,entities});
 if(preview){const probe={...body},result=moveBody2d(probe,dx,dy,entities.filter(o=>o!==body));return {...result,movement:{x:probe.x-body.x,y:probe.y-body.y,z:0}};}
 /** @type {MoveResult2d} */
 const result={blockedX:false,blockedY:false,grounded:false,ceiling:false,hits:[]};
 if(body.enabled===false)return result;
 const own=collider2dOf(body);
 if(own?.enabled===false||!own&&(body.collision2d===false||body.collision3d===false)||own?.isTrigger){body.x+=n(dx);body.y+=n(dy);body.grounded2d=false;return result}
 const others=entities.filter(o=>o!==body);
 // Tiles and Composite Collider 2D rectangles collide like boxes; their triggers do not block.
 const parts=[...tilemapColliders2d(others),...compositeParts2d(others)].filter(o=>!o.collider2d.isTrigger&&collisionLayersAllow2d(body,o));
 const obstacles=[...others.filter(o=>solidCollider2d(o)&&collisionLayersAllow2d(body,o)),...parts];
 // Platform Effector 2D (one way) never pushes a body out sideways or from below.
 const solid=obstacles.filter(o=>!isOneWay2d(o));
 for(let iteration=0;iteration<8;iteration++){
  const shape=colliderShape2d(body);let correction=null;/** @type {SceneObject|null} */let hit=null;
  for(const obstacle of solid){correction=colliderDepenetration2d(shape,colliderShape2d(obstacle));if(correction){hit=obstacle;break}}
  if(!correction)break;
  body.x+=correction.x;body.y+=correction.y;if(hit)result.hits.push(hit.id);
  if(Math.abs(correction.x)>1e-7)result.blockedX=true;
  if(Math.abs(correction.y)>1e-7){result.blockedY=true;if(correction.y<0)result.grounded=true;else result.ceiling=true}
 }
 for(const [axis,desired] of /** @type {Array<['x'|'y',number]>} */([['x',n(dx)],['y',n(dy)]])){
  if(!desired)continue;const shape=colliderShape2d(body);let delta=desired;/** @type {SceneObject|null} */let hit=null;
  for(const obstacle of obstacles){if(isOneWay2d(obstacle)&&(axis==='x'||!oneWayBlocks2d(body,obstacle,desired)))continue;const allowed=colliderSweep2d(shape,colliderShape2d(obstacle),axis,desired);if(Math.abs(allowed)<Math.abs(delta)){delta=allowed;hit=obstacle}}
  body[axis]+=delta;if(hit){result[axis==='x'?'blockedX':'blockedY']=true;result.hits.push(hit.id);if(axis==='y'){result.grounded=desired>0;result.ceiling=desired<0}}
 }
 resolveSegments2d(body,entities,result);
 if(!result.grounded){const shape=colliderShape2d(body);result.grounded=obstacles.some(o=>(!isOneWay2d(o)||oneWayBlocks2d(body,o,.05))&&colliderSweep2d(shape,colliderShape2d(o),'y',.05)<.05-1e-7)}
 body.grounded2d=result.grounded;return result;
}
// ---- PHY.02: bodies resting on a moving Kinematic Rigidbody 2D travel with it ----
// A rider is a Dynamic Rigidbody 2D with a solid box/circle/capsule collider whose bottom rests on the
// top of the platform (or of another rider: stacks travel together). A body moving upward faster
// than 1 px/s (a jump) has left the platform. The platform's own children follow through the hierarchy.
const descendantOf2d=(/** @type {SceneObject} */o,/** @type {SceneObject} */root,/** @type {SceneObject[]} */entities)=>{const seen=new Set();let id=o.parentId;while(id!=null&&!seen.has(id)){if(id===root.id)return true;seen.add(id);id=entities.find(e=>e.id===id)?.parentId}return false};
const riderBody2d=(/** @type {SceneObject} */o)=>{const rb=o.rigidbody2d,c=collider2dOf(o);return !!rb?.enabled&&rb.bodyType!=='static'&&rb.bodyType!=='kinematic'&&o.platformMotion?.enabled!==true&&o.enabled!==false&&!o._sequenceDestroyed&&o.sequenceEnabled!==false&&!!c&&c.enabled!==false&&!c.isTrigger&&n(rb.vy)>=-1};
/**
 * Bodies resting on `platform`, stacked riders included. `rect` is where the platform's collider
 * stood when they rested on it (before it moved).
 * @param {SceneObject} platform
 * @param {SceneObject[]} entities
 * @param {{x:number,y:number,w:number,h:number}} [rect]
 * @returns {SceneObject[]}
 */
export function platformRiders2d(platform,entities,rect=colliderRect2d(platform)){
 /** @type {SceneObject[]} */
 const riders=[];const seen=new Set([platform]),queue=[{base:platform,rect}];
 while(queue.length){const {base,rect:b}=/** @type {{base:SceneObject,rect:{x:number,y:number,w:number,h:number}}} */(queue.shift());
  for(const o of entities){if(seen.has(o)||!riderBody2d(o)||!collisionLayersAllow2d(o,base)||descendantOf2d(o,platform,entities))continue;
   const a=colliderRect2d(o);if(a.x<b.x+b.w-1e-6&&a.x+a.w>b.x+1e-6&&Math.abs(a.y+a.h-b.y)<=2){seen.add(o);riders.push(o);queue.push({base:o,rect:a})}}
 }
 return riders;
}
/**
 * Moves the riders by the platform's displacement; walls still stop them (they slide off).
 * @param {SceneObject[]} riders
 * @param {number} dx
 * @param {number} dy
 * @param {SceneObject[]} entities
 * @param {SceneObject} platform
 */
export function carryRiders2d(riders,dx,dy,entities,platform){
 if(!riders.length||!(Math.abs(dx)+Math.abs(dy)>1e-9))return;
 const travelling=new Set([platform,...riders]),obstacles=entities.filter(o=>!travelling.has(o));
 for(const rider of riders)moveBody2d(rider,dx,dy,[rider,...obstacles]);
}
/**
 * @param {SceneObject[]} entities
 * @param {number} dt
 * @param {{exclude?:SceneObject|null,only?:SceneObject|null}} [options]
 */
export function stepPhysics2d(entities,dt,{exclude=null,only=null}={}){
 const frame=clamp(n(dt),0,.1);if(!frame)return;
 const count=Math.max(1,Math.ceil(frame/(1/120))),step=frame/count;
 for(let i=0;i<count;i++)for(const o of entities){
  const rb=o.rigidbody2d;if(o.enabled===false||o._sequenceDestroyed||o.platformMotion?.enabled===true||o===exclude||o._netRemote&&!only||only&&o!==only||!rb?.enabled||rb.bodyType==='static')continue;
  rb.vx=clamp(n(rb.vx),-100000,100000);rb.vy=clamp(n(rb.vy),-100000,100000);
  primeUnityJoints2d(o,entities);applyPhysicsTools2d(o,entities,step);applyEffectors2d(o,entities,step);
  if(rb.bodyType!=='kinematic')rb.vy+=clamp(n(rb.gravity,980),-10000,10000)*clamp(n(rb.gravityScale,1),-10,10)*step;
  // A Kinematic body moved by its velocity is not stopped by what it carries, and carries it along.
  const riders=rb.bodyType==='kinematic'&&solidCollider2d(o)?platformRiders2d(o,entities):[],from={x:n(o.x),y:n(o.y)};
  const result=moveBody2d(o,rb.vx*step,rb.vy*step,riders.length?entities.filter(e=>!riders.includes(e)):entities),bounce=clamp(n(rb.restitution),0,1);
  if(riders.length)carryRiders2d(riders,n(o.x)-from.x,n(o.y)-from.y,entities,o);
  if(result.blockedX)rb.vx=-rb.vx*bounce;if(result.blockedY)rb.vy=Math.abs(rb.vy)<20?0:-rb.vy*bounce;
  solveJoint2d(o,entities,moveBody2d);solveUnityJoints2d(o,entities,step,moveBody2d);
  const carry=surfaceCarry2d(o,entities,step);if(carry)moveBody2d(o,carry,0,entities);
  if(result.grounded&&rb.bodyType!=='kinematic'){rb.vx*=Math.pow(1-clamp(n(rb.friction,.8),0,1),step*10);if(Math.abs(rb.vx)<.01)rb.vx=0}
 }
}
/**
 * @param {SceneObject} player
 * @param {number} dt
 * @param {Set<string>} keys
 * @param {SceneObject[]} entities
 * @param {{pressedKeys?:Set<string>}} [options]
 * @returns {{moving:boolean,sprinting:boolean,mode:'platformer'}}
 */
export function walkPlatformer2d(player,dt,keys,entities,{pressedKeys=new Set()}={}){
 const prior=player._support2d,priorSupport=prior&&entities.find(o=>o.id===prior.id&&solidCollider2d(o));
 if(priorSupport&&n(player.rigidbody2d?.vy)>=0){moveBody2d(player,n(priorSupport.x)-prior.x,n(priorSupport.y)-prior.y,entities.filter(o=>o!==priorSupport));}
 const cfg=player.controller2d||defaultController2d();player.rigidbody2d??=defaultRigidbody2d();const rb=player.rigidbody2d;
 if(rb.enabled===false||rb.bodyType==='static')return {moving:false,sprinting:false,mode:'platformer'};
 const frame=clamp(n(dt),0,.1),axis=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('q')||keys.has('arrowleft'));
 const jump=keys.has(' ')||keys.has('space')||keys.has('w')||keys.has('z')||keys.has('arrowup'),sprint=keys.has('shift');
 const support=moveBody2d(player,0,.001,entities);if(support.grounded&&n(rb.vy)>=0)rb.vy=0;
 // Forgive a slightly late edge jump or a press just before landing. Holding
 // jump still launches only once; these timers are runtime state on the actor.
 const pressed=jump&&!player._jump2dHeld||[' ','space','w','z','arrowup'].some(key=>pressedKeys.has(key));
 player._jump2dGrace=support.grounded&&n(rb.vy)>=0?clamp(n(cfg.coyoteTime,.1),0,.25):Math.max(0,n(player._jump2dGrace)-frame);
 player._jump2dBuffer=pressed?Math.max(frame,clamp(n(cfg.jumpBuffer,.12),0,.25)):Math.max(0,n(player._jump2dBuffer)-frame);
 if(player._jump2dBuffer>0&&(support.grounded&&n(rb.vy)>=0||player._jump2dGrace>0)){
  rb.vy=-Math.max(0,n(cfg.jumpSpeed,430));player._jump2dBuffer=0;player._jump2dGrace=0;
 }
 player._jump2dHeld=jump;
 rb.vx=axis*Math.max(0,n(sprint?cfg.sprintSpeed:cfg.walkSpeed,sprint?295:190))*(player.survival?.enabled!==false&&player.survival&&player.survivalState?.rest<15?.6:1);
 stepPhysics2d(entities.includes(player)?entities:[player,...entities],frame,{only:player});
 const standing=supportPlatform2d(player,entities);
 player._support2d=standing&&n(rb.vy)>=0?{id:standing.id,x:standing.x,y:standing.y}:null;
 // Other bodies are stepped by the scene runtime, not again by the controller.
 return {moving:axis!==0,sprinting:axis!==0&&sprint,mode:'platformer'};
}

/**
 * @param {SceneObject|null|undefined} o
 * @param {number} x
 * @param {number} y
 * @returns {boolean}
 */
export function applyImpulse2d(o,x,y){const rb=o?.rigidbody2d;if(!rb?.enabled||rb.bodyType==='static'||rb.bodyType==='kinematic')return false;const mass=Math.max(.01,n(rb.mass,1));rb.vx=n(rb.vx)+n(x)/mass;rb.vy=n(rb.vy)+n(y)/mass;return true}

 // A deterministic ping-pong trajectory; collision and rider transport use the native physics caller.
/**
 * @param {{x:number,y:number}} origin
 * @param {{x:number,y:number}} destination
 * @param {number} elapsed
 * @param {number} duration
 * @returns {{x:number,y:number}|null}
 */
export function samplePlatformMotion(origin,destination,elapsed,duration){
 if(!origin||!destination||![origin.x,origin.y,destination.x,destination.y,elapsed,duration].every(Number.isFinite)||duration<=0)return null;
 const phase=((elapsed/duration%2)+2)%2,t=phase<=1?phase:2-phase;
 return {x:origin.x+(destination.x-origin.x)*t,y:origin.y+(destination.y-origin.y)*t};
}

export const defaultPlatformMotion=()=>({enabled:true,offsetX:128,offsetY:0,offsetElevation:0,duration:3});
/**
 * @param {Record<string,any>} config
 * @param {SceneObject|null} [entity]
 * @param {{mode?:string}} [options]
 * @returns {string[]}
 */
export function inspectPlatformMotion(config,entity=null,{mode='3d'}={}){
 if(!config||typeof config!=='object')return ['Plateforme mobile : configuration invalide.'];
 /** @type {string[]} */
 const errors=[];
 if(config.enabled!==undefined&&typeof config.enabled!=='boolean')errors.push('Plateforme mobile : activation booléenne requise.');
 if(entity&&mode==='3d'&&(!entity.rigidbody3d?.enabled||entity.rigidbody3d.kinematic!==true))errors.push('Plateforme 3D : Rigidbody cinématique actif requis.');
 if(entity&&mode==='2d'&&(!entity.rigidbody2d?.enabled||entity.rigidbody2d.bodyType!=='kinematic'))errors.push('Plateforme 2D : Rigidbody cinématique actif requis.');
 if(entity&&(mode==='3d'?entity.collision3d===false||entity.collider3d?.enabled===false:entity.collider2d?.enabled===false||entity.collider2d?.isTrigger))errors.push('Plateforme mobile : collision solide requise.');
 if(entity?._platformMotion){const state=entity._platformMotion;if(state.version!==1||!Number.isFinite(state.elapsed)||state.elapsed<0||!state.origin||!['x','y','elevation3d'].every(k=>Number.isFinite(state.origin[k])))errors.push('Plateforme mobile : état de mouvement sauvegardé invalide ou version non prise en charge.');}
 if(!['offsetX','offsetY','offsetElevation','duration'].every(key=>Number.isFinite(config[key]))||config.duration<.1||config.duration>86400)errors.push('Plateforme mobile : courses finies et durée entre 0,1 et 86400 s requises.');
 if(Math.hypot(config.offsetX,config.offsetY,config.offsetElevation*64)/config.duration>2000)errors.push('Plateforme mobile : vitesse maximale 2000 unités scène/s.');
 if(mode==='2d'&&config.offsetElevation!==0)errors.push('Plateforme 2D : utiliser Course Y pour monter ou descendre.');
 if(entity&&[entity.rotation,entity.rotationX3d,entity.rotationZ3d].some(v=>Number(v)))errors.push('Plateforme mobile : support rectangulaire sans rotation requis.');
 return errors;
}
/**
 * @param {SceneObject} actor
 * @param {SceneObject[]} entities
 * @returns {SceneObject|null}
 */
function supportPlatform2d(actor,entities){
 const a=colliderRect2d(actor);return entities.find(o=>o!==actor&&solidCollider2d(o)&&collisionLayersAllow2d(actor,o)&&(()=>{const b=colliderRect2d(o);return a.x<b.x+b.w&&a.x+a.w>b.x&&Math.abs(a.y+a.h-b.y)<1.1})())||null;
}
// Motion phase belongs to the entity, so game saves resume the same path. Editor Stop restores authored data.
/**
 * @param {SceneObject[]} entities
 * @param {number} dt
 * @param {{mode?:string}} [options]
 */
export function updateMovingPlatforms(entities,dt,{mode='3d'}={}){
 const frame=clamp(n(dt),0,.1);if(!frame)return;
 for(const platform of entities){
  const cfg=platform.platformMotion;
  if(!cfg||cfg.enabled===false||!activeBody3d(platform)||inspectPlatformMotion(cfg,platform,{mode}).length)continue;
  const signature=JSON.stringify(cfg);
  if(platform._platformMotion?.version!==1||platform._platformMotion.signature!==signature)platform._platformMotion={version:1,signature,elapsed:0,origin:{x:n(platform.x),y:n(platform.y),elevation3d:n(platform.elevation3d)}};
  const runtime=platform._platformMotion;if(!Number.isFinite(runtime.elapsed)||!runtime.origin||!['x','y','elevation3d'].every(k=>Number.isFinite(runtime.origin[k])))continue;
  const riders=entities.filter(o=>o!==platform&&activeBody3d(o)&&(mode==='3d'?(o.controller3d||o.playable3d||o.type==='player')&&n(o._verticalVelocity)<=0&&supportBody3d(o,entities)===platform:actor2d(o)&&controllerMode2d(o,entities)==='platformer'&&n(o.rigidbody2d?.vy)>=0&&supportPlatform2d(o,entities)===platform));
  for(const rider of riders)if(mode==='3d'){rider.grounded3d=true;rider._support3d={id:platform.id,x:n(platform.x),y:n(platform.y),z:n(platform.elevation3d)};}else rider._support2d={id:platform.id,x:n(platform.x),y:n(platform.y)};
  const filtered=entities.filter(o=>!riders.includes(o)),move=(/** @type {SceneObject} */body,/** @type {{x:number,y:number,z:number}} */delta,/** @type {SceneObject[]} */list,/** @type {boolean} */preview)=>mode==='3d'?moveBody3d(body,delta.x,delta.y,delta.z,list,{recover:false,preview}):moveBody2d(body,delta.x,delta.y,list,{preview});
  let remaining=frame;
  for(let step=0;step<4&&remaining>1e-8;step++){
   const boundary=(Math.floor((runtime.elapsed+1e-8)/cfg.duration)+1)*cfg.duration,t=Math.min(remaining,boundary-runtime.elapsed),elapsed=runtime.elapsed+t;
   const point=samplePlatformMotion(runtime.origin,{x:runtime.origin.x+cfg.offsetX,y:runtime.origin.y+cfg.offsetY},elapsed,cfg.duration),height=samplePlatformMotion({x:runtime.origin.elevation3d,y:0},{x:runtime.origin.elevation3d+cfg.offsetElevation,y:0},elapsed,cfg.duration)?.x??n(runtime.origin.elevation3d);
   if(!point)break;
   const delta={x:point.x-n(platform.x),y:point.y-n(platform.y),z:mode==='3d'?(height-n(platform.elevation3d))*64:0};
   let fraction=1;
   for(const body of [platform,...riders]){
    const result=move(body,delta,body===platform?filtered:entities.filter(o=>o===body||o!==platform&&!riders.includes(o)),true),allowed=result.movement;
    if(!allowed){fraction=0;break;}
    for(const axis of /** @type {Array<'x'|'y'|'z'>} */(['x','y','z']))if(Math.abs(delta[axis])>1e-8)fraction=Math.min(fraction,clamp(allowed[axis]/delta[axis],0,1));
   }
   if(fraction<1e-7)break;
   move(platform,{x:delta.x*fraction,y:delta.y*fraction,z:delta.z*fraction},filtered,false);
   runtime.elapsed+=t*fraction;remaining-=t;if(fraction<.999999)break;
  }
 }
}

import {spriteCenterOffset2d} from './sprite-pivot-2d.js';
// @ts-check
// Unity Physics 2D on Rapier 2D (WASM), like Unity on Box2D: bodies rotate, polygons are real
// polygons, joints are real joints. Used when the project's 2D physics is « Rapier »
// (gameProject.physics2d); older projects keep the built-in WarLike solver until switched.
//
// Units: the scene is in px with y pointing down; Rapier works in metres (64 px = 1 m), same axes.
// An object's position is its unrotated box (x, y, w, h); the body is at the centre and the renderer
// turns the sprite by `rotation` degrees around that centre, clockwise on screen, as Rapier does here.
import {collider2dOf,colliderShape2d,UNITY_SHAPE_COLLIDERS_2D} from './collider-shapes-2d.js';
import {mergeRects2d,parseCustomShapes2d,compositeParts2d,outlineEdges2d,hasCollider2dComponent,colliderLayers2d} from './unity-physics-2d.js';
import {tilemapCellRects2d} from './tilemap-2d.js';
import {parsePoints2d,applyEffectors2d,surfaceCarry2d} from './physics-2d-unity.js';
import {applyPhysicsTools2d} from './physics-tools-2d.js';
import {solidCollider2d,actor2d} from './physics-2d.js';
import {installCollisionBackend2d,releaseCollisionBackend2d} from './collision-backend-2d.js';

export const PX_PER_METRE=64;
export const GRAVITY_2D=980;// px/s², the default Rigidbody 2D gravity
const S=PX_PER_METRE;
/** @type {any} */let rapier=null;
/** @type {Promise<any>|null} */let initPromise=null;
/** @type {string|null} */let loadError=null;
export const rapier2dStatus=()=>({ready:!!rapier,error:loadError});
export async function loadRapier2d(){
 if(rapier)return rapier;if(initPromise)return initPromise;
 initPromise=(async()=>{try{const module=await import('@dimforge/rapier2d-compat');const api=module.default||module;await api.init();rapier=api;loadError=null;return api}catch(error){loadError=String(/** @type {any} */(error)?.message||error);return null}finally{initPromise=null}})();
 return initPromise;
}
const n=(/** @type {unknown} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.max(a,Math.min(b,n(v)));
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;
const active=(/** @type {any} */o)=>!!o&&o.enabled!==false&&!o._sequenceDestroyed&&o.sequenceEnabled!==false;
const rad=(/** @type {number} */deg)=>n(deg)*Math.PI/180;

// ---- What takes part --------------------------------------------------------------------------------
/** @param {any} o */
const bodyKind=o=>{const rb=o.rigidbody2d;if(!on(rb)||o.platformMotion?.enabled===true)return 'fixed';return rb.bodyType==='kinematic'?'kinematic':rb.bodyType==='static'?'fixed':'dynamic'};
/** The object has colliders (or is solid by its asset), or a moving Rigidbody 2D. @param {any} o */
export const included2d=o=>active(o)&&!o.lightType&&!o.audioEnabled&&(hasCollider2dComponent(o)||!!o.tilemap2d||solidCollider2d(o)||on(o.rigidbody2d));
/** Unity's Rigidbody 2D Freeze Rotation; characters keep upright unless told otherwise. @param {any} o */
const freezeRotation=o=>o.rigidbody2d?.freezeRotation===true||o.rigidbody2d?.freezeRotation===undefined&&actor2d(o);

// ---- Shapes -----------------------------------------------------------------------------------------
/** @typedef {{desc:any,sensor:boolean,layer:number,mask:number,owner:any}} ShapeSpec */
/** Centre of the object's box (px), the body origin. @param {any} o */
const centre=o=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32)/2});
/** Object box with only one collider, for colliderShape2d. @param {any} o @param {string} key @param {any} c */
const only=(o,key,c)=>{const view={...o};for(const k of ['collider2d',...UNITY_SHAPE_COLLIDERS_2D])delete view[k];view[key]={...c,usedByComposite:false};return view};
/** Shape of one Box/Circle/Capsule (or legacy) collider, positioned in the body frame (metres).
 * @param {any} R @param {any} o @param {{x:number,y:number}} c centre @param {any} view object with that collider */
function roundedRectDesc(R,o,c,view){
 const s=colliderShape2d(view),hx=s.w/2/S,hy=s.h/2/S,r=s.r/S,ox=(s.cx-c.x)/S,oy=(s.cy-c.y)/S;
 const shape=collider2dOf(view)||{};let desc;
 if(shape.shape==='circle')desc=R.ColliderDesc.ball(Math.max(.001,r));
 else if(shape.shape==='capsule'||r>0&&shape.shape!=='box'){
  if(hy>=hx)desc=R.ColliderDesc.capsule(Math.max(0,hy-r),Math.max(.001,r));
  else{desc=R.ColliderDesc.capsule(Math.max(0,hx-r),Math.max(.001,r));desc.setRotation(Math.PI/2)}
 }else if(r>0)desc=R.ColliderDesc.roundCuboid(Math.max(.001,hx-r),Math.max(.001,hy-r),r);
 else desc=R.ColliderDesc.cuboid(Math.max(.001,hx),Math.max(.001,hy));
 return desc.setTranslation(ox,oy);
}
/** A filled polygon (concave ones are split, like Unity's Polygon Collider 2D). Points in metres, body frame. @param {any} R @param {number[][]} points */
function polygonDescs(R,points){
 if(points.length<3)return [];
 const vertices=new Float32Array(points.flat()),indices=new Uint32Array(points.flatMap((_,i)=>[i,(i+1)%points.length]));
 let desc=null;try{desc=R.ColliderDesc.convexDecomposition?.(vertices,indices)}catch{desc=null}
 return [desc||R.ColliderDesc.convexHull(vertices)].filter(Boolean);
}
/** An open or closed line of points (metres, body frame); a radius makes it a chain of capsules. @param {any} R @param {number[][]} points @param {boolean} closed @param {number} radius */
function lineDescs(R,points,closed,radius=0){
 if(points.length<2)return [];
 const list=closed?[...points,points[0]]:points;
 if(radius<=0)return [R.ColliderDesc.polyline(new Float32Array(list.flat()))];
 const out=[];
 for(let i=1;i<list.length;i++){const [ax,ay]=list[i-1],[bx,by]=list[i],len=Math.hypot(bx-ax,by-ay);if(len<1e-6)continue;
  const d=R.ColliderDesc.capsule(len/2,radius);d.setTranslation((ax+bx)/2,(ay+by)/2);d.setRotation(Math.atan2(by-ay,bx-ax)-Math.PI/2);out.push(d)}
 return out;
}
/** Every collider of an object, in its body frame. @param {any} R @param {any} o @param {any[]} entities @returns {ShapeSpec[]} */
export function shapes2d(R,o,entities){
 /** @type {ShapeSpec[]} */const out=[];const c=centre(o);
 const push=(/** @type {any} */desc,/** @type {any} */component,/** @type {boolean} */sensor)=>{if(!desc)return;const l=colliderLayersOf(component);out.push({desc,sensor,layer:l.layer,mask:l.mask,owner:o})};
 // Body shapes: the WarLike Collider 2D of older scenes, and every Box/Circle/Capsule Collider 2D.
 if(on(o.collider2d))push(roundedRectDesc(R,o,c,only(o,'collider2d',o.collider2d)),o.collider2d,o.collider2d.isTrigger===true);
 for(const key of UNITY_SHAPE_COLLIDERS_2D){const k=o[key];if(on(k)&&k.usedByComposite!==true)push(roundedRectDesc(R,o,c,only(o,key,k)),k,k.isTrigger===true)}
 // Points measured from the object's corner (Edge, Polygon, Custom), to metres around the centre.
 const local=(/** @type {any} */comp,/** @type {number[][]} */pts)=>pts.map(([x,y])=>[(n(o.x)+n(comp.offsetX)+x-c.x)/S,(n(o.y)+n(comp.offsetY)+y-c.y)/S]);
 if(on(o.edgeCollider2d)){const e=o.edgeCollider2d;for(const d of lineDescs(R,local(e,parsePoints2d(e.points)),false,Math.max(0,n(e.edgeRadius))/S))push(d,e,e.isTrigger===true)}
 if(on(o.polygonCollider2d)){const p=o.polygonCollider2d;for(const d of polygonDescs(R,local(p,parsePoints2d(p.points))))push(d,p,p.isTrigger===true)}
 if(on(o.customCollider2d)){
  const cc=o.customCollider2d,sensor=cc.isTrigger===true;
  for(const shape of parseCustomShapes2d(cc.shapes)){
   const v=shape.values;
   if(shape.kind==='box'&&v[0]?.length>=2&&v[1]?.length>=2){const [x,y]=v[0],[w,h]=v[1];const [[mx,my]]=local(cc,[[x+w/2,y+h/2]]);push(R.ColliderDesc.cuboid(Math.abs(w)/2/S,Math.abs(h)/2/S).setTranslation(mx,my),cc,sensor)}
   else if(shape.kind==='circle'&&v[0]?.length>=2&&v[1]?.[0]>0){const [[mx,my]]=local(cc,[v[0]]);push(R.ColliderDesc.ball(v[1][0]/S).setTranslation(mx,my),cc,sensor)}
   else if(shape.kind==='polygon')for(const d of polygonDescs(R,local(cc,v)))push(d,cc,sensor);
   else if(shape.kind==='edges')for(const d of lineDescs(R,local(cc,v),false))push(d,cc,sensor);
  }
 }
 // Composite Collider 2D: merged rectangles (Polygons) or outline edges (Outlines), in its body.
 if(on(o.compositeCollider2d)){
  const cc=o.compositeCollider2d,sensor=cc.isTrigger===true,toLocal=(/** @type {number} */x,/** @type {number} */y)=>[(x-c.x)/S,(y-c.y)/S];
  if(cc.geometryType==='outlines'){const parts=compositeParts2d([{...o,compositeCollider2d:{...cc,geometryType:'polygons'}},...entities.filter(e=>e!==o)]).filter(p=>p.id===o.id);for(const [x1,y1,x2,y2] of outlineEdges2d(parts))push(R.ColliderDesc.polyline(new Float32Array([...toLocal(x1,y1),...toLocal(x2,y2)])),cc,sensor)}
  else for(const r of compositeParts2d([o,...entities.filter(e=>e!==o)]).filter(p=>p.id===o.id)){const [mx,my]=toLocal(r.x+r.w/2,r.y+r.h/2);push(R.ColliderDesc.cuboid(r.w/2/S,r.h/2/S).setTranslation(mx,my),cc,sensor)}
 }
 // Tiles: older tilemaps always collide; a Tilemap Collider 2D decides (off, trigger, offset, composite).
 if(o.tilemap2d&&o.collider2d?.enabled!==false){
  const t=o.tilemapCollider2d&&typeof o.tilemapCollider2d==='object'?o.tilemapCollider2d:null;
  if(!t||t.enabled!==false&&t.usedByComposite!==true){
   const dx=n(t?.offsetX),dy=n(t?.offsetY);
   for(const r of mergeRects2d(tilemapCellRects2d(o)))push(R.ColliderDesc.cuboid(r.w/2/S,r.h/2/S).setTranslation((r.x+dx+r.w/2-c.x)/S,(r.y+dy+r.h/2-c.y)/S),t||{},t?.isTrigger===true);
  }
 }
 // Solid by its asset only (older scenes): a box of the object.
 if(!out.length&&!hasCollider2dComponent(o)&&!o.tilemap2d&&solidCollider2d(o))push(R.ColliderDesc.cuboid(Math.max(1,n(o.w,32))/2/S,Math.max(1,n(o.h,32))/2/S),{},false);
 return out;
}
/** @param {any} c */
const colliderLayersOf=c=>({layer:Number.isInteger(c?.layer)?clamp(c.layer,0,31):0,mask:Number.isInteger(c?.mask)?c.mask>>>0:4294967295});
/** Rapier collision groups are 16 bits: layers 0–15 map exactly; 16–31 fold onto 0–15. @param {number} layer @param {number} mask */
const groups=(layer,mask)=>{const member=1<<(layer&15),filter=((mask&0xffff)|(mask>>>16))&0xffff;return ((member&0xffff)<<16)|filter};

// ---- Scene ------------------------------------------------------------------------------------------
/** @param {any} o */
const configSignature=o=>JSON.stringify([bodyKind(o),freezeRotation(o),o.w,o.h,o.collider2d,o.boxCollider2d,o.circleCollider2d,o.capsuleCollider2d,o.edgeCollider2d,o.polygonCollider2d,o.customCollider2d,o.compositeCollider2d,o.tilemapCollider2d,o.tilemap2d?o.tilemap2d:null,
 o.rigidbody2d&&{...o.rigidbody2d,vx:0,vy:0,angularVelocity:0},o.platformEffector2d,o.parentId,
 o.hingeJoint2d,o.fixedJoint2d,o.distanceJoint2d,o.springJoint2d,o.sliderJoint2d,o.wheelJoint2d,o.joint2d]);
/** @param {any} o */
const bodyCentre=o=>{const c=centre(o),d=spriteCenterOffset2d(o);return {x:c.x+d.x,y:c.y+d.y}};
const poseOf=o=>({x:n(o.x),y:n(o.y),rotation:n(o.rotation),pivotX:o.spriteRenderer2d?.pivotX,pivotY:o.spriteRenderer2d?.pivotY});
const JOINT_KEYS=['hingeJoint2d','fixedJoint2d','distanceJoint2d','springJoint2d','sliderJoint2d','wheelJoint2d','joint2d'];

/**
 * Build the Rapier 2D world of a scene.
 * @param {any} R the initialised Rapier 2D module @param {any[]} entities
 */
export function createRapierScene2d(R,entities){
 const world=new R.World({x:0,y:GRAVITY_2D/S}),actors=new Map(),colliderOwners=new Map(),/** @type {string[]} */errors=[],/** @type {any[]} */joints=[];
 const list=(entities||[]).filter(included2d);
 for(const o of list){
  const kind=bodyKind(o),rb=o.rigidbody2d,c=bodyCentre(o);
  const desc=kind==='dynamic'?R.RigidBodyDesc.dynamic():kind==='kinematic'?R.RigidBodyDesc.kinematicVelocityBased():R.RigidBodyDesc.fixed();
  desc.setTranslation(c.x/S,c.y/S).setRotation(rad(o.rotation));
  if(kind!=='fixed'){
   desc.setLinvel(n(rb.vx)/S,n(rb.vy)/S).setAngvel(rad(n(rb.angularVelocity)));
   desc.setLinearDamping(Math.max(0,n(rb.linearDamping))).setAngularDamping(Math.max(0,n(rb.angularDamping,.05)));
   desc.setGravityScale(n(rb.gravity,GRAVITY_2D)*n(rb.gravityScale,1)/GRAVITY_2D);
   if(kind==='dynamic')desc.setCcdEnabled(true);
   if(freezeRotation(o))desc.lockRotations();
  }
  const body=world.createRigidBody(desc);
  /** @type {ShapeSpec[]} */let specs=[];
  try{specs=shapes2d(R,o,entities)}catch(error){errors.push((o.name||'#'+o.id)+' : collider 2D ignoré — '+String(/** @type {any} */(error)?.message||error))}
  const solids=specs.filter(s=>!s.sensor).length||1,mass=Math.max(.01,n(rb?.mass,1));
  const colliders=[];
  for(const spec of specs){
   spec.desc.setFriction(clamp(n(rb?.friction,.4),0,10)).setRestitution(clamp(n(rb?.restitution),0,1));
   if(kind==='dynamic'&&!spec.sensor)spec.desc.setMass(mass/solids);else spec.desc.setDensity(0);
   if(spec.sensor){spec.desc.setSensor(true);spec.desc.setActiveCollisionTypes?.(R.ActiveCollisionTypes.ALL)}
   spec.desc.setCollisionGroups(groups(spec.layer,spec.mask));
   if(on(o.platformEffector2d)&&o.platformEffector2d.useOneWay!==false)spec.desc.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
   spec.desc.setActiveEvents?.(R.ActiveEvents.COLLISION_EVENTS);
   const collider=world.createCollider(spec.desc,body);colliders.push({collider,sensor:spec.sensor});colliderOwners.set(collider.handle,o);
  }
  if(kind==='dynamic'&&!specs.some(s=>!s.sensor)){
   // A Rigidbody 2D without a solid collider still has its mass (Unity uses the Rigidbody's Mass).
   body.setAdditionalMass?.(mass,true);
  }
  actors.set(o.id,{entity:o,body,colliders,kind,config:configSignature(o),pose:poseOf(o),velocity:{vx:n(rb?.vx),vy:n(rb?.vy)},w:n(o.w,32),h:n(o.h,32)});
 }
 const scene={api:R,world,actors,colliderOwners,errors,joints,oneWay:list.some(o=>on(o.platformEffector2d)&&o.platformEffector2d.useOneWay!==false),entityIds:list.map(o=>o.id).join(','),entityCount:(entities||[]).length,events:new R.EventQueue(true),controller:null,anchors:[]};
 for(const o of list)for(const key of JOINT_KEYS)if(on(o[key]))try{const joint=createJoint2d(scene,o,key,o[key],entities);if(joint)joints.push(joint)}catch(error){errors.push((o.name||'#'+o.id)+' : '+key+' — '+String(/** @type {any} */(error)?.message||error))}
 // Rapier fills its query structures during a step: an imperceptible one, so scripts' Move() works on the first frame.
 world.timestep=1e-6;world.step();world.timestep=1/60;
 return scene;
}
/** @type {any} */let activeScene=null;
/** The Rapier 2D world of the running Play (null with the built-in solver). */
export const activeRapierScene2d=()=>activeScene;
export function disposeRapierScene2d(/** @type {any} */scene){if(!scene)return;if(activeScene===scene)activeScene=null;releaseCollisionBackend2d(scene);try{scene.events?.free?.();scene.controller&&scene.world.removeCharacterController?.(scene.controller);scene.world.free()}catch{}}

// ---- Joints -----------------------------------------------------------------------------------------
/** A point in world px → local metres of a body. @param {any} body @param {{x:number,y:number}} p */
function toBodyLocal(body,p){const t=body.translation(),a=body.rotation(),dx=p.x/S-t.x,dy=p.y/S-t.y,c=Math.cos(-a),s=Math.sin(-a);return {x:dx*c-dy*s,y:dx*s+dy*c}}
/** The connected body, or a fixed body at the point (Unity: no Connected Rigidbody = attached to the world). @param {any} scene @param {any} c @param {{x:number,y:number}} point */
function connectedBody(scene,c,point){
 const id=Math.trunc(n(c.connectedId??c.targetId));const actor=id>0?scene.actors.get(id):null;if(actor)return actor.body;
 const body=scene.world.createRigidBody(scene.api.RigidBodyDesc.fixed().setTranslation(point.x/S,point.y/S));scene.anchors.push(body);return body;
}
/** Spring stiffness and damping from Unity's Frequency and Damping Ratio. @param {number} mass @param {number} frequency @param {number} ratio */
const springOf=(mass,frequency,ratio)=>{const w=2*Math.PI*Math.max(.01,frequency);return {stiffness:mass*w*w,damping:2*clamp(ratio,0,10)*mass*w}};
/** @param {any} scene @param {any} o @param {string} key @param {any} c @param {any[]} entities */
function createJoint2d(scene,o,key,c,entities){
 const R=scene.api,self=scene.actors.get(o.id);if(!self)throw Error('objet sans corps physique');
 const a=self.body,ac=centre(o),mass=Math.max(.01,n(o.rigidbody2d?.mass,1));
 const otherEntity=(entities||[]).find(e=>e.id===Math.trunc(n(c.connectedId??c.targetId))&&e!==o),oc=otherEntity?centre(otherEntity):null;
 const anchorWorld={x:ac.x+n(c.anchorX),y:ac.y+n(c.anchorY)};
 /** @type {any} */let data=null;let b;
 if(key==='hingeJoint2d'){
  b=connectedBody(scene,c,anchorWorld);data=R.JointData.revolute(toBodyLocal(a,anchorWorld),toBodyLocal(b,anchorWorld));
 }else if(key==='fixedJoint2d'){
  const point=oc||ac;b=connectedBody(scene,c,point);
  data=R.JointData.fixed(toBodyLocal(a,point),0,toBodyLocal(b,point),a.rotation()-b.rotation());
 }else if(key==='distanceJoint2d'||key==='springJoint2d'||key==='joint2d'){
  // No Connected Body: tied to the world where the object starts (same as the built-in solver).
  const target=oc||{x:ac.x+n(c.anchorX),y:ac.y+n(c.anchorY)};b=connectedBody(scene,c,target);
  const current=Math.hypot(target.x-ac.x,target.y-ac.y)/S,rest=(c.autoConfigureDistance!==false&&key!=='joint2d'?current:n(c.distance,current*S)/S);
  if(key==='distanceJoint2d'&&c.maxDistanceOnly===true)data=R.JointData.rope(rest,{x:0,y:0},{x:0,y:0});
  else{
   const spring=key==='springJoint2d'?springOf(mass,n(c.frequency,1),n(c.dampingRatio)):key==='joint2d'&&c.kind==='spring'?{stiffness:Math.max(0,n(c.stiffness,60))*mass,damping:Math.max(0,n(c.damping,8))*mass}:springOf(mass,30,1);
   data=R.JointData.spring(rest,spring.stiffness,spring.damping,{x:0,y:0},{x:0,y:0});
  }
 }else if(key==='sliderJoint2d'){
  b=connectedBody(scene,c,oc||ac);
  // Unity angles: counter-clockwise from +X on screen, y down here.
  const angle=rad(n(c.angle)),axis={x:Math.cos(angle),y:-Math.sin(angle)};
  data=R.JointData.prismatic(toBodyLocal(a,ac),toBodyLocal(b,ac),axis);
  if(c.useLimits===true){data.limitsEnabled=true;data.limits=[Math.min(n(c.lowerTranslation),n(c.upperTranslation))/S,Math.max(n(c.lowerTranslation),n(c.upperTranslation))/S]}
 }else if(key==='wheelJoint2d'){
  // Suspension spring to the connected body; the wheel spins freely (Unity Wheel Joint 2D).
  const point=oc||ac;b=connectedBody(scene,c,point);
  const spring=springOf(mass,n(c.frequency,4),n(c.dampingRatio,.7));
  data=R.JointData.spring(Math.hypot(point.x-ac.x,point.y-ac.y)/S,spring.stiffness,spring.damping,{x:0,y:0},{x:0,y:0});
 }
 if(!data||!b)return null;
 const joint=scene.world.createImpulseJoint(data,a,b,true);
 joint.setContactsEnabled?.(c.enableCollision===true);
 if(key==='hingeJoint2d'){
  if(c.useLimits===true)joint.setLimits?.(rad(Math.min(n(c.lowerAngle),n(c.upperAngle))),rad(Math.max(n(c.lowerAngle),n(c.upperAngle))));
  if(c.useMotor===true)joint.configureMotorVelocity?.(rad(n(c.motorSpeed)),Math.max(0,n(c.maxMotorTorque,1000))/S);
 }
 if(key==='sliderJoint2d'&&c.useMotor===true)joint.configureMotorVelocity?.(n(c.motorSpeed)/S,Math.max(1,n(c.maxMotorForce,10000))/S);
 return {joint,key,entity:o};
}

// ---- Frame ------------------------------------------------------------------------------------------
/** Scene → physics: false when the scene changed shape (rebuild). @param {any} scene @param {any[]} entities */
export function synchronizeRapierScene2d(scene,entities){
 const list=(entities||[]).filter(included2d);
 if(list.map(o=>o.id).join(',')!==scene.entityIds||(entities||[]).length!==scene.entityCount)return false;
 for(const o of list){
  const r=scene.actors.get(o.id);if(!r||r.entity!==o||configSignature(o)!==r.config)return false;
  // Teleports by scripts, Blueprints or the moving-platform system.
  const pose=poseOf(o);
  if(pose.x!==r.pose.x||pose.y!==r.pose.y||pose.rotation!==r.pose.rotation||pose.pivotX!==r.pose.pivotX||pose.pivotY!==r.pose.pivotY){
   const c=bodyCentre(o),t={x:c.x/S,y:c.y/S};
   r.body.setTranslation(t,true);r.body.setRotation(rad(o.rotation),true);
   r.pose=pose;
  }
  // Velocity set by scripts, Constant Force 2D, Blueprints.
  const rb=o.rigidbody2d;if(r.kind!=='fixed'&&rb&&(n(rb.vx)!==r.velocity.vx||n(rb.vy)!==r.velocity.vy)){r.body.setLinvel({x:n(rb.vx)/S,y:n(rb.vy)/S},true);r.velocity={vx:n(rb.vx),vy:n(rb.vy)}}
 }
 return true;
}
/** One-way platforms (Platform Effector 2D): contacts only with bodies coming from above.
 * Rapier cannot be queried during its step, so positions and velocities are read just before it.
 * @param {any} scene */
function hooks(scene){
 /** @type {Map<number,{middle:number,vy:number}>} */const before=new Map();
 for(const r of scene.actors.values())if(r.kind!=='fixed')before.set(r.entity.id,{middle:r.body.translation().y*S,vy:r.body.linvel().y});
 return {
  filterContactPair(/** @type {number} */c1,/** @type {number} */c2){
   const a=scene.colliderOwners.get(c1),b=scene.colliderOwners.get(c2);
   const platform=on(a?.platformEffector2d)&&a.platformEffector2d.useOneWay!==false?a:b,other=platform===a?b:a;
   if(!platform||!other)return scene.api.SolverFlags.COMPUTE_IMPULSE;
   const state=before.get(other.id);if(!state)return scene.api.SolverFlags.COMPUTE_IMPULSE;
   // Like Unity's one-way arc: contacts only for a body above the platform's top that is not moving up.
   return state.middle<=colliderShape2d(platform).y&&state.vy>=-.01?scene.api.SolverFlags.COMPUTE_IMPULSE:null;
  },
  filterIntersectionPair(){return true}
 };
}
/** Unity force joints (Target, Friction, Relative) as velocity changes before the step. @param {any} o @param {any} r @param {any[]} entities @param {number} dt */
function forceJoints(o,r,entities,dt){
 const rb=o.rigidbody2d,mass=Math.max(.01,n(rb.mass,1)),c=centre(o);
 const t=o.targetJoint2d;
 if(on(t)){
  const player=t.followPlayer===true?entities.find(e=>e!==o&&(e.type==='player'||e.tags?.includes?.('Player'))):null,target=player?centre(player):{x:n(t.targetX),y:n(t.targetY)};
  const k=springOf(mass,n(t.frequency,5),n(t.dampingRatio,1)),max=Math.max(0,n(t.maxForce,10000));
  let fx=k.stiffness*(target.x-c.x)-k.damping*n(rb.vx),fy=k.stiffness*(target.y-c.y)-k.damping*n(rb.vy);const f=Math.hypot(fx,fy);if(f>max){fx*=max/f;fy*=max/f}
  rb.vx=n(rb.vx)+fx/mass*dt;rb.vy=n(rb.vy)+fy/mass*dt;
 }
 const fr=o.frictionJoint2d;
 if(on(fr)){const speed=Math.hypot(n(rb.vx),n(rb.vy)),drop=Math.max(0,n(fr.maxForce,300))/mass*dt;const k=speed>drop?(speed-drop)/speed:0;rb.vx=n(rb.vx)*k;rb.vy=n(rb.vy)*k;const w=r.body.angvel(),dw=Math.max(0,n(fr.maxTorque,100))/mass*dt;r.body.setAngvel(Math.abs(w)>dw?w-Math.sign(w)*dw:0,true)}
 const rel=o.relativeJoint2d;
 if(on(rel)){
  const other=entities.find(e=>e.id===Math.trunc(n(rel.connectedId))&&e!==o);
  if(other){const oc=centre(other),target={x:oc.x+n(rel.linearOffsetX),y:oc.y+n(rel.linearOffsetY)},scale=clamp(n(rel.correctionScale,.3),0,1),max=Math.max(0,n(rel.maxForce,10000));
   let fx=(target.x-c.x)*scale/dt*mass/dt-n(rb.vx)*mass/dt*scale,fy=(target.y-c.y)*scale/dt*mass/dt-n(rb.vy)*mass/dt*scale;const f=Math.hypot(fx,fy);if(f>max){fx*=max/f;fy*=max/f}
   rb.vx=n(rb.vx)+fx/mass*dt;rb.vy=n(rb.vy)+fy/mass*dt}
 }
}
/** Wheel Joint 2D motor: torque on the wheel toward Motor Speed. @param {any} scene */
function wheelMotors(scene){
 for(const j of scene.joints){
  if(j.key!=='wheelJoint2d')continue;const c=j.entity.wheelJoint2d;if(!on(c)||c.useMotor!==true)continue;
  const r=scene.actors.get(j.entity.id);if(!r||r.kind!=='dynamic')continue;
  const target=rad(n(c.motorSpeed)),w=r.body.angvel(),max=Math.max(0,n(c.maxMotorTorque,1000))/S/S;
  r.body.resetTorques?.(true);r.body.addTorque?.(clamp((target-w)*r.body.mass()*.5,-max,max),true);
 }
}
/**
 * Advance the world by dt (seconds): effectors, force joints and Surface Effector 2D first (they act
 * on Rigidbody 2D velocities as in the built-in solver), then Rapier, then the scene is updated.
 * @param {any} scene @param {any[]} entities @param {number} dt
 */
export function stepRapierScene2d(scene,entities,dt){
 const t=Math.min(.05,Math.max(0,n(dt)));if(!t)return;
 scene.world.timestep=t;
 for(const r of scene.actors.values()){
  if(r.kind!=='dynamic')continue;const o=r.entity,rb=o.rigidbody2d,v=r.body.linvel();
  rb.vx=v.x*S;rb.vy=v.y*S;
  // applyPhysicsTools2d / applyEffectors2d change rb.vx/vy (they never add gravity: Rapier does).
  applyPhysicsTools2d(o,entities,t);applyEffectors2d(o,entities,t);forceJoints(o,r,entities,t);
  const carry=surfaceCarry2d(o,entities,t);if(carry){const p=r.body.translation();r.body.setTranslation({x:p.x+carry/S,y:p.y},true)}
  r.body.setLinvel({x:rb.vx/S,y:rb.vy/S},true);
 }
 wheelMotors(scene);
 scene.world.step(scene.events,scene.oneWay?hooks(scene):undefined);
 scene.events.drainCollisionEvents?.(()=>{});
 // Physics → scene.
 for(const r of scene.actors.values()){
  if(r.kind==='fixed')continue;const o=r.entity,p=r.body.translation(),v=r.body.linvel();
  
  // Rapier keeps the angle in [-180°, 180°]; Unity's Rigidbody 2D rotation is continuous (several turns).
  if(!freezeRotation(o)){const previous=n(o.rotation),angle=r.body.rotation()*180/Math.PI;o.rotation=previous+((((angle-previous)%360)+540)%360-180)}
  const offset=spriteCenterOffset2d(o);o.x=p.x*S-r.w/2-offset.x;o.y=p.y*S-r.h/2-offset.y;
  const rb=o.rigidbody2d;rb.vx=v.x*S;rb.vy=v.y*S;rb.angularVelocity=r.body.angvel()*180/Math.PI;
  r.pose=poseOf(o);r.velocity={vx:rb.vx,vy:rb.vy};
 }
 for(const r of scene.actors.values())if(r.kind==='dynamic')r.entity.grounded2d=groundedBody(scene,r);
}
/** Standing on something: a contact whose normal points up from the body (y down on screen). @param {any} scene @param {any} r */
function groundedBody(scene,r){
 for(const {collider,sensor} of r.colliders){
  if(sensor)continue;let grounded=false;
  scene.world.contactPairsWith(collider,(/** @type {any} */other)=>{
   if(grounded||other.isSensor?.())return;
   scene.world.contactPair(collider,other,(/** @type {any} */manifold,/** @type {boolean} */flipped)=>{
    if(manifold.numContacts()<1)return;const normal=manifold.normal(),ny=flipped?-normal.y:normal.y;if(ny>.5)grounded=true;
   });
  });
  if(grounded)return true;
 }
 return false;
}

// ---- Scripts' Move() and the moving-platform system ---------------------------------------------
/** Install the scene as the 2D collision backend: moveBody2d sweeps through Rapier. @param {any} scene */
export function activateRapierQueries2d(scene){
 activeScene=scene;
 installCollisionBackend2d({owner:scene,owns:(/** @type {any} */o)=>scene.actors.has(o?.id)&&scene.actors.get(o.id).entity===o,move:(/** @type {any} */o,/** @type {number} */dx,/** @type {number} */dy,/** @type {any} */options)=>moveRapierBody2d(scene,o,dx,dy,options)});
}
/** Sweep an object by (dx, dy) px through the world, like the built-in moveBody2d. @param {any} scene @param {any} o @param {number} dx @param {number} dy @param {{preview?:boolean,entities?:any[]|null}} [options] */
export function moveRapierBody2d(scene,o,dx,dy,{preview=false,entities=null}={}){
 const result={blockedX:false,blockedY:false,grounded:false,ceiling:false,hits:/** @type {number[]} */([])};
 const r=scene.actors.get(o.id),solid=r?.colliders.find((/** @type {any} */c)=>!c.sensor);
 if(!r||!solid){if(preview)return {...result,movement:{x:n(dx),y:n(dy),z:0}};o.x=n(o.x)+n(dx);o.y=n(o.y)+n(dy);return result}
 // Only the objects of `entities` block the move (a platform carrying its riders, riders travelling together).
 const allowed=Array.isArray(entities)?new Set(entities):null;
 scene.controller??=scene.world.createCharacterController(.01);
 const controller=scene.controller;controller.setUp?.({x:0,y:-1});controller.setSlideEnabled?.(true);controller.setApplyImpulsesToDynamicBodies?.(true);
 scene.world.propagateModifiedBodyPositionsToColliders?.();
 controller.computeColliderMovement(solid.collider,{x:n(dx)/S,y:n(dy)/S},scene.api.QueryFilterFlags.EXCLUDE_SENSORS,undefined,(/** @type {any} */other)=>{const owner=scene.colliderOwners.get(other.handle);return owner!==o&&(!allowed||allowed.has(owner))});
 const m=controller.computedMovement(),moved={x:m.x*S,y:m.y*S};
 for(let i=0,count=controller.numComputedCollisions?.()||0;i<count;i++){const hit=controller.computedCollision(i),owner=hit?.collider&&scene.colliderOwners.get(hit.collider.handle);if(owner&&!result.hits.includes(owner.id))result.hits.push(owner.id)}
 result.blockedX=Math.abs(moved.x-n(dx))>.01;result.blockedY=Math.abs(moved.y-n(dy))>.01;
 result.grounded=n(dy)>=0&&(controller.computedGrounded?.()||result.blockedY&&n(dy)>0);result.ceiling=n(dy)<0&&result.blockedY;
 if(preview)return {...result,movement:{x:moved.x,y:moved.y,z:0}};
 o.x=n(o.x)+moved.x;o.y=n(o.y)+moved.y;
 const c=bodyCentre(o);r.body.setTranslation({x:c.x/S,y:c.y/S},true);if(r.kind==='kinematic')r.body.setNextKinematicTranslation?.({x:c.x/S,y:c.y/S});
 scene.world.propagateModifiedBodyPositionsToColliders?.();
 r.pose=poseOf(o);o.grounded2d=result.grounded;
 return result;
}

// ---- Contacts -------------------------------------------------------------------------------------
/** Pairs touching now: {kind:'collision'|'trigger', a, b}. @param {any} scene */
export function rapierContactPairs2d(scene){
 /** @type {Map<string,{kind:'collision'|'trigger',a:any,b:any}>} */const pairs=new Map();
 const key=(/** @type {string} */kind,/** @type {number} */a,/** @type {number} */b)=>kind+':'+Math.min(a,b)+':'+Math.max(a,b);
 for(const r of scene.actors.values()){
  // Like Unity, messages need a Rigidbody 2D that moves on one side: two static colliders never touch.
  const a=r.entity,moves=(/** @type {any} */o)=>scene.actors.get(o.id)?.kind!=='fixed';if(r.kind==='fixed')continue;
  for(const {collider} of r.colliders){
   scene.world.intersectionPairsWith(collider,(/** @type {any} */other)=>{const b=scene.colliderOwners.get(other.handle);if(b&&b!==a)pairs.set(key('trigger',a.id,b.id),{kind:'trigger',a,b})});
   scene.world.contactPairsWith(collider,(/** @type {any} */other)=>{
    const b=scene.colliderOwners.get(other.handle);if(!b||b===a||!moves(a)&&!moves(b))return;
    let touching=false;scene.world.contactPair(collider,other,(/** @type {any} */m)=>{if(m.numContacts()>0)touching=true});
    if(touching&&!pairs.has(key('trigger',a.id,b.id)))pairs.set(key('collision',a.id,b.id),{kind:'collision',a,b});
   });
  }
 }
 return pairs;
}

// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {import('../../types/scene-object').Box2D} Box2D */
/** @typedef {{a:number[],b:number[],radius:number,owner:SceneObject}} Segment2d */
/** @typedef {import('./physics-2d.js').MoveResult2d} MoveResult2d */
// Unity Physics 2D components on top of the native WarLike 2D solver.
// Colliders: Edge Collider 2D, Polygon Collider 2D (static, segment based).
// Effectors: Platform (one-way), Surface (conveyor), Point, Buoyancy, Area.
// Joints: Fixed, Hinge, Slider, Target, Friction, Relative, Wheel, Distance, Spring.
// Bodies in this solver do not rotate: rotational limits and motors of Unity
// joints are not simulated; linear behaviour is.
import {colliderShape2d,colliderSeparation2d,collider2dOf} from './collider-shapes-2d.js';
import {unitySegments2d} from './unity-physics-2d.js';
import {hasTag} from './object-tags.js';
/**
 * @param {unknown} value
 * @param {number} [fallback]
 * @returns {number}
 */
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
/**
 * @param {unknown} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
/**
 * @param {any} c
 * @returns {boolean}
 */
const on=c=>c&&typeof c==='object'&&c.enabled!==false;

export const defaultEdgeCollider2d=()=>({enabled:true,points:'0,0 ; 128,0',edgeRadius:0,isTrigger:false,offsetX:0,offsetY:0});
export const defaultPolygonCollider2d=()=>({enabled:true,points:'0,0 ; 64,0 ; 64,64 ; 0,64',isTrigger:false,offsetX:0,offsetY:0});
export const defaultPlatformEffector2d=()=>({enabled:true,useOneWay:true,surfaceArc:180});
export const defaultSurfaceEffector2d=()=>({enabled:true,speed:120,forceScale:.1});
export const defaultPointEffector2d=()=>({enabled:true,forceMagnitude:-600,distanceScale:1,forceMode:'constant',drag:0});
export const defaultBuoyancyEffector2d=()=>({enabled:true,surfaceLevel:0,density:2,linearDrag:1.5,flowMagnitude:0});
export const defaultAreaEffector2d=()=>({enabled:true,forceAngle:90,forceMagnitude:600,forceVariation:0,useGlobalAngle:true,drag:0});
export const defaultDistanceJoint2d=()=>({enabled:true,connectedId:0,autoConfigureDistance:true,distance:64,maxDistanceOnly:false});
export const defaultSpringJoint2d=()=>({enabled:true,connectedId:0,autoConfigureDistance:true,distance:64,frequency:1,dampingRatio:0});
export const defaultFixedJoint2d=()=>({enabled:true,connectedId:0,frequency:0,dampingRatio:0});
export const defaultHingeJoint2d=()=>({enabled:true,connectedId:0,anchorX:0,anchorY:0,enableCollision:false,useMotor:false,motorSpeed:0,maxMotorTorque:1000,useLimits:false,lowerAngle:-90,upperAngle:90});
export const defaultSliderJoint2d=()=>({enabled:true,connectedId:0,angle:0,useLimits:false,lowerTranslation:-100,upperTranslation:100,useMotor:false,motorSpeed:0,maxMotorForce:10000});
export const defaultTargetJoint2d=()=>({enabled:true,targetX:0,targetY:0,followPlayer:false,frequency:5,dampingRatio:1,maxForce:10000});
export const defaultFrictionJoint2d=()=>({enabled:true,maxForce:300,maxTorque:100});
export const defaultRelativeJoint2d=()=>({enabled:true,connectedId:0,linearOffsetX:0,linearOffsetY:-64,maxForce:10000,correctionScale:.3});
export const defaultWheelJoint2d=()=>({enabled:true,connectedId:0,angle:90,frequency:4,dampingRatio:.7,suspensionDistance:24,useMotor:false,motorSpeed:0,maxMotorTorque:1000});

const conn={connectedId:'Connected Body · ID (0 = point du monde au démarrage)'};
export const physics2dUnityLabels=Object.freeze({
 edgeCollider2d:{enabled:'Actif',points:'Points · « x,y ; x,y » (relatifs à l’objet)',edgeRadius:'Edge Radius',isTrigger:'Is Trigger',offsetX:'Offset X',offsetY:'Offset Y'},
 polygonCollider2d:{enabled:'Actif',points:'Points du contour · « x,y ; x,y ; … »',isTrigger:'Is Trigger',offsetX:'Offset X',offsetY:'Offset Y'},
 platformEffector2d:{enabled:'Actif',useOneWay:'Use One Way · traversable par le dessous',surfaceArc:'Surface Arc (°)'},
 surfaceEffector2d:{enabled:'Actif',speed:'Speed · px/s (tapis roulant)',forceScale:'Force Scale (0–1)'},
 pointEffector2d:{enabled:'Actif',forceMagnitude:'Force Magnitude (négatif = attire)',distanceScale:'Distance Scale',forceMode:'Force Mode',drag:'Drag'},
 buoyancyEffector2d:{enabled:'Actif',surfaceLevel:'Surface Level · décalage depuis le haut',density:'Density (flottaison)',linearDrag:'Linear Drag',flowMagnitude:'Flow Magnitude · courant horizontal'},
 areaEffector2d:{enabled:'Actif',forceAngle:'Force Angle · degrés (0 = droite, 90 = haut)',forceMagnitude:'Force Magnitude',forceVariation:'Force Variation · aléatoire ±',useGlobalAngle:'Use Global Angle (sinon tourne avec l’objet)',drag:'Drag'},
 distanceJoint2d:{enabled:'Actif',...conn,autoConfigureDistance:'Auto Configure Distance · distance au démarrage',distance:'Distance · px',maxDistanceOnly:'Max Distance Only · corde (peut se rapprocher)'},
 springJoint2d:{enabled:'Actif',...conn,autoConfigureDistance:'Auto Configure Distance · distance au démarrage',distance:'Distance · px',frequency:'Frequency · Hz (raideur)',dampingRatio:'Damping Ratio (0–1)'},
 fixedJoint2d:{enabled:'Actif',...conn,frequency:'Frequency (0 = rigide)',dampingRatio:'Damping Ratio'},
 hingeJoint2d:{enabled:'Actif',...conn,anchorX:'Anchor X · pivot depuis le centre',anchorY:'Anchor Y',enableCollision:'Enable Collision',useMotor:'Use Motor (Rapier 2D)',motorSpeed:'Motor Speed · °/s',maxMotorTorque:'Maximum Motor Force',useLimits:'Use Limits (Rapier 2D)',lowerAngle:'Lower Angle · °',upperAngle:'Upper Angle · °'},
 sliderJoint2d:{enabled:'Actif',...conn,angle:'Angle · axe de glissement (°)',useLimits:'Use Limits',lowerTranslation:'Lower Translation',upperTranslation:'Upper Translation',useMotor:'Use Motor',motorSpeed:'Motor Speed · px/s',maxMotorForce:'Maximum Motor Force'},
 targetJoint2d:{enabled:'Actif',targetX:'Target X (monde)',targetY:'Target Y (monde)',followPlayer:'Cible = joueur',frequency:'Frequency',dampingRatio:'Damping Ratio',maxForce:'Max Force'},
 frictionJoint2d:{enabled:'Actif',maxForce:'Max Force',maxTorque:'Max Torque (Rapier 2D)'},
 relativeJoint2d:{enabled:'Actif',...conn,linearOffsetX:'Linear Offset X',linearOffsetY:'Linear Offset Y',maxForce:'Max Force',correctionScale:'Correction Scale (0–1)'},
 wheelJoint2d:{enabled:'Actif',...conn,angle:'Angle de suspension (°, 90 = vertical)',frequency:'Suspension Frequency',dampingRatio:'Suspension Damping',suspensionDistance:'Course de suspension',useMotor:'Use Motor (Rapier 2D)',motorSpeed:'Motor Speed · °/s',maxMotorTorque:'Maximum Motor Force'}
});
export const physics2dUnityOptions=Object.freeze({pointEffector2d:{forceMode:[['constant','Constant'],['inverseLinear','Inverse Linear'],['inverseSquared','Inverse Squared']]}});

/**
 * @param {unknown} text
 * @returns {Array<[number,number]>}
 */
export const parsePoints2d=text=>String(text??'').split(';').slice(0,512).map((/** @type {string} */p)=>p.split(',').map(v=>Number(v.trim()))).filter(p=>p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>[p[0],p[1]]);
// World segments of an Edge / Polygon collider (rotated with the object).
/**
 * @param {SceneObject|null|undefined} o
 * @returns {Segment2d[]}
 */
export function colliderSegments2d(o){
 /** @type {Segment2d[]} */
 const out=[];
 if(!o)return out;
 for(const [key,closed] of /** @type {Array<[string,boolean]>} */([['edgeCollider2d',false],['polygonCollider2d',true]])){
  const c=o?.[key];if(!on(c)||c.isTrigger)continue;
  const pts=parsePoints2d(c.points);if(pts.length<2)continue;
  const r=n(o.rotation)*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r),ox=n(o.x)+n(c.offsetX),oy=n(o.y)+n(c.offsetY);
  const world=pts.map(([x,y])=>[ox+x*cs-y*sn,oy+x*sn+y*cs]);
  const radius=key==='edgeCollider2d'?Math.max(0,n(c.edgeRadius)):0;
  for(let i=1;i<world.length;i++)out.push({a:world[i-1],b:world[i],radius,owner:o});
  if(closed&&world.length>2)out.push({a:world[world.length-1],b:world[0],radius,owner:o});
 }
 return out;
}
// Minimum translation of an axis-aligned box out of a thick segment (SAT on
// x, y and the segment normal). Returns null without overlap.
/**
 * @param {Box2D} box
 * @param {Segment2d} seg
 * @returns {{x:number,y:number}|null}
 */
export function boxSegmentPush(box,seg){
 const [ax,ay]=seg.a,[bx,by]=seg.b,dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);if(len<1e-9)return null;
 const nx=-dy/len,ny=dx/len,r=seg.radius;
 const axes=[[1,0],[0,1],[nx,ny]];let best=null;
 const corners=[[box.x,box.y],[box.x+box.w,box.y],[box.x,box.y+box.h],[box.x+box.w,box.y+box.h]];
 for(const [axX,axY] of axes){
  const proj=(/** @type {number[]} */p)=>p[0]*axX+p[1]*axY;
  const bp=corners.map(proj),sp=[proj(seg.a),proj(seg.b)];
  const bmin=Math.min(...bp),bmax=Math.max(...bp),smin=Math.min(...sp)-r,smax=Math.max(...sp)+r;
  const overlap=Math.min(bmax-smin,smax-bmin);if(overlap<=1e-6)return null;
  const center=(bmin+bmax)/2,segCenter=(smin+smax)/2,sign=center<segCenter?-1:1;
  if(!best||overlap<best.depth)best={depth:overlap,x:axX*overlap*sign,y:axY*overlap*sign};
 }
 return best&&{x:best.x,y:best.y};
}
/**
 * @param {SceneObject[]|null|undefined} entities
 * @param {SceneObject|null} body
 * @returns {Segment2d[]}
 */
export function segmentColliders2d(entities,body){
 /** @type {Segment2d[]} */
 const list=[];for(const o of entities||[])if(o!==body&&o?.enabled!==false&&!o._sequenceDestroyed&&(o.edgeCollider2d||o.polygonCollider2d))list.push(...colliderSegments2d(o));
 // Custom Collider 2D shapes and Composite Collider 2D outlines.
 list.push(...unitySegments2d(entities||[],body));
 return list;
}
// Resolves a body against Edge / Polygon colliders after it moved.
/**
 * @param {SceneObject} body
 * @param {SceneObject[]} entities
 * @param {MoveResult2d} result
 * @returns {MoveResult2d}
 */
export function resolveSegments2d(body,entities,result){
 const segments=segmentColliders2d(entities,body);if(!segments.length)return result;
 for(let i=0;i<6;i++){
  const s=colliderShape2d(body);let moved=false;
  for(const seg of segments){const push=boxSegmentPush(s,seg);if(!push)continue;
   body.x+=push.x;body.y+=push.y;s.x+=push.x;s.y+=push.y;moved=true;result.hits.push(seg.owner.id);
   if(Math.abs(push.x)>1e-7)result.blockedX=true;if(Math.abs(push.y)>1e-7){result.blockedY=true;if(push.y<0)result.grounded=true;else result.ceiling=true}}
  if(!moved)break;
 }
 return result;
}
// Platform Effector 2D (one way): blocks only a body coming from above.
/**
 * @param {SceneObject} body
 * @param {SceneObject} obstacle
 * @param {number} dy
 * @returns {boolean}
 */
export function oneWayBlocks2d(body,obstacle,dy){
 const p=obstacle?.platformEffector2d;if(!on(p)||p.useOneWay===false)return true;
 if(!(dy>0))return false;
 const b=colliderShape2d(body),o=colliderShape2d(obstacle);
 return b.y+b.h<=o.y+.5;
}
/**
 * @param {SceneObject|null|undefined} o
 * @returns {boolean}
 */
export const isOneWay2d=o=>!!o&&on(o.platformEffector2d)&&o.platformEffector2d.useOneWay!==false;

// Effectors acting on a dynamic body (trigger area of the effector entity).
/**
 * @param {SceneObject} body
 * @param {SceneObject[]} entities
 * @param {number} dt
 */
export function applyEffectors2d(body,entities,dt){
 const rb=body.rigidbody2d;if(!rb||rb.bodyType==='static'||rb.bodyType==='kinematic'||!(dt>0))return;
 const mass=Math.max(.01,n(rb.mass,1)),shape=colliderShape2d(body);
 for(const o of entities||[]){
  if(o===body||o.enabled===false||!collider2dOf(o))continue;
  const point=o.pointEffector2d,buoy=o.buoyancyEffector2d,zone=o.areaEffector2d;if(!on(point)&&!on(buoy)&&!on(zone))continue;
  const area=colliderShape2d(o);if(colliderSeparation2d(shape,area)>=0)continue;
  if(on(point)){
   const dx=shape.cx-area.cx,dy=shape.cy-area.cy,d=Math.max(1,Math.hypot(dx,dy)*Math.max(.001,n(point.distanceScale,1)));
   let f=n(point.forceMagnitude,-600);if(point.forceMode==='inverseLinear')f/=d/64;else if(point.forceMode==='inverseSquared')f/=(d/64)**2;
   rb.vx+=dx/d*f/mass*dt;rb.vy+=dy/d*f/mass*dt;
   const k=Math.exp(-clamp(point.drag,0,100)*dt);rb.vx*=k;rb.vy*=k;
  }
  if(on(zone)){
   // Area Effector 2D: directional force over the whole collider (wind, lift, current).
   // Unity angles are counter-clockwise from +X; screen Y points down.
   const a=(n(zone.forceAngle,90)+(zone.useGlobalAngle===false?-n(o.rotation):0))*Math.PI/180;
   const f=n(zone.forceMagnitude,600)+(Math.random()*2-1)*Math.abs(n(zone.forceVariation));
   rb.vx+=Math.cos(a)*f/mass*dt;rb.vy-=Math.sin(a)*f/mass*dt;
   const k=Math.exp(-clamp(zone.drag,0,100)*dt);rb.vx*=k;rb.vy*=k;
  }
  if(on(buoy)){
   const surface=area.y+n(buoy.surfaceLevel),depth=clamp((shape.y+shape.h-surface)/Math.max(1,shape.h),0,1);if(depth<=0)continue;
   const gravity=n(rb.gravity,980)*n(rb.gravityScale,1);
   rb.vy-=gravity*n(buoy.density,2)*depth*dt;
   const k=Math.exp(-clamp(buoy.linearDrag,0,100)*depth*dt);rb.vx*=k;rb.vy*=k;
   rb.vx+=n(buoy.flowMagnitude)/mass*depth*dt;
  }
 }
}
// Surface Effector 2D: carries bodies standing on top of the collider.
/**
 * @param {SceneObject} body
 * @param {SceneObject[]} entities
 * @param {number} dt
 * @returns {number}
 */
export function surfaceCarry2d(body,entities,dt){
 const s=colliderShape2d(body);
 for(const o of entities||[]){
  const c=o?.surfaceEffector2d;if(o===body||!on(c)||o.enabled===false||!collider2dOf(o))continue;
  const top=colliderShape2d(o);
  const standing=Math.abs(s.y+s.h-top.y)<=1.5&&s.x+s.w>top.x&&s.x<top.x+top.w;
  if(standing)return n(c.speed,120)*clamp(c.forceScale??.1,0,1)*10*dt;
 }
 return 0;
}

// Joints: linear constraints; connected body or a world anchor captured at start.
/** @type {WeakMap<SceneObject,Record<string,any>>} */
let anchors=new WeakMap();
export function resetPhysics2dUnity(){anchors=new WeakMap()}
/**
 * @param {SceneObject} o
 * @returns {{x:number,y:number}}
 */
const center=o=>{const s=colliderShape2d(o);return {x:s.cx,y:s.cy}};
/**
 * @param {SceneObject|null|undefined} o
 * @returns {{x:number,y:number}}
 */
const velocityOf=o=>({x:n(o?.rigidbody2d?.vx),y:n(o?.rigidbody2d?.vy)});
/**
 * @param {SceneObject} o
 * @param {string} key
 * @returns {Record<string,any>}
 */
function jointState(o,key){let all=anchors.get(o);if(!all){all={};anchors.set(o,all)}return all[key]??={}}
/**
 * @param {SceneObject} o
 * @param {Record<string,any>} c
 * @param {SceneObject[]|null|undefined} entities
 * @returns {SceneObject|null|undefined}
 */
function connected(o,c,entities){const id=Math.trunc(n(c.connectedId));return id>0?(entities||[]).find(e=>e.id===id&&e!==o&&e.enabled!==false):null}
export const unityJoint2dIds=Object.freeze(['fixedJoint2d','hingeJoint2d','sliderJoint2d','targetJoint2d','frictionJoint2d','relativeJoint2d','wheelJoint2d','distanceJoint2d','springJoint2d']);
// Captures world anchors and offsets before the first move (Unity: at start).
/**
 * @param {SceneObject} o
 * @param {SceneObject[]} entities
 */
export function primeUnityJoints2d(o,entities){
 for(const key of unityJoint2dIds){const c=o?.[key];if(!on(c))continue;const st=jointState(o,key);if(st.offset)continue;
  const c0=center(o),other=connected(o,c,entities),ref=other?center(other):(st.world??={...c0});st.offset={x:c0.x-ref.x,y:c0.y-ref.y};
  if(key==='hingeJoint2d'){const pivot={x:ref.x+n(c.anchorX),y:ref.y+n(c.anchorY)};st.length=Math.hypot(c0.x-pivot.x,c0.y-pivot.y)}
  if(key==='distanceJoint2d'||key==='springJoint2d')st.length=c.autoConfigureDistance===false?Math.max(0,n(c.distance,64)):Math.hypot(c0.x-ref.x,c0.y-ref.y)}
}
/**
 * @param {SceneObject} o
 * @param {SceneObject[]} entities
 * @param {number} dt
 * @param {(body:SceneObject,dx:number,dy:number,entities:SceneObject[])=>MoveResult2d} move
 */
export function solveUnityJoints2d(o,entities,dt,move){
 const rb=o.rigidbody2d;if(!rb||rb.bodyType==='static'||!(dt>0))return;
 const mass=Math.max(.01,n(rb.mass,1)),c0=center(o);
 for(const key of unityJoint2dIds){
  const c=o[key];if(!on(c))continue;const st=jointState(o,key),other=connected(o,c,entities);
  const ref=other?center(other):(st.world??={...c0});
  if(!st.offset)st.offset={x:c0.x-ref.x,y:c0.y-ref.y};
  const v=other?velocityOf(other):{x:0,y:0};
  if(key==='fixedJoint2d'||key==='hingeJoint2d'){
   // Fixed keeps the exact offset; Hinge keeps the pivot distance (free swing).
   if(key==='fixedJoint2d'&&!(n(c.frequency)>0)){move(o,ref.x+st.offset.x-c0.x,ref.y+st.offset.y-c0.y,entities);rb.vx=v.x;rb.vy=v.y;continue}
   const pivot={x:ref.x+(key==='hingeJoint2d'?n(c.anchorX):0),y:ref.y+(key==='hingeJoint2d'?n(c.anchorY):0)};
   if(key==='fixedJoint2d'){const k=(2*Math.PI*n(c.frequency))**2,d=2*n(c.dampingRatio)*2*Math.PI*n(c.frequency);rb.vx+=(k*(ref.x+st.offset.x-c0.x)-d*(rb.vx-v.x))*dt;rb.vy+=(k*(ref.y+st.offset.y-c0.y)-d*(rb.vy-v.y))*dt;continue}
   st.length??=Math.hypot(c0.x-pivot.x,c0.y-pivot.y);
   const dx=c0.x-pivot.x,dy=c0.y-pivot.y,l=Math.hypot(dx,dy);if(l<1e-7)continue;
   const nx=dx/l,ny=dy/l;move(o,nx*(st.length-l),ny*(st.length-l),entities);
   const radial=(rb.vx-v.x)*nx+(rb.vy-v.y)*ny;rb.vx-=radial*nx;rb.vy-=radial*ny;
  }else if(key==='sliderJoint2d'){
   const a=n(c.angle)*Math.PI/180,ax={x:Math.cos(a),y:Math.sin(a)},origin={x:ref.x+st.offset.x,y:ref.y+st.offset.y};
   const rel={x:c0.x-origin.x,y:c0.y-origin.y};let t=rel.x*ax.x+rel.y*ax.y;
   if(c.useLimits)t=clamp(t,Math.min(n(c.lowerTranslation),n(c.upperTranslation)),Math.max(n(c.lowerTranslation),n(c.upperTranslation)));
   move(o,origin.x+ax.x*t-c0.x,origin.y+ax.y*t-c0.y,entities);
   let along=(rb.vx-v.x)*ax.x+(rb.vy-v.y)*ax.y;if(c.useMotor)along=n(c.motorSpeed);
   rb.vx=v.x+ax.x*along;rb.vy=v.y+ax.y*along;
  }else if(key==='targetJoint2d'){
   const player=c.followPlayer?((entities||[]).find(e=>hasTag(e,'Player')&&e!==o)||(entities||[]).find(e=>e.type==='player'&&e!==o)):null,target=player?center(player):{x:n(c.targetX),y:n(c.targetY)};
   const w=2*Math.PI*Math.max(.01,n(c.frequency,5)),k=w*w,d=2*n(c.dampingRatio,1)*w,max=Math.max(0,n(c.maxForce,10000))/mass;
   let ax=k*(target.x-c0.x)-d*rb.vx,ay=k*(target.y-c0.y)-d*rb.vy;const m=Math.hypot(ax,ay);if(m>max&&m>0){ax*=max/m;ay*=max/m}
   rb.vx+=ax*dt;rb.vy+=ay*dt;
  }else if(key==='frictionJoint2d'){
   const max=Math.max(0,n(c.maxForce,300))/mass*dt,rvx=rb.vx-v.x,rvy=rb.vy-v.y,sp=Math.hypot(rvx,rvy);
   if(sp>0){const cut=Math.min(sp,max);rb.vx-=rvx/sp*cut;rb.vy-=rvy/sp*cut}
  }else if(key==='relativeJoint2d'){
   if(!other)continue;const goal={x:ref.x+n(c.linearOffsetX),y:ref.y+n(c.linearOffsetY)},corr=clamp(c.correctionScale??.3,0,1);
   let ax=(goal.x-c0.x)*corr/dt+(v.x-rb.vx),ay=(goal.y-c0.y)*corr/dt+(v.y-rb.vy);const max=Math.max(0,n(c.maxForce,10000))/mass*dt,m=Math.hypot(ax,ay);if(m>max&&m>0){ax*=max/m;ay*=max/m}
   rb.vx+=ax;rb.vy+=ay;
  }else if(key==='distanceJoint2d'||key==='springJoint2d'){
   // Distance: rigid rod (or rope with Max Distance Only). Spring: soft rod.
   const dx=c0.x-ref.x,dy=c0.y-ref.y,l=Math.hypot(dx,dy);
   st.length??=c.autoConfigureDistance===false?Math.max(0,n(c.distance,64)):l;
   if(l<1e-7)continue;
   const nx=dx/l,ny=dy/l,radial=(rb.vx-v.x)*nx+(rb.vy-v.y)*ny;
   if(key==='distanceJoint2d'){
    if(c.maxDistanceOnly===true&&l<=st.length)continue;
    move(o,nx*(st.length-l),ny*(st.length-l),entities);
    if(c.maxDistanceOnly!==true||radial>0){rb.vx-=radial*nx;rb.vy-=radial*ny}
   }else{
    const w=2*Math.PI*Math.max(.01,n(c.frequency,1)),acc=-w*w*(l-st.length)-2*clamp(c.dampingRatio,0,1)*w*radial;
    rb.vx+=nx*acc*dt;rb.vy+=ny*acc*dt;
   }
  }else if(key==='wheelJoint2d'){
   const a=n(c.angle,90)*Math.PI/180,ax={x:Math.cos(a),y:Math.sin(a)},rest={x:ref.x+st.offset.x,y:ref.y+st.offset.y};
   const rel={x:c0.x-rest.x,y:c0.y-rest.y},along=rel.x*ax.x+rel.y*ax.y,perp={x:rel.x-ax.x*along,y:rel.y-ax.y*along};
   move(o,-perp.x,-perp.y,entities);
   const limit=Math.max(0,n(c.suspensionDistance,24));if(Math.abs(along)>limit)move(o,-ax.x*(along-Math.sign(along)*limit),-ax.y*(along-Math.sign(along)*limit),entities);
   const w=2*Math.PI*Math.max(.01,n(c.frequency,4)),k=w*w,d=2*n(c.dampingRatio,.7)*w,va=(rb.vx-v.x)*ax.x+(rb.vy-v.y)*ax.y;
   const acc=-k*along-d*va;rb.vx+=ax.x*acc*dt;rb.vy+=ax.y*acc*dt;
   const vp=(rb.vx-v.x)-ax.x*((rb.vx-v.x)*ax.x+(rb.vy-v.y)*ax.y),vq=(rb.vy-v.y)-ax.y*((rb.vx-v.x)*ax.x+(rb.vy-v.y)*ax.y);rb.vx-=vp;rb.vy-=vq;
  }
 }
}

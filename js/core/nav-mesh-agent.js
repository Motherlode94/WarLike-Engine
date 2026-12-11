// @ts-check
// Unity « Nav Mesh Agent » (component navMeshAgent): a script calls agent.SetDestination(point) and the
// engine walks the object there around obstacles, with Speed, Acceleration, Angular Speed, Stopping
// Distance and Auto Braking. The walkable ground is the scene plane (x / depth in 3D, x / y in 2D):
// static solid colliders taller than a step, Nav Mesh Obstacles (Carve) block it, Nav Mesh Surfaces bound
// it, Nav Mesh Links join separate areas. Units: metres in the component (64 scene pixels = 1 m).
import {findEnginePath} from './native-3d.js';
import {findPath} from './pathfinding.js';
import {createWaterQuery,activeWaterQuery} from './gaia-water.js';
import {navBlockers,navLinks,routeThroughLinks} from './unity-misc-components.js';
import {solidBody3d,activeBody3d} from './collision-3d.js';
import {solidCollider2d,colliderRect2d} from './physics-2d.js';
import {heightfieldAt3d,validTerrainHeightfield} from './gaia-terrain-physics.js';
import {scatterInstances,scatterColliders} from './gaia-scatter.js';
import {spritePivot2d} from './sprite-pivot-2d.js';

const PX=64;
const n=(/** @type {any} */v,/** @type {number} */d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.min(b,Math.max(a,v));
export const defaultNavMeshAgent=()=>({enabled:true,travelMode:'land',swimSpeed:2,waterDraft:.3,speed:3.5,angularSpeed:120,acceleration:8,stoppingDistance:0,autoBraking:true,radius:.5,height:2,baseOffset:0,updateRotation:true});
export const navMeshAgentLabels=Object.freeze({enabled:'Actif',travelMode:'Milieu de déplacement',swimSpeed:'Vitesse de nage (m/s)',waterDraft:'Tirant d’eau (m)',speed:'Speed (m/s)',angularSpeed:'Angular Speed (°/s)',acceleration:'Acceleration (m/s²)',stoppingDistance:'Stopping Distance (m)',autoBraking:'Auto Braking',radius:'Radius (m)',height:'Height (m)',baseOffset:'Base Offset (m)',updateRotation:'Update Rotation · tourner vers la marche'});
/** @typedef {{destination:{x:number,y:number}|null,path:{x:number,y:number,offMeshLink?:number}[],vx:number,vy:number,stopped:boolean,failed:boolean,facing?:number|null}} AgentState */
/** @type {WeakMap<object,AgentState>} */
const states=new WeakMap();
/** @type {WeakMap<object,number>} */
const retryDelay=new WeakMap();
const on=(/** @type {any} */o)=>!!o?.navMeshAgent&&o.navMeshAgent.enabled!==false&&o.enabled!==false&&!o._sequenceDestroyed;
/** @param {any} o @returns {AgentState} */
export function agentState(o){let s=states.get(o);if(!s){s={destination:null,path:[],vx:0,vy:0,stopped:false,failed:false,facing:null};states.set(o,s)}return s}
/** The agent's point on the ground plane, in scene pixels: centre in 3D (x, depth), pivot in 2D (x, y). */
/** @param {any} o @param {string} mode */
export function agentPoint(o,mode){return mode==='3d'?{x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.depth3d,n(o.h,32))/2}:spritePivot2d(o)}
/** @param {any} o @param {number} dx @param {number} dy */
function moveAgent(o,dx,dy){o.x=n(o.x)+dx;o.y=n(o.y)+dy}
/** @param {any[]} entities */
function navTerrains(entities){return entities.filter(o=>activeBody3d(o)&&solidBody3d(o)&&validTerrainHeightfield(o.terrainHeightfield));}
/** @param {any[]} terrains @param {{x:number,y:number}} p */
export function navGroundHeight(terrains,p){
 let top=null;
 for(const o of terrains){const h=heightfieldAt3d(o.terrainHeightfield,p.x/PX,p.y/PX);if(h!==null){const y=h+n(o.elevation3d);top=top===null?y:Math.max(top,y)}}
 return top;
}
/** @param {any[]} terrains @param {{x:number,y:number}} a @param {{x:number,y:number}} b @param {number} slope */
export function navTerrainSegment(terrains,a,b,slope=45){
 const start=navGroundHeight(terrains,a),end=navGroundHeight(terrains,b);
 if(start===null&&end===null){
  // Flat scenes outside Gaia remain supported, but do not skip a terrain crossed in between.
  const dx=b.x-a.x,dy=b.y-a.y,count=Math.ceil(Math.hypot(dx,dy)/(PX*.25));
  if(count>4096)return false;
  for(let i=1;i<count;i++)if(navGroundHeight(terrains,{x:a.x+dx*i/count,y:a.y+dy*i/count})!==null)return false;
  return true;
 }
 if(start===null||end===null)return false;
 const length=Math.hypot(b.x-a.x,b.y-a.y)/PX;if(!length)return true;
 const count=Math.max(1,Math.ceil(length/.25));if(count>4096)return false;
 let previous=start;const limit=Math.tan(clamp(slope,0,89)*Math.PI/180)*length/count+.0001;
 for(let i=1;i<=count;i++){const t=i/count,h=navGroundHeight(terrains,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});if(h===null||Math.abs(h-previous)>limit)return false;previous=h}
 return true;
}

// Conservative locomotion defaults: unknown/legacy surfaces keep their original speed.
/** @type {Readonly<Record<string,number>>} */
export const navSurfaceSpeed=Object.freeze({grass:1,soil:.9,sand:.65,snow:.55,rock:.8,mud:.5,road:1});
/** @param {any[]} terrains @param {{x:number,y:number}} p */
export function navSurfaceFactor(terrains,p){
 let top=-Infinity,factor=1;
 for(const o of terrains){
  const t=o.terrainHeightfield,h=heightfieldAt3d(t,p.x/PX,p.y/PX);
  if(h===null||h+n(o.elevation3d)<top)continue;
  top=h+n(o.elevation3d);
  const x=Math.round(clamp((p.x/PX-t.offsetX)/t.size+.5,0,1)*(t.resolution-1)),z=Math.round(clamp((p.y/PX-t.offsetZ)/t.size+.5,0,1)*(t.resolution-1));
  const layer=t.paint?.[z*t.resolution+x];
  factor=Object.prototype.hasOwnProperty.call(navSurfaceSpeed,layer)?n(navSurfaceSpeed[layer],1):1;
 }
 return factor;
}
/** @param {any[]} terrains @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
export function navTravelFactor(terrains,a,b){
 const h1=navGroundHeight(terrains,a),h2=navGroundHeight(terrains,b),distance=Math.hypot(b.x-a.x,b.y-a.y)/PX;
 const grade=h1===null||h2===null||distance<.0001?0:Math.abs(h2-h1)/distance;
 return Math.min(navSurfaceFactor(terrains,a),navSurfaceFactor(terrains,b),navSurfaceFactor(terrains,{x:(a.x+b.x)/2,y:(a.y+b.y)/2}))/Math.sqrt(1+grade*grade);
}
/** @param {any[]} terrains @param {{x:number,y:number}} a @param {{x:number,y:number}} b */
export function navTravelCost(terrains,a,b){
 const length=Math.hypot(b.x-a.x,b.y-a.y),count=Math.max(1,Math.ceil(length/(PX*.25)));if(count>4096)return Infinity;
 let sum=0,previous=a;
 for(let i=1;i<=count;i++){const p={x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count};sum+=1/navTravelFactor(terrains,previous,p);previous=p}
 return sum/count;
}

/** A land agent may wade in very shallow water, or walk on solid ice.
 * @param {ReturnType<typeof createWaterQuery>|null} query @param {any[]} terrains
 * @param {{x:number,y:number}} a @param {{x:number,y:number}} b @param {number} radius
 */
export function navDrySegment(query,terrains,a,b,radius=0){
 if(!query?.count)return true;
 const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(PX*.25)));if(count>4096)return false;
 const r=Math.max(0,radius)/PX, offsets=[[0,0],[r,0],[-r,0],[0,r],[0,-r]];
 for(let i=0;i<=count;i++)for(const [dx,dz] of offsets){
  const x=(a.x+(b.x-a.x)*i/count)/PX+dx,z=(a.y+(b.y-a.y)*i/count)/PX+dz;
  const wet=query.at(x,z);if(!wet||wet.phase.frozen)continue;
  const ground=navGroundHeight(terrains,{x:x*PX,y:z*PX});
  if(ground===null||wet.level-ground>.15)return false;
 }
 return true;
}

/** @param {any} c */
export function navTravelMode(c){return c?.travelMode==='amphibious'||c?.travelMode==='aquatic'?c.travelMode:'land'}
/** @param {ReturnType<typeof createWaterQuery>|null} query @param {any[]} terrains @param {{x:number,y:number}} p @param {any} c */
export function navSwimSurface(query,terrains,p,c){
 const wet=query?.at(p.x/PX,p.y/PX),ground=navGroundHeight(terrains,p);
 if(!wet||wet.phase.frozen)return null;
 const draft=Math.max(.15,n(c?.waterDraft,.3));
 return ground===null||wet.level-ground>=draft?wet.level-draft:null;
}
/** @param {ReturnType<typeof createWaterQuery>|null} query @param {any[]} terrains @param {{x:number,y:number}} a @param {{x:number,y:number}} b @param {number} radius @param {number} slope @param {any} c */
export function navMediumSegment(query,terrains,a,b,radius,slope,c){
 const mode=navTravelMode(c);
 if(mode==='land')return (!terrains.length||navTerrainSegment(terrains,a,b,slope))&&navDrySegment(query,terrains,a,b,radius);
 const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(PX*.25)));if(count>4096)return false;
 let previous=a,swimming=navSwimSurface(query,terrains,a,c)!==null;
 for(let i=0;i<=count;i++){
  const p={x:a.x+(b.x-a.x)*i/count,y:a.y+(b.y-a.y)*i/count};
  const swim=navSwimSurface(query,terrains,p,c)!==null;
  if(mode==='aquatic'){
   if(!swim)return false;
   for(const [dx,dy] of [[radius,0],[-radius,0],[0,radius],[0,-radius]])if(navSwimSurface(query,terrains,{x:p.x+dx,y:p.y+dy},c)===null)return false;
  }else if(!swim){
   const wet=query?.at(p.x/PX,p.y/PX),ground=navGroundHeight(terrains,p);
   // Amphibious agents wade on the bed before reaching swimming depth.
   if(wet&&!wet.phase.frozen&&ground===null)return false;
   if(!swimming&&terrains.length&&!navTerrainSegment(terrains,previous,p,slope))return false;
  }
  if(mode==='amphibious'&&i>0&&swim!==swimming){
   const h1=navSwimSurface(query,terrains,previous,c)??navGroundHeight(terrains,previous);
   const h2=navSwimSurface(query,terrains,p,c)??navGroundHeight(terrains,p);
   if(h1===null||h2===null||Math.abs(h2-h1)>.4)return false;
  }
  previous=p;swimming=swim;
 }
 return true;
}

/** Dynamic obstacle footprints, in scene pixels; ignore vertically separated bodies.
 * @param {any[]} entities @param {any} agent @param {string} mode @param {Set<any>|null} [ignore] bodies left out
 */
export function navDynamicObstacles(entities,agent,mode,ignore=null){
 const rects=[];
 for(const o of entities){
  if(o===agent||ignore?.has(o)||!activeBody3d(o))continue;
  const moving=on(o)||(mode==='3d'?o.rigidbody3d?.enabled&&!o.rigidbody3d.kinematic:o.rigidbody2d?.enabled&&o.rigidbody2d.bodyType==='dynamic');
  if(!moving)continue;
  if(mode==='3d'){
   if(!on(o)&&!solidBody3d(o))continue;
   if(n(o.elevation3d)>=n(agent.elevation3d)+n(agent.navMeshAgent?.height,2)||n(o.elevation3d)+n(o.h,64)/PX<=n(agent.elevation3d))continue;
   rects.push({id:o.id,x:n(o.x),y:n(o.y),w:n(o.w,32),h:n(o.depth3d,n(o.h,32))});
  }else if(on(o)||solidCollider2d(o))rects.push({id:o.id,...colliderRect2d(o)});
 }
 return rects;
}
/** Swept point against inflated rectangles; permit recovery from existing overlaps.
 * @param {{x:number,y:number}} a @param {{x:number,y:number}} b @param {{x:number,y:number,w:number,h:number}[]} rects @param {number} pad
 */
export function navDynamicClear(a,b,rects,pad){
 for(const r of rects){
  const loX=r.x-pad,hiX=r.x+r.w+pad,loY=r.y-pad,hiY=r.y+r.h+pad;
  if(a.x>loX&&a.x<hiX&&a.y>loY&&a.y<hiY){
   const depth=(/** @type {{x:number,y:number}} */p)=>Math.max(0,Math.min(p.x-loX,hiX-p.x,p.y-loY,hiY-p.y));
   if(depth(b)>=depth(a)-1e-6)return false;continue;
  }
  let enter=0,exit=1;
  for(const [start,delta,lo,hi] of [[a.x,b.x-a.x,loX,hiX],[a.y,b.y-a.y,loY,hiY]]){
   if(Math.abs(delta)<1e-9){if(start<=lo||start>=hi){enter=2;break}continue}
   const t1=(lo-start)/delta,t2=(hi-start)/delta;enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));
  }
  if(enter<exit&&exit>0&&enter<1)return false;
 }
 return true;
}

/** What blocks the agents of this scene (rectangles on the ground plane, scene pixels). */
/** @param {any[]} entities @param {any} agent @param {string} mode */
export function navObstacles(entities,agent,mode){
 const rects=[...navBlockers(entities)];
 const feet=n(agent.elevation3d),step=.4;
 for(const o of entities){
  if(o===agent||o.navMeshAgent||o.rigidbody3d?.enabled&&!o.rigidbody3d.kinematic||o.rigidbody2d?.enabled&&o.rigidbody2d.bodyType==='dynamic')continue;
  if(mode==='3d'){
   if(!activeBody3d(o)||!solidBody3d(o)||o.terrainHeightfield)continue;
   // The floor under the agent is ground, not an obstacle: only what rises above a step blocks.
   const top=n(o.elevation3d)+n(o.h,32)/PX;if(top<=feet+step)continue;
   rects.push({id:o.id,x:n(o.x),y:n(o.y),w:n(o.w,32),h:n(o.depth3d,n(o.h,32))});
  }else{if(!solidCollider2d(o))continue;const r=colliderRect2d(o);rects.push({id:o.id,...r})}
 }
 if(mode==='3d')for(const terrain of navTerrains(entities)){
  if(!terrain.terrainScatter3d)continue;
  for(const c of scatterColliders(scatterInstances(terrain,entities)).slice(0,8000))rects.push({id:terrain.id,x:(c.x-c.radius)*PX,y:(c.z-c.radius)*PX,w:c.radius*2*PX,h:c.radius*2*PX});
 }
 return rects;
}
/**
 * NavMeshAgent.SetDestination: finds a path (A*, straightened) from the agent to `target` (scene pixels).
 * Returns false when no path exists (the agent then stops, like Unity's partial path to nowhere).
 */
/** @param {any[]} entities @param {any} o @param {{x:number,y:number}} target @param {string} mode @param {{ignore?:Set<any>|null}} [options] */
export function calculateAgentPath(entities,o,target,mode,{ignore=null}={}){
 const c=o.navMeshAgent||defaultNavMeshAgent(),start=agentPoint(o,mode),radius=Math.max(0,n(c.radius,.5))*PX;
 // ignore: moving bodies left out of the route (a group order: its members leave together and never block each other).
 const obstacles=[...navObstacles(entities,o,mode),...navDynamicObstacles(entities,o,mode,ignore)],options={cellSize:Math.max(16,Math.min(64,radius*2||32)),padding:radius*.8,maxNodes:4000};
 const terrains=mode==='3d'?navTerrains(entities):[],slope=n(o.characterController?.slopeLimit,45);
 const water=mode==='3d'?createWaterQuery(entities):null;
 const find=(/** @type {{x:number,y:number}} */a,/** @type {{x:number,y:number}} */b)=>{
  const path=findEnginePath(a,b,obstacles,options);if(!terrains.length&&!water?.count&&(mode!=='3d'||navTravelMode(c)==='land'))return path;
  const allowed=(/** @type {{x:number,y:number}} */from,/** @type {{x:number,y:number}} */to)=>mode!=='3d'||navMediumSegment(water,terrains,from,to,radius,slope,c);
  let previous=a,valid=path.length>0;
  for(const point of path){if(!allowed(previous,point)){valid=false;break}previous=point}
  // Keep the native fast path for uniform flat travel. Weighted terrain needs JS A*.
  const weighted=terrains.some(t=>Array.isArray(t.terrainHeightfield.paint)&&t.terrainHeightfield.paint.some((/** @type {string} */layer)=>Object.prototype.hasOwnProperty.call(navSurfaceSpeed,layer)&&navSurfaceSpeed[layer]<1)||t.terrainHeightfield.heights.some((/** @type {number} */h)=>h!==t.terrainHeightfield.heights[0]));
  if(valid&&!weighted)return path;
  // A terrain-aware A* explores alternative edges instead of rejecting the planar route.
  // Native pathfinding currently accepts rectangles only, so use the shared JS search for this fallback.
  const alternative=findPath(a,b,obstacles,{...options,smooth:false,edgeAllowed:allowed,...(weighted?{edgeCost:(/** @type {{x:number,y:number}} */from,/** @type {{x:number,y:number}} */to)=>navTravelCost(terrains,from,to)}:{})});
  if(!valid)return alternative;if(!alternative.length)return path;
  const total=(/** @type {{x:number,y:number}[]} */points)=>{let from=a,sum=0;for(const to of points){sum+=Math.hypot(to.x-from.x,to.y-from.y)*navTravelCost(terrains,from,to);from=to}return sum};
  return total(alternative)<total(path)?alternative:path;
 };
 let path=Math.hypot(target.x-start.x,target.y-start.y)<1?[]:find(start,target);
 if(!path?.length&&Math.hypot(target.x-start.x,target.y-start.y)>=1){const links=navLinks(entities);path=links.length?routeThroughLinks(start,target,links,find)||[]:[]}
 const points=path||[];let length=0,previous=start;
 for(const point of points){length+=Math.hypot(point.x-previous.x,point.y-previous.y);previous=point}
 return {success:points.length>0||Math.hypot(target.x-start.x,target.y-start.y)<1,points,length:length/PX};
}
/** @param {any[]} entities @param {any} o @param {{x:number,y:number}} target @param {string} mode @param {{ignore?:Set<any>|null}} [options] */
export function setAgentDestination(entities,o,target,mode,options={}){
 const result=calculateAgentPath(entities,o,target,mode,options),s=agentState(o);
 s.destination={x:target.x,y:target.y};s.path=result.points;s.failed=!result.success;s.facing=null;return result.success;
}
/** Remaining distance along the path, in metres. */
/** @param {any} o @param {string} mode */
export function remainingDistance(o,mode){
 const s=agentState(o);if(!s.path.length)return 0;let p=agentPoint(o,mode),d=0;
 for(const q of s.path){d+=Math.hypot(q.x-p.x,q.y-p.y);p=q}return d/PX;
}
/** Moves every agent along its path for this frame. */
/** @param {any[]} entities @param {number} dt @param {string} mode */
export function updateNavMeshAgents(entities,dt,mode){
 const frame=clamp(n(dt),0,.1);if(!frame)return;
 const water=mode==='3d'?(activeWaterQuery()||createWaterQuery(entities)):null;
 for(const o of entities){
  if(!on(o))continue;const s=states.get(o);if(!s)continue;const c=o.navMeshAgent;
  const baseSpeed=Math.max(0,n(c.speed,3.5))*PX,accel=Math.max(.01,n(c.acceleration,8))*PX,stop=Math.max(0,n(c.stoppingDistance))*PX;
  let p=agentPoint(o,mode);
  const surfaces=mode==='3d'?navTerrains(entities):[],heading=s.path[0]||p,dist=Math.hypot(heading.x-p.x,heading.y-p.y)||1;
  const look={x:p.x+(heading.x-p.x)*Math.min(16,dist)/dist,y:p.y+(heading.y-p.y)*Math.min(16,dist)/dist};
  const swim=mode==='3d'&&navTravelMode(c)!=='land'&&navSwimSurface(water,surfaces,p,c)!==null;
  const speed=swim?Math.max(0,n(c.swimSpeed,2))*PX:baseSpeed*navTravelFactor(surfaces,p,look);
  const cooldown=Math.max(0,(retryDelay.get(o)||0)-frame);retryDelay.set(o,cooldown);
  // Automatic retries keep the order's arrival facing (a new order from a script clears it).
  if(!s.stopped&&s.failed&&s.destination&&cooldown===0){retryDelay.set(o,.5);const facing=s.facing;setAgentDestination(entities,o,s.destination,mode);s.facing=facing}
  // Corners reached this frame are passed.
  while(s.path.length&&Math.hypot(s.path[0].x-p.x,s.path[0].y-p.y)<Math.max(2,speed*frame*.5))s.path.shift();
  const remaining=remainingDistance(o,mode)*PX;
  let tx=0,ty=0;
  if(!s.stopped&&s.path.length&&remaining>stop+.5){
   const next=s.path[0],dx=next.x-p.x,dy=next.y-p.y,l=Math.hypot(dx,dy)||1;
   // Auto Braking: slow down in time to stop at the destination.
   const brake=c.autoBraking!==false?Math.sqrt(2*accel*Math.max(0,remaining-stop)):speed;
   const want=Math.min(speed,brake);tx=dx/l*want;ty=dy/l*want;
  }else if(s.path.length&&remaining<=stop+.5){s.path=[]}
  // Acceleration towards the wanted velocity.
  const ddx=tx-s.vx,ddy=ty-s.vy,dl=Math.hypot(ddx,ddy),maxStep=accel*frame;
  if(dl<=maxStep){s.vx=tx;s.vy=ty}else{s.vx+=ddx/dl*maxStep;s.vy+=ddy/dl*maxStep}
  if(Math.hypot(s.vx,s.vy)<.01){s.vx=0;s.vy=0;
   // Arrival facing (applyGroupPlan {face:true}): once stopped at the destination, turn to it at Angular Speed.
   // It stays the order's facing until the next order: an agent nudged after it turned turns back.
   if(s.facing!=null&&!s.path.length&&mode==='3d'&&c.updateRotation!==false){const current=n(o.rotation),d=((s.facing-current)%360+540)%360-180,turn=Math.max(0,n(c.angularSpeed,120))*frame;o.rotation=Math.abs(d)<=turn?s.facing:current+Math.sign(d)*turn}
   continue}
  // Same clearance as the path planner (padding .8 × radius, calculateAgentPath): a stricter check here stopped an
  // agent on the very path it was given, and the retry planned that path again — two agents could lock forever.
  if(!navDynamicClear(p,{x:p.x+s.vx*frame,y:p.y+s.vy*frame},navDynamicObstacles(entities,o,mode),Math.max(0,n(c.radius,.5))*PX*.8)){
   s.vx=0;s.vy=0;
   if(!s.stopped&&s.destination&&cooldown===0){retryDelay.set(o,.5);const facing=s.facing;setAgentDestination(entities,o,s.destination,mode);s.facing=facing}
   continue;
  }
  if(mode==='3d'){
   const terrains=navTerrains(entities),next={x:p.x+s.vx*frame,y:p.y+s.vy*frame};
   if(!navMediumSegment(water,terrains,p,next,Math.max(0,n(c.radius,.5))*PX,n(o.characterController?.slopeLimit,45),c)){s.path=[];s.vx=0;s.vy=0;s.failed=true;continue}
   const ground=navGroundHeight(terrains,next),wet=water?.at(next.x/PX,next.y/PX);
   const swimHeight=navTravelMode(c)!=='land'?navSwimSurface(water,terrains,next,c):null;
   const height=swimHeight??(wet?.phase.frozen?Math.max(ground??-Infinity,wet.level):ground);
   if(height!==null)o.elevation3d=height+n(c.baseOffset);
  }
  moveAgent(o,s.vx*frame,s.vy*frame);
  if(c.updateRotation!==false&&mode==='3d'){
   // Turn towards the walking direction at Angular Speed (Unity: forward = +Z, yaw = eulerAngles.y).
   const want=Math.atan2(s.vx,s.vy)*180/Math.PI,current=n(o.rotation);let d=((want-current)%360+540)%360-180;const turn=Math.max(0,n(c.angularSpeed,120))*frame;
   o.rotation=Math.abs(d)<=turn?want:current+Math.sign(d)*turn;
  }
 }
}
/** @param {any} o @param {{x:number,y:number}} point @param {string} mode */
export function warpAgent(o,point,mode){const p=agentPoint(o,mode);moveAgent(o,point.x-p.x,point.y-p.y);const s=agentState(o);s.path=[];s.vx=0;s.vy=0;s.destination=null;return true}
/** @param {any} o */
export function resetAgentPath(o){const s=agentState(o);s.path=[];s.destination=null;s.failed=false;s.vx=0;s.vy=0;retryDelay.delete(o)}

/** Deterministic destination slots on the existing navigation plane, in scene pixels.
 * @param {number} count @param {{x:number,y:number}} center @param {{x:number,y:number}} forward @param {string} shape @param {number} spacing
 */
export function formationSlots(count,center,forward,shape='grid',spacing=96){
 const total=Math.max(0,Math.min(128,Math.floor(n(count)))),gap=Math.max(1,n(spacing,96));
 const length=Math.hypot(forward.x,forward.y),fx=length>1e-6?forward.x/length:0,fy=length>1e-6?forward.y/length:1;
 const columns=shape==='column'?1:shape==='line'?Math.max(1,total):Math.ceil(Math.sqrt(total));
 const rows=Math.ceil(total/columns),slots=[];
 for(let i=0;i<total;i++){
  const row=Math.floor(i/columns),col=i%columns,width=Math.min(columns,total-row*columns);
  let lateral=(col-(width-1)/2)*gap,depth=((rows-1)/2-row)*gap;
  if(shape==='wedge'){const rank=Math.ceil(i/2);lateral=i===0?0:(i%2?1:-1)*rank*gap;depth=-rank*gap}
  slots.push({x:center.x+fy*lateral+fx*depth,y:center.y-fx*lateral+fy*depth});
 }
 return slots;
}
/**
 * FP.01 — Formation Preview: where a group order would send each member, without giving it. Same assignment as
 * setGroupDestination (distinct reachable slots, nearest first, up to eight attempts per agent, each agent's own
 * travel profile, obstacles and terrain costs): only nothing is written to the agents. Coordinates are scene pixels.
 * options.forward: the formation's facing (e.g. from a drag); default: from the group's centroid towards the centre.
 * @param {any[]} entities @param {any[]} members @param {{x:number,y:number}} center @param {string} mode
 * @param {{shape?:string,spacing?:number,forward?:{x:number,y:number},maxAttempts?:number}} [options]
 * Each member also has its slot (for a refused member: a slot left free, where it would have stood), its elevation
 * there (metres: ground, water or ice + Base Offset; null on flat scenes, where navigation keeps the agent's height),
 * the attempts made (slot and reason: 'occupied' — the arrival point, with the agent's full radius, overlaps an
 * obstacle or a body outside the group; 'surface' — wrong medium or a slope over its Slope Limit; 'unreachable' — no
 * path really ending there) and, when refused, why ('no-valid-slot' / 'no-free-slot'). The plan has a facing
 * (degrees, the NavMeshAgent's yaw convention) and the members left out (excluded, by id). After FP.01a (#733).
 * @returns {{center:{x:number,y:number},forward:{x:number,y:number},facing:number,shape:string,spacing:number,excluded:any[],slots:{x:number,y:number}[],members:{id:any,accepted:boolean,destination:{x:number,y:number}|null,slot:{x:number,y:number}|null,slotIndex:number|null,elevation:number|null,start:{x:number,y:number},path:{x:number,y:number}[],length:number,attempts:{slotIndex:number,reason:'occupied'|'surface'|'unreachable'}[],reason:null|'no-valid-slot'|'no-free-slot'}[]}}
 */
export function planGroupDestination(entities,members,center,mode,options={}){
 const shape=['grid','line','column','wedge'].includes(String(options.shape))?String(options.shape):'grid';
 const unique=[...new Set(members)],scene=new Set(entities);
 const group=unique.filter(o=>scene.has(o)&&on(o)).slice(0,128),together=new Set(group);
 // Members left out (not in the scene, no active NavMeshAgent, beyond 128), by id.
 const excluded=unique.filter(o=>!together.has(o)).map(o=>o?.id??null);
 const maxAttempts=Math.max(1,Math.min(8,Math.trunc(n(options.maxAttempts,8))));
 const empty={center:{x:n(center?.x),y:n(center?.y)},forward:{x:0,y:1},facing:0,shape,spacing:0,excluded,slots:[],members:[]};
 if(!group.length||!Number.isFinite(center?.x)||!Number.isFinite(center?.y))return empty;
 const origin=group.reduce((p,o)=>{const a=agentPoint(o,mode);return {x:p.x+a.x/group.length,y:p.y+a.y/group.length}},{x:0,y:0});
 const clearance=Math.max(...group.map(o=>Math.max(0,n(o.navMeshAgent.radius,.5))*PX));
 const spacing=Math.max(clearance*2+16,n(options.spacing,96));
 const wanted=options.forward&&Number.isFinite(options.forward.x)&&Number.isFinite(options.forward.y)&&Math.hypot(options.forward.x,options.forward.y)>1e-6?options.forward:{x:center.x-origin.x,y:center.y-origin.y};
 const l=Math.hypot(wanted.x,wanted.y),forward=l>1e-6?{x:wanted.x/l,y:wanted.y/l}:{x:0,y:1};
 const slots=formationSlots(group.length,center,wanted,shape,spacing);
 if(slots.some(q=>!Number.isFinite(q.x)||!Number.isFinite(q.y)))return empty;
 const three=mode==='3d',terrains=three?navTerrains(entities):[],water=three?createWaterQuery(entities):null,environment=three?createEnvironmentQuery(entities):null;
 /** Where an agent would stand at a point (metres): ground, water it swims on or ice it walks on, + Base Offset.
  * null on flat scenes without a heightfield: navigation keeps the agent's own height there. */
 const surfaceAt=(/** @type {any} */o,/** @type {{x:number,y:number}} */q)=>{
  if(!three)return null;const c=o.navMeshAgent,sample=environment?.sample({x:q.x/PX,z:q.y/PX}),ground=sample?.height??null,wet=water?.at(q.x/PX,q.y/PX);
  const swim=navTravelMode(c)!=='land'?navSwimSurface(water,terrains,q,c):null,surface=swim??(wet?.phase.frozen?Math.max(ground??-Infinity,wet.level):ground);
  return surface===null||!Number.isFinite(surface)?null:surface+n(c.baseOffset);
 };
 const free=new Set(slots),planned=[];
 for(const o of group){
  const c=o.navMeshAgent,p=agentPoint(o,mode),radius=Math.max(0,n(c.radius,.5))*PX,slope=n(o.characterController?.slopeLimit,45);
  // What may stand in the way of the arrival point: static obstacles and moving bodies outside the group.
  const blockers=[...navObstacles(entities,o,mode),...navDynamicObstacles(entities,o,mode,together)];
  const ordered=[...free].sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
  /** @type {{slotIndex:number,reason:'occupied'|'surface'|'unreachable'}[]} */const attempts=[];
  let assigned=null,route=null,elevation=null;
  for(const slot of ordered.slice(0,maxAttempts)){
   const slotIndex=slots.indexOf(slot);
   // The pathfinder recovers from blocked start and goal cells: the arrival point itself is checked with the agent's
   // full radius, so nobody is sent into a wall or onto another body.
   if(blockers.some(r=>slot.x>=r.x-radius&&slot.x<=r.x+r.w+radius&&slot.y>=r.y-radius&&slot.y<=r.y+r.h+radius)){attempts.push({slotIndex,reason:'occupied'});continue}
   // Ground it can stand on: its travel medium (land / water) and, out of water, a slope under its Slope Limit.
   if(three){
    const sample=environment?.sample({x:slot.x/PX,z:slot.y/PX}),wet=water?.at(slot.x/PX,slot.y/PX),swim=navTravelMode(c)!=='land'?navSwimSurface(water,terrains,slot,c):null;
    if(!navMediumSegment(water,terrains,slot,slot,radius,slope,c)||(swim===null&&!wet?.phase.frozen&&sample?.slopeDegrees!=null&&sample.slopeDegrees>slope)){attempts.push({slotIndex,reason:'surface'});continue}
   }
   // A path that really ends at the slot (finite, last point on it).
   const r=calculateAgentPath(entities,o,slot,mode,{ignore:together}),last=r.points.at(-1)??p;
   if(!r.success||!Number.isFinite(r.length)||!r.points.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))||Math.hypot(last.x-slot.x,last.y-slot.y)>=1){attempts.push({slotIndex,reason:'unreachable'});continue}
   assigned=slot;route=r;elevation=surfaceAt(o,slot);free.delete(slot);break;
  }
  planned.push({id:o.id,accepted:assigned!==null,destination:assigned?{x:assigned.x,y:assigned.y}:null,slot:assigned?{x:assigned.x,y:assigned.y}:null,slotIndex:assigned?slots.indexOf(assigned):null,
   elevation,start:{x:p.x,y:p.y},path:route?route.points.map(q=>({x:q.x,y:q.y})):[],length:route?route.length:0,attempts,
   reason:/** @type {null|'no-valid-slot'|'no-free-slot'} */(assigned?null:attempts.length?'no-valid-slot':'no-free-slot')});
 }
 // Refused members are shown where they would have stood: the slots nobody could take, in order, on their ground.
 const left=[...free];for(const m of planned)if(!m.slot){const q=left.shift();if(q){m.slot={x:q.x,y:q.y};m.slotIndex=slots.indexOf(q);m.elevation=surfaceAt(group.find(o=>o.id===m.id),q)}}
 return {center:{x:center.x,y:center.y},forward,facing:Math.atan2(forward.x,forward.y)*180/Math.PI,shape,spacing,excluded,slots:slots.map(q=>({x:q.x,y:q.y})),members:planned};
}
/** Assign distinct reachable slots greedily, trying alternative slots when navigation fails.
 * All agents retain their individual travel profile, obstacle handling and terrain costs.
 * The order applies the preview's plan (planGroupDestination): a preview and the order it shows always match.
 * @param {any[]} entities @param {any[]} members @param {{x:number,y:number}} center @param {string} mode @param {{shape?:string,spacing?:number,forward?:{x:number,y:number}}} options
 */
export function setGroupDestination(entities,members,center,mode,options={}){
 const plan=planGroupDestination(entities,members,center,mode,options),byId=new Map(members.map(o=>[o.id,o]));
 for(const m of plan.members){if(!m.accepted||!m.destination)continue;const s=agentState(byId.get(m.id));s.destination={...m.destination};s.path=m.path.map(q=>({...q}));s.failed=false;s.stopped=false}
 return plan.members.map(({id,accepted,destination})=>({id,accepted,destination}));
}

/**
 * FP.04 — Gives a previewed plan as orders, exactly: each accepted member goes to the destination it was shown at
 * (its path is computed again from where it stands now: it may have moved since the preview). With
 * {face:true} it also turns to the plan's facing once it has arrived (Total War, Age of Empires IV: a formation
 * faces where the player dragged, not the way it walked).
 * @param {any[]} entities @param {any[]} members @param {ReturnType<typeof planGroupDestination>} plan @param {string} mode @param {{face?:boolean}} [options]
 */
export function applyGroupPlan(entities,members,plan,mode,options={}){
 const byId=new Map(members.filter(o=>entities.includes(o)&&on(o)).map(o=>[o.id,o])),together=new Set(byId.values());
 return plan.members.map(m=>{
  const o=byId.get(m.id);if(!o||!m.accepted||!m.destination)return {id:m.id,accepted:false,destination:null};
  const ok=setAgentDestination(entities,o,m.destination,mode,{ignore:together}),s=agentState(o);s.stopped=false;
  s.facing=ok&&options.face&&Number.isFinite(plan.facing)?plan.facing:null;
  return {id:m.id,accepted:ok,destination:ok?{...m.destination}:null};
 });
}

/** Read-only Gaia environment snapshot. Public coordinates and distances are metres.
 * Recreate after terrain or water changes. No movement orders or agent state.
 * @param {any[]} entities
 */
export function createEnvironmentQuery(entities){
 const terrains=navTerrains(entities),water=createWaterQuery(entities);
 /** @param {{x:number,z:number}} p */
 const point=p=>{if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))throw RangeError('Invalid environment point');return {x:p.x*PX,y:p.z*PX}};
 /** @param {{x:number,z:number}} p @param {number} [step] */
 function sample(p,step=.25){
  const q=point(p);
  if(!Number.isFinite(step)||step<=0||step>64)throw RangeError('Invalid slope sampling step');
  const height=navGroundHeight(terrains,q),wet=water.at(p.x,p.z);
  const derivative=(/** @type {number|null} */ a,/** @type {number|null} */ b)=>a!==null&&b!==null?(b-a)/(2*step):height!==null&&b!==null?(b-height)/step:height!==null&&a!==null?(height-a)/step:null;
  const dx=derivative(navGroundHeight(terrains,{x:q.x-step*PX,y:q.y}),navGroundHeight(terrains,{x:q.x+step*PX,y:q.y}));
  const dz=derivative(navGroundHeight(terrains,{x:q.x,y:q.y-step*PX}),navGroundHeight(terrains,{x:q.x,y:q.y+step*PX}));
  return {height,slopeDegrees:height===null||dx===null||dz===null?null:Math.atan(Math.hypot(dx,dz))*180/Math.PI,surfaceFactor:height===null?null:navSurfaceFactor(terrains,q),waterLevel:wet?.level??null,waterDepth:wet&&height!==null?Math.max(0,wet.level-height):null,frozen:wet?.phase.frozen??false,waterEntityId:wet?.body.id??null};
 }
 /** @param {{x:number,z:number}} a @param {{x:number,z:number}} b @param {{radius?:number,slopeLimit?:number,travelMode?:string,waterDraft?:number}} [options] */
 function segment(a,b,options={}){
  const start=point(a),end=point(b),radius=options.radius??0,slope=options.slopeLimit??45,draft=options.waterDraft??.3,mode=options.travelMode??'land';
  if(!Number.isFinite(radius)||radius<0||!Number.isFinite(slope)||slope<0||slope>89||!Number.isFinite(draft)||draft<0||!['land','aquatic','amphibious'].includes(mode))throw RangeError('Invalid environment traversal options');
  return navMediumSegment(water,terrains,start,end,radius*PX,slope,{travelMode:mode,waterDraft:draft});
 }
 return {sample,segment};
}


/**
 * FP.01a: read-only destination planning for active navigation components.
 * All planar coordinates/spacing are scene pixels (64 px/m). Elevation is metres.
 * The plan is a snapshot, not an order or a reservation: dynamic occupancy can change.
 * @param {any[]} entities @param {any[]} members @param {{x:number,y:number}} center
 * @param {'2d'|'3d'} mode
 * @param {{shape?:string,spacing?:number,forward?:{x:number,y:number},maxAttempts?:number}} [options]
 */
export function planFuturePositions(entities,members,center,mode,options={}){
 if(!Array.isArray(entities)||!Array.isArray(members))throw new TypeError('Expected scene objects and members');
 if(!['2d','3d'].includes(mode)||!Number.isFinite(center?.x)||!Number.isFinite(center?.y))throw new RangeError('Invalid future position plane or center');
 const shape=options.shape??'grid',requested=options.spacing??96,maxAttempts=options.maxAttempts??8;
 if(!['grid','line','column','wedge'].includes(shape)||!Number.isFinite(requested)||requested<=0||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>8)throw new RangeError('Invalid future position options');
 if(options.forward&&(!Number.isFinite(options.forward.x)||!Number.isFinite(options.forward.y)||!Number.isFinite(Math.hypot(options.forward.x,options.forward.y))))throw new RangeError('Invalid forward direction');
 const unique=[...new Set(members)],scene=new Set(entities),group=unique.filter(o=>scene.has(o)&&on(o));
 if(group.length>128)throw new RangeError('128 navigation members maximum');
 const excluded=unique.filter(o=>!group.includes(o)).map(o=>o?.id??null);
 const origin=group.reduce((p,o)=>{const a=agentPoint(o,mode);return {x:p.x+a.x/group.length,y:p.y+a.y/group.length}},{x:0,y:0});
 const direction=options.forward??{x:center.x-origin.x,y:center.y-origin.y},length=Math.hypot(direction.x,direction.y);
 if(!Number.isFinite(length))throw new RangeError('Invalid approach direction');
 const forward=length>1e-6?{x:direction.x/length,y:direction.y/length}:{x:0,y:1};
 const radii=group.map(o=>Math.max(0,n(o.navMeshAgent.radius,.5))*PX);
 const spacing=Math.max(requested,Math.max(0,...radii)*2+16);
 const slots=formationSlots(group.length,center,forward,shape,spacing);
 if(!Number.isFinite(spacing)||slots.some(s=>!Number.isFinite(s.x)||!Number.isFinite(s.y)))throw new RangeError('Future position extent is not finite');
 const free=new Set(slots),terrains=mode==='3d'?navTerrains(entities):[],water=mode==='3d'?createWaterQuery(entities):null;
 const environment=mode==='3d'?createEnvironmentQuery(entities):null;
 const results=[];
 for(const [index,o] of group.entries()){
  const start=agentPoint(o,mode),radius=radii[index],c=o.navMeshAgent,slope=n(o.characterController?.slopeLimit,45);
  const obstacles=[...navObstacles(entities,o,mode),...navDynamicObstacles(entities,o,mode)];
  const ordered=[...free].sort((a,b)=>Math.hypot(a.x-start.x,a.y-start.y)-Math.hypot(b.x-start.x,b.y-start.y));
  const attempts=[];let destination=null,distance=null,elevation=null,slotIndex=null;
  /** @type {ReturnType<typeof calculateAgentPath>['points']} */
  let path=[];
  for(const slot of ordered.slice(0,maxAttempts)){
   const attemptIndex=slots.indexOf(slot);
   // Pathfinders allow recovery from blocked start/goal cells. Validate the actual
   // endpoint independently with the full navigation radius before accepting it.
   if(obstacles.some(r=>slot.x>=r.x-radius&&slot.x<=r.x+r.w+radius&&slot.y>=r.y-radius&&slot.y<=r.y+r.h+radius)){
    attempts.push({slotIndex:attemptIndex,reason:'occupied'});continue;
   }
   let height=null;
   if(mode==='3d'){
    const sample=environment?.sample({x:slot.x/PX,z:slot.y/PX});
    const ground=sample?.height??null,wet=water?.at(slot.x/PX,slot.y/PX),swim=navTravelMode(c)!=='land'?navSwimSurface(water,terrains,slot,c):null;
    if(!navMediumSegment(water,terrains,slot,slot,radius,slope,c)||(swim===null&&!wet?.phase.frozen&&sample?.slopeDegrees!=null&&sample.slopeDegrees>slope)){
     attempts.push({slotIndex:attemptIndex,reason:'surface'});continue;
    }
    const surface=swim??(wet?.phase.frozen?Math.max(ground??-Infinity,wet.level):ground);
    // Flat legacy scenes have no heightfield; do not invent a ground elevation.
    height=surface===null?null:surface+n(c.baseOffset);
   }
   const route=calculateAgentPath(entities,o,slot,mode),last=route.points.at(-1)??start;
   if(!route.success||!Number.isFinite(route.length)||!route.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))||Math.hypot(last.x-slot.x,last.y-slot.y)>=1){
    attempts.push({slotIndex:attemptIndex,reason:'unreachable'});continue;
   }
   destination={...slot};path=route.points.map(p=>({...p}));distance=route.length;elevation=height;slotIndex=attemptIndex;free.delete(slot);break;
  }
  results.push({id:o.id,accepted:destination!==null,slotIndex,start:{...start},destination,elevation,distance,path,attempts,reason:destination!==null?null:attempts.length?'no-valid-slot':'no-free-slot'});
 }
 return {mode,shape,center:{...center},forward,headingDegrees:Math.atan2(forward.x,forward.y)*180/Math.PI,spacing,excluded,slots:slots.map(s=>({...s})),results};
}

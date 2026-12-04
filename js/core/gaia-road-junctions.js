// WB 2.3 — Native road crossings reuse the authored Gaia road splines.
// Coordinates are metres, Y-up; the same indexed triangles feed WebGL/Rapier.
import {sampleRoadSpline,validRoadSpline} from './gaia-road-spline.js';
import {heightfieldAt3d,validTerrainHeightfield} from './gaia-terrain-physics.js';
const finite=x=>Number.isFinite(x);
const clampSignal=(v,a,b)=>Math.min(b,Math.max(a,v));
const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
export const ROAD_JUNCTION_SCHEMA='warlike.road.junction.v1';

function intersectSegments(a,b,c,d){
 const rx=b.x-a.x,rz=b.z-a.z,sx=d.x-c.x,sz=d.z-c.z;
 const denom=cross(rx,rz,sx,sz),lenA=Math.hypot(rx,rz),lenB=Math.hypot(sx,sz);
 if(lenA<1e-8||lenB<1e-8||Math.abs(denom)/(lenA*lenB)<.2)return null;
 const qx=c.x-a.x,qz=c.z-a.z,t=cross(qx,qz,sx,sz)/denom,u=cross(qx,qz,rx,rz)/denom;
 if(t<0||t>1||u<0||u>1)return null;
 return {x:a.x+t*rx,z:a.z+t*rz,sine:Math.abs(denom)/(lenA*lenB)};
}
export function findGaiaRoadJunctions(roads,{segmentsPerSpan=8}={}){
 if(!Array.isArray(roads))throw Error('Road list required');
 const active=roads.filter(e=>e.enabled!==false&&validRoadSpline(e.roadSpline));
 const junctions=[];
 for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
  const first=active[i],second=active[j];
  const a=sampleRoadSpline(first.roadSpline,{segmentsPerSpan}),b=sampleRoadSpline(second.roadSpline,{segmentsPerSpan});
  for(let k=1;k<a.length;k++)for(let l=1;l<b.length;l++){
   const hit=intersectSegments(a[k-1],a[k],b[l-1],b[l]);
   if(!hit)continue;
   const radius=Math.min(36,Math.max(first.roadSpline.width,second.roadSpline.width)*.66/hit.sine);
   if(junctions.some(x=>x.roadIds[0]===first.id&&x.roadIds[1]===second.id&&Math.hypot(x.center.x-hit.x,x.center.z-hit.z)<radius*.35))continue;
   junctions.push({schema:ROAD_JUNCTION_SCHEMA,roadIds:[first.id,second.id],center:{x:hit.x,z:hit.z},radius:Number(radius.toFixed(5)),sides:12});
  }
 }
 return junctions;
}
export function validRoadJunction(j){
 return !!j&&j.schema===ROAD_JUNCTION_SCHEMA&&Array.isArray(j.roadIds)&&j.roadIds.length===2&&j.roadIds.every(id=>Number.isSafeInteger(id)&&id>0)&&j.roadIds[0]!==j.roadIds[1]&&finite(j.center?.x)&&finite(j.center?.z)&&finite(j.radius)&&j.radius>0&&j.radius<=36&&Number.isInteger(j.sides)&&j.sides>=8&&j.sides<=32;
}
export function roadJunctionEntity(id,j){
 if(!Number.isSafeInteger(id)||id<1||!validRoadJunction(j))throw Error('Invalid Gaia junction');
 const r=j.radius;
 return {id,name:'Gaia Junction '+id,type:'road-junction',x:(j.center.x-r)*64,y:(j.center.z-r)*64,w:r*128,h:r*128,
  color:'#34383f',collision3d:true,enabled:true,visible:true,roadJunction3d:structuredClone(j)};
}
/**
 * A single raised physical plateau avoids colliding intersection triangles.
 * It is bounded to junctions with reasonably matched levels; overpasses
 * cannot be silently joined into a drivable junction.
 */
/** The junction plateau: its corners and its height (highest Gaia point of its footprint + road height). */
export function junctionPlateau3d(j,roads,terrains,{clearance=.035}={}){
 if(!validRoadJunction(j)||!Array.isArray(roads)||!Array.isArray(terrains))throw Error('Invalid junction geometry');
 if(!finite(clearance)||clearance<.005||clearance>.2)throw Error('Invalid junction clearance');
 const pair=j.roadIds.map(id=>roads.find(r=>r.id===id&&r.enabled!==false&&validRoadSpline(r.roadSpline)));
 if(pair.some(r=>!r))throw Error('Junction source road missing');
 // Flat plateau at highest Gaia height across the junction footprint.
 const sample=(x,z)=>{
  let height=null;
  for(const entity of terrains){
   const terrain=entity.terrainHeightfield;
   if(entity.enabled===false||!validTerrainHeightfield(terrain))continue;
   const y=heightfieldAt3d(terrain,x,z);
   if(y!==null)height=height===null?y:Math.max(height,y);
  }
  return height;
 };
 const center=sample(j.center.x,j.center.z);
 if(center===null)throw Error('Junction outside Gaia terrain');
 const corners=[];
 for(let i=0;i<j.sides;i++){
  const angle=i*Math.PI*2/j.sides;
  const x=j.center.x+Math.cos(angle)*j.radius,z=j.center.z+Math.sin(angle)*j.radius;
  const y=sample(x,z);
  if(y===null)throw Error('Junction reaches outside Gaia terrain');
  corners.push({x,y,z});
 }
 const height=Math.max(center,...corners.map(p=>p.y));
 // Conservative limit: do not hide an abrupt mountain slope behind a flat plaza.
 if(height-Math.min(center,...corners.map(p=>p.y))>1.25)throw Error('Junction needs terrain grading before physical construction');
 const roadOffsets=pair.map(r=>r.roadSpline.elevationOffset);
 if(Math.max(...roadOffsets)-Math.min(...roadOffsets)>.4)throw Error('Separated road levels need an overpass, not a junction');
 const y=height+Math.max(...roadOffsets)+clearance;
 return {y,corners};
}
export function roadJunctionBuffers3d(j,roads,terrains,options={}){
 const {y,corners}=junctionPlateau3d(j,roads,terrains,options);
 const vertices=[{x:j.center.x,y,z:j.center.z},...corners.map(p=>({x:p.x,y,z:p.z}))];
 const positions=new Float32Array(vertices.length*3);
 for(let i=0;i<vertices.length;i++)positions.set([vertices[i].x,vertices[i].y,vertices[i].z],3*i);
 const indices=new Uint32Array(j.sides*3),renderVertices=new Float32Array(j.sides*18);
 for(let i=0;i<j.sides;i++){
  const triangle=[0,(i+1)%j.sides+1,i+1];
  for(let k=0;k<3;k++){
   indices[i*3+k]=triangle[k];
   const v=vertices[triangle[k]];
   renderVertices.set([v.x,v.y,v.z,0,1,0],i*18+k*6);
  }
 }
 return {positions,indices,renderVertices,triangleCount:j.sides};
}

// Traffic lights of a junction (render only, no traffic simulation): the two roads take turns,
// 13 s green, 2 s all red. Coordinates of the lights beside each approach.
export function gaiaTrafficLight(junction,roadId,seconds){
 if(!validRoadJunction(junction))throw Error('Invalid traffic junction');
 if(!Number.isFinite(seconds))throw Error('Invalid traffic time');
 const phase=((seconds%30)+30)%30;
 const first=junction.roadIds[0]===roadId;
 if(!junction.roadIds.includes(roadId))return 'uncontrolled';
 // Both approaches red during the all-red changeover.
 if(phase>=13&&phase<15||phase>=28)return 'red';
 return phase<13?(first?'green':'red'):(first?'red':'green');
}
export const gaiaTrafficSignalSeconds=()=>globalThis.performance?performance.now()/1000:0;
export function gaiaJunctionSignalPositions(junction,roadEntities,seconds=gaiaTrafficSignalSeconds()){
 if(!validRoadJunction(junction)||!Array.isArray(roadEntities)||!Number.isFinite(seconds))
  throw Error('Invalid Gaia traffic signal sources');
 const signals=[];
 for(const roadId of junction.roadIds){
  const entity=roadEntities.find(e=>e.id===roadId&&validRoadSpline(e.roadSpline)&&e.enabled!==false);
  if(!entity)continue;
  const pts=sampleRoadSpline(entity.roadSpline),center=junction.center;
  let tangent=null,distance=Infinity;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
   if(len<1e-6)continue;
   const t=clampSignal(((center.x-a.x)*dx+(center.z-a.z)*dz)/(len*len),0,1);
   const dist=Math.hypot(center.x-(a.x+dx*t),center.z-(a.z+dz*t));
   if(dist<distance){distance=dist;tangent={x:dx/len,z:dz/len};}
  }
  if(!tangent||distance>junction.radius+2)continue;
  const lateral={x:-tangent.z,z:tangent.x};
  const setback=junction.radius+2.5,side=entity.roadSpline.width/2+1.1;
  for(const direction of [-1,1]){
   const approach={x:center.x+tangent.x*setback*direction,z:center.z+tangent.z*setback*direction};
   // On the right side of approaching traffic (opposite travel direction).
   const x=approach.x+lateral.x*side*direction,z=approach.z+lateral.z*side*direction;
   signals.push({roadId,direction,x,z,color:gaiaTrafficLight(junction,roadId,seconds)});
  }
 }
 return signals;
}

/** Junction plateaus a road meets ({center, radius, y}), for its surface to ramp into them. */
export function roadJunctionPlateaus3d(road,entities){
 const roads=entities.filter(e=>e.roadSpline),tiles=entities.filter(e=>validTerrainHeightfield(e.terrainHeightfield)&&e.enabled!==false),out=[];
 for(const e of entities){
  const j=e.roadJunction3d;if(e.enabled===false||!validRoadJunction(j)||!j.roadIds.includes(road.id))continue;
  try{out.push({center:{...j.center},radius:j.radius,y:junctionPlateau3d(j,roads,tiles).y})}catch{/* A junction that cannot be built does not reshape the road. */}
 }
 return out;
}
/**
 * Keeps junctions on their roads after the roads change: each junction of a changed road moves to where its two
 * roads now cross (the crossing nearest to its previous centre); a junction whose roads no longer cross is removed.
 * Mutates `entities`; returns {updated, removed} junction ids.
 */
export function syncRoadJunctions3d(entities,changedRoadIds){
 const changed=new Set(changedRoadIds),updated=[],removed=[];
 for(let i=entities.length-1;i>=0;i--){
  const e=entities[i],j=e.roadJunction3d;if(!validRoadJunction(j)||!j.roadIds.some(id=>changed.has(id)))continue;
  const pair=j.roadIds.map(id=>entities.find(r=>r.id===id&&r.roadSpline));
  const candidates=pair.every(Boolean)?findGaiaRoadJunctions(pair):[];
  const next=candidates.sort((a,b)=>Math.hypot(a.center.x-j.center.x,a.center.z-j.center.z)-Math.hypot(b.center.x-j.center.x,b.center.z-j.center.z))[0];
  if(!next){entities.splice(i,1);removed.push(e.id);continue}
  if(Math.hypot(next.center.x-j.center.x,next.center.z-j.center.z)<1e-9&&Math.abs(next.radius-j.radius)<1e-9)continue;
  e.roadJunction3d={...structuredClone(j),center:next.center,radius:next.radius};
  Object.assign(e,{x:(next.center.x-next.radius)*64,y:(next.center.z-next.radius)*64,w:next.radius*128,h:next.radius*128});updated.push(e.id);
 }
 return {updated,removed};
}

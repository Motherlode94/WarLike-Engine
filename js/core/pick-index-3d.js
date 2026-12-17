// ED.SC.06 — Scene View picking: cached bounds + the existing spatial index.
// pickEntity3d used to compute objectBounds3d (asset lookups, allocations) and test a
// ray box for every entity on every click. This keeps one record per entity (bounds
// recomputed only when a field that feeds them changes) and uses createSpatialIndex3d
// to test only the entities whose footprint lies near the ray's horizontal projection.
import {createSpatialIndex3d} from './spatial-index-3d.js';
const PX=64,CELL=1024; // scene pixels per metre; 16 m cells
const sameSignature=(r,o)=>r.o===o&&r.x===o.x&&r.y===o.y&&r.w===o.w&&r.h===o.h&&r.d===o.depth3d&&r.e===o.elevation3d&&r.rot===o.rotation&&r.asset===o.assetId&&r.model===o.model3dId;
const fill=(r,o,boundsOf)=>{
 r.o=o;r.x=o.x;r.y=o.y;r.w=o.w;r.h=o.h;r.d=o.depth3d;r.e=o.elevation3d;r.rot=o.rotation;r.asset=o.assetId;r.model=o.model3dId;
 const b=r.b=boundsOf(o),angle=(Number(o.rotation)||0)*Math.PI/180;
 r.cs=Math.cos(angle);r.sn=Math.sin(angle);
 // Circumscribed square: conservative whatever the yaw.
 const half=Math.hypot(b.w,b.d)/2;
 r.foot={x:(b.x-half)*PX,y:(b.z-half)*PX,w:half*2*PX,depth3d:half*2*PX,rec:r};
 return r;
};

/** @param {(entity:any)=>{x:number,y:number,z:number,w:number,h:number,d:number}} boundsOf */
export function createPickIndex3d(boundsOf){
 let records=[],grid=null,sampled=0,rebuilds=0;
 const seen=new Set();
 /** Brings the cache up to date; returns true when the grid had to be rebuilt. */
 function refresh(entities){
  let dirty=grid===null||records.length!==entities.length;
  if(!dirty)for(let i=0;i<entities.length;i++)if(!sameSignature(records[i],entities[i])){dirty=true;break}
  if(!dirty)return false;
  const next=new Array(entities.length);
  for(let i=0;i<entities.length;i++){
   const o=entities[i],old=records[i];
   // Reuse a record that still describes the same entity unchanged; recompute the others.
   next[i]=old&&sameSignature(old,o)?old:fill({index:i},o,boundsOf);
   next[i].index=i;
  }
  records=next;grid=createSpatialIndex3d(records.map(r=>r.foot));rebuilds++;return true;
 }
 /**
  * Records whose footprint is near the horizontal projection of the ray within `distance`
  * metres, in entity order (ties keep the historical first-entity-wins result).
  */
 function candidates(eye,direction,distance,out=[]){
  out.length=0;
  const hxz=Math.hypot(direction[0],direction[2]),reach=hxz*distance,steps=hxz<1e-9?0:Math.ceil(reach*PX/CELL);
  seen.clear();
  const window={x:0,y:0,w:CELL*2,depth3d:CELL*2};
  for(let s=0;s<=steps;s++){
   const along=steps===0?0:Math.min(reach,s*CELL/PX),k=hxz<1e-9?0:along/hxz;
   window.x=(eye[0]+direction[0]*k)*PX-CELL;window.y=(eye[2]+direction[2]*k)*PX-CELL;
   for(const foot of grid.query(window)){if(!seen.has(foot.rec)){seen.add(foot.rec);out.push(foot.rec)}}
  }
  sampled+=steps+1;
  return out.sort((a,b)=>a.index-b.index);
 }
 return {refresh,candidates,get records(){return records},get size(){return records.length},get rebuilds(){return rebuilds}};
}

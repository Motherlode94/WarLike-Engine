// Spatial hashing for 3D scene collision candidates (scene X/Z expressed in pixels).
// Conservative: all cells touched by each object's horizontal bounds are indexed.
const finite=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
/**
 * @param {any[]} entities
 * @param {{cellSize?:number,filter?:(object:any)=>boolean}} [options]
 */
export function createSpatialIndex3d(entities,{cellSize=128,filter=()=>true}={}){
 const unit=Math.max(8,finite(cellSize,128));
 const cells=new Map();
 const overflow=new Set();
 const key=(x,z)=>x+':'+z;
 const coords=o=>{
  const x=finite(o.x),z=finite(o.y);
  const w=Math.max(1,finite(o.w,32)),d=Math.max(1,finite(o.depth3d,o.h||32));
  return [Math.floor(x/unit),Math.floor(z/unit),Math.floor((x+w)/unit),Math.floor((z+d)/unit)];
 };
 const add=o=>{
  if(!filter(o))return;
  const [x0,z0,x1,z1]=coords(o);
  // Extremely large scenery should not produce unbounded allocations. The cap
  // stays low: a shape spanning more cells than this (long rivers and roads,
  // terrain) joins the overflow set instead of being expanded cell by cell —
  // queries always return the overflow set, so results stay a conservative
  // superset and callers keep doing their exact tests. Expanding a few
  // thousand cells per shape on every rebuild cost milliseconds per frame.
  if((x1-x0+1)*(z1-z0+1)>256){overflow.add(o);return;}
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const k=key(x,z);if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(o);
  }
 };
 for(const o of entities)add(o);
 const query=o=>{
  const found=new Set(overflow),[x0,z0,x1,z1]=coords(o);
  if((x1-x0+1)*(z1-z0+1)>4096)return entities.filter(filter);
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)for(const item of cells.get(key(x,z))||[])found.add(item);
  return [...found];
 };
 /**
  * Horizontal rectangle distance, optionally including elevation in scene pixels.
  * @param {{x:number,y:number,z?:number}} point @param {number} radius
  * @param {{vertical?:boolean,limit?:number,filter?:(object:any)=>boolean}} options
  */
 const queryRadius=(point,radius,options={})=>{
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||!Number.isFinite(radius)||radius<0)throw RangeError('Invalid spatial query');
  const vertical=options.vertical===true;
  if(vertical&&!Number.isFinite(point.z))throw RangeError('Invalid elevation');
  const limit=options.limit===undefined?Infinity:Math.max(0,Math.floor(finite(options.limit)));
  const candidates=query({x:point.x-radius,y:point.y-radius,w:radius*2,depth3d:radius*2});
  const result=[];
  for(const o of candidates){
   if(options.filter&&!options.filter(o))continue;
   const x=finite(o.x),y=finite(o.y),w=Math.max(1,finite(o.w,32)),d=Math.max(1,finite(o.depth3d,o.h||32));
   const dx=Math.max(x-point.x,0,point.x-x-w),dy=Math.max(y-point.y,0,point.y-y-d);
   const z=finite(o.elevation3d)*64,h=Math.max(1,finite(o.h,32)),pz=finite(point.z);
   const dz=vertical?Math.max(z-pz,0,pz-z-h):0,distance=Math.hypot(dx,dy,dz);
   if(distance<=radius)result.push({entity:o,distance});
  }
  return result.sort((a,b)=>a.distance-b.distance).slice(0,limit);
 };
 return {query,queryRadius,cellCount:cells.size};
}

// How Gaia water reacts to objects: rings when something falls in, a wake behind what
// moves through it, slow rings around what floats; and buoyancy (how much a body floats).
// Pure data: the 3D view feeds it the scene each frame and draws the ripples it returns.
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
export const MAX_RIPPLES=16;
export const RIPPLE_LIFETIME=3;
// Objects that touch water: physical scene objects, not the terrain, water, lights, cameras, UI or roads.
const touchesWater=o=>!!o&&o.enabled!==false&&o.visible!==false&&!o.terrainHeightfield&&!o.gaiaRiver3d&&!o.gaiaLake3d&&!o.water3d&&!o.roadSpline&&!o.roadJunction3d
 &&!o.lightType&&!o.sceneCamera3d&&!o.uiCanvas&&!o.uiElement&&!o.audioEnabled&&!o._survivalPreview&&Number(o.w)>0&&Number.isFinite(Number(o.x))&&Number.isFinite(Number(o.y));
// Where an object meets the water surface, or null: centre x/z, bottom and top in metres.
export function waterContact(o,query){
 if(!query||!touchesWater(o))return null;
 const w=n(o.w,32)/64,d=n(o.depth3d,o.h||32)/64,h=n(o.h,32)/64,x=n(o.x)/64+w/2,z=n(o.y)/64+d/2,bottom=n(o.elevation3d),top=bottom+h;
 const wet=query.at(x,z);
 if(!wet||wet.phase.frozen||bottom>=wet.level||top<wet.level-.05)return null;
 return {x,z,bottom,top,level:wet.level,size:Math.min(2,Math.max(.25,Math.max(w,d))),submerged:Math.min(1,Math.max(0,(wet.level-bottom)/Math.max(.01,h))),wet};
}
export function createWaterInteraction(){
 const tracked=new Map();let ripples=[];
 return {
  // Returns the live ripples [x, z, start time, strength]; onSplash(object, contact, strength) on each entry.
  update(entities,query,time,{onSplash=null}={}){
   ripples=ripples.filter(r=>time-r[2]<RIPPLE_LIFETIME&&time>=r[2]);
   if(!query){tracked.clear();return ripples}
   const seen=new Set();
   for(const o of entities||[]){
    if(o?.id==null)continue;
    const contact=waterContact(o,query),previous=tracked.get(o.id);seen.add(o.id);
    if(!contact){if(previous)Object.assign(previous,{inside:false,time,y:n(o.elevation3d)});else tracked.set(o.id,{inside:false,x:0,z:0,y:n(o.elevation3d),time,wake:time,idle:time});continue}
    const elapsed=previous?Math.max(1e-3,time-previous.time):0,speed=previous&&previous.inside?Math.hypot(contact.x-previous.x,contact.z-previous.z)/elapsed:0;
    const fall=previous?Math.max(0,(previous.y-contact.bottom)/Math.max(1e-3,elapsed)):0;
    const state=previous||{wake:time,idle:time};
    if(previous&&!previous.inside){
     const strength=Math.min(1.6,.45+contact.size*.35+fall*.12);
     ripples.push([contact.x,contact.z,time,strength]);state.wake=state.idle=time;onSplash?.(o,contact,strength);
    }else if(speed>.35&&time-state.wake>.22){ripples.push([contact.x,contact.z,time,Math.min(1,.15+speed*.12)*Math.min(1.3,contact.size)]);state.wake=state.idle=time}
    else if(time-state.idle>2.4){ripples.push([contact.x,contact.z,time,.14*contact.size]);state.idle=time}
    Object.assign(state,{inside:true,x:contact.x,z:contact.z,y:contact.bottom,time});tracked.set(o.id,state);
   }
   for(const id of tracked.keys())if(!seen.has(id))tracked.delete(id);
   if(ripples.length>MAX_RIPPLES)ripples=ripples.slice(-MAX_RIPPLES);
   return ripples;
  },
  ripples:()=>ripples,
  reset(){tracked.clear();ripples=[]}
 };
}
// Buoyancy (Rigidbody): upward acceleration and water drag for the submerged share of a body.
// `buoyancy` 1.7 by default: a body floats with about 60 % under water; 0 sinks like a stone.
export const DEFAULT_BUOYANCY=1.7;
export function buoyancy3d(submerged,gravity,buoyancy=DEFAULT_BUOYANCY){
 const f=Math.min(1,Math.max(0,n(submerged)));
 return {lift:f>0?Math.max(0,n(gravity))*Math.max(0,Math.min(5,n(buoyancy,DEFAULT_BUOYANCY)))*f:0,horizontalDrag:2.2*f,verticalDrag:3*f};
}

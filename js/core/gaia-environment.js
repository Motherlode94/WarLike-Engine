// What a place of the world is, for whoever has to reason about it — a script, an AI, a tool. Read only, in metres,
// nothing about any game: height, slope, ground, water, road, plants, what blocks, climate, and named zones.
// It is a snapshot: build one per planning step, after the scene changed. Unknown is null, never a guess.
import {createEnvironmentQuery} from './nav-mesh-agent.js';
import {validTerrainHeightfield,heightfieldAt3d} from './gaia-terrain-physics.js';
import {biomeSampler,validBiomeMap} from './gaia-biome-map.js';
import {gaiaSpawners,SPAWNER_CHUNK as SIZE,SPAWNER_STRIDE as STRIDE} from './gaia-spawner.js';
import {gaiaPlanting,natureColliders} from './gaia-planting.js';
import {validRoadSpline,sampleRoadSpline} from './gaia-road-spline.js';

export const ENVIRONMENT_SCHEMA='warlike.environment.v1';
/** Usual air of the ready-made biomes: °C at height 0, and relative humidity from 0 to 1. A simple estimate until biomes carry their own climate. */
export const biomeClimates=Object.freeze({temperate:[14,.65],pine:[7,.6],autumn:[11,.6],tropical:[27,.85],desert:[34,.12],meadow:[16,.5],mountain:[-2,.45]});
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.min(b,Math.max(a,v)),LAPSE=.0065;
/** @param {any[]} entities @param {{climates?:Record<string,number[]>}} [options] */
export function createEnvironment(entities,{climates=biomeClimates}={}){
 const query=createEnvironmentQuery(entities),terrains=entities.filter(o=>o?.enabled!==false&&validTerrainHeightfield(o?.terrainHeightfield)).map(o=>({o,t:o.terrainHeightfield,base:Number(o.elevation3d)||0,sampler:biomeSampler(o),biomes:validBiomeMap(o.gaiaBiomes3d)?o.gaiaBiomes3d.biomes:[]}));
 const roads=entities.filter(o=>o?.enabled!==false&&validRoadSpline(o?.roadSpline)).map(o=>({id:o.id,half:o.roadSpline.width/2,points:sampleRoadSpline(o.roadSpline,{segmentsPerSpan:12})}));
 // Named zones: any object with a trigger volume and a Tag. Their meaning belongs to the game.
 const zones=entities.filter(o=>o?.enabled!==false&&(o.isTrigger===true||o.collider3d?.isTrigger===true||['boxCollider','sphereCollider','capsuleCollider'].some(k=>o[k]?.isTrigger===true))).map(o=>({id:o.id,name:String(o.name||''),tags:[...new Set([...(Array.isArray(o.tags)?o.tags:[]),o.tag].filter(t=>typeof t==='string'&&t&&t!=='Untagged'))],x0:Number(o.x)/64,z0:Number(o.y)/64,x1:(Number(o.x)+(Number(o.w)||0))/64,z1:(Number(o.y)+(Number(o.depth3d??o.h)||0))/64})).filter(z=>z.tags.length);
 if(gaiaSpawners(entities).length)gaiaPlanting.sync(entities);
 const groundAt=(/** @type {number} */x,/** @type {number} */z)=>{let best=null,top=-Infinity;for(const g of terrains){const h=heightfieldAt3d(g.t,x,z);if(h!==null&&h+g.base>top){top=h+g.base;best=g}}return best};
 const roadAt=(/** @type {number} */x,/** @type {number} */z)=>{let found=null,near=Infinity;for(const r of roads)for(let i=0;i<r.points.length-1;i++){const a=r.points[i],b=r.points[i+1],dx=b.x-a.x,dz=b.z-a.z,s=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),d=Math.hypot(x-a.x-dx*s,z-a.z-dz*s)-r.half;if(d<near){near=d;found=r.id}}return found===null?null:{entityId:found,distance:Math.max(0,near),onRoad:near<=0}};
 /** Plants around a point: how many, how many hide a standing person, how many block. @param {number} x @param {number} z @param {number} radius */
 const plantsAt=(x,z,radius)=>{let count=0,tall=0;for(const plan of gaiaPlanting.plans())for(let cz=Math.floor((z-radius)/SIZE);cz<=Math.floor((z+radius)/SIZE);cz++)for(let cx=Math.floor((x-radius)/SIZE);cx<=Math.floor((x+radius)/SIZE);cx++){if(!plan.covers(cx,cz))continue;for(const p of gaiaPlanting.chunk(plan,cx,cz).parts)for(let i=0;i<p.count;i++){const a=i*STRIDE;if((p.data[a]-x)**2+(p.data[a+2]-z)**2<=radius*radius){count++;if(p.data[a+3]>=1.5)tall++}}}
  return {count,tall,density:count/(Math.PI*radius*radius)}};
 const scene=gaiaSpawners(entities).length>0;
 /** @param {{x:number,z:number}} p @param {{radius?:number}} [options] radius: metres around the point for plants and obstacles */
 function sample(p,{radius=6}={}){
  if(!Number.isFinite(radius)||radius<=0||radius>64)throw RangeError('Invalid environment radius');
  const base=query.sample(p),{x,z}=p,g=groundAt(x,z),n=g?.t.resolution,at=(/** @type {number} */v,/** @type {number} */o)=>clamp(Math.round((v-o+(g?.t.size||0)/2)/(g?.t.size||1)*((n||2)-1)),0,(n||2)-1);
  const biome=g?.sampler?g.biomes.find((/** @type {any} */b)=>b.id===g.sampler?.biomeAt(x,z))||null:null,climate=biome&&climates[biome.preset]||null,blockers=natureColliders(entities,[x-radius,z-radius,x+radius,z+radius]);
  let obstacle=/** @type {{distance:number,height:number}|null} */(null);for(const c of blockers){const d=Math.max(0,Math.hypot(c.x-x,c.z-z)-c.radius);if(d<=radius&&(!obstacle||d<obstacle.distance))obstacle={distance:d,height:c.height}}
  const wet=base.waterDepth!==null&&base.waterDepth>0;
  return {schema:ENVIRONMENT_SCHEMA,altitude:base.height,slope:base.slopeDegrees,surface:g?(g.t.paint?.[at(z,g.t.offsetZ)*(n||0)+at(x,g.t.offsetX)]||'grass'):null,travelFactor:base.surfaceFactor,
   water:wet?{level:base.waterLevel,depth:base.waterDepth,frozen:base.frozen,entityId:base.waterEntityId}:null,road:roadAt(x,z),
   vegetation:scene?plantsAt(x,z,radius):null,obstacle,obstacles:blockers.filter(c=>Math.hypot(c.x-x,c.z-z)-c.radius<=radius).length,
   biome:biome?{id:biome.id,name:biome.name,preset:biome.preset}:null,temperature:climate&&base.height!==null?climate[0]-base.height*LAPSE:null,humidity:climate?wet?1:climate[1]:null,
   zones:zones.filter(k=>x>=k.x0&&x<=k.x1&&z>=k.z0&&z<=k.z1).map(({id,name,tags})=>({id,name,tags:[...tags]}))};
 }
 return {schema:ENVIRONMENT_SCHEMA,sample,segment:query.segment};
}

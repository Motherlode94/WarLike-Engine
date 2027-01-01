// Gaia water: rivers traced on the terrain (they always flow downhill, carve their
// bed, turn into waterfalls on steep drops) and lakes that fill a basin up to a
// level. Pure data and geometry: metres, Y up, entity x/y in 64 units per metre.
import {heightfieldAt3d,validTerrainHeightfield} from './gaia-terrain-physics.js';
import {sampleRoadSpline,ROAD_SPLINE_SCHEMA} from './gaia-road-spline.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const num=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;

export const RIVER_SCHEMA='warlike.water.river.v1';
export const LAKE_SCHEMA='warlike.water.lake.v1';
// Colours are linear-ish display colours: shallow, deep, foam.
export const waterStyles=Object.freeze({
 clear:{label:'Claire',shallow:[.36,.78,.80],deep:[.07,.36,.56],foam:[.93,.98,1]},
 tropical:{label:'Tropicale',shallow:[.42,.90,.82],deep:[.04,.50,.66],foam:[.95,1,1]},
 mountain:{label:'Torrent de montagne',shallow:[.55,.82,.86],deep:[.12,.40,.50],foam:[1,1,1]},
 murky:{label:'Marais',shallow:[.42,.50,.30],deep:[.14,.22,.14],foam:[.82,.85,.74]}
});
export const waterStyleIds=Object.freeze(Object.keys(waterStyles));

// Water temperature in °C (absent on older data = 15 °C). 0 °C or less: frozen; up to 4 °C:
// ice floes along the shores; from 60 °C: steam rising from the surface.
export const DEFAULT_WATER_TEMPERATURE=15;
const validTemperature=t=>t===undefined||finite(t)&&t>=-60&&t<=100;
// Weather › global temperature (when on) replaces every water body's own °C; null: each keeps its own.
let globalWaterTemperature=null;
export function setGlobalWaterTemperature(t){globalWaterTemperature=finite(t)?t:null;return globalWaterTemperature}
export const globalTemperatureOfWater=()=>globalWaterTemperature;
// The water's own °C (what the tools edit and save), whatever the global temperature says.
export const authoredWaterTemperature=w=>finite(w?.temperature)?w.temperature:DEFAULT_WATER_TEMPERATURE;
export const waterTemperature=w=>globalWaterTemperature!==null?globalWaterTemperature:authoredWaterTemperature(w);
export function waterPhase(temperature){
 const t=finite(temperature)?temperature:DEFAULT_WATER_TEMPERATURE;
 return {frozen:t<=0,ice:t<=0?1:clamp((4-t)/4,0,1)*.55,steam:clamp((t-60)/40,0,1)};
}
// ---- Rivers ------------------------------------------------------------------------------------------
export function validRiver(r){
 return !!r&&r.schema===RIVER_SCHEMA&&Array.isArray(r.points)&&r.points.length>=2&&r.points.length<=256
  &&r.points.every(p=>finite(p?.x)&&finite(p?.z))&&r.points.some((p,i)=>i>0&&Math.hypot(p.x-r.points[i-1].x,p.z-r.points[i-1].z)>1e-4)
  &&finite(r.width)&&r.width>=1&&r.width<=80&&finite(r.depth)&&r.depth>=.2&&r.depth<=12
  &&finite(r.flow)&&r.flow>=0&&r.flow<=4&&waterStyleIds.includes(r.style)&&validTemperature(r.temperature);
}
export function createRiver(points,{width=6,depth=1.4,flow=1,style='clear',temperature=DEFAULT_WATER_TEMPERATURE}={}){
 const river={schema:RIVER_SCHEMA,points:(points||[]).map(p=>({x:Number(p.x),z:Number(p.z)})),
  width:clamp(num(width,6),1,80),depth:clamp(num(depth,1.4),.2,12),flow:clamp(num(flow,1),0,4),style:waterStyleIds.includes(style)?style:'clear',temperature:clamp(num(temperature,DEFAULT_WATER_TEMPERATURE),-60,100)};
 if(!validRiver(river))throw Error('Rivière invalide : au moins deux points distincts');
 return river;
}
export function editRiver(river,{action,index,point,...settings}){
 if(!validRiver(river))throw Error('Rivière invalide');
 const next=structuredClone(river);
 if(action==='append'){if(next.points.length>=256)throw Error('256 points au plus');next.points.push({x:point.x,z:point.z})}
 else if(action==='move'){if(!Number.isInteger(index)||!next.points[index])throw Error('Point invalide');next.points[index]={x:point.x,z:point.z}}
 else if(action==='settings'){
  if(settings.width!==undefined)next.width=clamp(num(settings.width,next.width),1,80);
  if(settings.depth!==undefined)next.depth=clamp(num(settings.depth,next.depth),.2,12);
  if(settings.flow!==undefined)next.flow=clamp(num(settings.flow,next.flow),0,4);
  if(waterStyleIds.includes(settings.style))next.style=settings.style;
  if(settings.temperature!==undefined)next.temperature=clamp(num(settings.temperature,waterTemperature(next)),-60,100);
 }else throw Error('Modification de rivière inconnue');
 if(!validRiver(next))throw Error('Géométrie de rivière invalide');
 return next;
}
const footprint=(xs,zs,margin)=>{const minX=Math.min(...xs)-margin,maxX=Math.max(...xs)+margin,minZ=Math.min(...zs)-margin,maxZ=Math.max(...zs)+margin;return {x:minX*64,y:minZ*64,w:(maxX-minX)*64,h:64,depth3d:(maxZ-minZ)*64}};
// Scene entity: the footprint is metadata for selection and the Hierarchy; the river data is authoritative.
export function riverEntity(id,river,{name='Rivière'}={}){
 if(!Number.isSafeInteger(id)||id<1||!validRiver(river))throw Error('Rivière Gaia invalide');
 return {id,name,type:'water',...footprint(river.points.map(p=>p.x),river.points.map(p=>p.z),river.width/2),color:'#2c8fbf',
  collision3d:false,gaiaRiver3d:structuredClone(river),enabled:true,visible:true};
}
// Footprint and height of the selection box: a 1 m slab around the water surface.
export function refreshWaterFootprint(entity,tiles=[]){
 if(validRiver(entity?.gaiaRiver3d)){
  const r=entity.gaiaRiver3d;Object.assign(entity,footprint(r.points.map(p=>p.x),r.points.map(p=>p.z),r.width/2));
  try{const profile=riverProfile(r,tiles);entity.elevation3d=Math.round((profile.reduce((s,p)=>s+p.surface,0)/profile.length-.5)*100)/100}catch{}
 }else if(validLake(entity?.gaiaLake3d)){
  const l=entity.gaiaLake3d,xs=[l.x],zs=[l.z];
  for(const f of lakeFloods(l,tiles)){if(!f?.count)continue;for(let i=0;i<f.wet.length;i++)if(f.wet[i]){xs.push(f.x0+(i%f.n)*f.spacing);zs.push(f.z0+Math.floor(i/f.n)*f.spacing)}}
  Object.assign(entity,footprint([Math.min(...xs),Math.max(...xs)],[Math.min(...zs),Math.max(...zs)],xs.length>1?1:Math.max(2,Math.min(l.radius,6))));entity.elevation3d=Math.round((l.level-.5)*100)/100;
 }
 return entity;
}

const tilesHeight=(tiles,x,z)=>{let h=null;for(const o of tiles){const t=o?.terrainHeightfield;if(!validTerrainHeightfield(t)||o.enabled===false)continue;const y=heightfieldAt3d(t,x,z);if(y!==null){const w=y+(Number(o.elevation3d)||0);h=h===null?w:Math.max(h,w)}}return h};
// Centre line every ~1 m (finer for narrow rivers) with distance, tangent and water surface height.
// The surface never rises downstream: where the ground climbs, the river cuts a gorge; where it
// drops faster than ~40°, the samples are marked as a waterfall.
const bankDistance=river=>river.width/2*2.2+2.5;
export function riverProfile(river,tiles,{allowOutside=false}={}){
 if(!validRiver(river))throw Error('Rivière invalide');
 const fake={schema:ROAD_SPLINE_SCHEMA,points:river.points,width:1,elevationOffset:0};
 const coarse=sampleRoadSpline(fake,{segmentsPerSpan:16}),step=clamp(river.width/5,.5,2),out=[];
 out.push({x:coarse[0].x,z:coarse[0].z});let walked=0,target=0;
 for(let i=0;i<coarse.length-1;i++){
  const a=coarse[i],b=coarse[i+1],len=Math.hypot(b.x-a.x,b.z-a.z);
  while(target+step<=walked+len){target+=step;const s=(target-walked)/len;out.push({x:a.x+(b.x-a.x)*s,z:a.z+(b.z-a.z)*s})}
  walked+=len;
 }
 const last=coarse[coarse.length-1],tail=out[out.length-1];
 if(Math.hypot(last.x-tail.x,last.z-tail.z)>step*.25)out.push({x:last.x,z:last.z});
 let distance=0,surface=Infinity;const fallSlope=Math.tan(40*Math.PI/180);
 for(let i=0;i<out.length;i++){
  const p=out[i],prev=out[i-1],next=out[i+1]||p,back=prev||p;
  if(prev)distance+=Math.hypot(p.x-prev.x,p.z-prev.z);
  const tx=next.x-back.x,tz=next.z-back.z,tl=Math.hypot(tx,tz)||1;
  p.distance=distance;p.tangent={x:tx/tl,z:tz/tl};
  // The level comes from the lower bank, sampled just outside the part that carving
  // changes: carving the bed again never lowers the water.
  const side=bankDistance(river);
  const left=tilesHeight(tiles,p.x-p.tangent.z*side,p.z+p.tangent.x*side),right=tilesHeight(tiles,p.x+p.tangent.z*side,p.z-p.tangent.x*side),centre=tilesHeight(tiles,p.x,p.z);
  const banks=[left,right].filter(v=>v!==null),ground=banks.length?Math.min(...banks):centre;p.ground=ground;
  // Water sits a little under the original banks.
  if(ground!==null)surface=Math.min(surface,ground-Math.min(.35,river.depth*.3));
  p.surface=Number.isFinite(surface)?surface:null;
 }
 // Samples before the first point on terrain take its level.
 const first=out.find(p=>p.surface!==null);
 if(!first&&allowOutside)return [];
 if(!first)throw Error('La rivière doit être tracée sur un terrain Gaia');
 for(const p of out)if(p.surface===null)p.surface=first.surface;
 // A heightfield cannot go below its base: on ground already at the bottom, the water
 // stays a little above it instead of disappearing under the terrain.
 const floor=Math.min(...tiles.filter(o=>validTerrainHeightfield(o?.terrainHeightfield)).map(o=>Number(o.elevation3d)||0));
 if(Number.isFinite(floor))for(const p of out)p.surface=Math.max(p.surface,floor+Math.min(river.depth*.5,.6));
 for(let i=0;i<out.length;i++){
  const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)],run=Math.max(1e-3,b.distance-a.distance);
  out[i].slope=(a.surface-b.surface)/run;out[i].fall=out[i].slope>fallSlope;
 }
 return out;
}
// Read only untouched vertices outside the cut, including on adjacent tiles.
// This keeps the shoulder stable when the same river is carved more than once.
function riverRimHeight(grids,x,z){
 let sum=0,weight=0;
 for(const {t,n,spacing,x0,z0,base,inside} of grids){
  const u=(x-x0)/spacing,v=(z-z0)/spacing;
  if(u< -1.5||v< -1.5||u>n+.5||v>n+.5)continue;
  for(let j=Math.max(0,Math.round(v)-1);j<=Math.min(n-1,Math.round(v)+1);j++)
   for(let i=Math.max(0,Math.round(u)-1);i<=Math.min(n-1,Math.round(u)+1);i++){
    const k=j*n+i;if(inside[k])continue;
    const w=Math.max(0,2.25-(i-u)**2-(j-v)**2);
    weight+=w;sum+=w*(base+t.heights[k]*t.height);
   }
 }
 return weight?sum/weight:null;
}
// Explicit repair for previously cut rivers. Only lift samples matching the old bank slope.
export function softenRiverBanks(river,tiles){
 return shapeRiverBanks(river,tiles,1.2,true);
}
// Carve the bed into every Gaia tile under the river: parabolic bed, gentle banks, sand
// on the bed. Only lowers the ground. Returns the number of height samples changed.
export function carveRiverBed(river,tiles,{bank=1.2,allowOutside=false}={}){
 return shapeRiverBanks(river,tiles,bank,false,allowOutside);
}
function shapeRiverBanks(river,tiles,bank,repair,allowOutside=false){
 const profile=riverProfile(river,tiles,{allowOutside});
 if(!profile.length)return 0;
 const half=river.width/2,reach=Math.min(half*(1+bank)+2,bankDistance(river)-.3);let changed=0;
 const bankSlope=Math.tan(28*Math.PI/180),grids=[];
 let step=0;
 for(const o of tiles){
  const t=o?.terrainHeightfield;if(!validTerrainHeightfield(t)||o.enabled===false)continue;
  const n=t.resolution,spacing=t.size/(n-1),x0=t.offsetX-t.size/2,z0=t.offsetZ-t.size/2,base=Number(o.elevation3d)||0;
  const xs=profile.map(p=>p.x),zs=profile.map(p=>p.z);
  const ix0=Math.max(0,Math.floor((Math.min(...xs)-reach-x0)/spacing)),ix1=Math.min(n-1,Math.ceil((Math.max(...xs)+reach-x0)/spacing));
  const iz0=Math.max(0,Math.floor((Math.min(...zs)-reach-z0)/spacing)),iz1=Math.min(n-1,Math.ceil((Math.max(...zs)+reach-z0)/spacing));
  if(ix1<ix0||iz1<iz0)continue;
  const inside=new Uint8Array(n*n),samples=[];
  for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
   const x=x0+ix*spacing,z=z0+iz*spacing;
   let best=Infinity,surface=0,dxOut=0,dzOut=0;
   for(let k=0;k<profile.length-1;k++){
    const a=profile[k],b=profile[k+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,s=clamp(((x-a.x)*dx+(z-a.z)*dz)/l2,0,1);
    const d=Math.hypot(x-(a.x+dx*s),z-(a.z+dz*s));if(d<best){best=d;dxOut=x-(a.x+dx*s);dzOut=z-(a.z+dz*s);surface=a.surface+(b.surface-a.surface)*s}
   }
   if(best>reach)continue;
   const i=iz*n+ix;inside[i]=1;
   samples.push({i,x,z,best,surface,dxOut,dzOut});
  }
  if(samples.length){grids.push({o,t,n,spacing,x0,z0,base,inside,samples});step=Math.max(step,spacing)}
 }
 // Keep the bed and first metre of shore intact. Spread tall cuts across
 // about three grid intervals, with a smooth tangent into the plateau.
 const span=Math.min(reach-half-1,Math.max(2.5,3*step));
 for(const {o,t,base,samples} of grids){
  let tileChanged=0;
  for(const {i,x,z,best,surface,dxOut,dzOut} of samples){
   const current=t.heights[i]*t.height+base;
   const raw=best<=half?surface-river.depth*(1-(best/half)**2)-.05:surface+.15+(best-half)*bankSlope;
   const shoulder=span>0&&best>reach-span;
   if(repair&&(!shoulder||Math.abs(raw-current)>t.height*.000051))continue;
   let target=raw;
   if(shoulder){
    const shift=(reach-best+.65*step)/best;
    const rim=riverRimHeight(grids,x+dxOut*shift,z+dzOut*shift);
    if(rim!==null&&rim>surface+.15+(reach-half)*bankSlope+.5){
     const u=clamp(1-(reach-best)/span,0,1);
     target+=(rim-raw)*u*u*(3-2*u);
    }
   }
   if(repair?target>current+.01:target<current-.01){
    const next=Math.round(clamp((target-base)/t.height,0,1)*1e4)/1e4;
    if(next===t.heights[i])continue;
    t.heights[i]=next;tileChanged++;
    if(!repair&&Array.isArray(t.paint)&&best<=half+1)t.paint[i]='sand';
   }
  }
  if(tileChanged){o.terrainRevision3d=(Number(o.terrainRevision3d)||0)+1;changed+=tileChanged}
 }
 return changed;
}
// Ribbon mesh. Per vertex: position 3 · normal 3 · flow 4 (across m, along m, depth m, steepness 0..1).
export const WATER_STRIDE=10;
export function riverMesh(river,tiles){
 const profile=riverProfile(river,tiles),across=6,half=river.width/2*1.18,data=[];
 const vertex=(p,j)=>{
  const s=(j/across*2-1)*half,x=p.x-p.tangent.z*s,z=p.z+p.tangent.x*s,ground=tilesHeight(tiles,x,z);
  const steep=clamp(Math.atan(Math.max(0,p.slope))/(Math.PI/2)*1.6,0,1);
  const nl=Math.hypot(p.slope,1),normal=[p.tangent.x*p.slope/nl,1/nl,p.tangent.z*p.slope/nl];
  return [x,p.surface,z,...normal,s,p.distance,ground===null?river.depth:p.surface-ground,steep];
 };
 for(let i=0;i<profile.length-1;i++){
  const a=profile[i],b=profile[i+1];
  for(let j=0;j<across;j++){
   const a0=vertex(a,j),a1=vertex(a,j+1),b0=vertex(b,j),b1=vertex(b,j+1);
   data.push(...a0,...b0,...a1,...a1,...b0,...b1);
  }
 }
 return {data:new Float32Array(data),count:data.length/WATER_STRIDE,falls:profile.filter(p=>p.fall).length,length:profile[profile.length-1].distance};
}

// ---- Lakes ---------------------------------------------------------------------------------------------
export function validLake(l){
 return !!l&&l.schema===LAKE_SCHEMA&&finite(l.x)&&finite(l.z)&&finite(l.level)&&l.level>=-1000&&l.level<=5000
  &&finite(l.radius)&&l.radius>=2&&l.radius<=1000&&waterStyleIds.includes(l.style)&&validTemperature(l.temperature);
}
export function createLake({x,z,level,radius=60,style='clear',temperature=DEFAULT_WATER_TEMPERATURE}={}){
 const lake={schema:LAKE_SCHEMA,x:Number(x),z:Number(z),level:Number(level),radius:clamp(num(radius,60),2,1000),style:waterStyleIds.includes(style)?style:'clear',temperature:clamp(num(temperature,DEFAULT_WATER_TEMPERATURE),-60,100)};
 if(!validLake(lake))throw Error('Lac invalide');
 return lake;
}
export function lakeEntity(id,lake,{name='Lac'}={}){
 if(!Number.isSafeInteger(id)||id<1||!validLake(lake))throw Error('Lac Gaia invalide');
 return {id,name,type:'water',...footprint([lake.x],[lake.z],Math.max(2,lake.radius)),color:'#2c8fbf',collision3d:false,gaiaLake3d:structuredClone(lake),enabled:true,visible:true};
}
// Grid samples of one tile flooded from the lake's point: connected, under the level, inside the radius.
// Flood of a lake over every Gaia tile, from its point: connected samples under the level and inside
// the reach, continuing across tile borders (adjacent tiles form one basin). One entry per input
// entity (null for anything that is not a terrain); `touchesEdge` = the water reaches the outer edge
// of the terrain, not a border shared with another tile.
export function lakeFloods(lake,tiles){
 const list=(tiles||[]).map(tile=>{
  const t=tile?.terrainHeightfield;if(!validLake(lake)||!validTerrainHeightfield(t)||tile.enabled===false)return null;
  const n=t.resolution;return {wet:new Uint8Array(n*n),n,spacing:t.size/(n-1),x0:t.offsetX-t.size/2,z0:t.offsetZ-t.size/2,base:Number(tile.elevation3d)||0,count:0,touchesEdge:false,t};
 });
 const live=list.filter(Boolean);if(!live.length)return list;
 const under=(f,i)=>f.t.heights[i]*f.t.height+f.base<lake.level;
 // Samples of any tile at a world position (a border point belongs to both tiles).
 const samplesAt=(x,z)=>{const out=[];for(const f of live){const ix=Math.round((x-f.x0)/f.spacing),iz=Math.round((z-f.z0)/f.spacing);if(ix>=0&&iz>=0&&ix<f.n&&iz<f.n&&Math.abs(f.x0+ix*f.spacing-x)<=f.spacing*.5+1e-6&&Math.abs(f.z0+iz*f.spacing-z)<=f.spacing*.5+1e-6)out.push([f,iz*f.n+ix])}return out};
 const stack=[];
 const visit=(f,i)=>{if(f.wet[i]||!under(f,i))return;const ix=i%f.n,iz=(i-ix)/f.n;if(Math.hypot(f.x0+ix*f.spacing-lake.x,f.z0+iz*f.spacing-lake.z)>lake.radius)return;f.wet[i]=1;f.count++;stack.push([f,i])};
 const start=samplesAt(lake.x,lake.z);if(!start.length)return list;
 visit(...start[0]);
 while(stack.length){
  const [f,i]=stack.pop(),ix=i%f.n,iz=(i-ix)/f.n,x=f.x0+ix*f.spacing,z=f.z0+iz*f.spacing;
  const onBorder=ix===0||iz===0||ix===f.n-1||iz===f.n-1;
  if(onBorder)for(const [g,j] of samplesAt(x,z))if(g!==f)visit(g,j);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const jx=ix+dx,jz=iz+dz;
   if(jx>=0&&jz>=0&&jx<f.n&&jz<f.n){visit(f,jz*f.n+jx);continue}
   const beyond=samplesAt(x+dx*f.spacing,z+dz*f.spacing).filter(([g])=>g!==f);
   if(beyond.length)for(const [g,j] of beyond)visit(g,j);else f.touchesEdge=true;
  }
 }
 return list;
}
// Flood of one tile only (kept for callers that work tile by tile).
export function lakeFlood(lake,tile){return lakeFloods(lake,[tile])[0]}
export function lakeMesh(lake,tiles){
 const data=[];let count=0,touchesEdge=false,area=0;
 for(const f of lakeFloods(lake,tiles)){
  if(!f||!f.count)continue;
  count+=f.count;touchesEdge||=f.touchesEdge;
  const {wet,n,spacing,x0,z0,base,t}=f,cellWet=(ix,iz)=>wet[iz*n+ix]||wet[iz*n+ix+1]||wet[(iz+1)*n+ix]||wet[(iz+1)*n+ix+1];
  const v=(ix,iz)=>{const x=x0+ix*spacing,z=z0+iz*spacing,ground=t.heights[iz*n+ix]*t.height+base;return [x,lake.level,z,0,1,0,x,z,lake.level-ground,-1]};
  for(let iz=0;iz<n-1;iz++)for(let ix=0;ix<n-1;ix++){
   if(!cellWet(ix,iz))continue;area+=spacing*spacing;
   const a=v(ix,iz),b=v(ix+1,iz),c=v(ix+1,iz+1),d=v(ix,iz+1);
   data.push(...a,...d,...b,...b,...d,...c);
  }
 }
 return {data:new Float32Array(data),count:data.length/WATER_STRIDE,flooded:count,area,touchesEdge};
}
// Ground level under a point, for placing a lake: the level starts `depth` above the clicked ground.
export const waterGroundAt=tilesHeight;

// ---- Shared with the vegetation scatter: places that are under water ------------------------------------
export function waterCoverage(entities){
 const rivers=[],lakes=[];
 for(const o of entities||[]){
  if(o?.enabled===false)continue;
  if(validRiver(o?.gaiaRiver3d))rivers.push(o.gaiaRiver3d);
  if(validLake(o?.gaiaLake3d))lakes.push(o.gaiaLake3d);
 }
 return {rivers,lakes};
}
export function waterSignature(entities){
 const {rivers,lakes}=waterCoverage(entities);return rivers.length||lakes.length?JSON.stringify([rivers,lakes]):'';
}

// ---- Where the water is: the surface over a point, for the underwater view and swimming ---------------
// Built once per set of water bodies and terrain revisions; sampling is cheap.
export function createWaterQuery(entities){
 const tiles=(entities||[]).filter(o=>validTerrainHeightfield(o?.terrainHeightfield)&&o.enabled!==false),bodies=[];
 for(const o of entities||[]){
  if(o?.enabled===false)continue;
  if(validRiver(o?.gaiaRiver3d)){let profile=[];try{profile=riverProfile(o.gaiaRiver3d,tiles)}catch{}if(profile.length)bodies.push({kind:'river',entity:o,data:o.gaiaRiver3d,profile})}
  else if(validLake(o?.gaiaLake3d)){const floods=lakeFloods(o.gaiaLake3d,tiles).filter(f=>f?.count);if(floods.length)bodies.push({kind:'lake',entity:o,data:o.gaiaLake3d,floods})}
 }
 // Water surface (level, body) over x/z, or null on dry land.
 const at=(x,z)=>{
  let best=null;
  for(const b of bodies){
   let level=null;
   if(b.kind==='river'){
    let near=Infinity;
    for(let k=0;k<b.profile.length-1;k++){
     const a=b.profile[k],c=b.profile[k+1],dx=c.x-a.x,dz=c.z-a.z,l2=dx*dx+dz*dz||1,s=clamp(((x-a.x)*dx+(z-a.z)*dz)/l2,0,1),d=Math.hypot(x-(a.x+dx*s),z-(a.z+dz*s));
     if(d<near){near=d;level=a.surface+(c.surface-a.surface)*s}
    }
    if(near>b.data.width/2)level=null;
   }else for(const f of b.floods){
    const ix=Math.round((x-f.x0)/f.spacing),iz=Math.round((z-f.z0)/f.spacing);
    if(ix>=0&&iz>=0&&ix<f.n&&iz<f.n&&f.wet[iz*f.n+ix]){level=b.data.level;break}
   }
   if(level!==null&&(!best||level>best.level))best={level,body:b.entity,data:b.data,phase:waterPhase(waterTemperature(b.data))};
  }
  return best;
 };
 return {at,count:bodies.length};
}

// The query of the scene being played or edited, set by the 3D view each frame; read by the
// character movement (swimming) without walking the scene again.
let activeQuery=null;
export const setActiveWaterQuery=query=>{activeQuery=query||null};
export const activeWaterQuery=()=>activeQuery;

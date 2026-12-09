// Gaia relief generator: mountains, hills, cliffs, valleys, plateaus and islands
// written into the existing `warlike.terrain.heightfield.v1` samples, plus an
// automatic paint by slope and altitude and the stylised "nature" look.
// Deterministic: the same seed and settings always give the same terrain.
import {validTerrainHeightfield,heightfieldAt3d} from './gaia-terrain-physics.js';
import {initializeEditableTerrain,terrainResolutionFor} from './gaia-terrain-sculpt.js';
import {seededRandom,createNoise2d,terrainNatureLook} from './gaia-terrain-look.js';
export {seededRandom,createNoise2d,terrainNatureLook};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;

const fbm=(noise,x,y,octaves,gain)=>{let sum=0,amp=1,freq=1,norm=0;for(let i=0;i<octaves;i++){sum+=noise(x*freq,y*freq)*amp;norm+=amp;amp*=gain;freq*=2.03}return sum/norm};
const ridged=(noise,x,y,octaves,gain)=>{let sum=0,amp=1,freq=1,norm=0,weight=1;for(let i=0;i<octaves;i++){let r=1-Math.abs(noise(x*freq,y*freq));r*=r;r*=weight;weight=clamp(r*2,0,1);sum+=r*amp;norm+=amp;amp*=gain;freq*=2.03}return sum/norm};

export const terrainReliefPresets=Object.freeze(['hills','mountains','cliffs','valley','plateau','island']);
export const terrainReliefLabels=Object.freeze({hills:'Collines',mountains:'Montagnes',cliffs:'Falaises en strates',valley:'Vallée (lit de rivière)',plateau:'Plateaux',island:'Île'});

// TERR.01: reusable biome settings; no scene mutation, no baked objects.
export const terrainBiomePresets=Object.freeze(Object.fromEntries([
 [
  "temperate",
  {
   "label": "Prairie tempérée",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.08
   },
   "paint": {
    "rockSlope": 38,
    "soilSlope": 27,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.35,
    "temperature": 15
   }
  }
 ],
 [
  "savanna",
  {
   "label": "Savane",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.045
   },
   "paint": {
    "rockSlope": 42,
    "soilSlope": 20,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.08,
    "temperature": 32
   }
  }
 ],
 [
  "tropical",
  {
   "label": "Forêt tropicale",
   "relief": {
    "preset": "valley",
    "heightRatio": 0.18
   },
   "paint": {
    "rockSlope": 42,
    "soilSlope": 34,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.25,
    "temperature": 28
   }
  }
 ],
 [
  "desert",
  {
   "label": "Désert",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.07
   },
   "paint": {
    "rockSlope": 45,
    "soilSlope": 32,
    "snowLine": 1.01,
    "sandHeight": 320
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.02,
    "temperature": 40
   }
  }
 ],
 [
  "canyon",
  {
   "label": "Canyon",
   "relief": {
    "preset": "cliffs",
    "heightRatio": 0.22
   },
   "paint": {
    "rockSlope": 28,
    "soilSlope": 16,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "plateaus",
    "top": "highlands",
    "iso": "highlands",
    "water": 0.04,
    "temperature": 30
   }
  }
 ],
 [
  "alpine",
  {
   "label": "Montagne alpine",
   "relief": {
    "preset": "mountains",
    "heightRatio": 0.28
   },
   "paint": {
    "rockSlope": 38,
    "soilSlope": 27,
    "snowLine": 0.65,
    "sandHeight": 0
   },
   "world": {
    "side": "mountains",
    "top": "highlands",
    "iso": "highlands",
    "water": 0.13,
    "temperature": -5
   }
  }
 ],
 [
  "tundra",
  {
   "label": "Toundra",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.05
   },
   "paint": {
    "rockSlope": 48,
    "soilSlope": 35,
    "snowLine": 0,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.15,
    "temperature": -18
   }
  }
 ],
 [
  "wetland",
  {
   "label": "Marécage",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.025
   },
   "paint": {
    "rockSlope": 60,
    "soilSlope": 12,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.48,
    "temperature": 22
   }
  }
 ],
 [
  "coast",
  {
   "label": "Littoral",
   "relief": {
    "preset": "island",
    "heightRatio": 0.12
   },
   "paint": {
    "rockSlope": 38,
    "soilSlope": 27,
    "snowLine": 1.01,
    "sandHeight": 4
   },
   "world": {
    "side": "islands",
    "top": "islands",
    "iso": "islands",
    "water": 0.45,
    "temperature": 20
   }
  }
 ],
 [
  "volcanic",
  {
   "label": "Volcanique",
   "relief": {
    "preset": "mountains",
    "heightRatio": 0.24
   },
   "paint": {
    "rockSlope": 5,
    "soilSlope": 3,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "mountains",
    "top": "highlands",
    "iso": "highlands",
    "water": 0.05,
    "temperature": 30
   }
  }
 ],
 [
  "wasteland",
  {
   "label": "Terres désolées",
   "relief": {
    "preset": "plateau",
    "heightRatio": 0.09
   },
   "paint": {
    "rockSlope": 30,
    "soilSlope": 8,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "plateaus",
    "top": "highlands",
    "iso": "highlands",
    "water": 0.03,
    "temperature": 25
   }
  }
 ],
 [
  "farmland",
  {
   "label": "Plaine agricole",
   "relief": {
    "preset": "hills",
    "heightRatio": 0.025
   },
   "paint": {
    "rockSlope": 55,
    "soilSlope": 35,
    "snowLine": 1.01,
    "sandHeight": 0
   },
   "world": {
    "side": "hills",
    "top": "continent",
    "iso": "continent",
    "water": 0.1,
    "temperature": 18
   }
  }
 ]
].map(([id,b])=>[id,Object.freeze({...b,relief:Object.freeze(b.relief),paint:Object.freeze(b.paint),world:Object.freeze(b.world)})])));
export function terrainBiomeSettings(id,{size=200,view='top'}={}){
 if(!Object.hasOwn(terrainBiomePresets,id))throw Error('Biome inconnu : '+id);
 const b=terrainBiomePresets[id],s=clamp(finite(size,200),10,1000),v=['side','top','iso'].includes(view)?view:'top';
 return {relief:{preset:b.relief.preset,height:Math.round(clamp(s*b.relief.heightRatio,1,320))},paint:{...b.paint},world:{preset:b.world[v],water:b.world.water,temperature:b.world.temperature}};
}

export const reliefDefaults=Object.freeze({preset:'mountains',seed:1,size:null,height:40,features:3,detail:.4,erosion:.4,terraces:0});
export function reliefSettings(input={}){
 const o={...reliefDefaults,...(input&&typeof input==='object'?input:{})};
 return {
  preset:terrainReliefPresets.includes(o.preset)?o.preset:reliefDefaults.preset,
  seed:Math.round(clamp(finite(o.seed,1),1,999999)),
  size:o.size==null||o.size===''?null:Math.round(clamp(finite(o.size,20),10,1000)),
  height:clamp(finite(o.height,40),1,320),
  features:clamp(finite(o.features,3),.5,12),
  detail:clamp(finite(o.detail,.4),0,1),
  erosion:clamp(finite(o.erosion,.4),0,1),
  terraces:Math.round(clamp(finite(o.terraces,0),0,16))
 };
}

// Raw relief value at (u,v) in 0..1 over the whole terrain.
function reliefSampler(s){
 const noise=createNoise2d(s.seed),warp=createNoise2d(s.seed+7919);
 const octaves=3+Math.round(s.detail*4),gain=.3+s.detail*.25,f=s.features;
 return (u,v)=>{
  // A light domain warp keeps ridges from looking like a regular grid.
  const wx=u*f+warp(u*f*.7,v*f*.7)*.35,wy=v*f+warp(u*f*.7+31.4,v*f*.7)*.35;
  const base=fbm(noise,wx,wy,octaves,gain)*.5+.5;
  switch(s.preset){
   case 'hills':return Math.pow(clamp(base,0,1),1.25);
   case 'mountains':{const r=ridged(noise,wx*.9,wy*.9,octaves,gain+.05);return Math.pow(clamp(r*.78+base*.32,0,1),1.7)}
   // A tableland: low meadow, then a steep wall cut into ledges by the terraces below.
   case 'cliffs':{const mass=fbm(noise,wx*.55+9.1,wy*.55,3,.45)*.5+.5;return smooth(.47,.55,mass)*.8+base*.2}
   case 'valley':{
    const r=ridged(noise,wx*.9,wy*.9,octaves,gain)*.7+base*.4;
    const centre=.5+fbm(warp,u*1.8,s.seed%97,3,.5)*.32,d=Math.abs(v-centre);
    return clamp(Math.pow(r,1.4)*smooth(.04,.34,d)+.02,0,1);
   }
   case 'plateau':return smooth(.46,.56,base)*.82+base*.18;
   case 'island':{const dx=u-.5,dy=v-.5,radial=Math.hypot(dx,dy)*2;return clamp((base*.9+.1)*(1-smooth(.45,.98,radial+fbm(warp,u*3,v*3,3,.5)*.12)),0,1)}
  }
  return base;
 };
}
const normalize=(h)=>{let min=Infinity,max=-Infinity;for(const v of h){if(v<min)min=v;if(v>max)max=v}const span=max-min||1;for(let i=0;i<h.length;i++)h[i]=(h[i]-min)/span;return h};
function terrace(h,steps,noise){
 for(let i=0;i<h.length;i++){
  const s=h[i]*steps+noise(i),k=Math.floor(s),f=s-k;
  // Long flat ledges then a steep face: the stepped strata of a canyon wall.
  const g=f<.7?f*.12/.7:.12+(f-.7)/.3*.88;
  h[i]=lerp(h[i],clamp((k+g-noise(i))/steps,0,1),.85);
 }
}
// Droplet hydraulic erosion: water carves gullies on slopes and drops sediment in hollows.
function erodeHydraulic(h,n,amount,rand){
 const drops=Math.round(amount*n*n*1.1),inertia=.06,capacity=6,depositRate=.3,erodeRate=.35,evaporate=.025,gravity=6,minSlope=.0005;
 const sample=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,i=iy*n+ix;
  const a=h[i],b=h[i+1],c=h[i+n],d=h[i+n+1];
  return {height:a*(1-fx)*(1-fy)+b*fx*(1-fy)+c*(1-fx)*fy+d*fx*fy,gx:(b-a)*(1-fy)+(d-c)*fy,gy:(c-a)*(1-fx)+(d-b)*fx}};
 for(let drop=0;drop<drops;drop++){
  let x=rand()*(n-1.001),y=rand()*(n-1.001),dx=0,dy=0,speed=1,water=1,sediment=0;
  for(let step=0;step<40;step++){
   const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,cell=sample(x,y);
   dx=dx*inertia-cell.gx*(1-inertia);dy=dy*inertia-cell.gy*(1-inertia);
   const len=Math.hypot(dx,dy);if(len<1e-9)break;dx/=len;dy/=len;
   const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=n-1||ny>=n-1)break;
   const dh=sample(nx,ny).height-cell.height,cap=Math.max(-dh,minSlope)*speed*water*capacity*.01;
   const i=iy*n+ix,weights=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy],cells=[i,i+1,i+n,i+n+1];
   if(sediment>cap||dh>0){
    const amount=dh>0?Math.min(dh,sediment):(sediment-cap)*depositRate;sediment-=amount;
    for(let k=0;k<4;k++)h[cells[k]]+=amount*weights[k];
   }else{
    const amount=Math.min((cap-sediment)*erodeRate,-dh);
    for(let k=0;k<4;k++)h[cells[k]]-=amount*weights[k];sediment+=amount;
   }
   speed=Math.sqrt(Math.max(0,speed*speed-dh*gravity));water*=1-evaporate;x=nx;y=ny;
  }
 }
}
// Thermal erosion: material slides down slopes steeper than the talus angle (scree).
function erodeThermal(h,n,iterations,talus){
 for(let it=0;it<iterations;it++)for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
  const i=y*n+x;let lowest=i,drop=0;
  for(const j of [i-1,i+1,i-n,i+n]){const d=h[i]-h[j];if(d>drop){drop=d;lowest=j}}
  if(drop>talus){const move=(drop-talus)*.25;h[i]-=move;h[lowest]+=move}
 }
}

// Resizes the terrain (scene units: 64 per metre) around its current centre.
function resizeTerrain(entity,size){
 const cx=(Number(entity.x)||0)+(Number(entity.w)||1280)/2,cz=(Number(entity.y)||0)+(Number(entity.depth3d)||Number(entity.w)||1280)/2;
 entity.w=size*64;entity.depth3d=size*64;entity.x=Math.round(cx-size*32);entity.y=Math.round(cz-size*32);
 delete entity.terrainHeightfield;
}
export function generateTerrainRelief(entity,input={}){
 if(!entity||typeof entity!=='object')throw Error('Terrain entity required');
 const s=reliefSettings(input);
 const current=(Number(entity.w)||1280)/64;
 if(s.size!==null&&Math.abs(s.size-current)>1e-6)resizeTerrain(entity,s.size);
 const t=initializeEditableTerrain(entity,{resolution:terrainResolutionFor((Number(entity.w)||1280)/64),maxHeight:s.height});
 const n=t.resolution,h=new Float64Array(n*n),sample=reliefSampler(s);
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)h[z*n+x]=sample(x/(n-1),z/(n-1));
 normalize(h);
 if(s.erosion>0){
  erodeHydraulic(h,n,s.erosion,seededRandom(s.seed*7+3));
  const spacing=t.size/(n-1),talus=Math.tan(42*Math.PI/180)*spacing/s.height;
  erodeThermal(h,n,Math.round(s.erosion*10),talus);
  normalize(h);
 }
 // Terraces last, so erosion does not wash the ledges away.
 const steps=s.terraces||(s.preset==='cliffs'?6:0);
 if(steps){const jitter=createNoise2d(s.seed+31);terrace(h,steps,i=>jitter((i%n)/n*4,Math.floor(i/n)/n*4)*.25);normalize(h)}
 // The lowest ground keeps a few metres above the heightfield base, so rivers and
 // lakes can still dig their bed there.
 const floor=clamp(4/s.height,0,.15);
 t.height=s.height;
 for(let i=0;i<h.length;i++)t.heights[i]=Math.round(clamp(floor+h[i]*(1-floor),0,1)*1e4)/1e4;
 if(!Array.isArray(t.paint)||t.paint.length!==n*n)t.paint=Array(n*n).fill('grass');
 entity.terrainNature3d=terrainNatureLook(entity.terrainNature3d)||terrainNatureLook({seed:s.seed});
 entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 entity.visible=true;
 return {resolution:n,size:t.size,height:t.height,floor:floor*s.height,settings:s};
}

// Slope in degrees at a grid sample, from central differences in metres.
export function terrainSlopeAt(t,ix,iz){
 const n=t.resolution,spacing=t.size/(n-1),H=(x,z)=>t.heights[clamp(z,0,n-1)*n+clamp(x,0,n-1)]*t.height;
 const gx=(H(ix+1,iz)-H(ix-1,iz))/(2*spacing),gz=(H(ix,iz+1)-H(ix,iz-1))/(2*spacing);
 return Math.atan(Math.hypot(gx,gz))*180/Math.PI;
}
export const autoPaintDefaults=Object.freeze({rockSlope:38,soilSlope:27,snowLine:1.01,sandHeight:0});
export function autoPaintTerrain(entity,input={}){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t))throw Error('Gaia editable terrain required');
 const o={...autoPaintDefaults,...input};
 const rock=clamp(finite(o.rockSlope,38),5,89),soil=clamp(finite(o.soilSlope,27),1,rock),snow=clamp(finite(o.snowLine,1.01),0,1.01),sand=clamp(finite(o.sandHeight,0),0,320);
 const n=t.resolution,noise=createNoise2d(Number(entity.terrainNature3d?.seed)||1);let changed=0;
 if(!Array.isArray(t.paint)||t.paint.length!==n*n)t.paint=Array(n*n).fill('grass');
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=z*n+x,slope=terrainSlopeAt(t,x,z),wobble=noise(x/n*9,z/n*9);
  const layer=slope>=rock+wobble*4?'rock'
   :snow<=1&&t.heights[i]>=snow+wobble*.04&&slope<58?'snow'
   :t.heights[i]*t.height<=sand+wobble*.3?'sand'
   :slope>=soil+wobble*5?'soil':'grass';
  if(t.paint[i]!==layer){t.paint[i]=layer;changed++}
 }
 if(changed)entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 return changed;
}


// After a new relief, objects standing on the terrain keep their height above the
// ground (a camera 2 m above the meadow stays 2 m above it) instead of ending up
// buried in a mountain or floating over a valley. `before` is a copy of the
// heightfield taken before the change (null for a terrain that was flat).
export function keepObjectsOnTerrain(terrainEntity,entities,before){
 const t=terrainEntity?.terrainHeightfield;if(!validTerrainHeightfield(t)||!Array.isArray(entities))return 0;
 const base=Number(terrainEntity.elevation3d)||0;let moved=0;
 for(const o of entities){
  if(!o||o===terrainEntity||o.terrainHeightfield||o.roadSpline||o.roadJunction3d||o.lightType==='directional'||o.parentId!=null)continue;
  if(!Number.isFinite(Number(o.x))||!Number.isFinite(Number(o.y)))continue;
  const w=Number(o.w)||0,d=Number(o.depth3d??o.h)||0,x=(Number(o.x)+w/2)/64,z=(Number(o.y)+d/2)/64;
  const now=heightfieldAt3d(t,x,z);if(now===null)continue;
  const old=before&&validTerrainHeightfield(before)?heightfieldAt3d(before,x,z)??0:0;
  const delta=now-old;if(Math.abs(delta)<1e-6)continue;
  o.elevation3d=Math.round(((Number(o.elevation3d)||0)+delta)*1000)/1000;moved++;
 }
 return moved;
}

// Authoring primitives for the existing Gaia heightfield schema.
// All brush coordinates are world metres, and all samples are normalized 0..1.
import {GAIA_TERRAIN_SCHEMA,validTerrainHeightfield} from './gaia-terrain-physics.js';
import {createNoise2d,terrainNatureLook,natureVertexColor,terrainBlendWeights,blendedNatureVertexColor} from './gaia-terrain-look.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const terrainLayers=Object.freeze(['grass','soil','rock','sand','snow']);
export const terrainBrushModes=Object.freeze(['raise','lower','smooth','flatten','paint']);

// Sculpt resolution follows the terrain: about one height sample every 2 m, from 33 up to
// 257 samples per side (a 500 m terrain keeps 2 m detail). Older terrains keep their grid.
export const MAX_TERRAIN_RESOLUTION=257;
export const terrainResolutionFor=sizeMetres=>Math.round(clamp(Math.ceil((Number(sizeMetres)||20)/2)+1,33,MAX_TERRAIN_RESOLUTION));
export function initializeEditableTerrain(entity,{resolution=null,maxHeight=8}={}){
 if(!entity||typeof entity!=='object')throw Error('Terrain entity required');
 if(entity.terrainHeightfield&&validTerrainHeightfield(entity.terrainHeightfield))return entity.terrainHeightfield;
 const width=Math.max(1,Number(entity.w)||1280)/64;
 const depth=Math.max(1,Number(entity.depth3d)||Number(entity.w)||1280)/64;
 resolution=Math.round(clamp(Number(resolution)||terrainResolutionFor(width),2,MAX_TERRAIN_RESOLUTION));
 if(Math.abs(width-depth)>1e-5)throw Error('Gaia square terrain required');
 const size=width;
 const t={schema:GAIA_TERRAIN_SCHEMA,resolution,size,height:clamp(Number(maxHeight)||8,1,320),
  offsetX:(Number(entity.x)||0)/64+width/2,
  offsetZ:(Number(entity.y)||0)/64+depth/2,
  heights:Array(resolution*resolution).fill(0),paint:Array(resolution*resolution).fill('grass')};
 entity.terrainHeightfield=t;
 entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 entity.visible=true;
 return t;
}
// Explicit authoring step: add depth to an untouched flat terrain without changing
// its dimensions, material layers or schema. Never silently flatten existing relief.
export function prepareTerrainForDigging(entity,reserve=4){
 if(!Number.isFinite(reserve)||reserve<.5||reserve>20)throw Error('Réserve de profondeur : entre 0,5 et 20 m.');
 if(!entity||typeof entity!=='object')throw Error('Terrain Gaia requis.');
 const existing=entity.terrainHeightfield;
 if(existing&&(!validTerrainHeightfield(existing)||existing.heights.some(h=>h>0)))throw Error('Ce terrain possède déjà un relief. La préparation est réservée au terrain plat au niveau zéro.');
 const t=initializeEditableTerrain(entity,{maxHeight:Math.max(8,reserve*2)});
 t.height=Math.max(t.height,reserve*2);
 t.heights.fill(reserve/t.height);
 entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 return reserve;
}
export function applyTerrainBrush(entity,{mode='raise',x,z,radius=2,strength=.8,targetHeight=0,layer='grass'}={}){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t)||!terrainBrushModes.includes(mode))throw Error('Gaia editable terrain required');
 if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid brush coordinates');
 const n=t.resolution,spacing=t.size/(n-1);
 radius=clamp(Number(radius)||2,spacing*.5,128);
 strength=clamp(Number(strength)||0,0,16);
 layer=terrainLayers.includes(layer)?layer:'grass';
 const original=t.heights.slice();let changed=0;
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){
  const px=t.offsetX-t.size/2+ix*spacing,pz=t.offsetZ-t.size/2+iz*spacing;
  const dist=Math.hypot(px-x,pz-z);if(dist>=radius)continue;
  const i=iz*n+ix,weight=(1-dist/radius)**2;
  if(mode==='paint'){
   if(t.paint[i]!==layer){t.paint[i]=layer;changed++}continue;
  }
  const old=original[i],alpha=clamp(strength*weight,0,1);
  let next=old;
  if(mode==='raise')next=old+strength*weight/t.height;
  if(mode==='lower')next=old-strength*weight/t.height;
  if(mode==='flatten')next=old+(clamp(targetHeight/t.height,0,1)-old)*alpha;
  if(mode==='smooth'){
   let sum=0,count=0;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
    const a=ix+dx,b=iz+dz;if(a>=0&&b>=0&&a<n&&b<n){sum+=original[b*n+a];count++}
   }
   next=old+((sum/count)-old)*alpha;
  }
  next=clamp(next,0,1);
  if(Math.abs(next-old)>1e-9){t.heights[i]=next;changed++}
 }
 if(changed)entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 return changed;
}
// `look` (optional, entity.terrainNature3d): smooth shading and nature colours.
// Without it the mesh is exactly the historical one (flat faces, one colour per layer).
export function terrainSurfaceMesh3d(t,lookInput=null,tiled=false,compact=false){
 if(!validTerrainHeightfield(t))throw Error('Invalid terrain heightfield');
 const look=terrainNatureLook(lookInput);
 const n=t.resolution,points=[],colors=[],layerColors={
  grass:[.38,.61,.30,1],soil:[.44,.31,.22,1],rock:[.53,.55,.59,1],sand:[.81,.72,.49,1],snow:[.92,.94,.97,1]
 };
 const get=(x,z)=>[t.size*(x/(n-1)-.5),t.heights[z*n+x]*t.height,t.size*(z/(n-1)-.5)];
 let normals=null,vertexColors=null;
 if(look){
  // Per-sample normals from central differences, and one colour per sample.
  const spacing=t.size/(n-1),H=(x,z)=>t.heights[Math.min(n-1,Math.max(0,z))*n+Math.min(n-1,Math.max(0,x))]*t.height;
  const noise=createNoise2d(look.seed);normals=new Array(n*n);vertexColors=new Array(n*n);
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   const gx=(H(x+1,z)-H(x-1,z))/(2*spacing),gz=(H(x,z+1)-H(x,z-1))/(2*spacing),len=Math.hypot(gx,1,gz),i=z*n+x;
   const normal=[-gx/len,1/len,-gz/len];normals[i]=normal;
   const wx=t.offsetX+t.size*(x/(n-1)-.5),wz=t.offsetZ+t.size*(z/(n-1)-.5);
   // Strata thinner than the vertical step between samples on a cliff would alias into noise.
   vertexColors[i]=look.blendRadius>0?blendedNatureVertexColor(terrainBlendWeights(t.paint,n,x,z,look.blendRadius),H(x,z),normal[1],wx,wz,look,noise,spacing*3.5):natureVertexColor(t.paint?.[i]||'grass',H(x,z),normal[1],wx,wz,look,noise,spacing*3.5);
  }
 }
 const addTriangle=(a,b,c,ia,ib,ic)=>{
  const u=b.map((v,i)=>v-a[i]),v=c.map((val,i)=>val-a[i]);
  const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const len=Math.hypot(...normal)||1,sign=normal[1]<0?-1:1;
  for(const [p,i] of [[a,ia],[b,ib],[c,ic]]){
   if(look&&!look.smooth||!look)points.push(...p,...normal.map(v=>v/len*sign));else points.push(...p,...normals[i]);
   colors.push(...(look?vertexColors[i]:layerColors[t.paint?.[i]]||layerColors.grass));
  }
 };
 // Keep the original triangle order for authoring and small meshes.
 // In the renderer each tile occupies one contiguous range in the same VBO.
 const tiles=[],stride=tiled&&n>33?(compact?4:16):n-1;
 for(let z0=0;z0<n-1;z0+=stride)for(let x0=0;x0<n-1;x0+=stride){
  const x1=Math.min(n-1,x0+stride),z1=Math.min(n-1,z0+stride),first=points.length/6;
  let low=Infinity,high=-Infinity;
  // Compact only flat, uniformly painted patches. Keep the original heightfield,
  // physics, brush samples and all shoreline / slope triangles intact.
  let flat=compact&&tiled;
  const start=z0*n+x0;
  for(let z=z0;flat&&z<=z1;z++)for(let x=x0;x<=x1;x++){
   const j=z*n+x;
   if(t.heights[j]!==t.heights[start]||t.paint?.[j]!==t.paint?.[start]){flat=false;break}
  }
  if(flat){
   const a=get(x0,z0),b=get(x1,z0),c=get(x1,z1),d=get(x0,z1);
   addTriangle(a,c,b,start,z1*n+x1,z0*n+x1);addTriangle(a,d,c,start,z1*n+x0,z1*n+x1);
   low=high=a[1];
  }else for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){
   const i=z*n+x,a=get(x,z),b=get(x+1,z),c=get(x+1,z+1),d=get(x,z+1);
   addTriangle(a,c,b,i,i+n+1,i+1);addTriangle(a,d,c,i,i+n,i+n+1);
   low=Math.min(low,a[1],b[1],c[1],d[1]);high=Math.max(high,a[1],b[1],c[1],d[1]);
  }
  if(stride<n-1){
   const a=get(x0,z0),b=get(x1,z1);
   tiles.push({first,count:points.length/6-first,x:(a[0]+b[0])/2,y:(low+high)/2,z:(a[2]+b[2])/2,
    radius:Math.hypot(b[0]-a[0],high-low,b[2]-a[2])/2+.01});
  }
 }
 const mesh={vertices:new Float32Array(points),colors:new Float32Array(colors)};
 return tiled?{...mesh,tiles}:mesh;
}

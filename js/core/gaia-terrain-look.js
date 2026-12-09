// Shared noise and the stylised "nature" colouring of Gaia terrains.
// No imports: used by the sculpt mesh, the relief generator and the scatter.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export function seededRandom(seed){
 let a=(Number(seed)>>>0)||1;
 return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
}
// Seeded 2D gradient noise, roughly in -1..1.
export function createNoise2d(seed=1){
 const rand=seededRandom(seed),p=Array.from({length:256},(_,i)=>i);
 for(let i=255;i>0;i--){const j=Math.floor(rand()*(i+1));[p[i],p[j]]=[p[j],p[i]]}
 const perm=new Uint8Array(512);for(let i=0;i<512;i++)perm[i]=p[i&255];
 const grad=(h,x,y)=>{switch(h&7){case 0:return x+y;case 1:return -x+y;case 2:return x-y;case 3:return -x-y;case 4:return x;case 5:return -x;case 6:return y;default:return -y}};
 const fade=t=>t*t*t*(t*(t*6-15)+10);
 return (x,y)=>{
  const X=Math.floor(x),Y=Math.floor(y),xf=x-X,yf=y-Y,xi=X&255,yi=Y&255,u=fade(xf),v=fade(yf);
  const aa=perm[perm[xi]+yi],ab=perm[perm[xi]+yi+1],ba=perm[perm[xi+1]+yi],bb=perm[perm[xi+1]+yi+1];
  return lerp(lerp(grad(aa,xf,yf),grad(ba,xf-1,yf),u),lerp(grad(ab,xf,yf-1),grad(bb,xf-1,yf-1),u),v)*.7;
 };
}
// Stylised look of a Gaia terrain: smooth shading, colour variation and rock strata.
// Absent on older terrains, which keep their flat per-layer colours.
export const TERRAIN_NATURE_SCHEMA='warlike.terrain.nature.v1';
export function terrainNatureLook(raw){
 if(!raw||typeof raw!=='object'||raw.enabled===false)return null;
 return {schema:TERRAIN_NATURE_SCHEMA,enabled:true,smooth:raw.smooth!==false,
  blendRadius:clamp(Math.round(finite(raw.blendRadius,0)),0,4),
  variation:clamp(finite(raw.variation,.6),0,1),strata:clamp(finite(raw.strata,.7),0,1),
  strataHeight:clamp(finite(raw.strataHeight,5),.3,40),seed:Math.round(clamp(finite(raw.seed,1),1,999999))};
}
const palette={
 grassA:[.30,.56,.17],grassB:[.50,.72,.22],dryGrass:[.62,.66,.30],soil:[.48,.36,.24],sand:[.85,.77,.54],snow:[.93,.95,.98],
 strata:[[.92,.75,.50],[.76,.56,.36],[.62,.46,.32],[.86,.68,.44]]
};
export function natureVertexColor(layer,height,normalY,x,z,look,noise,minBand=0){
 const v=look.variation,bandHeight=Math.max(look.strataHeight,minBand),n1=noise(x*.18,z*.18),n2=noise(x*.9+17,z*.9);
 let c;
 if(layer==='rock'){
  if(look.strata>0){
   const band=height/bandHeight+n1*.6,k=Math.floor(band),f=band-k,a=palette.strata[((k%4)+4)%4],b=palette.strata[(((k+1)%4)+4)%4];
   const mix=smooth(.7,1,f);c=a.map((value,i)=>lerp(value,b[i],mix)).map(value=>lerp(.55,value,.35+.65*look.strata));
  }else c=[.53,.55,.59];
  c=c.map(value=>value*(1+n2*.12*v));
 }else if(layer==='grass'){
  c=palette.grassA.map((value,i)=>lerp(value,palette.grassB[i],clamp(.5+n1*v*1.2,0,1)));
  c=c.map((value,i)=>lerp(value,palette.dryGrass[i],clamp((1-normalY)*1.6*v,0,.6)));
  c=c.map(value=>value*(1+n2*.08*v));
 }else if(layer==='soil')c=palette.soil.map(value=>value*(1+n1*.15*v));
 else if(layer==='sand')c=palette.sand.map(value=>value*(1+n2*.06*v));
 else if(layer==='snow')c=palette.snow.map((value,i)=>value-(1-normalY)*(i===2?.02:.12));
 else c=palette.grassA;
 return [clamp(c[0],0,1),clamp(c[1],0,1),clamp(c[2],0,1),1];
}

// TERR.03: five normalized, deterministic weights from the existing categorical paint grid.
// Channels: R grass, G soil, B rock, A sand; snow is 1 minus their sum.
// No new persistent grid: derive on demand so sculpt, auto paint, undo and imports stay authoritative.
export const TERRAIN_BLEND_LAYERS=Object.freeze(['grass','soil','rock','sand','snow']);
export function terrainBlendWeights(paint,n,x,z,radius=0){
 if(!Number.isInteger(n)||n<2||n>257||!Number.isInteger(x)||!Number.isInteger(z)||x<0||z<0||x>=n||z>=n)throw Error('Invalid terrain blend sample');
 const r=clamp(Math.round(finite(radius,0)),0,4),w=[0,0,0,0,0];let total=0;
 for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
  const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=n||zz>=n)continue;
  const k=(r+1-Math.abs(dx))*(r+1-Math.abs(dz)),i=TERRAIN_BLEND_LAYERS.indexOf(paint?.[zz*n+xx]);
  w[i<0?0:i]+=k;total+=k;
 }
 return w.map(v=>v/total);
}
export function terrainSplatMap(paint,n,radius=0){
 if(!Number.isInteger(n)||n<2||n>257)throw Error('Invalid terrain splat resolution');
 const data=new Float32Array(n*n*4);
 for(let z=0;z<n;z++)for(let x=0;x<n;x++)data.set(terrainBlendWeights(paint,n,x,z,radius).slice(0,4),(z*n+x)*4);
 return {width:n,height:n,channels:['grass','soil','rock','sand'],implicit:'snow',data};
}
export function blendedNatureVertexColor(weights,height,normalY,x,z,look,noise,minBand=0){
 const color=[0,0,0,1];
 for(let i=0;i<5;i++){if(!(weights[i]>0))continue;const c=natureVertexColor(TERRAIN_BLEND_LAYERS[i],height,normalY,x,z,look,noise,minBand);for(let j=0;j<3;j++)color[j]+=c[j]*weights[i]}
 return color;
}

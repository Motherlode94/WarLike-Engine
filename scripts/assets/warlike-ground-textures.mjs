// TERR.02 — deterministic, periodic ground albedo source; no scene objects or baked lighting.
export const BIOME_COLORS=Object.freeze({
 temperate:[91,119,57],savanna:[156,140,75],tropical:[57,93,43],desert:[194,156,98],
 canyon:[157,94,58],alpine:[103,116,100],tundra:[139,151,145],wetland:[73,79,51],
 coast:[182,165,126],volcanic:[65,60,58],wasteland:[128,104,77],farmland:[109,87,53]
});
export const GROUND_SURFACES=Object.freeze({
 ground:{mix:0,base:[0,0,0],contrast:24,frequency:8},
 soil:{mix:.55,base:[111,83,56],contrast:34,frequency:16},
 dry:{mix:.48,base:[170,139,92],contrast:28,frequency:16},
 gravel:{mix:.65,base:[129,124,111],contrast:57,frequency:64},
 rock:{mix:.68,base:[112,106,99],contrast:42,frequency:8},
 sand:{mix:.75,base:[194,170,119],contrast:22,frequency:32},
 mud:{mix:.70,base:[77,66,48],contrast:26,frequency:16},
 path:{mix:.62,base:[135,112,81],contrast:30,frequency:32}
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=(v,n)=>((v%n)+n)%n;
const fade=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
function hash(x,y,seed){
 let h=(Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1274126177))|0;
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
}
function noise(u,v,n,seed){
 const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=fade(x-i),b=fade(y-j);
 const at=(p,q)=>hash(wrap(p,n),wrap(q,n),seed);
 return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b);
}
export function groundTextureSampler(biome,surface,seed=1){
 if(!Object.hasOwn(BIOME_COLORS,biome)||!Object.hasOwn(GROUND_SURFACES,surface))throw Error('Unknown ground texture profile');
 if(!Number.isSafeInteger(seed))throw Error('Invalid ground seed');
 const b=BIOME_COLORS[biome],s=GROUND_SURFACES[surface],color=b.map((v,i)=>lerp(v,s.base[i],s.mix));
 const f=s.frequency;
 return (u,v)=>{
  u=wrap(u,1);v=wrap(v,1);
  const a=noise(u,v,4,seed),d=noise(u,v,f,seed+31),g=noise(u,v,f*4,seed+71);
  const grain=noise(u,v,256,seed+101);
  const variation=((a-.5)*.65+(d-.5)*.85+(g-.5)*.45+(grain-.5)*.22)*s.contrast;
  const chip=surface==='gravel'?Math.max(0,g-.6)*52:0;
  return color.map(c=>Math.round(clamp(c+variation+chip,0,255)));
 };
}
export function groundTexturePixels(biome,surface,size=512,seed=1){
 if(![512,1024,2048,32,64].includes(size))throw Error('Unsupported texture resolution');
 const sample=groundTextureSampler(biome,surface,seed),data=new Uint8Array(size*size*3);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)data.set(sample((x+.5)/size,(y+.5)/size),(y*size+x)*3);
 return data;
}

// TERR.04: synthetic dielectric surface parameters, not measured physical materials.
// Height is a periodic scalar field; normal derivatives use the same field.
export const GROUND_PBR=Object.freeze({
 ground:[.025,.88],soil:[.035,.85],dry:[.025,.93],gravel:[.06,.86],
 rock:[.08,.75],sand:[.012,.94],mud:[.025,.42],path:[.018,.82]
});
export function groundPbrSampler(biome,surface,seed=1){
 const albedo=groundTextureSampler(biome,surface,seed);
 const [amplitude,roughness]=GROUND_PBR[surface],f=GROUND_SURFACES[surface].frequency;
 const height=(u,v)=>{u=wrap(u,1);v=wrap(v,1);return clamp(.5+(noise(u,v,f,seed+31)-.5)*.65+(noise(u,v,f*4,seed+71)-.5)*.25+(noise(u,v,4,seed)-.5)*.1,0,1)};
 const e=1/2048,byte=v=>Math.round(clamp(v,0,1)*255);
 return (u,v)=>{
  const h=height(u,v),dx=(height(u+e,v)-height(u-e,v))/(2*e),dy=(height(u,v+e)-height(u,v-e))/(2*e);
  // PNG row direction is down; tangent-space Y is up (OpenGL convention).
  const x=-dx*amplitude,y=dy*amplitude,len=Math.hypot(x,y,1);
  const rough=clamp(roughness+(h-.5)*.18,.15,1);
  // Local cavity proxy, not baked or ray-traced ambient occlusion.
  const d=1/(f*4),mean=(height(u+d,v)+height(u-d,v)+height(u,v+d)+height(u,v-d))*.25;
  const ao=clamp(1-Math.max(0,mean-h)*.8,.65,1);
  return {albedo:albedo(u,v),normal:[byte(x/len*.5+.5),byte(y/len*.5+.5),byte(1/len*.5+.5)],
   height:[byte(h),byte(h),byte(h)],orm:[byte(ao),byte(rough),0]};
 };
}
export function groundPbrPixels(biome,surface,size=512,seed=1){
 if(![32,64,512,1024,2048].includes(size))throw Error('Unsupported texture resolution');
 const sample=groundPbrSampler(biome,surface,seed),maps=Object.fromEntries(['albedo','normal','height','orm'].map(k=>[k,new Uint8Array(size*size*3)]));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const p=sample((x+.5)/size,(y+.5)/size),i=(y*size+x)*3;
  for(const k of Object.keys(maps))maps[k].set(p[k],i);
 }
 return maps;
}

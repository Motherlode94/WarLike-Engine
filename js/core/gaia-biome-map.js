// Gaia biome map (GAIA.BIOME.01-04, 06): several biomes on one terrain, painted by hand, that fade into each other.
// The terrain keeps a small grid (at most 128 × 128): the biome of each cell, and a local draw number. The ground
// colours and the spawners read it through weights, so a border is a zone where both biomes mix, not a line.
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {createNoise2d} from './gaia-terrain-look.js';
import {terrainSlopeAt} from './gaia-terrain-generator.js';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,fallback,a,b)=>clamp(Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):fallback,a,b);
export const BIOME_MAP_SCHEMA='warlike.gaia.biomes.v1';
export const BIOME_LIMIT=12;
const CODES='.ABCDEFGHIJKL',LAYERS=['grass','soil','rock','sand','snow'];
export const biomeGridFor=size=>Math.round(clamp(Math.ceil(Number(size)/2.5),16,128));
export const defaultBiomeGround=()=>({base:'grass',rockSlope:38,soilSlope:27,snowHeight:9000,sandHeight:-1000,patch:'soil',patches:0});
/** Colours of the ground of each ready-made biome (gaia-spawner.js). */
export const biomeGrounds=Object.freeze({
 temperate:{color:'#4f9440'},pine:{color:'#2f6e40',rockSlope:34,patch:'soil',patches:.25},autumn:{color:'#c9853d',patch:'soil',patches:.35},tropical:{color:'#3fbf6d',rockSlope:44,patch:'soil',patches:.15},
 desert:{color:'#e0c172',base:'sand',soilSlope:32,rockSlope:44,patch:'soil',patches:.15},meadow:{color:'#9ad152'},mountain:{color:'#c3ced8',base:'snow',rockSlope:32,soilSlope:26,patch:'rock',patches:.25}
});
const ground=raw=>{const d=defaultBiomeGround(),g=raw&&typeof raw==='object'?raw:{},rockSlope=num(g.rockSlope,d.rockSlope,5,90);return {base:LAYERS.includes(g.base)?g.base:d.base,rockSlope,soilSlope:Math.min(rockSlope,num(g.soilSlope,d.soilSlope,1,90)),snowHeight:num(g.snowHeight,d.snowHeight,-1000,9000),sandHeight:num(g.sandHeight,d.sandHeight,-1000,9000),patch:LAYERS.includes(g.patch)?g.patch:d.patch,patches:num(g.patches,0,0,1)}};
export function validBiomeMap(m){
 return !!m&&typeof m==='object'&&m.schema===BIOME_MAP_SCHEMA&&Number.isInteger(m.grid)&&m.grid>=2&&m.grid<=256&&typeof m.cells==='string'&&m.cells.length===m.grid*m.grid&&/^[.A-L]*$/.test(m.cells)&&typeof m.draws==='string'&&m.draws.length===m.cells.length&&/^[0-9]*$/.test(m.draws)&&Array.isArray(m.biomes)&&m.biomes.length<=BIOME_LIMIT&&m.biomes.every(b=>b&&typeof b.id==='string'&&/^[A-L]$/.test(b.code));
}
/** The map of a terrain, created empty when it has none. Unreadable data is kept and refused. */
export function ensureBiomeMap(entity){
 if(!validTerrainHeightfield(entity?.terrainHeightfield))throw Error('Terrain Gaia nécessaire');
 if(validBiomeMap(entity.gaiaBiomes3d))return entity.gaiaBiomes3d;
 if(entity.gaiaBiomes3d!=null)throw Error('Carte des biomes illisible : conservée sans modification');
 const grid=biomeGridFor(entity.terrainHeightfield.size);
 return entity.gaiaBiomes3d={schema:BIOME_MAP_SCHEMA,grid,transition:12,revision:0,cells:'.'.repeat(grid*grid),draws:'0'.repeat(grid*grid),biomes:[]};
}
const bump=entity=>{entity.gaiaBiomes3d.revision=(Number(entity.gaiaBiomes3d.revision)||0)+1};
export const biomeOf=(entity,id)=>validBiomeMap(entity?.gaiaBiomes3d)?entity.gaiaBiomes3d.biomes.find(b=>b.id===id)||null:null;
/** Adds a biome to the terrain's list and returns it. @param {any} entity @param {{name:string,preset?:string,color?:string,ground?:any}} biome */
export function addBiome(entity,{name,preset='',color='',ground:rules=null}){
 const map=ensureBiomeMap(entity);if(map.biomes.length>=BIOME_LIMIT)throw Error(BIOME_LIMIT+' biomes au plus par terrain');
 const code=[...CODES.slice(1)].find(c=>!map.biomes.some(b=>b.code===c)),ready=biomeGrounds[preset]||{};let n=1;while(map.biomes.some(b=>b.id==='biome-'+n))n++;
 const biome={id:'biome-'+n,code,name:String(name||'Biome').slice(0,60),preset:String(preset||''),color:/^#[0-9a-f]{6}$/i.test(color)?color:ready.color||'#8bb8e8',ground:ground(rules||ready)};
 map.biomes.push(biome);bump(entity);return biome;
}
export function updateBiome(entity,id,change){
 const biome=biomeOf(entity,id);if(!biome)throw Error('Biome absent');
 if(change.name!==undefined)biome.name=String(change.name||'Biome').slice(0,60);if(/^#[0-9a-f]{6}$/i.test(change.color))biome.color=change.color;if(change.ground)biome.ground=ground({...biome.ground,...change.ground});
 bump(entity);return biome;
}
export function removeBiome(entity,id){
 const biome=biomeOf(entity,id);if(!biome)return false;const map=entity.gaiaBiomes3d;
 map.biomes=map.biomes.filter(b=>b!==biome);map.cells=map.cells.replaceAll(biome.code,'.');bump(entity);return true;
}
export function setBiomeTransition(entity,metres){const map=ensureBiomeMap(entity);map.transition=num(metres,12,0,80);bump(entity)}
/**
 * One dab of the brush. `mode`: 'paint' (biome id), 'erase', or 'redraw' (other draw of what grows there, nothing else
 * changes). Returns the cells changed. @param {any} entity
 */
export function paintBiome(entity,{mode='paint',biome='',x,z,radius=12}){
 const map=ensureBiomeMap(entity),t=entity.terrainHeightfield,g=map.grid,cell=t.size/g,target=mode==='paint'?biomeOf(entity,biome):null;
 if(mode==='paint'&&!target)throw Error('Choisis un biome à peindre');if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Position invalide');
 radius=num(radius,12,cell*.6,500);const cells=map.cells.split(''),draws=map.draws.split('');let changed=0;
 for(let iz=0;iz<g;iz++)for(let ix=0;ix<g;ix++){
  if(Math.hypot(t.offsetX-t.size/2+(ix+.5)*cell-x,t.offsetZ-t.size/2+(iz+.5)*cell-z)>radius)continue;const i=iz*g+ix;
  if(mode==='redraw'){draws[i]=String((Number(draws[i])+1)%10);changed++}
  else{const value=target?target.code:'.';if(cells[i]!==value){cells[i]=value;changed++}}
 }
 if(changed){map.cells=cells.join('');map.draws=draws.join('');bump(entity)}
 return changed;
}
export function fillBiome(entity,id){const map=ensureBiomeMap(entity),b=biomeOf(entity,id);if(!b)throw Error('Biome absent');map.cells=b.code.repeat(map.cells.length);bump(entity)}

/**
 * Reads the map: `weights(x, z)` gives the share of each biome there (they add up to 1 with the unpainted ground, ''),
 * averaged over the transition; `draw(x, z)` the local draw number. @param {any} entity
 */
export function biomeSampler(entity){
 const map=entity?.gaiaBiomes3d,t=entity?.terrainHeightfield;if(!validBiomeMap(map)||!validTerrainHeightfield(t))return null;
 const g=map.grid,cell=t.size/g,x0=t.offsetX-t.size/2,z0=t.offsetZ-t.size/2,reach=clamp(map.transition/2/cell,0,12),ids=['',...map.biomes.map(b=>b.id)],index=new Map([['.',0],...map.biomes.map((b,i)=>/** @type {[string,number]} */([b.code,i+1]))]),at=new Uint8Array(g*g);
 for(let i=0;i<at.length;i++)at[i]=index.get(map.cells[i])||0;
 const cellOf=(x,z)=>clamp(Math.floor((z-z0)/cell),0,g-1)*g+clamp(Math.floor((x-x0)/cell),0,g-1);
 // Average over the transition, computed once per cell, then read smoothly between cells.
 const planes=ids.map(()=>new Float32Array(g*g)),r=Math.ceil(reach);
 for(let z=0;z<g;z++)for(let x=0;x<g;x++){let total=0;const here=z*g+x;
  for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=g||zz>=g)continue;const w=reach>0?Math.max(0,1-Math.hypot(dx,dz)/(reach+1)):1;if(!w)continue;planes[at[zz*g+xx]][here]+=w;total+=w}
  for(const p of planes)p[here]/=total||1}
 const read=(plane,x,z)=>{const fx=clamp((x-x0)/cell-.5,0,g-1),fz=clamp((z-z0)/cell-.5,0,g-1),ix=Math.min(g-2,Math.floor(fx)),iz=Math.min(g-2,Math.floor(fz)),u=fx-ix,v=fz-iz,a=iz*g+ix;return (plane[a]*(1-u)+plane[a+1]*u)*(1-v)+(plane[a+g]*(1-u)+plane[a+g+1]*u)*v};
 return {ids,weight:(id,x,z)=>{const i=ids.indexOf(id);return i<0?0:read(planes[i],x,z)},weights:(x,z)=>planes.map(p=>read(p,x,z)),biomeAt:(x,z)=>ids[at[cellOf(x,z)]],draw:(x,z)=>map.draws.charCodeAt(cellOf(x,z))-48};
}
/**
 * Paints the ground of the terrain with the colours of its biomes, only where a biome is painted and only inside `area`
 * (metres, optional): what the author painted elsewhere stays. Returns the samples changed.
 * @param {any} entity @param {{x:number,z:number,radius:number}|null} [area]
 */
export function paintBiomeGround(entity,area=null){
 const sampler=biomeSampler(entity),t=entity?.terrainHeightfield;if(!sampler)return 0;const map=entity.gaiaBiomes3d,n=t.resolution,step=t.size/(n-1),x0=t.offsetX-t.size/2,z0=t.offsetZ-t.size/2,base=Number(entity.elevation3d)||0,noise=createNoise2d(Number(entity.terrainNature3d?.seed)||1);
 if(!Array.isArray(t.paint)||t.paint.length!==n*n)t.paint=Array(n*n).fill('grass');
 const reach=area?area.radius+map.transition+step*2:Infinity,rules=[null,...map.biomes.map(b=>ground(b.ground))];let changed=0;
 for(let iz=0;iz<n;iz++)for(let ix=0;ix<n;ix++){
  const x=x0+ix*step,z=z0+iz*step;if(area&&Math.hypot(x-area.x,z-area.z)>reach)continue;
  // The strongest biome wins; the noise makes the border interlock instead of drawing a circle.
  const w=sampler.weights(x,z);let best=0,score=-1;for(let i=0;i<w.length;i++){if(!(w[i]>.001))continue;const s=w[i]+noise(x*.11+i*37,z*.11-i*19)*.3*(1-w[i]);if(s>score){score=s;best=i}}
  if(!best)continue;const g=rules[best],slope=terrainSlopeAt(t,ix,iz),wobble=noise(x*.07,z*.07),height=t.heights[iz*n+ix]*t.height+base;
  const layer=slope>=g.rockSlope+wobble*4?'rock':height>=g.snowHeight+wobble*2&&slope<58?'snow':height<=g.sandHeight+wobble*.4?'sand':slope>=g.soilSlope+wobble*5?'soil':g.patches>0&&.5+noise(x*.045+90,z*.045)*.75<g.patches?g.patch:g.base,i=iz*n+ix;
  if(t.paint[i]!==layer){t.paint[i]=layer;changed++}
 }
 if(changed)entity.terrainRevision3d=(Number(entity.terrainRevision3d)||0)+1;
 return changed;
}

// Gaia planting by chunks (GAIA.BIOME.06 / GAIA.BIOME.10). The world is cut in squares of 32 m. A chunk is computed when
// something needs it — the camera, a moving body, a path — and again only when what it depends on changed: each chunk
// keeps the box of ground it read, and a change of relief, paint, biome, road or object marks the ground it touched.
// The result does not depend on the order: chunk by chunk or all at once, the same trees stand at the same places.
import {validTerrainHeightfield,heightfieldAt3d} from './gaia-terrain-physics.js';
import {createNoise2d} from './gaia-terrain-look.js';
import {biomeSampler,validBiomeMap} from './gaia-biome-map.js';
import {exclusionGrid,scatterObstacleSignature,scatterInstances,scatterColliders,validTerrainScatter} from './gaia-scatter.js';
import {gaiaSpawnerSettings,gaiaSpawners,spawnerCenter,SPAWNER_CHUNK as SIZE,SPAWNER_STRIDE as STRIDE} from './gaia-spawner.js';

const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const CHUNK_LIMIT=6000,DIRTY_CELL=8;
export const emptyRejections=()=>({biome:0,terrain:0,slope:0,height:0,layer:0,cluster:0,occupied:0,spacing:0});
// Numbers drawn at a place: eight independent values from the seed and the cell, whatever is computed around it.
const hash=(seed,ix,iz)=>{let h=Math.imul(ix,73856093)^Math.imul(iz,19349663)^Math.imul(seed,83492791);h=Math.imul(h^h>>>15,0x85ebca6b);return (h^h>>>13)>>>0};
let state=0;const next=()=>{state=state+0x6D2B79F5>>>0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
const cellKey=(ix,iz)=>(ix+0x100000)*0x200000+(iz+0x100000);
export const chunkKey=(cx,cz)=>cx+':'+cz;

/** The ground of one terrain as the plants read it, and what changed since the last look. */
function createGround(){
 let known=/** @type {any} */(null);const masks=new Map();
 const ground={id:0,terrain:/** @type {any} */(null),t:/** @type {any} */(null),elevation:0,sampler:/** @type {any} */(null),x0:0,z0:0,x1:0,z1:0,reach:1,
  mask:(/** @type {any} */margins)=>{const key=margins.road+':'+margins.water+':'+margins.object;let m=masks.get(key);if(!m)masks.set(key,m={margins,...exclusionGrid(ground.t,ground.entities,margins)});return m},entities:/** @type {any[]} */([]),
  /** Returns null when nothing changed, 'all', or the dirty cells (DIRTY_CELL metres) of this terrain. */
  low:0,high:0,
  look(/** @type {any} */terrain,/** @type {any[]} */entities,/** @type {string|null} */obstacles,/** @type {boolean} */water){
   const t=terrain.terrainHeightfield,map=validBiomeMap(terrain.gaiaBiomes3d)?terrain.gaiaBiomes3d:null,elevation=Number(terrain.elevation3d)||0,range=()=>{let a=Infinity,b=-Infinity;for(const v of t.heights){if(v<a)a=v;if(v>b)b=v}ground.low=a*t.height+elevation;ground.high=b*t.height+elevation};
   const shape=[terrain.id,t.resolution,t.size,t.height,t.offsetX,t.offsetZ,elevation,map?map.grid+':'+map.transition+':'+map.biomes.map(b=>b.id+b.code).join():''].join('|'),revision=(terrain.terrainRevision3d||0)+'';
   // A running game passes no obstacles: what moves about must not uproot anything.
   if(obstacles!==null||!known)ground.entities=entities;
   if(!known||known.shape!==shape){range();
    Object.assign(ground,{id:terrain.id,terrain,t,elevation,x0:t.offsetX-t.size/2,z0:t.offsetZ-t.size/2,x1:t.offsetX+t.size/2,z1:t.offsetZ+t.size/2,reach:Math.max(.25,t.size/(t.resolution-1)*.5),sampler:biomeSampler(terrain)});masks.clear();
    known={shape,revision,heights:t.heights,paint:t.paint,copy:Float64Array.from(t.heights),layers:t.paint?.slice()||null,cells:map?.cells||'',draws:map?.draws||'',obstacles:obstacles||''};return 'all';
   }
   const relief=known.revision!==revision||known.heights!==t.heights||known.paint!==t.paint,biome=known.cells!==(map?.cells||'')||known.draws!==(map?.draws||''),occupied=obstacles!==null&&known.obstacles!==obstacles;
   if(ground.terrain!==terrain){ground.terrain=terrain;ground.t=t}
   if(!relief&&!biome&&!occupied)return null;
   const side=Math.max(1,Math.ceil(t.size/DIRTY_CELL)),dirty=new Uint8Array(side*side);let count=0;
   const mark=(ax,az,bx,bz)=>{const a=clamp(Math.floor((ax-ground.x0)/DIRTY_CELL),0,side-1),b=clamp(Math.floor((bx-ground.x0)/DIRTY_CELL),0,side-1),c=clamp(Math.floor((az-ground.z0)/DIRTY_CELL),0,side-1),d=clamp(Math.floor((bz-ground.z0)/DIRTY_CELL),0,side-1);for(let z=c;z<=d;z++)for(let x=a;x<=b;x++)if(!dirty[z*side+x]){dirty[z*side+x]=1;count++}};
   let raised=false;
   if(relief){const n=t.resolution,step=t.size/(n-1),h=t.heights,p=t.paint,layers=known.layers;for(let i=0;i<h.length;i++){const up=h[i]!==known.copy[i];if(!up&&(p?.[i]??'grass')===(layers?.[i]??'grass'))continue;if(up){raised=true;known.copy[i]=h[i]}const x=ground.x0+i%n*step,z=ground.z0+Math.floor(i/n)*step;mark(x-step,z-step,x+step,z+step)}if(raised)range();known.layers=p?.slice()||null;known.revision=revision;known.heights=h;known.paint=p}
   if(biome){const g=map?map.grid:1,cell=t.size/g,r=map?map.transition/2+cell*2:0,a=known.cells,b=map?.cells||'',c=known.draws,d=map?.draws||'';for(let i=0;i<b.length;i++){const moved=a[i]!==b[i];if(!moved&&c[i]===d[i])continue;const x=ground.x0+i%g*cell,z=ground.z0+Math.floor(i/g)*cell,m=moved?r:0;mark(x-m,z-m,x+cell+m,z+cell+m)}known.cells=b;known.draws=d;ground.sampler=biomeSampler(terrain)}
   if(occupied||raised&&water&&obstacles!==null){for(const [key,old] of masks){const fresh={margins:old.margins,...exclusionGrid(t,entities,old.margins)};for(let i=0;i<fresh.mask.length;i++)if(fresh.mask[i]!==old.mask[i]){const x=fresh.x0+i%fresh.res*fresh.cell,z=fresh.z0+Math.floor(i/fresh.res)*fresh.cell;mark(x,z,x+fresh.cell,z+fresh.cell)}masks.set(key,fresh)}if(obstacles!==null)known.obstacles=obstacles}
   return count?{dirty,side,touches(/** @type {number[]} */box){const a=Math.floor((box[0]-ground.x0)/DIRTY_CELL),b=Math.floor((box[2]-ground.x0)/DIRTY_CELL),c=Math.floor((box[1]-ground.z0)/DIRTY_CELL),d=Math.floor((box[3]-ground.z0)/DIRTY_CELL);for(let z=Math.max(0,c);z<=Math.min(side-1,d);z++)for(let x=Math.max(0,a);x<=Math.min(side-1,b);x++)if(dirty[z*side+x])return true;return false}}:null;
  }
 };
 return ground;
}
/** @typedef {{cx:number,cz:number,parts:{item:number,count:number,data:Float32Array}[],count:number,limited:boolean,rejected:any,center:number[],radius:number,height:number[],box:number[],serial:number,used?:number}} PlantChunk */

export function createGaiaPlanting(){
 /** @type {Map<number,ReturnType<typeof createGround>>} */const grounds=new Map();
 /** @type {Map<number,any>} */const plans=new Map();
 let serial=0;const stats={computed:0,invalidated:0};
 function makePlan(o,s,signature){
  const r=s.rules,[cx,cz]=spawnerCenter(o),half=s.shape==='circle'?[s.radius,s.radius]:s.shape==='rect'?[s.width/2,s.depth/2]:[Infinity,Infinity],step=Math.max(.35,Math.sqrt(100/Math.max(1e-6,r.density))),weights=s.items.map(i=>i.weight);
  return {id:o.id,signature,settings:s,items:s.items,rules:r,center:[cx,cz],half,step,weights,sum:weights.reduce((a,b)=>a+b,0),noise:createNoise2d(s.seed),margins:{road:r.roadMargin,water:r.waterMargin,object:r.objectMargin},terrains:/** @type {any[]} */([]),chunks:/** @type {Map<string,PlantChunk>} */(new Map()),revision:0,draw:Math.max(...s.items.map(i=>i.draw)),
   /** The box of ground it can plant, terrain by terrain. */
   bounds(){return this.terrains.map(g=>[Math.max(g.x0,cx-half[0]),Math.max(g.z0,cz-half[1]),Math.min(g.x1,cx+half[0]),Math.min(g.z1,cz+half[1])]).filter(b=>b[0]<b[2]&&b[1]<b[3])},
   chunkKeys(){const seen=new Set(),out=/** @type {number[][]} */([]);for(const b of this.bounds())for(let z=Math.floor(b[1]/SIZE);z<=Math.floor((b[3]-1e-6)/SIZE);z++)for(let x=Math.floor(b[0]/SIZE);x<=Math.floor((b[2]-1e-6)/SIZE);x++){const k=chunkKey(x,z);if(!seen.has(k)){seen.add(k);out.push([x,z])}}return out},
   relief(){return [Math.min(...this.terrains.map(g=>g.low)),Math.max(...this.terrains.map(g=>g.high))]},
   covers(ax,az){const x=ax*SIZE,z=az*SIZE;return this.bounds().some(b=>x<b[2]&&x+SIZE>b[0]&&z<b[3]&&z+SIZE>b[1])}};
 }
 /**
  * Brings the plans up to date with the scene. Only the chunks whose ground changed are dropped.
  * @param {any[]} entities @param {any[]} [spawners] @param {{playing?:boolean}} [options] @returns {{dropped:number,all:number}}
  */
 function sync(entities,spawners=gaiaSpawners(entities),{playing=false}={}){
  const live=new Set(),tiles=(entities||[]).filter(o=>o&&o.enabled!==false&&validTerrainHeightfield(o.terrainHeightfield)),changes=new Map();let dropped=0,all=0;
  if(spawners.length){const obstacles=playing?null:scatterObstacleSignature(entities),water=entities.some(o=>o?.gaiaRiver3d||o?.gaiaLake3d);
   for(const o of tiles){let g=grounds.get(o.id);if(!g)grounds.set(o.id,g=createGround());const change=g.look(o,entities,obstacles,water);if(change)changes.set(o.id,change)}}
  for(const id of [...grounds.keys()])if(!tiles.some(t=>t.id===id)){grounds.delete(id);changes.set(id,'all')}
  const order=tiles.map(t=>t.id).join();
  for(const o of spawners){
   const s=gaiaSpawnerSettings(o?.gaiaSpawner3d);if(!s||!s.enabled||!s.items.length||!(s.rules.density>0)||!(s.items.reduce((n,i)=>n+i.weight,0)>0))continue;live.add(o.id);
   const signature=JSON.stringify(s)+'|'+spawnerCenter(o).map(v=>v.toFixed(3)).join()+'|'+order;let plan=plans.get(o.id);
   if(!plan||plan.signature!==signature){all+=plan?.chunks.size||0;plan=makePlan(o,s,signature);plan.revision=++serial;plan.terrains=tiles.map(t=>grounds.get(t.id));plans.set(o.id,plan);continue}
   if(!changes.size)continue;
   for(const [key,chunk] of plan.chunks){let gone=false;for(const change of changes.values())if(change==='all'||change.touches(chunk.box)){gone=true;break}if(gone){plan.chunks.delete(key);dropped++}}
  }
  for(const id of [...plans.keys()])if(!live.has(id))plans.delete(id);
  stats.invalidated+=dropped+all;return {dropped,all};
 }
 let seen=/** @type {any} */(null);
 /** sync, when something it depends on may have changed. In a running game only the relief can: a crater, a dig. @param {any[]} entities @param {any[]} spawners */
 function follow(entities,spawners,{playing=false}={}){
  if(playing&&seen?.playing&&seen.entities===entities&&seen.spawners===spawners.length){let same=true;for(const g of grounds.values())if((g.terrain.terrainRevision3d||0)!==seen.revisions.get(g.id)){same=false;break}if(same)return}
  sync(entities,spawners,{playing:playing&&!!seen});seen={playing,entities,spawners:spawners.length,revisions:new Map([...grounds].map(([id,g])=>[id,g.terrain.terrainRevision3d||0]))};
 }
 /** One chunk of a plan, computed if it is not there. @returns {PlantChunk} */
 function chunk(plan,cx,cz){
  const key=chunkKey(cx,cz),kept=plan.chunks.get(key);if(kept)return kept;
  const {settings:s,rules:r,step,half,center:[mx,mz],noise,weights,items}=plan,rejected=emptyRejections(),spacing=r.spacing,ax=cx*SIZE,az=cz*SIZE,box=[ax,az,ax+SIZE,az+SIZE],memo=new Map();
  // What may stand at one cell, before looking at its neighbours. Null: the rules refuse it.
  const candidate=(ix,iz)=>{
   const id=cellKey(ix,iz),known=memo.get(id);if(known!==undefined)return known;
   const px=(ix+.5)*step,pz=(iz+.5)*step;let g=null;for(const k of plan.terrains)if(px>=k.x0-step&&px<k.x1+step&&pz>=k.z0-step&&pz<k.z1+step){g=k;if(px>=k.x0&&px<k.x1&&pz>=k.z0&&pz<k.z1)break}
   const refuse=why=>{if(why)rejected[why]++;memo.set(id,null);return null};if(!g)return refuse('');
   state=hash(s.seed+(g.sampler?g.sampler.draw(px,pz)*7717:0),ix,iz);const x=(ix+next())*step,z=(iz+next())*step,priority=next(),pick=next(),size=next(),turn=next(),tint=next(),chance=next(),share=next();
   if(x-g.reach<box[0])box[0]=x-g.reach;if(z-g.reach<box[1])box[1]=z-g.reach;if(x+g.reach>box[2])box[2]=x+g.reach;if(z+g.reach>box[3])box[3]=z+g.reach;
   if(x<g.x0||x>=g.x1||z<g.z0||z>=g.z1||Math.abs(x-mx)>half[0]||Math.abs(z-mz)>half[1])return refuse('');
   if(s.shape!=='terrain'){const inside=s.shape==='circle'?s.radius-Math.hypot(x-mx,z-mz):Math.min(half[0]-Math.abs(x-mx),half[1]-Math.abs(z-mz));if(inside<0||r.edge>0&&inside<r.edge&&chance>inside/r.edge)return refuse('')}
   if(s.biome&&!g.sampler)return refuse('biome');if(g.sampler&&!(s.everywhere&&!s.biome)&&share>=g.sampler.weight(s.biome||'',x,z))return refuse('biome');
   if(r.coverage<1&&.5+noise(x/r.clusterSize,z/r.clusterSize)*.75>r.coverage)return refuse('cluster');
   const t=g.t,y=heightfieldAt3d(t,x,z);if(y===null)return refuse('terrain');if(y+g.elevation<r.heightMin||y+g.elevation>r.heightMax)return refuse('height');
   const n=t.resolution,layer=t.paint?.[clamp(Math.round((z-g.z0)/t.size*(n-1)),0,n-1)*n+clamp(Math.round((x-g.x0)/t.size*(n-1)),0,n-1)]||'grass';if(!r.layers.includes(layer))return refuse('layer');
   const reach=g.reach,rise=(ex,ez)=>{const a=heightfieldAt3d(t,x+ex,z+ez);if(a!==null)return (a-y)/reach;const b=heightfieldAt3d(t,x-ex,z-ez);return b===null?0:(y-b)/reach},dx=rise(reach,0),dz=rise(0,reach),slope=Math.atan(Math.hypot(dx,dz))*180/Math.PI;
   if(slope<r.slopeMin||slope>r.slopeMax)return refuse('slope');
   const m=g.mask(plan.margins),qx=Math.floor((x-m.x0)/m.cell),qz=Math.floor((z-m.z0)/m.cell);if(qx>=0&&qz>=0&&qx<m.res&&qz<m.res&&m.mask[qz*m.res+qx])return refuse('occupied');
   const c={ix,iz,x,y:y+g.elevation,z,priority,pick,size,turn,tint,dx,dz,slope,ground:plan.terrains.indexOf(g),kept:/** @type {boolean|undefined} */(undefined)};memo.set(id,c);return c;
  };
  // Closer than the spacing, the higher priority stands — unless it had to give way itself. Read wherever it leads: the
  // answer is the same from every chunk.
  const around=spacing>0?Math.ceil(spacing/step)+1:0;
  const stands=c=>{
   if(c.kept!==undefined)return c.kept;c.kept=true;
   for(let iz=c.iz-around;iz<=c.iz+around;iz++)for(let ix=c.ix-around;ix<=c.ix+around;ix++){if(ix===c.ix&&iz===c.iz)continue;const o=candidate(ix,iz);
    if(!o||(o.priority-c.priority||o.ix-c.ix||o.iz-c.iz)<=0||(o.x-c.x)**2+(o.z-c.z)**2>=spacing*spacing)continue;if(stands(o))return c.kept=false}
   return true;
  };
  const chosen=/** @type {any[][]} */(items.map(()=>[]));let count=0,limited=false,low=Infinity,high=-Infinity,tall=0;
  for(let iz=Math.floor(az/step)-1;iz<=Math.floor((az+SIZE)/step);iz++)for(let ix=Math.floor(ax/step)-1;ix<=Math.floor((ax+SIZE)/step);ix++){
   const c=candidate(ix,iz);if(!c||c.x<ax||c.x>=ax+SIZE||c.z<az||c.z>=az+SIZE)continue;
   if(spacing>0&&!stands(c)){rejected.spacing++;continue}if(count>=CHUNK_LIMIT){limited=true;break}
   let k=0,left=c.pick*plan.sum;while(k<weights.length-1&&left>=weights[k])left-=weights[k++];chosen[k].push(c);count++;
  }
  const parts=[];
  for(let k=0;k<chosen.length;k++){const list=chosen[k],item=items[k];if(!list.length)continue;
   // In order of priority: drawing the first ones only thins a distant meadow evenly.
   list.sort((a,b)=>b.priority-a.priority);const data=new Float32Array(list.length*STRIDE);
   list.forEach((c,i)=>{const height=item.height*(1+(c.size*2-1)*item.variation),a=c.turn*Math.PI,at=i*STRIDE;let q0=0,q1=Math.sin(a),q2=0,q3=Math.cos(a);
    if(item.align>0&&c.slope>.5){const l=Math.hypot(c.dx,1,c.dz),ux=-c.dx/l,uy=1/l,uz=-c.dz/l,angle=Math.acos(clamp(uy,-1,1))*item.align,al=Math.hypot(uz,ux)||1,h=Math.sin(angle/2),a0=uz/al*h,a2=-ux/al*h,a3=Math.cos(angle/2),b1=q1,b3=q3;q0=a0*b3-a2*b1;q1=a3*b1;q2=a0*b1+a2*b3;q3=a3*b3}
    const y=c.y-item.sink*height;data[at]=c.x;data[at+1]=y;data[at+2]=c.z;data[at+3]=height;data[at+4]=q0;data[at+5]=q1;data[at+6]=q2;data[at+7]=q3;data[at+8]=.86+c.tint*.22;data[at+9]=c.ground;if(y<low)low=y;if(y+height>high)high=y+height;const wide=height*Math.max(.5,item.footprint);if(wide>tall)tall=wide});
   parts.push({item:k,count:list.length,data});
  }
  const mid=count?(low+high)/2:0,made={cx,cz,parts,count,limited,rejected,center:[ax+SIZE/2,mid,az+SIZE/2],radius:count?Math.hypot(SIZE/2,SIZE/2,(high-low)/2)+tall:0,height:count?[low,high]:[0,0],box,serial:++serial};
  plan.chunks.set(key,made);stats.computed++;return made;
 }
 /** How many plants, from at most `samples` chunks spread over the area (exact when the area has no more). */
 function estimate(plan,samples=96){
  const keys=plan.chunkKeys(),stride=Math.max(1,keys.length/samples),rejected=emptyRejections();let n=0,count=0,limited=false;
  for(let i=0;i<keys.length;i+=stride){const c=chunk(plan,...keys[Math.floor(i)]);n++;count+=c.count;limited||=c.limited;for(const k of Object.keys(rejected))rejected[k]+=c.rejected[k]}
  return {total:n?Math.round(count*keys.length/n):0,exact:n===keys.length,chunks:keys.length,limited,rejected};
 }
 return {sync,follow,chunk,estimate,stats,plan:(/** @type {number} */id)=>plans.get(id)||null,plans:()=>[...plans.values()],clear(){grounds.clear();plans.clear();seen=null},scene:/** @type {any} */(null),key:''};
}
/** Planting shared by the Scene view, the game, the physics and the NavMesh of the page. */
export const gaiaPlanting=createGaiaPlanting();

// ---- What blocks: trunks and rocks, as upright cylinders in metres -------------------------------------------------
/** @param {any} plan @param {PlantChunk} chunk */
const colliderCache=/** @type {WeakMap<object,any[]>} */(new WeakMap());
export function chunkColliders(plan,chunk){
 const kept=colliderCache.get(chunk);if(kept)return kept;const out=/** @type {any[]} */([]);colliderCache.set(chunk,out);for(const part of chunk.parts){const item=plan.items[part.item];if(item.collide==='none')continue;
  for(let i=0;i<part.count;i++){const o=i*STRIDE,d=part.data,height=d[o+3];out.push({terrainId:plan.terrains[d[o+9]]?.id,x:d[o],y:d[o+1],z:d[o+2],radius:Math.max(.08,item.collide==='trunk'?height*item.footprint*.18:height*item.footprint*.8),height})}}
 return out;
}
export const blockingPlans=(planting=gaiaPlanting)=>planting.plans().filter(p=>p.items.some(i=>i.collide!=='none'&&i.weight>0));
const scatterCache=new WeakMap();
/** Built-in trees and rocks of the terrains: computed again when they or the terrain change, not at every order. @param {any[]} entities */
export function scatterBlockers(entities,{refresh=false}={}){
 const list=[];for(const t of entities||[]){if(!t||t.enabled===false||!validTerrainHeightfield(t.terrainHeightfield)||!validTerrainScatter(t.terrainScatter3d))continue;
  const key=[t.terrainRevision3d||0,t.terrainScatter3d.revision||0,t.terrainScatter3d.seed,t.elevation3d||0,t.terrainHeightfield.offsetX,t.terrainHeightfield.offsetZ].join(':'),kept=scatterCache.get(t);
  if(kept&&!refresh&&kept.key===key&&kept.heights===t.terrainHeightfield.heights){list.push(...kept.list);continue}
  const fresh=scatterColliders(scatterInstances(t,entities)).slice(0,8000).map(c=>({...c,terrainId:t.id}));scatterCache.set(t,{key,heights:t.terrainHeightfield.heights,list:fresh});list.push(...fresh)}
 return list;
}
/**
 * What blocks inside a box of the ground (metres), for a path. Nothing outside is computed.
 * @param {any[]} entities @param {number[]|null} area [x0, z0, x1, z1], or null for everything @param {{refresh?:boolean,planting?:any}} [options]
 */
export function natureColliders(entities,area=null,{refresh=false,planting=gaiaPlanting}={}){
 const list=scatterBlockers(entities,{refresh}),spawners=gaiaSpawners(entities);if(!spawners.length)return area?list.filter(c=>inside(c,area)):list;
 const key=spawners.map(o=>o.id).join()+'|'+entities.map(t=>t?.terrainHeightfield?t.id+':'+(t.terrainRevision3d||0):'').join('');
 if(refresh||spawners.some(o=>!planting.plan(o.id))||planting.scene!==entities||planting.key!==key){planting.sync(entities,spawners,{playing:!refresh&&planting.scene===entities});planting.scene=entities;planting.key=key}
 for(const plan of blockingPlans(planting)){
  if(!area){for(const [x,z] of plan.chunkKeys())list.push(...chunkColliders(plan,planting.chunk(plan,x,z)));continue}
  for(let z=Math.floor(area[1]/SIZE);z<=Math.floor(area[3]/SIZE);z++)for(let x=Math.floor(area[0]/SIZE);x<=Math.floor(area[2]/SIZE);x++)if(plan.covers(x,z))list.push(...chunkColliders(plan,planting.chunk(plan,x,z)));
 }
 return area?list.filter(c=>inside(c,area)):list;
}
const inside=(c,a)=>c.x+c.radius>=a[0]&&c.x-c.radius<=a[2]&&c.z+c.radius>=a[1]&&c.z-c.radius<=a[3];

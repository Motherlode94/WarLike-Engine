// Gaia 2D: world generator for tilemaps, side view (platformer) or top view (RPG, strategy),
// and the vegetation scatter drawn over them. Deterministic from the seed. Writes the tilemap's
// base layer with the built-in tiles; the painted look is in gaia-2d-look.js.
import {createNoise2d,seededRandom} from './gaia-terrain-look.js';
import {MAX_ISO_LEVEL,isoStepAllowed2d,isoCell2d,isoEdgeHeight2d} from './iso-heights-2d.js';
const OPPOSITE_DIR={NE:'SW',SW:'NE',SE:'NW',NW:'SE'};
import {hash2d,look2d,LOOK_2D_SCHEMA,SPRITE_KINDS_2D,isWater2d,cellCenter2d,cellAtPoint2d,mapBounds2d} from './gaia-2d-look.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;

export const WORLD_2D_VIEWS=Object.freeze({side:'Vue de côté (plateforme)',top:'Vue de dessus (RPG, stratégie)',iso:'Vue isométrique'});
export const WORLD_2D_PRESETS=Object.freeze({
 side:{hills:'Collines',mountains:'Montagnes',plateaus:'Plateaux et falaises',islands:'Îles et mer'},
 top:{continent:'Continent',islands:'Île',archipelago:'Archipel',highlands:'Hautes terres et lacs'},
 iso:{continent:'Continent',islands:'Île',archipelago:'Archipel',highlands:'Hautes terres et lacs'}
});
// Ground that collides in a side-view world (top-view worlds keep the usual tile rules: rock and walls).
export const SIDE_SOLID_KINDS=Object.freeze(['grass','earth','stone','rock','sand','snow','ice','wall']);
const MAX_CELLS=1048576;
export function world2dSettings(input={}){
 const view=input.view==='top'||input.view==='iso'?input.view:'side',presets=WORLD_2D_PRESETS[view];
 const preset=Object.hasOwn(presets,input.preset)?input.preset:Object.keys(presets)[0];
 let columns=Math.round(clamp(num(input.columns,view==='side'?240:view==='iso'?64:128),16,1024)),rows=Math.round(clamp(num(input.rows,view==='side'?64:view==='iso'?64:128),12,1024));
 if(columns*rows>MAX_CELLS)rows=Math.floor(MAX_CELLS/columns);
 return {view,preset,columns,rows,seed:Math.round(clamp(num(input.seed,1),1,999999)),water:clamp(num(input.water,.35),0,1),
  caves:input.caves===true,rivers:input.rivers!==false,temperature:clamp(num(input.temperature,15),-40,60),
  // ISO.11: isometric worlds can be built in height levels (0 = flat, as before), with stairs between them.
  // (Up to 256 × 256 cells: the stair pass visits the map once per stair.)
  levels:view==='iso'&&columns*rows<=65536?Math.round(clamp(num(input.levels,0),0,MAX_ISO_LEVEL)):0};
}
const fbm=(noise,x,y,octaves=4,gain=.5)=>{let s=0,a=1,f=1,n=0;for(let i=0;i<octaves;i++){s+=noise(x*f,y*f)*a;n+=a;a*=gain;f*=2.03}return s/n};

function sideWorld(s){
 const {columns:C,rows:R}=s,noise=createNoise2d(s.seed),caveNoise=createNoise2d(s.seed+77),cells={},rand=seededRandom(s.seed*13+5);
 const sea=Math.round(R*(.48+s.water*.25)),cold=s.temperature<=0;
 const surface=[];
 for(let c=0;c<C;c++){
  const u=c/C;let h;
  if(s.preset==='mountains'){const r=1-Math.abs(fbm(noise,u*5,.5,5,.5));h=R*.62-Math.pow(r,2)*R*.42-fbm(noise,u*14,3.1,3,.5)*R*.04}
  else if(s.preset==='plateaus'){const b=fbm(noise,u*4,1.7,4,.45)*.5+.5,step=Math.max(3,Math.round(R*.08));h=Math.round((R*.62-b*R*.4)/step)*step+Math.round(fbm(noise,u*30,8,2,.5)*1.2)}
  else if(s.preset==='islands'){h=R*.66-(Math.max(0,fbm(noise,u*6,2.2,4,.5))*R*.5)}
  else h=R*.5-fbm(noise,u*6,.5,4,.5)*R*.2;
  surface.push(Math.round(clamp(h,3,R-4)));
 }
 const snowLine=Math.round(R*.3);
 for(let c=0;c<C;c++){
  const top=surface[c],nearSea=top>=sea-1&&top<=sea+2,dirt=3+Math.floor(hash2d(c,1,s.seed)*3);
  for(let r=top;r<R;r++){
   let kind;
   if(r===R-1)kind='rock';
   else if(r===top)kind=cold||top<snowLine?'snow':nearSea?'sand':'grass';
   else if(r<=top+dirt)kind=nearSea&&r<=top+2?'sand':'earth';
   else kind=fbm(caveNoise,c/14,r/9,2,.5)>.28?'rock':'stone';
   // Caves: open pockets under the ground, never right below the surface.
   if(s.caves&&r>top+5&&r<R-2&&Math.abs(fbm(caveNoise,c/22,r/9,3,.5))<.035&&fbm(caveNoise,c/40+50,r/20,2,.5)>-.1)continue;
   cells[c+','+r]=kind;
  }
  // The sea and lakes fill every open cell between the sea level and the ground.
  for(let r=sea;r<top;r++)cells[c+','+r]=cold&&r===sea?'ice':r>sea+4?'deepWater':'water';
 }
 return {cells,surface,sea,spawn:{col:surface.findIndex(t=>t<sea-1),row:null}};
}
function topWorld(s){
 const {columns:C,rows:R}=s,height=createNoise2d(s.seed),wet=createNoise2d(s.seed+101),cells={},grid=new Float32Array(C*R),rand=seededRandom(s.seed*7+3);
 const cold=s.temperature<=0,frost=s.temperature<=4;
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){
  const u=c/C,v=r/R;let h=fbm(height,u*4,v*4,5,.5)*.5+.5;
  if(s.preset==='islands'||s.preset==='archipelago'){const d=Math.hypot(u-.5,v-.5)*2;h=h*(s.preset==='archipelago'?1.15:1.3)-Math.pow(d,s.preset==='archipelago'?1.2:2)*.65+(s.preset==='archipelago'?fbm(height,u*9,v*9,3,.5)*.25:0)}
  if(s.preset==='highlands')h=h*.8+.25;
  grid[r*C+c]=h;
 }
 // Thresholds are shares of the map: `water` of it is water (half at least for islands), the
 // highest 9 % is rock and the highest 3 % snow, whatever the seed.
 const sorted=Float32Array.from(grid).sort(),q=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.floor(p*(sorted.length-1))))];
 const share=s.preset==='islands'||s.preset==='archipelago'?Math.max(s.water,.5):s.preset==='highlands'?s.water*.5:s.water;
 const deepT=q(share*.6),waterT=q(share),sandT=q(Math.min(.99,share+.05)),rockT=q(s.preset==='highlands'?.8:.91),snowT=q(s.preset==='highlands'?.94:.97);
 const kindAt=(h,m)=>h<deepT?(cold?'ice':'deepWater'):h<waterT?(cold?'ice':'water'):h<sandT?(cold?'snow':'sand'):h>=snowT?'snow':h>=rockT?(cold?'snow':'rock'):cold?'snow':m<-.18?'sand':m<-.04?'earth':'grass';
 for(let r=0;r<R;r++)for(let c=0;c<C;c++)cells[c+','+r]=kindAt(grid[r*C+c],fbm(wet,c/C*5,r/R*5,3,.5));
 // Rivers: from high ground, down the steepest slope to the water (a small lake where they get stuck).
 const rivers=[];
 if(s.rivers&&!cold){
  const count=Math.round(clamp(C*R/2500,1,8));
  for(let k=0;k<count*6&&rivers.length<count;k++){
   let c=Math.floor(rand()*C),r=Math.floor(rand()*R);if(grid[r*C+c]<q(.75)||grid[r*C+c]>q(.9))continue;
   const path=[],seen=new Set();
   for(let step=0;step<C+R;step++){
    path.push([c,r]);seen.add(c+','+r);const here=cells[c+','+r];if(isWater2d(here)&&step>0)break;
    let best=null,bh=Infinity;
    for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const nc=c+dc,nr=r+dr;if(nc<0||nr<0||nc>=C||nr>=R||seen.has(nc+','+nr))continue;const h=grid[nr*C+nc]+hash2d(nc,nr,s.seed)*.01;if(h<bh){bh=h;best=[nc,nr]}}
    if(!best)break;
    if(bh>grid[r*C+c]+.02){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const nc=c+dc,nr=r+dr;if(nc>=0&&nr>=0&&nc<C&&nr<R)cells[nc+','+nr]='water'}break}
    [c,r]=best;
   }
   if(path.length<6)continue;
   path.forEach(([pc,pr],i)=>{cells[pc+','+pr]=frost?'ice':'water';if(i>path.length*.5&&pc+1<C&&!isWater2d(cells[(pc+1)+','+pr]))cells[(pc+1)+','+pr]=frost?'ice':'water'});
   rivers.push(path.length);
  }
 }
 return {cells,rivers,grid,landFrom:sandT};
}

// ISO.11: terraces of an isometric world. The land above the shore is cut into `levels` bands of its own
// relief (water and beaches stay at level 0); then stairs are added, one at a time, until every walkable
// cell that a stair can reach is connected to the largest area (the paths' own step rule decides).
function isoTerraces2d(map,world,s){
 const {columns:C,rows:R}=s,grid=world.grid,cells=map.cells,heights={},walk=(c,r)=>{const k=cells[c+','+r];return !!k&&!isWater2d(k)&&k!=='rock'&&k!=='wall'};
 let lo=Infinity,hi=-Infinity;for(let i=0;i<C*R;i++)if(grid[i]>=world.landFrom){lo=Math.min(lo,grid[i]);hi=Math.max(hi,grid[i])}
 if(!(hi>lo))return {levels:0,stairs:0};
 for(let r=0;r<R;r++)for(let c=0;c<C;c++){const h=grid[r*C+c];if(h<world.landFrom||isWater2d(cells[c+','+r]))continue;const level=Math.min(s.levels,Math.floor((h-lo)/(hi-lo)*(s.levels+1)));if(level>0)heights[c+','+r]=level}
 const steps=[[1,0,'SE'],[-1,0,'NW'],[0,1,'SW'],[0,-1,'NE']],inside=(c,r)=>c>=0&&r>=0&&c<C&&r<R,H=(c,r)=>heights[c+','+r]||0;
 const set=(c,r,v)=>{if(v>0)heights[c+','+r]=v;else delete heights[c+','+r]};
 // Terraces small enough to be noise (under 6 cells) take the level most of their neighbours have.
 for(let pass=0;pass<3;pass++){const seen=new Set();
  for(let r0=0;r0<R;r0++)for(let c0=0;c0<C;c0++){const k0=c0+','+r0;if(seen.has(k0)||!walk(c0,r0))continue;const level=H(c0,r0),part=[[c0,r0]],queue=[[c0,r0]],around=new Map();seen.add(k0);
   while(queue.length){const [c,r]=queue.pop();for(const [dc,dr] of steps){const x=c+dc,y=r+dr;if(!inside(x,y)||!walk(x,y))continue;const k=x+','+y;if(H(x,y)!==level){around.set(H(x,y),(around.get(H(x,y))||0)+1);continue}if(seen.has(k))continue;seen.add(k);part.push([x,y]);queue.push([x,y])}}
   if(part.length<6&&around.size){const next=[...around].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];for(const [c,r] of part)set(c,r,next)}}
 }
 // Neighbours at most one level apart (a stair climbs one level): lower each cell to its lowest neighbour + 1
 // (stairs, already joining two levels, do not count).
 const smooth=()=>{for(let changed=true,guard=0;changed&&guard<16;guard++){changed=false;for(let r=0;r<R;r++)for(let c=0;c<C;c++){if(!walk(c,r))continue;let low=Infinity;for(const [dc,dr] of steps){const x=c+dc,y=r+dr;if(inside(x,y)&&walk(x,y)&&!map.stairs?.[x+','+y])low=Math.min(low,H(x,y))}if(low+1<H(c,r)){set(c,r,low+1);delete map.stairs?.[c+','+r];changed=true}}}};
 smooth();
 map.heights=heights;map.stairs={};map.revision=(Number(map.revision)||0)+1;
 const regions=()=>{const id=new Int32Array(C*R).fill(-1),sizes=[];
  for(let r0=0;r0<R;r0++)for(let c0=0;c0<C;c0++){if(id[r0*C+c0]>=0||!walk(c0,r0))continue;const n=sizes.length,queue=[[c0,r0]];id[r0*C+c0]=n;let size=0;
   while(queue.length){const [c,r]=queue.pop();size++;for(const [dc,dr] of steps){const nc=c+dc,nr=r+dr;if(!inside(nc,nr)||id[nr*C+nc]>=0||!walk(nc,nr)||!isoStepAllowed2d(map,c,r,dc,dr))continue;id[nr*C+nc]=n;queue.push([nc,nr])}}
   sizes.push(size)}
  return {id,sizes}};
 let stairs=0;const forbidden=new Set();// stairs removed because their sides cut an area off
 const addStairs=()=>{for(let pass=0;pass<512;pass++){
  const {id,sizes}=regions();if(sizes.length<2)return;const best=new Map();
  // A stair on a lower cell L of one region, rising towards a cell one level up in another region, with
  // its foot (the cell behind) at L's level: it joins the two.
  for(let r=0;r<R;r++)for(let c=0;c<C;c++){
   const a=id[r*C+c];if(a<0||map.stairs[c+','+r]||forbidden.has(c+','+r))continue;const h=isoCell2d(map,c,r).height;
   for(const [dc,dr,dir] of steps){
    const uc=c+dc,ur=r+dr,fc=c-dc,fr=r-dr;if(!inside(uc,ur)||!inside(fc,fr))continue;const b=id[ur*C+uc];
    if(b<0||b===a||isoCell2d(map,uc,ur).height!==h+1||map.stairs[uc+','+ur]||!walk(fc,fr)||isoCell2d(map,fc,fr).height!==h||map.stairs[fc+','+fr]||id[fr*C+fc]!==a)continue;
    // One stair per pair of areas and per pass (the best by a stable hash), then the areas are recounted.
    const pair=Math.min(a,b)+':'+Math.max(a,b),score=hash2d(c,r,s.seed+31),known=best.get(pair);if(!known||score<known.score)best.set(pair,{c,r,dir,score,cells:[c+','+r,uc+','+ur,fc+','+fr]});
   }
  }
  if(!best.size)return;const used=new Set();
  for(const b of best.values()){if(b.cells.some(k=>used.has(k)))continue;for(const k of b.cells)used.add(k);map.stairs[b.c+','+b.r]=b.dir}
  map.revision++;
 }};
 // Where no stair fits (a narrow pocket between rocks), the smaller area takes the level of the area it
 // touches: every place the flat world could reach stays reachable.
 // The goal: as many areas as the flat world (step rule ignored).
 const flatAreas=(()=>{const seen=new Uint8Array(C*R);let n=0;for(let r0=0;r0<R;r0++)for(let c0=0;c0<C;c0++){if(seen[r0*C+c0]||!walk(c0,r0))continue;n++;const q=[[c0,r0]];seen[r0*C+c0]=1;while(q.length){const [c,r]=q.pop();for(const [dc,dr] of steps){const x=c+dc,y=r+dr;if(inside(x,y)&&!seen[y*C+x]&&walk(x,y)){seen[y*C+x]=1;q.push([x,y])}}}}return n})();
 for(let round=0;round<48;round++){
  addStairs();
  const {id,sizes}=regions();if(sizes.length<=flatAreas)break;const main=sizes.indexOf(Math.max(...sizes));let merged=false;
  const order=sizes.map((size,i)=>[size,i]).filter(([,i])=>i!==main).sort((x,y)=>x[0]-y[0]).map(([,i])=>i),done=new Set();
  for(const region of order){
   if(done.has(region))continue;let target=null;
   for(let k=0;k<C*R;k++){if(id[k]!==region)continue;const c=k%C,r=Math.floor(k/C);
    // The level of the neighbour's edge on this side (a stair's side cannot be crossed: skip it).
    // The lowest such edge: lowering keeps neighbours within one level, so the smoothing will not undo it.
    for(const [dc,dr,dir] of steps){const x=c+dc,y=r+dr;if(!inside(x,y)||id[y*C+x]<0||id[y*C+x]===region||done.has(id[y*C+x]))continue;const edge=isoEdgeHeight2d(map,x,y,OPPOSITE_DIR[dir]);if(edge!==null&&(target===null||edge<target))target=edge}}
   // Only stair sides around: that stair goes (its cell keeps its base level) and the pocket joins it.
   if(target===null)for(let k=0;k<C*R&&target===null;k++){if(id[k]!==region)continue;const c=k%C,r=Math.floor(k/C);
    for(const [dc,dr] of steps){const x=c+dc,y=r+dr;if(inside(x,y)&&map.stairs[x+','+y]&&id[y*C+x]!==region){delete map.stairs[x+','+y];forbidden.add(x+','+y);target=H(x,y);break}}}
   if(target===null)continue;
   for(let k=0;k<C*R;k++)if(id[k]===region){const c=k%C,r=Math.floor(k/C);set(c,r,target);delete map.stairs[c+','+r]}
   done.add(region);merged=true;
  }
  if(!merged)break;
  smooth();map.revision++;
 }
 stairs=Object.keys(map.stairs).length;if(!stairs)delete map.stairs;
 return {levels:s.levels,stairs};
}

export function generateWorld2d(entity,input={}){
 const map=entity?.tilemap2d;if(!map)throw Error('Tilemap 2D requis');
 const s=world2dSettings(input),size=Math.max(8,Math.min(128,Math.round(num(map.tileSize,32))));
 const world=s.view==='side'?sideWorld(s):topWorld(s);
 map.columns=s.columns;map.rows=s.rows;map.cells=world.cells;map.activeLayer=0;
 // Heights belong to the generated world: a new world replaces them (flat when levels = 0).
 delete map.heights;delete map.stairs;
 // Isometric view: the top-view world on an isometric grid (Unity Grid Cell Layout « Isometric »).
 if(s.view==='iso')map.layout='isometric';else delete map.layout;
 const relief=s.view==='iso'&&s.levels>0?isoTerraces2d(map,world,s):null;
 map.look2d={...(look2d(map.look2d)||{}),schema:LOOK_2D_SCHEMA,enabled:true,view:s.view,seed:s.seed,parallax:map.look2d?.parallax!==false};
 if(s.view==='side')map.solidKinds=[...SIDE_SOLID_KINDS];else delete map.solidKinds;
 map.world2d={schema:'warlike.tilemap.world.v1',...s,...(world.surface?{groundRow:[...world.surface].sort((a,b)=>a-b)[Math.floor(world.surface.length/2)]}:{})};
 map.revision=(Number(map.revision)||0)+1;
 {const b=mapBounds2d(map);entity.w=b.w;entity.h=b.h}
 return {view:s.view,preset:s.preset,columns:s.columns,rows:s.rows,cells:Object.keys(world.cells).length,rivers:world.rivers?.length||0,surface:world.surface,sea:world.sea,levels:relief?.levels||0,stairs:relief?.stairs||0};
}

// ---- Vegetation -----------------------------------------------------------------------------------------
export const SCATTER_2D_SCHEMA='warlike.tilemap.scatter.v1';
export const SCATTER_KINDS_2D=Object.freeze({
 tree:{label:'Arbres',chance:{side:.16,top:.1},on:['grass']},
 pine:{label:'Sapins',chance:{side:.16,top:.1},on:['grass','snow','earth']},
 bush:{label:'Buissons',chance:{side:.18,top:.08},on:['grass','earth']},
 flowers:{label:'Fleurs',chance:{side:.2,top:.1},on:['grass']},
 grass:{label:'Herbes hautes',chance:{side:.55,top:.25},on:['grass']},
 rock:{label:'Rochers',chance:{side:.07,top:.05},on:['grass','earth','stone','rock','sand','snow']}
});
export const SCATTER_KIND_IDS_2D=Object.freeze(Object.keys(SCATTER_KINDS_2D));
export function validScatter2d(s){
 return !!s&&s.schema===SCATTER_2D_SCHEMA&&s.kinds&&typeof s.kinds==='object'&&Object.entries(s.kinds).every(([k,v])=>SCATTER_KIND_IDS_2D.includes(k)&&Number.isInteger(v)&&v>=0&&v<=9)
  &&(!s.overrides||typeof s.overrides==='object'&&Object.entries(s.overrides).every(([k,v])=>SCATTER_KIND_IDS_2D.includes(k)&&v&&typeof v==='object'&&Object.values(v).every(d=>Number.isInteger(d)&&d>=0&&d<=9)));
}
function scatterOf(map){
 if(validScatter2d(map.scatter2d))return map.scatter2d;
 if(map.scatter2d!=null)throw Error('Végétation 2D illisible : conservée sans modification');
 map.scatter2d={schema:SCATTER_2D_SCHEMA,seed:Number(map.look2d?.seed)||1,kinds:{},overrides:{}};return map.scatter2d;
}
export function fillScatter2d(map,kind,density){
 if(!SCATTER_KIND_IDS_2D.includes(kind))throw Error('Élément inconnu');
 const s=scatterOf(map),d=Math.round(clamp(num(density,5),0,9));
 if(d)s.kinds[kind]=d;else delete s.kinds[kind];
 if(s.overrides?.[kind])delete s.overrides[kind];
 map.revision=(Number(map.revision)||0)+1;return true;
}
// Brush in tiles: density for the cells of the radius (0 with erase).
export function paintScatter2d(entity,{kind,x,y,radius=2,density=6,erase=false}){
 const map=entity?.tilemap2d;if(!map)throw Error('Tilemap 2D requis');
 if(!SCATTER_KIND_IDS_2D.includes(kind))throw Error('Élément inconnu');
 const s=scatterOf(map),{col:c0,row:r0}=cellAtPoint2d(map,Number(entity.x)||0,Number(entity.y)||0,x,y),d=erase?0:Math.round(clamp(num(density,6),1,9));
 const rad=Math.max(0,Math.round(num(radius,2)));let changed=0;const o=(s.overrides??={})[kind]??={};
 for(let r=r0-rad;r<=r0+rad;r++)for(let c=c0-rad;c<=c0+rad;c++){
  if(c<0||r<0||c>=map.columns||r>=map.rows||Math.hypot(c-c0,r-r0)>rad+.25)continue;
  if(o[c+','+r]!==d){o[c+','+r]=d;changed++}
 }
 if(changed)map.revision=(Number(map.revision)||0)+1;
 return changed;
}
const cache=new WeakMap();
// Instances {x,y,kind,variant,scale,sway} in world units, ordered for drawing (far to near).
export function scatterInstances2d(entity){
 const map=entity?.tilemap2d,look=look2d(map?.look2d);if(!map||!look||!validScatter2d(map.scatter2d))return [];
 const s=map.scatter2d,size=Math.max(8,Math.min(128,Math.round(num(map.tileSize,32)))),ox=Number(entity.x)||0,oy=Number(entity.y)||0;
 const signature=[map.revision||0,map.columns,map.rows,size,ox,oy,look.view,map.layout||'',JSON.stringify(s)].join('|'),hit=cache.get(map);
 if(hit&&hit.signature===signature)return hit.list;
 const cells=map.cells||{},list=[];
 const kinds=SCATTER_KIND_IDS_2D.filter(k=>s.kinds[k]||s.overrides?.[k]);
 for(const [key,ground] of Object.entries(cells)){
  const m=/^(\d+),(\d+)$/.exec(key);if(!m)continue;const c=+m[1],r=+m[2];if(c>=map.columns||r>=map.rows)continue;
  // Side view: only on ground with open air above it.
  if(look.view==='side'&&cells[c+','+(r-1)])continue;
  if(isWater2d(ground))continue;
  for(const [ki,kind] of kinds.entries()){
   const def=SCATTER_KINDS_2D[kind];if(!def.on.includes(ground))continue;
   const density=s.overrides?.[kind]?.[key]??s.kinds[kind]??0;if(!density)continue;
   if(hash2d(c,r,s.seed*31+ki*977)>def.chance[look.view==='side'?'side':'top']*density/9*1.6)continue;
   const a=hash2d(c,r,s.seed*7+ki*11),b=hash2d(r,c,s.seed*5+ki*3);
   // Isometric: standing at a point inside the diamond of its cell.
   if(map.layout==='isometric'){const p=cellCenter2d(map,ox,oy,c,r),u=a-.5,v=b-.5;list.push({x:p.x+(u-v)*size*.6,y:p.y+(u+v)*size*.3,kind,variant:Math.floor(b*4),scale:(.75+a*.5)*.8,sway:kind==='rock'?0:kind==='tree'||kind==='pine'?.6:1});continue}
   list.push({x:ox+(c+.15+a*.7)*size,y:look.view==='side'?oy+r*size+1:oy+(r+.2+b*.6)*size,kind,variant:Math.floor(b*4),scale:.75+a*.5,sway:kind==='rock'?0:kind==='tree'||kind==='pine'?.6:1});
  }
 }
 list.sort((p,q)=>p.y-q.y||p.x-q.x);
 cache.set(map,{signature,list});
 return list;
}
export {SPRITE_KINDS_2D};

// Gaia vegetation and rock scatter (Unity Terrain Details / Trees, Gaia spawners).
// Saved data stays small: per kind, a density grid painted with a brush. The
// instances themselves are derived deterministically from the seed, the density
// and the terrain, so they follow every later sculpt and avoid roads and objects.
import {validTerrainHeightfield,heightfieldAt3d} from './gaia-terrain-physics.js';
import {seededRandom} from './gaia-terrain-look.js';
import {sampleRoadSpline,validRoadSpline} from './gaia-road-spline.js';
import {validRiver,validLake,riverProfile,lakeFloods} from './gaia-water.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;

export const TERRAIN_SCATTER_SCHEMA='warlike.terrain.scatter.v1';
// per100: instances per 100 m² at full density. cap: most instances kept for one terrain.
// draw: distance in metres beyond which a chunk is not drawn. collide: trunk/rock collider radius factor.
export const scatterKinds=Object.freeze({
 grass:{label:'Herbe',per100:90,cap:40000,scale:[.75,1.35],maxSlope:38,layers:['grass','soil'],draw:75,sway:1,shadows:false,collide:0},
 bush:{label:'Buissons',per100:3,cap:4000,scale:[.7,1.5],maxSlope:32,layers:['grass','soil'],draw:220,sway:.25,shadows:true,collide:0},
 tree:{label:'Arbres',per100:1.4,cap:4000,scale:[.8,1.4],maxSlope:30,layers:['grass','soil'],draw:800,sway:.12,shadows:true,collide:.32},
 pine:{label:'Sapins',per100:1.6,cap:4000,scale:[.75,1.5],maxSlope:36,layers:['grass','soil','rock','snow'],draw:800,sway:.08,shadows:true,collide:.3},
 rock:{label:'Rochers',per100:1.2,cap:3000,scale:[.35,2.2],maxSlope:75,layers:['grass','soil','rock','sand','snow'],draw:260,sway:0,shadows:true,collide:.55}
});
export const scatterKindIds=Object.freeze(Object.keys(scatterKinds));
const DENSITY='0123456789';
export const scatterGridFor=size=>Math.round(clamp(Math.ceil(Number(size)/2),8,128));

export function validTerrainScatter(s){
 return !!s&&typeof s==='object'&&s.schema===TERRAIN_SCATTER_SCHEMA&&Array.isArray(s.layers)&&s.layers.every(l=>
  l&&scatterKindIds.includes(l.kind)&&Number.isInteger(l.grid)&&l.grid>=2&&l.grid<=256&&typeof l.density==='string'&&l.density.length===l.grid*l.grid&&/^[0-9]*$/.test(l.density));
}
export function ensureTerrainScatter(entity){
 if(validTerrainScatter(entity.terrainScatter3d))return entity.terrainScatter3d;
 if(entity.terrainScatter3d!=null)throw Error('Données de végétation illisibles : conservées sans modification');
 entity.terrainScatter3d={schema:TERRAIN_SCATTER_SCHEMA,seed:Math.max(1,Number(entity.id)||1),revision:0,layers:[]};
 return entity.terrainScatter3d;
}
function layerFor(entity,kind){
 const scatter=ensureTerrainScatter(entity),t=entity.terrainHeightfield;
 let layer=scatter.layers.find(l=>l.kind===kind);
 if(!layer){const grid=scatterGridFor(t.size);layer={kind,grid,density:'0'.repeat(grid*grid)};scatter.layers.push(layer)}
 return layer;
}
const bump=entity=>{entity.terrainScatter3d.revision=(Number(entity.terrainScatter3d.revision)||0)+1};

// Brush: density 1..9 inside the radius, or 0 with erase. Returns the cells changed.
export function paintTerrainScatter(entity,{kind='grass',x,z,radius=4,density=6,erase=false}={}){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t))throw Error('Gaia editable terrain required');
 if(!scatterKindIds.includes(kind))throw Error('Unknown scatter kind');
 if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid brush coordinates');
 const layer=layerFor(entity,kind),g=layer.grid,cell=t.size/g,value=erase?'0':String(Math.round(clamp(finite(density,6),1,9)));
 radius=clamp(finite(radius,4),cell*.5,256);
 const chars=layer.density.split('');let changed=0;
 for(let iz=0;iz<g;iz++)for(let ix=0;ix<g;ix++){
  const cx=t.offsetX-t.size/2+(ix+.5)*cell,cz=t.offsetZ-t.size/2+(iz+.5)*cell;
  if(Math.hypot(cx-x,cz-z)>radius)continue;
  const i=iz*g+ix;if(chars[i]!==value){chars[i]=value;changed++}
 }
 if(changed){layer.density=chars.join('');bump(entity)}
 return changed;
}
// Fill (or clear with density 0) the whole terrain for one kind; the slope and
// layer rules still decide where each instance can grow.
export function fillTerrainScatter(entity,{kind='grass',density=5}={}){
 const t=entity?.terrainHeightfield;
 if(!validTerrainHeightfield(t))throw Error('Gaia editable terrain required');
 if(!scatterKindIds.includes(kind))throw Error('Unknown scatter kind');
 const layer=layerFor(entity,kind),value=String(Math.round(clamp(finite(density,5),0,9))),next=value.repeat(layer.grid*layer.grid);
 if(next===layer.density)return 0;
 layer.density=next;bump(entity);return layer.grid*layer.grid;
}

// Places where nothing grows: roads (with a margin) and the footprint of scene objects.
const blocksScatter=o=>o&&o.enabled!==false&&!o.terrainHeightfield&&!o.gaiaRiver3d&&!o.gaiaLake3d&&!o.roadSpline&&!o.roadJunction3d&&!o.lightType&&!o.sceneCamera3d&&!o.water3d&&!o.uiCanvas
 &&Number.isFinite(Number(o.x))&&Number.isFinite(Number(o.y))&&Number(o.w)>0&&o.collision3d!==false;
export function scatterObstacleSignature(entities=[]){
 const parts=[];
 for(const o of entities){
  if(o?.roadSpline&&o.enabled!==false)parts.push('r'+JSON.stringify(o.roadSpline));
  else if((o?.gaiaRiver3d||o?.gaiaLake3d)&&o.enabled!==false)parts.push('w'+JSON.stringify(o.gaiaRiver3d||o.gaiaLake3d));
  else if(blocksScatter(o))parts.push([o.id,Math.round(o.x),Math.round(o.y),Math.round(o.w),Math.round(o.depth3d??o.h??0),Math.round(o.rotation||0)].join(':'));
 }
 return parts.join('|');
}
// margins: metres kept free beside roads (pavement included), water and objects.
/** The occupied ground as a grid: res × res cells from x0, z0. */
export function exclusionGrid(t,entities,{road=1,water=.3,object=.4}={}){
 const res=Math.round(clamp(t.size/1,16,512)),cell=t.size/res,mask=new Uint8Array(res*res),x0=t.offsetX-t.size/2,z0=t.offsetZ-t.size/2;
 const mark=(x,z,r)=>{
  const a=Math.floor((x-r-x0)/cell),b=Math.ceil((x+r-x0)/cell),c=Math.floor((z-r-z0)/cell),d=Math.ceil((z+r-z0)/cell);
  for(let iz=Math.max(0,c);iz<Math.min(res,d);iz++)for(let ix=Math.max(0,a);ix<Math.min(res,b);ix++){
   const px=x0+(ix+.5)*cell,pz=z0+(iz+.5)*cell;if(Math.hypot(px-x,pz-z)<=r+cell*.5)mask[iz*res+ix]=1;
  }
 };
 for(const o of entities){
  if(o?.roadSpline&&o.enabled!==false&&validRoadSpline(o.roadSpline)){
   const samples=sampleRoadSpline(o.roadSpline,{segmentsPerSpan:16}),r=o.roadSpline.width/2+(Number(o.roadStreetscape3d?.sidewalkWidth)||0)+road;
   for(let i=0;i<samples.length;i++){
    const a=samples[i],b=samples[i+1]||a,steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/(cell*.8)));
    for(let k=0;k<steps;k++)mark(a.x+(b.x-a.x)*k/steps,a.z+(b.z-a.z)*k/steps,r);
   }
  }else if(validRiver(o?.gaiaRiver3d)&&o.enabled!==false){
   // Nothing grows in the river bed; reeds and rocks can still line its banks.
   let profile=[];try{profile=riverProfile(o.gaiaRiver3d,entities)}catch{}
   for(const p of profile)mark(p.x,p.z,o.gaiaRiver3d.width/2+water);
  }else if(validLake(o?.gaiaLake3d)&&o.enabled!==false){
   for(const f of lakeFloods(o.gaiaLake3d,entities)){if(!f?.count)continue;for(let i=0;i<f.wet.length;i++)if(f.wet[i])mark(f.x0+(i%f.n)*f.spacing,f.z0+Math.floor(i/f.n)*f.spacing,f.spacing*.5+Math.max(0,water-.3))}
  }else if(blocksScatter(o)){
   const w=Number(o.w)/64,d=Number(o.depth3d??o.h??o.w)/64,cx=Number(o.x)/64+w/2,cz=Number(o.y)/64+d/2,r=Math.hypot(w,d)/2;
   if(r>t.size)continue;mark(cx,cz,r+object);
  }
 }
 return {res,cell,x0,z0,mask};
}
export function exclusionMask(t,entities,margins){
 const {res,cell,x0,z0,mask}=exclusionGrid(t,entities,margins);
 return (x,z)=>{const ix=Math.floor((x-x0)/cell),iz=Math.floor((z-z0)/cell);return ix>=0&&iz>=0&&ix<res&&iz<res&&mask[iz*res+ix]===1};
}

export const SCATTER_CHUNK=32;
// Instances grouped by kind and 32 m chunk. Per instance (instanceStride3d = 14):
// position 3 · scale 3 · rotation quaternion 4 · colour 4.
export function scatterInstances(entity,entities=[]){
 const t=entity?.terrainHeightfield,scatter=entity?.terrainScatter3d;
 const result={kinds:{},total:0,limited:[]};
 if(!validTerrainHeightfield(t)||!validTerrainScatter(scatter))return result;
 const elevation=Number(entity.elevation3d)||0,n=t.resolution,blocked=exclusionMask(t,entities);
 const paintAt=(x,z)=>{const ix=Math.round(((x-t.offsetX)/t.size+.5)*(n-1)),iz=Math.round(((z-t.offsetZ)/t.size+.5)*(n-1));return t.paint?.[clamp(iz,0,n-1)*n+clamp(ix,0,n-1)]||'grass'};
 const slopeAt=(x,z,y)=>{const e=Math.max(.25,t.size/(n-1)*.5),ax=heightfieldAt3d(t,x+e,z),az=heightfieldAt3d(t,x,z+e);
  if(ax===null||az===null)return 0;return Math.atan(Math.hypot((ax-y)/e,(az-y)/e))*180/Math.PI};
 for(const layer of scatter.layers){
  const kind=scatterKinds[layer.kind],g=layer.grid,cell=t.size/g,area=cell*cell;
  let expected=0;for(const ch of layer.density)expected+=DENSITY.indexOf(ch)/9*kind.per100*area/100;
  if(!expected)continue;
  const keep=Math.min(1,kind.cap/expected);if(keep<1)result.limited.push(layer.kind);
  const rand=seededRandom((Number(scatter.seed)||1)*97+scatterKindIds.indexOf(layer.kind)*7919+1),chunks=new Map();
  for(let iz=0;iz<g;iz++)for(let ix=0;ix<g;ix++){
   const d=DENSITY.indexOf(layer.density[iz*g+ix]);
   // Draw the same random numbers for every cell so painting one cell never moves the others.
   const cellRand=seededRandom(Math.floor(rand()*4294967296)+1);
   if(d<=0)continue;
   const mean=d/9*kind.per100*area/100*keep;let count=Math.floor(mean);if(cellRand()<mean-count)count++;
   for(let k=0;k<count;k++){
    const x=t.offsetX-t.size/2+(ix+cellRand())*cell,z=t.offsetZ-t.size/2+(iz+cellRand())*cell;
    const r1=cellRand(),r2=cellRand(),r3=cellRand(),r4=cellRand();
    const y=heightfieldAt3d(t,x,z);if(y===null)continue;
    if(!kind.layers.includes(paintAt(x,z))||slopeAt(x,z,y)>kind.maxSlope||blocked(x,z))continue;
    const s=kind.scale[0]+(kind.scale[1]-kind.scale[0])*r1*r1,yaw=r2*Math.PI*2;
    const sx=layer.kind==='rock'?s*(.8+r4*.6):s,sy=layer.kind==='rock'?s*(.55+r3*.4):s*(.9+r3*.2);
    const sink=layer.kind==='grass'?.03:layer.kind==='rock'?.25*sy:.15*sy;
    const tint=layer.kind==='rock'?.82+r3*.3:.8+r4*.38,warm=layer.kind==='grass'||layer.kind==='bush'||layer.kind==='tree'?(r3-.5)*.18:0;
    const key=Math.floor((x-t.offsetX+t.size/2)/SCATTER_CHUNK)+':'+Math.floor((z-t.offsetZ+t.size/2)/SCATTER_CHUNK);
    let chunk=chunks.get(key);if(!chunk){chunk={values:[],count:0,min:[Infinity,Infinity],max:[-Infinity,-Infinity]};chunks.set(key,chunk)}
    chunk.values.push(x,y+elevation-sink,z,sx,sy,layer.kind==='rock'?s*(.8+r2*.5):sx,0,Math.sin(yaw/2),0,Math.cos(yaw/2),clamp(tint+warm,0,1.4),clamp(tint,0,1.4),clamp(tint-warm*.6,0,1.4),1);
    chunk.count++;chunk.min=[Math.min(chunk.min[0],x),Math.min(chunk.min[1],z)];chunk.max=[Math.max(chunk.max[0],x),Math.max(chunk.max[1],z)];
   }
  }
  const list=[];
  for(const chunk of chunks.values()){
   const cx=(chunk.min[0]+chunk.max[0])/2,cz=(chunk.min[1]+chunk.max[1])/2;
   list.push({center:[cx,cz],radius:Math.hypot(chunk.max[0]-cx,chunk.max[1]-cz)+8,count:chunk.count,data:new Float32Array(chunk.values)});
   result.total+=chunk.count;
  }
  result.kinds[layer.kind]=(result.kinds[layer.kind]||[]).concat(list);
 }
 return result;
}
// Colliders for Play: trunks and rocks (vertical cylinders in metres).
export function scatterColliders(instances){
 const out=[];
 for(const [kind,chunks] of Object.entries(instances.kinds||{})){
  const factor=scatterKinds[kind]?.collide;if(!factor)continue;
  for(const chunk of chunks)for(let i=0;i<chunk.count;i++){
   const o=i*14,d=chunk.data,height=kind==='rock'?d[o+4]*1.1:kind==='pine'?2.5*d[o+4]:2.6*d[o+4];
   out.push({kind,x:d[o],y:d[o+1],z:d[o+2],radius:factor*(kind==='rock'?Math.max(d[o+3],d[o+5]):d[o+3]),height});
  }
 }
 return out;
}

// ---- Procedural meshes (metres, base at y = 0): position + normal, plus vertex colours.
function icosphere(subdivisions){
 const t=(1+Math.sqrt(5))/2;let v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>{const l=Math.hypot(...p);return p.map(c=>c/l)});
 let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 for(let s=0;s<subdivisions;s++){
  const cache=new Map(),mid=(a,b)=>{const key=a<b?a+'_'+b:b+'_'+a;if(cache.has(key))return cache.get(key);const p=v[a].map((c,i)=>(c+v[b][i])/2),l=Math.hypot(...p);v.push(p.map(c=>c/l));cache.set(key,v.length-1);return v.length-1};
  f=f.flatMap(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);return [[a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]]});
 }
 return {v,f};
}
function meshBuilder(){
 const points=[],colors=[];
 return {
  tri(a,b,c,na,nb,nc,ca,cb,cc){
   const u=b.map((x,i)=>x-a[i]),w=c.map((x,i)=>x-a[i]),face=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
   const l=Math.hypot(...face)||1;na??=face.map(x=>x/l);nb??=na;nc??=na;
   points.push(...a,...na,...b,...nb,...c,...nc);colors.push(...ca,1,...(cb||ca),1,...(cc||cb||ca),1);
  },
  done:()=>({vertices:new Float32Array(points),colors:new Float32Array(colors)})
 };
}
const mixColor=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*clamp(t,0,1));
// A blob of foliage: jittered icosphere with normals pointing out of the whole crown
// (soft, painterly shading), darker underneath.
function blob(m,center,radius,crownCenter,dark,light,rand,squash=1){
 const {v,f}=icosphere(1),j=v.map(()=>1+(rand()-.5)*.28);
 const p=v.map((q,i)=>[center[0]+q[0]*radius*j[i],center[1]+q[1]*radius*j[i]*squash,center[2]+q[2]*radius*j[i]]);
 const normal=q=>{const d=q.map((c,i)=>c-crownCenter[i]),l=Math.hypot(...d)||1;return d.map(c=>c/l)};
 const color=q=>mixColor(dark,light,(q[1]-crownCenter[1])/(radius*2.2)+.55);
 for(const [a,b,c] of f)m.tri(p[a],p[c],p[b],normal(p[a]),normal(p[c]),normal(p[b]),color(p[a]),color(p[c]),color(p[b]));
}
function cylinder(m,y0,y1,r0,r1,sides,color,top=null){
 for(let i=0;i<sides;i++){
  const a=i/sides*Math.PI*2,b=(i+1)/sides*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const p=[[ca*r0,y0,sa*r0],[cb*r0,y0,sb*r0],[cb*r1,y1,sb*r1],[ca*r1,y1,sa*r1]],na=[ca,.2,sa],nb=[cb,.2,sb];
  m.tri(p[0],p[2],p[1],na,nb,nb,color,top||color,color);m.tri(p[0],p[3],p[2],na,na,nb,color,top||color,top||color);
 }
}
const meshes={
 grass(){
  const m=meshBuilder(),rand=seededRandom(11),base=[.26,.48,.15],tip=[.66,.86,.34];
  for(let i=0;i<9;i++){
   const a=rand()*Math.PI*2,r=rand()*.12,h=.32+rand()*.3,lean=.1+rand()*.12,w=.035+rand()*.02,x=Math.cos(a)*r,z=Math.sin(a)*r,side=a+Math.PI/2;
   const dx=Math.cos(side)*w,dz=Math.sin(side)*w,up=[0,1,0];
   m.tri([x-dx,0,z-dz],[x+Math.cos(a)*lean,h,z+Math.sin(a)*lean],[x+dx,0,z+dz],up,up,up,base,tip,base);
  }
  return m.done();
 },
 bush(){
  const m=meshBuilder(),rand=seededRandom(23),crown=[0,.45,0];
  for(const [x,y,z,r] of [[0,.45,0,.52],[.35,.35,.1,.36],[-.3,.38,-.12,.38],[.05,.55,-.3,.32],[-.08,.3,.33,.34]])blob(m,[x,y,z],r,crown,[.16,.36,.11],[.50,.74,.25],rand);
  return m.done();
 },
 tree(){
  const m=meshBuilder(),rand=seededRandom(37),crown=[0,4.1,0],bark=[.36,.22,.13];
  cylinder(m,-.2,2.8,.26,.16,7,bark,[.44,.29,.17]);
  for(const [x,y,z,r] of [[0,4.2,0,1.55],[1.05,3.75,.25,1.05],[-1.0,3.8,-.3,1.1],[.2,3.7,1.05,1.0],[-.25,3.9,-1.05,1.0],[.45,5.0,-.2,1.05],[-.5,4.9,.4,.95],[0,3.2,0,1.15]])
   blob(m,[x,y,z],r,crown,[.15,.36,.09],[.55,.82,.26],rand,.92);
  return m.done();
 },
 pine(){
  const m=meshBuilder(),bark=[.34,.22,.14];
  cylinder(m,-.2,1.6,.2,.14,6,bark);
  const dark=[.07,.24,.12],light=[.22,.48,.24];
  for(const [y0,y1,r] of [[1.0,3.6,1.7],[2.4,4.9,1.35],[3.7,6.1,1.0],[4.9,7.4,.68]]){
   for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2,b=(i+1)/9*Math.PI*2,p0=[Math.cos(a)*r,y0,Math.sin(a)*r],p1=[Math.cos(b)*r,y0,Math.sin(b)*r],apex=[0,y1,0];
    const n0=[Math.cos(a),.55,Math.sin(a)],n1=[Math.cos(b),.55,Math.sin(b)];
    m.tri(p0,apex,p1,n0,[0,1,0],n1,dark,light,dark);
    m.tri(p0,p1,[0,y0+.15,0],[0,-1,0],[0,-1,0],[0,-1,0],mixColor(dark,[0,0,0],.3));
   }
  }
  return m.done();
 },
 rock(){
  const m=meshBuilder(),rand=seededRandom(53),{v,f}=icosphere(1);
  const p=v.map(q=>{const k=.8+rand()*.35;return [q[0]*.6*k,(q[1]*.5+.42)*k,q[2]*.6*k]});
  for(const [a,b,c] of f){
   const shade=q=>mixColor([.40,.39,.37],[.66,.65,.61],q[1]/.9);
   m.tri(p[a],p[c],p[b],null,null,null,shade(p[a]),shade(p[c]),shade(p[b]));
  }
  return m.done();
 }
};
const meshCache=new Map();
export function scatterMesh(kind){
 if(!scatterKinds[kind])throw Error('Unknown scatter kind');
 if(!meshCache.has(kind))meshCache.set(kind,meshes[kind]());
 return meshCache.get(kind);
}

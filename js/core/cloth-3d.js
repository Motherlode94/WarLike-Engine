// @ts-check
// Unity Cloth during Play (position-based dynamics, Verlet integration).
//
// The simulated mesh is, like in Unity, the object's own mesh: the triangles of its GLB model, welded
// into shared vertices, at the size the renderer draws them. An object without a model (a cube, an
// empty) gets a regular sheet over its two largest sides instead: a flag or curtain when it is thin in
// depth, a tablecloth when it is thin in height.
//
// Pinned vertices (Unity's Max Distance 0) follow the object; the others react to gravity, the
// External and Random Acceleration, and are pushed out of the scene's Sphere and Capsule Colliders
// (Unity Cloth only collides with those two shapes). Edges keep their length (Stretching Stiffness);
// the vertices across each shared edge keep their distance (Bending Stiffness).
import {rotationQuaternion3d} from './collider-3d.js';
import {unityColliderShapes3d} from './unity-physics-3d.js';

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;
const STEP=1/60,ITERATIONS=10,MAX_VERTICES=4096;
/** @typedef {{x:number,y:number,z:number}} Vec */
/** @typedef {{local:Float32Array,triangles:Uint32Array,source:'mesh'|'sheet',cols:number,rows:number}} ClothMesh */
/** @typedef {{mesh:ClothMesh,points:Float32Array,previous:Float32Array,pinned:Uint8Array,stretch:Float32Array,bend:Float32Array,accumulator:number,anchor:Vec,signature:string,seed:number}} ClothState */
/** @type {WeakMap<object,ClothState>} */
let cloths=new WeakMap();
export function resetCloth3d(){cloths=new WeakMap()}
/** @param {any} o */
export const clothActive=o=>on(o?.cloth)&&o.enabled!==false;

// ---- GLB meshes ---------------------------------------------------------------------------------
/** @type {Map<string,{status:'loading'}|{status:'ready',positions:Float32Array,triangles:Uint32Array,normalizedSize:number[]}|{status:'error',message:string}>} */
const meshSources=new Map();
/** @type {((id:string)=>Promise<any>)|null} */
let geometryLoader=null;
/** The GLB loader (real-models-3d.js getModelGeometry), injected to keep this module free of asset code. @param {(id:string)=>Promise<any>} loader */
export function setClothMeshLoader(loader){geometryLoader=loader}
/** @param {any} o */
const modelId=o=>String(o?.model3dId||o?.assetId||'');
/** Weld a triangle list (xyz per corner) into shared vertices. @param {ArrayLike<number>} corners */
export function weldTriangles(corners){
 const keys=new Map(),positions=[],triangles=new Uint32Array(Math.floor(corners.length/3));
 for(let c=0;c<triangles.length;c++){
  const x=corners[c*3],y=corners[c*3+1],z=corners[c*3+2],key=Math.round(x*1e4)+','+Math.round(y*1e4)+','+Math.round(z*1e4);
  let index=keys.get(key);if(index===undefined){index=positions.length/3;keys.set(key,index);positions.push(x,y,z)}
  triangles[c]=index;
 }
 return {positions:new Float32Array(positions),triangles};
}
/** Register a mesh directly (tests, procedural meshes). @param {string} id @param {ArrayLike<number>} corners triangle list, xyz @param {number[]} [normalizedSize] */
export function setClothMeshSource(id,corners,normalizedSize=[1,1,1]){meshSources.set(String(id),{status:'ready',...weldTriangles(corners),normalizedSize})}
export function clearClothMeshSources(){meshSources.clear()}
/** Load the models of every Cloth of the scene (Play starts the simulation once its mesh is ready). @param {any[]} entities */
export async function prepareCloth3d(entities){
 const ids=[...new Set((entities||[]).filter(o=>clothActive(o)&&modelId(o)).map(modelId))].filter(id=>!meshSources.has(id));
 await Promise.all(ids.map(async id=>{
  if(!geometryLoader){meshSources.set(id,{status:'error',message:'chargeur de modèles indisponible'});return}
  meshSources.set(id,{status:'loading'});
  try{
   const data=await geometryLoader(id),corners=[];
   for(const part of data?.parts||[])for(let i=0;i<part.vertices.length;i+=6)corners.push(part.vertices[i],part.vertices[i+1],part.vertices[i+2]);
   if(!corners.length)throw Error('modèle sans triangles');
   const welded=weldTriangles(corners);
   if(welded.positions.length/3>MAX_VERTICES)throw Error('modèle trop détaillé pour Cloth ('+welded.positions.length/3+' sommets, maximum '+MAX_VERTICES+')');
   meshSources.set(id,{status:'ready',...welded,normalizedSize:data.normalizedSize||[1,1,1]});
  }catch(error){meshSources.set(id,{status:'error',message:String(/** @type {any} */(error)?.message||error)});console.warn('[WarLike] Cloth : '+String(/** @type {any} */(error)?.message||error))}
 }));
}
/** Why a Cloth does not simulate its model (null when it does or has none). @param {any} o */
export function clothMeshProblem(o){const id=modelId(o),s=id?meshSources.get(id):null;return s?.status==='error'?s.message:null}

// ---- Rest shape ---------------------------------------------------------------------------------
const rotate=(/** @type {{x:number,y:number,z:number,w:number}} */q,/** @type {Vec} */v)=>{const t={x:2*(q.y*v.z-q.z*v.y),y:2*(q.z*v.x-q.x*v.z),z:2*(q.x*v.y-q.y*v.x)};return {x:v.x+q.w*t.x+q.y*t.z-q.z*t.y,y:v.y+q.w*t.y+q.z*t.x-q.x*t.z,z:v.z+q.w*t.z+q.x*t.y-q.y*t.x}};
/** @param {any} o */
const extent=o=>({x:Math.max(.05,n(o.w,32)/64),y:Math.max(.05,n(o.h,32)/64),z:Math.max(.05,n(o.depth3d,o.h||32)/64)});
/** World position of a local offset (metres from the bounds centre, before rotation). @param {any} o @param {number} x @param {number} y @param {number} z */
function toWorld(o,x,y,z){
 const e=extent(o),r=rotate(rotationQuaternion3d(o),{x,y,z});
 return {x:n(o.x)/64+e.x/2+r.x,y:n(o.elevation3d)+e.y/2+r.y,z:n(o.y)/64+e.z/2+r.z};
}
/** The object's mesh in local metres, or a sheet when it has no model; null while its model loads.
 * @param {any} o @param {number} resolution @returns {ClothMesh|null} */
function clothMesh(o,resolution){
 const id=modelId(o),source=id?meshSources.get(id):null;
 if(id&&(!source||source.status==='loading'))return null;
 const e=extent(o);
 if(source?.status==='ready'){
  const fit=(/** @type {number} */size,/** @type {number} */normalized)=>normalized>1e-6?size/normalized:1,scale=[fit(e.x,source.normalizedSize[0]),fit(e.y,source.normalizedSize[1]),fit(e.z,source.normalizedSize[2])],local=new Float32Array(source.positions.length);
  for(let i=0;i<local.length;i++)local[i]=source.positions[i]*scale[i%3];
  return {local,triangles:source.triangles,source:'mesh',cols:0,rows:0};
 }
 // No model (or it failed to load): a regular sheet.
 const cols=resolution,rows=resolution,vertical=e.z<=e.y,local=new Float32Array(cols*rows*3),triangles=[];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=i/(cols-1)-.5,v=j/(rows-1),k=(j*cols+i)*3;
  if(vertical){local[k]=u*e.x;local[k+1]=e.y/2-v*e.y;local[k+2]=0}else{local[k]=u*e.x;local[k+1]=e.y/2;local[k+2]=-e.z/2+v*e.z}
  // Diagonals alternate cell by cell, so the sheet has no preferred direction to slide along.
  if(i+1<cols&&j+1<rows){const a=j*cols+i;if((i+j)%2)triangles.push(a,a+1,a+cols,a+1,a+cols+1,a+cols);else triangles.push(a,a+1,a+cols+1,a,a+cols+1,a+cols)}
 }
 return {local,triangles:new Uint32Array(triangles),source:'sheet',cols,rows};
}
/** Pinned vertices: the top band, the two top corners, the left band, or none. @param {Float32Array} local @param {string} pin */
function pinnedVertices(local,pin){
 const count=local.length/3,pinned=new Uint8Array(count);if(pin==='none')return pinned;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<count;i++){minX=Math.min(minX,local[i*3]);maxX=Math.max(maxX,local[i*3]);minY=Math.min(minY,local[i*3+1]);maxY=Math.max(maxY,local[i*3+1])}
 const bandY=Math.max(1e-4,(maxY-minY)*.02),bandX=Math.max(1e-4,(maxX-minX)*.02);
 const top=(/** @type {number} */i)=>local[i*3+1]>=maxY-bandY;
 if(pin==='left'){for(let i=0;i<count;i++)if(local[i*3]<=minX+bandX)pinned[i]=1;return pinned}
 if(pin==='corners'){
  // The extreme top vertices on each side (several if the corner is a vertical edge of the model).
  let left=Infinity,right=-Infinity;for(let i=0;i<count;i++)if(top(i)){left=Math.min(left,local[i*3]);right=Math.max(right,local[i*3])}
  for(let i=0;i<count;i++)if(top(i)&&(local[i*3]<=left+bandX||local[i*3]>=right-bandX))pinned[i]=1;
  return pinned;
 }
 for(let i=0;i<count;i++)if(top(i))pinned[i]=1;
 return pinned;
}
/** Edge constraints [a, b, rest]* and bend constraints across each shared edge. @param {Float32Array} local @param {Uint32Array} triangles */
function constraints(local,triangles){
 const dist=(/** @type {number} */a,/** @type {number} */b)=>Math.hypot(local[a*3]-local[b*3],local[a*3+1]-local[b*3+1],local[a*3+2]-local[b*3+2]);
 /** @type {Map<string,{a:number,b:number,opposite:number[]}>} */const edges=new Map();
 for(let t=0;t+2<triangles.length;t+=3){
  const v=[triangles[t],triangles[t+1],triangles[t+2]];
  for(let e=0;e<3;e++){
   const a=v[e],b=v[(e+1)%3],o=v[(e+2)%3];if(a===b)continue;
   const key=a<b?a+'_'+b:b+'_'+a;let edge=edges.get(key);if(!edge){edge={a,b,opposite:[]};edges.set(key,edge)}edge.opposite.push(o);
  }
 }
 const stretch=[],bend=[];
 for(const edge of edges.values()){
  stretch.push(edge.a,edge.b,dist(edge.a,edge.b));
  if(edge.opposite.length===2&&edge.opposite[0]!==edge.opposite[1])bend.push(edge.opposite[0],edge.opposite[1],dist(edge.opposite[0],edge.opposite[1]));
 }
 return {stretch:new Float32Array(stretch),bend:new Float32Array(bend)};
}

/** @param {any} o @returns {ClothState|null} */
function clothFor(o){
 const c=o.cloth,res=Math.max(4,Math.min(40,Math.round(n(c.resolution,14)))),id=modelId(o);
 const status=id?meshSources.get(id)?.status||'missing':'none';
 const signature=[res,c.pin,n(o.w),n(o.h),n(o.depth3d),id,status].join('|');
 const existing=cloths.get(o);if(existing&&existing.signature===signature)return existing;
 const mesh=clothMesh(o,res);if(!mesh)return null;
 const count=mesh.local.length/3,points=new Float32Array(count*3);
 for(let i=0;i<count;i++){const p=toWorld(o,mesh.local[i*3],mesh.local[i*3+1],mesh.local[i*3+2]);points[i*3]=p.x;points[i*3+1]=p.y;points[i*3+2]=p.z}
 const links=constraints(mesh.local,mesh.triangles);
 if(mesh.source==='sheet'){
  // A sheet also keeps every second vertex of a row and of a column apart (bending along the weave).
  const extra=[],{cols,rows,local}=mesh,dist=(/** @type {number} */a,/** @type {number} */b)=>Math.hypot(local[a*3]-local[b*3],local[a*3+1]-local[b*3+1],local[a*3+2]-local[b*3+2]);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*cols+i;if(i+2<cols)extra.push(a,a+2,dist(a,a+2));if(j+2<rows)extra.push(a,a+cols*2,dist(a,a+cols*2))}
  links.bend=new Float32Array([...links.bend,...extra]);
 }
 const state={mesh,points,previous:points.slice(),pinned:pinnedVertices(mesh.local,String(c.pin||'top')),...links,accumulator:0,anchor:{x:n(o.x),y:n(o.y),z:n(o.elevation3d)},signature,seed:(o.id||1)*9301};
 cloths.set(o,state);return state;
}
/** Sphere and capsule colliders of the scene, in world metres. @param {any[]} entities */
function clothColliders(entities){
 /** @type {Array<{a:Vec,b:Vec,r:number}>} */const list=[];
 for(const o of entities){
  if(o.enabled===false||clothActive(o))continue;
  for(const s of unityColliderShapes3d(o)){
   if(s.kind!=='sphere'&&s.kind!=='capsule')continue;
   const q=rotationQuaternion3d(o),center=toWorld(o,s.center.x,s.center.y,s.center.z);
   if(s.kind==='sphere'){list.push({a:center,b:center,r:/** @type {number} */(s.radius)});continue}
   const half=/** @type {number} */(s.halfHeight),axis=rotate(q,s.direction==='x'?{x:half,y:0,z:0}:s.direction==='z'?{x:0,y:0,z:half}:{x:0,y:half,z:0});
   list.push({a:{x:center.x-axis.x,y:center.y-axis.y,z:center.z-axis.z},b:{x:center.x+axis.x,y:center.y+axis.y,z:center.z+axis.z},r:/** @type {number} */(s.radius)});
  }
 }
 return list;
}
/** Move the point out of a segment-capsule. Returns how far it was pushed (0 when not touching) and
 * writes the outward normal into `normal`. @param {Float32Array} p @param {number} k @param {{a:Vec,b:Vec,r:number}} c @param {number[]} normal */
function pushOut(p,k,c,normal){
 const ab={x:c.b.x-c.a.x,y:c.b.y-c.a.y,z:c.b.z-c.a.z},len2=ab.x*ab.x+ab.y*ab.y+ab.z*ab.z;
 const ap={x:p[k]-c.a.x,y:p[k+1]-c.a.y,z:p[k+2]-c.a.z};
 const t=len2>1e-9?Math.max(0,Math.min(1,(ap.x*ab.x+ap.y*ab.y+ap.z*ab.z)/len2)):0;
 const q={x:c.a.x+ab.x*t,y:c.a.y+ab.y*t,z:c.a.z+ab.z*t},dx=p[k]-q.x,dy=p[k+1]-q.y,dz=p[k+2]-q.z,dist=Math.hypot(dx,dy,dz),min=c.r+.01;
 if(dist>=min)return 0;
 if(dist>1e-6){normal[0]=dx/dist;normal[1]=dy/dist;normal[2]=dz/dist}else{normal[0]=0;normal[1]=1;normal[2]=0}
 p[k]=q.x+normal[0]*min;p[k+1]=q.y+normal[1]*min;p[k+2]=q.z+normal[2]*min;
 return min-dist;
}
/** @param {Float32Array} p @param {Uint8Array} pinned @param {Float32Array} list [a,b,rest]* @param {number} stiffness @param {boolean} [reverse] */
function satisfy(p,pinned,list,stiffness,reverse=false){
 // Alternating the order between iterations keeps Gauss-Seidel from drifting the cloth one way.
 const last=list.length-3;
 for(let step=0;step<=last;step+=3){
  const i=reverse?last-step:step,a=list[i],b=list[i+1],rest=list[i+2],ka=a*3,kb=b*3,dx=p[kb]-p[ka],dy=p[kb+1]-p[ka+1],dz=p[kb+2]-p[ka+2],dist=Math.hypot(dx,dy,dz);if(dist<1e-9)continue;
  const wa=pinned[a]?0:1,wb=pinned[b]?0:1,total=wa+wb;if(!total)continue;
  const f=(dist-rest)/dist*stiffness/total;
  p[ka]+=dx*f*wa;p[ka+1]+=dy*f*wa;p[ka+2]+=dz*f*wa;p[kb]-=dx*f*wb;p[kb+1]-=dy*f*wb;p[kb+2]-=dz*f*wb;
 }
}
/** Advance every Cloth of the scene. Returns how many are simulated. @param {any[]} entities @param {number} dt */
export function stepCloth3d(entities,dt){
 const all=entities||[],active=all.filter(clothActive);if(!active.length)return 0;
 const colliders=clothColliders(all);let simulated=0;
 for(const o of active){
  const s=clothFor(o);if(!s)continue;simulated++;
  const c=o.cloth,{points:p,previous:pp,pinned,mesh}=s,count=p.length/3;
  // The object moved (script, parent): the pinned vertices follow; the rest follows by World Velocity Scale.
  const delta={x:(n(o.x)-s.anchor.x)/64,y:n(o.elevation3d)-s.anchor.z,z:(n(o.y)-s.anchor.y)/64};s.anchor={x:n(o.x),y:n(o.y),z:n(o.elevation3d)};
  if(delta.x||delta.y||delta.z){const follow=1-Math.max(0,Math.min(1,n(c.worldVelocityScale,.5)));for(let k=0;k<p.length;k+=3){p[k]+=delta.x*follow;p[k+1]+=delta.y*follow;p[k+2]+=delta.z*follow;pp[k]+=delta.x*follow;pp[k+1]+=delta.y*follow;pp[k+2]+=delta.z*follow}}
  for(let i=0;i<count;i++)if(pinned[i]){const r=toWorld(o,mesh.local[i*3],mesh.local[i*3+1],mesh.local[i*3+2]),k=i*3;p[k]=pp[k]=r.x;p[k+1]=pp[k+1]=r.y;p[k+2]=pp[k+2]=r.z}
  s.accumulator=Math.min(.25,s.accumulator+Math.max(0,n(dt)));
  const damping=1-Math.max(0,Math.min(1,n(c.damping,.1)))*.5,stretch=Math.max(0,Math.min(1,n(c.stretchingStiffness,1))),bend=Math.max(0,Math.min(1,n(c.bendingStiffness,.4)))*.5;
  const gravity=c.useGravity===false?0:-9.81,friction=Math.max(0,Math.min(1,n(c.friction,.5)));
  const rand=()=>(s.seed=(s.seed*1103515245+12345)%2147483648)/2147483648*2-1;
  while(s.accumulator>=STEP){
   s.accumulator-=STEP;
   for(let i=0;i<count;i++){
    if(pinned[i])continue;const k=i*3;
    const acc=[n(c.externalAccelerationX)+n(c.randomAccelerationX)*rand(),gravity+n(c.externalAccelerationY)+n(c.randomAccelerationY)*rand(),n(c.externalAccelerationZ)+n(c.randomAccelerationZ)*rand()];
    for(let axis=0;axis<3;axis++){const current=p[k+axis],velocity=(current-pp[k+axis])*damping;pp[k+axis]=current;p[k+axis]=current+velocity+acc[axis]*STEP*STEP}
   }
   // Contact of this step: summed push-out depth and last normal, per vertex.
   const depth=new Float32Array(count),normals=new Float32Array(count*3),normal=[0,1,0];
   for(let it=0;it<ITERATIONS;it++){
    satisfy(p,pinned,s.stretch,stretch,it%2===1);
    if(bend>0)satisfy(p,pinned,s.bend,bend,it%2===1);
    if(c.collideWithColliders!==false&&colliders.length)for(let i=0;i<count;i++){
     if(pinned[i])continue;
     for(const collider of colliders){const d=pushOut(p,i*3,collider,normal);if(d>0){depth[i]+=d;normals[i*3]=normal[0];normals[i*3+1]=normal[1];normals[i*3+2]=normal[2]}}
    }
   }
   // Coulomb friction: the sliding part of the step is cancelled up to Friction × the push-out (static),
   // reduced by it beyond (kinetic).
   if(friction>0)for(let i=0;i<count;i++){
    if(!depth[i])continue;const k=i*3,v=[p[k]-pp[k],p[k+1]-pp[k+1],p[k+2]-pp[k+2]],nn=[normals[k],normals[k+1],normals[k+2]];
    const along=v[0]*nn[0]+v[1]*nn[1]+v[2]*nn[2],tangent=[v[0]-nn[0]*along,v[1]-nn[1]*along,v[2]-nn[2]*along],slide=Math.hypot(...tangent);
    // Position-based friction: the tangential displacement of this step is undone (static) or shortened (kinetic).
    const cancel=slide<=friction*depth[i]?1:friction*depth[i]/slide;
    for(let axis=0;axis<3;axis++){p[k+axis]-=tangent[axis]*cancel;pp[k+axis]=p[k+axis]-nn[axis]*Math.max(0,along)-tangent[axis]*(1-cancel)}
   }
  }
 }
 return simulated;
}
/** The simulated vertices (world metres), or null before the first step. For a sheet, cols × rows.
 * @param {any} o @returns {{source:'mesh'|'sheet',cols:number,rows:number,points:Float32Array,triangles:Uint32Array}|null} */
export function clothVertices(o){const s=cloths.get(o);return s?{source:s.mesh.source,cols:s.mesh.cols,rows:s.mesh.rows,points:s.points,triangles:s.mesh.triangles}:null}

/** Triangles of every simulated Cloth, two-sided and shaded by a fixed key light: [x,y,z,r,g,b,a]*. @param {any[]} entities */
export function clothTriangles(entities){
 const data=[],light=[.36,.86,.36];
 for(const o of entities||[]){
  if(!clothActive(o))continue;const s=cloths.get(o);if(!s)continue;
  const hex=/^#[0-9a-f]{6}$/i.test(o.cloth.color)?o.cloth.color:'#c8584a',base=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const p=s.points,t=s.mesh.triangles;
  for(let i=0;i+2<t.length;i+=3){
   const a=t[i]*3,b=t[i+1]*3,c=t[i+2]*3,u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];
   const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],len=Math.hypot(nx,ny,nz)||1;
   const shade=.42+.58*Math.abs((nx*light[0]+ny*light[1]+nz*light[2])/len),r=base[0]*shade,g=base[1]*shade,bl=base[2]*shade;
   for(const k of [a,b,c])data.push(p[k],p[k+1],p[k+2],r,g,bl,1);
  }
 }
 return data;
}

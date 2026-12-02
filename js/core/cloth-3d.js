// @ts-check
// Unity Cloth: a sheet simulated over the object's surface during Play (position-based dynamics,
// Verlet integration). The sheet covers the object's two largest sides (a flag or curtain when the
// object is thin in depth, a tablecloth when it is thin in height). Pinned points follow the object;
// the others react to gravity, the External and Random Acceleration, and are pushed out of the
// scene's Sphere and Capsule Colliders (Unity Cloth only collides with those two shapes).
import {rotationQuaternion3d} from './collider-3d.js';
import {unityColliderShapes3d} from './unity-physics-3d.js';

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;
const STEP=1/60,ITERATIONS=10;
/** @typedef {{x:number,y:number,z:number}} Vec */
/** @typedef {{cols:number,rows:number,points:Float32Array,previous:Float32Array,rest:Float32Array,pinned:Uint8Array,restLength:{h:number,v:number},accumulator:number,anchor:Vec,signature:string,seed:number}} ClothState */
/** @type {WeakMap<object,ClothState>} */
let cloths=new WeakMap();
export function resetCloth3d(){cloths=new WeakMap()}
/** @param {any} o */
export const clothActive=o=>on(o?.cloth)&&o.enabled!==false;

const rotate=(/** @type {{x:number,y:number,z:number,w:number}} */q,/** @type {Vec} */v)=>{const t={x:2*(q.y*v.z-q.z*v.y),y:2*(q.z*v.x-q.x*v.z),z:2*(q.x*v.y-q.y*v.x)};return {x:v.x+q.w*t.x+q.y*t.z-q.z*t.y,y:v.y+q.w*t.y+q.z*t.x-q.x*t.z,z:v.z+q.w*t.z+q.x*t.y-q.y*t.x}};
/** Rest position of grid point (i, j) in world metres. @param {any} o @param {number} i column @param {number} j row (0 = top) @param {number} cols @param {number} rows */
function restPoint(o,i,j,cols,rows){
 const w=Math.max(.05,n(o.w,32)/64),h=Math.max(.05,n(o.h,32)/64),d=Math.max(.05,n(o.depth3d,o.h||32)/64);
 const vertical=d<=h,u=i/(cols-1)-.5,v=j/(rows-1);
 // Local offsets from the bounds centre: a vertical sheet hangs from its top edge; a horizontal one lies on top.
 const local=vertical?{x:u*w,y:h/2-v*h,z:0}:{x:u*w,y:h/2,z:-d/2+v*d};
 const q=rotationQuaternion3d(o),r=rotate(q,local);
 return {x:n(o.x)/64+w/2+r.x,y:n(o.elevation3d)+h/2+r.y,z:n(o.y)/64+d/2+r.z};
}
/** @param {string} pin @param {number} i @param {number} j @param {number} cols */
const isPinned=(pin,i,j,cols)=>pin==='top'?j===0:pin==='corners'?j===0&&(i===0||i===cols-1):pin==='left'?i===0:false;

/** @param {any} o @returns {ClothState} */
function clothFor(o){
 const c=o.cloth,res=Math.max(4,Math.min(40,Math.round(n(c.resolution,14))));
 const signature=[res,c.pin,n(o.w),n(o.h),n(o.depth3d)].join('|');
 const existing=cloths.get(o);if(existing&&existing.signature===signature)return existing;
 const cols=res,rows=res,count=cols*rows,points=new Float32Array(count*3),pinned=new Uint8Array(count);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const p=restPoint(o,i,j,cols,rows),k=(j*cols+i)*3;points[k]=p.x;points[k+1]=p.y;points[k+2]=p.z;pinned[j*cols+i]=isPinned(String(c.pin||'top'),i,j,cols)?1:0}
 const a=restPoint(o,0,0,cols,rows),b=restPoint(o,1,0,cols,rows),e=restPoint(o,0,1,cols,rows);
 const state={cols,rows,points,previous:points.slice(),rest:points.slice(),pinned,restLength:{h:Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z),v:Math.hypot(e.x-a.x,e.y-a.y,e.z-a.z)},accumulator:0,anchor:{x:n(o.x),y:n(o.y),z:n(o.elevation3d)},signature,seed:(o.id||1)*9301};
 cloths.set(o,state);return state;
}
/** Sphere and capsule colliders of the scene, in world metres. @param {any[]} entities */
function clothColliders(entities){
 /** @type {Array<{a:Vec,b:Vec,r:number}>} */const list=[];
 for(const o of entities){
  if(o.enabled===false||clothActive(o))continue;
  for(const s of unityColliderShapes3d(o)){
   if(s.kind!=='sphere'&&s.kind!=='capsule')continue;
   const q=rotationQuaternion3d(o),c=rotate(q,s.center),w=n(o.w,32)/128,h=n(o.h,32)/128,d=n(o.depth3d,o.h||32)/128;
   const center={x:n(o.x)/64+w+c.x,y:n(o.elevation3d)+h+c.y,z:n(o.y)/64+d+c.z};
   if(s.kind==='sphere'){list.push({a:center,b:center,r:/** @type {number} */(s.radius)});continue}
   const half=/** @type {number} */(s.halfHeight),axis=rotate(q,s.direction==='x'?{x:half,y:0,z:0}:s.direction==='z'?{x:0,y:0,z:half}:{x:0,y:half,z:0});
   list.push({a:{x:center.x-axis.x,y:center.y-axis.y,z:center.z-axis.z},b:{x:center.x+axis.x,y:center.y+axis.y,z:center.z+axis.z},r:/** @type {number} */(s.radius)});
  }
 }
 return list;
}
/** Move the point out of a segment-capsule; true when it touched. @param {Float32Array} p @param {number} k @param {{a:Vec,b:Vec,r:number}} c */
function pushOut(p,k,c){
 const ab={x:c.b.x-c.a.x,y:c.b.y-c.a.y,z:c.b.z-c.a.z},len2=ab.x*ab.x+ab.y*ab.y+ab.z*ab.z;
 const ap={x:p[k]-c.a.x,y:p[k+1]-c.a.y,z:p[k+2]-c.a.z};
 const t=len2>1e-9?Math.max(0,Math.min(1,(ap.x*ab.x+ap.y*ab.y+ap.z*ab.z)/len2)):0;
 const q={x:c.a.x+ab.x*t,y:c.a.y+ab.y*t,z:c.a.z+ab.z*t},dx=p[k]-q.x,dy=p[k+1]-q.y,dz=p[k+2]-q.z,dist=Math.hypot(dx,dy,dz),min=c.r+.01;
 if(dist>=min)return false;
 const s=dist>1e-6?min/dist:1;p[k]=q.x+(dist>1e-6?dx:0)*s;p[k+1]=q.y+(dist>1e-6?dy*s:min);p[k+2]=q.z+(dist>1e-6?dz:0)*s;
 return true;
}
/** @param {Float32Array} p @param {Uint8Array} pinned @param {number} a @param {number} b @param {number} rest @param {number} stiffness */
function satisfy(p,pinned,a,b,rest,stiffness){
 const ka=a*3,kb=b*3,dx=p[kb]-p[ka],dy=p[kb+1]-p[ka+1],dz=p[kb+2]-p[ka+2],dist=Math.hypot(dx,dy,dz);if(dist<1e-9)return;
 const wa=pinned[a]?0:1,wb=pinned[b]?0:1,total=wa+wb;if(!total)return;
 const f=(dist-rest)/dist*stiffness/total;
 p[ka]+=dx*f*wa;p[ka+1]+=dy*f*wa;p[ka+2]+=dz*f*wa;p[kb]-=dx*f*wb;p[kb+1]-=dy*f*wb;p[kb+2]-=dz*f*wb;
}
/** Advance every Cloth of the scene. @param {any[]} entities @param {number} dt */
export function stepCloth3d(entities,dt){
 const all=entities||[],active=all.filter(clothActive);if(!active.length)return 0;
 const colliders=clothColliders(all);
 for(const o of active){
  const c=o.cloth,s=clothFor(o),{cols,rows,points:p,previous:pp,pinned}=s;
  // The object moved (script, parent): the pinned edge follows; the rest follows by World Velocity Scale.
  const delta={x:(n(o.x)-s.anchor.x)/64,y:n(o.elevation3d)-s.anchor.z,z:(n(o.y)-s.anchor.y)/64};s.anchor={x:n(o.x),y:n(o.y),z:n(o.elevation3d)};
  if(delta.x||delta.y||delta.z){const follow=1-Math.max(0,Math.min(1,n(c.worldVelocityScale,.5)));for(let k=0;k<p.length;k+=3){p[k]+=delta.x*follow;p[k+1]+=delta.y*follow;p[k+2]+=delta.z*follow;pp[k]+=delta.x*follow;pp[k+1]+=delta.y*follow;pp[k+2]+=delta.z*follow}}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)if(pinned[j*cols+i]){const r=restPoint(o,i,j,cols,rows),k=(j*cols+i)*3;p[k]=pp[k]=r.x;p[k+1]=pp[k+1]=r.y;p[k+2]=pp[k+2]=r.z}
  s.accumulator=Math.min(.25,s.accumulator+Math.max(0,n(dt)));
  const damping=1-Math.max(0,Math.min(1,n(c.damping,.1)))*.5,stretch=Math.max(0,Math.min(1,n(c.stretchingStiffness,1))),bend=Math.max(0,Math.min(1,n(c.bendingStiffness,.4)))*.5;
  const gravity=c.useGravity===false?0:-9.81,friction=Math.max(0,Math.min(1,n(c.friction,.5)));
  while(s.accumulator>=STEP){
   s.accumulator-=STEP;
   for(let index=0;index<cols*rows;index++){
    if(pinned[index])continue;const k=index*3;
    s.seed=(s.seed*1103515245+12345)%2147483648;const rand=()=>(s.seed=(s.seed*1103515245+12345)%2147483648)/2147483648*2-1;
    const ax=n(c.externalAccelerationX)+n(c.randomAccelerationX)*rand(),ay=gravity+n(c.externalAccelerationY)+n(c.randomAccelerationY)*rand(),az=n(c.externalAccelerationZ)+n(c.randomAccelerationZ)*rand();
    for(let axis=0;axis<3;axis++){const current=p[k+axis],velocity=(current-pp[k+axis])*damping;pp[k+axis]=current;p[k+axis]=current+velocity+[ax,ay,az][axis]*STEP*STEP}
   }
   for(let it=0;it<ITERATIONS;it++){
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const a=j*cols+i;
     if(i+1<cols)satisfy(p,pinned,a,a+1,s.restLength.h,stretch);
     if(j+1<rows)satisfy(p,pinned,a,a+cols,s.restLength.v,stretch);
     if(bend>0&&i+2<cols)satisfy(p,pinned,a,a+2,s.restLength.h*2,bend);
     if(bend>0&&j+2<rows)satisfy(p,pinned,a,a+cols*2,s.restLength.v*2,bend);
    }
    if(c.collideWithColliders!==false&&colliders.length)for(let index=0;index<cols*rows;index++){
     if(pinned[index])continue;const k=index*3;
     // Friction: a point resting on a collider loses part of its sliding speed.
     for(const collider of colliders)if(pushOut(p,k,collider))for(let axis=0;axis<3;axis++)pp[k+axis]+=(p[k+axis]-pp[k+axis])*friction/ITERATIONS;
    }
   }
  }
 }
 return active.length;
}
/** The simulated vertices (world metres), or null before the first step. @param {any} o */
export function clothVertices(o){const s=cloths.get(o);return s?{cols:s.cols,rows:s.rows,points:s.points}:null}

/** Triangles of every active Cloth, shaded by a fixed key light: [x,y,z,r,g,b,a]*. @param {any[]} entities */
export function clothTriangles(entities){
 const data=[];
 for(const o of entities||[]){
  if(!clothActive(o))continue;const s=cloths.get(o);if(!s)continue;
  const hex=/^#[0-9a-f]{6}$/i.test(o.cloth.color)?o.cloth.color:'#c8584a',base=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const {cols,rows,points:p}=s,at=(/** @type {number} */i,/** @type {number} */j)=>(j*cols+i)*3;
  const light=[.36,.86,.36];
  for(let j=0;j+1<rows;j++)for(let i=0;i+1<cols;i++){
   for(const tri of [[at(i,j),at(i+1,j),at(i,j+1)],[at(i+1,j),at(i+1,j+1),at(i,j+1)]]){
    const [a,b,c]=tri,u=[p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],v=[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]];
    const nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0],len=Math.hypot(nx,ny,nz)||1;
    // Two-sided: the side facing the light is lit; the shade never drops below the ambient level.
    const shade=.42+.58*Math.abs((nx*light[0]+ny*light[1]+nz*light[2])/len),color=[base[0]*shade,base[1]*shade,base[2]*shade,1];
    for(const k of tri)data.push(p[k],p[k+1],p[k+2],...color);
   }
  }
 }
 return data;
}

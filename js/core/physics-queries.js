// Exact geometric queries on the colliders the physics already uses (collider-3d.js, collider-shapes-2d.js):
// rays and swept spheres, capsules and boxes, for 2D, 2.5D and 3D. Generic tools for scripts (Physics.Raycast,
// SphereCast, CapsuleCast, BoxCast, Overlap…): ground and wall detection, ledges, obstacles, attacks, line of
// sight. No gameplay here.
//
// Every collider is one primitive: a rounded oriented box = a core box (half extents hx, hy, hz, possibly zero)
// grown by a radius R. Box: R = 0. Sphere: core 0, R = radius. Capsule: core along its axis, R = radius.
// A sphere of radius s swept along a ray hits the collider where the ray hits the same primitive grown by s
// (Minkowski sum), so sphere casts are exact. Normals are the surface normals at the contact.
import {colliderGeometry3d,colliderPosition3d,rotationQuaternion3d,queryCollider3d} from './collider-3d.js';
import {unityColliderShapes3d} from './unity-physics-3d.js';
import {colliderShape2d} from './collider-shapes-2d.js';

/** @typedef {{x:number,y:number,z:number}} Vec3 */
/** @typedef {{center:Vec3,q:{x:number,y:number,z:number,w:number},half:Vec3,radius:number}} RoundedBox */
const v=(x=0,y=0,z=0)=>({x,y,z});
const add=(a,b)=>v(a.x+b.x,a.y+b.y,a.z+b.z),sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z),mul=(a,k)=>v(a.x*k,a.y*k,a.z*k);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z,length=a=>Math.hypot(a.x,a.y,a.z);
const norm=a=>{const l=length(a);return l>1e-12?mul(a,1/l):v()};
/** Rotates v by q. */
export function rotate(q,p){const t={x:2*(q.y*p.z-q.z*p.y),y:2*(q.z*p.x-q.x*p.z),z:2*(q.x*p.y-q.y*p.x)};return v(p.x+q.w*t.x+q.y*t.z-q.z*t.y,p.y+q.w*t.y+q.z*t.x-q.x*t.z,p.z+q.w*t.z+q.x*t.y-q.y*t.x)}
const conj=q=>({x:-q.x,y:-q.y,z:-q.z,w:q.w});
const IDENTITY={x:0,y:0,z:0,w:1};

/**
 * The 3D collider of an object as a rounded oriented box, in the script frame (metres; x, y up, z = scene y).
 * @param {any} o @returns {RoundedBox}
 */
export function roundedBox3d(o){
 const g=colliderGeometry3d(o),p=colliderPosition3d(o,g),q=rotationQuaternion3d(o),offset=rotate(q,v(g.offset.x,g.offset.y,g.offset.z));
 const center=add(v(p.x,p.y,p.z),offset);
 if(g.shape==='sphere')return {center,q,half:v(),radius:g.radius};
 if(g.shape==='capsule')return {center,q,half:v(0,g.halfHeight,0),radius:g.radius};
 return {center,q,half:v(g.w/2,g.h/2,g.d/2),radius:0};
}
/** Enabled 3D query primitives, matching the engine's collider descriptors.
 * Mesh/terrain/affine queries retain the existing oriented-box approximation;
 * Unity primitive components use their actual authored dimensions and centres.
 * @param {any} o @param {boolean} triggers @returns {RoundedBox[]}
 */
export function queryRoundedBoxes3d(o,triggers=false){
 if(!queryCollider3d(o,triggers))return [];
 if(o.characterController&&o.characterController.enabled!==false)return [roundedBox3d(o)];
 const shapes=unityColliderShapes3d(o);
 if(!shapes.length)return [roundedBox3d(o)];
 const p=colliderPosition3d(o),q=rotationQuaternion3d(o);
 return shapes.filter(s=>triggers||!s.isTrigger).map(s=>{
  if(s.kind==='mesh')return roundedBox3d(o);
  const center=add(v(p.x,p.y,p.z),rotate(q,s.center));
  if(s.kind==='box')return {center,q,half:s.half,radius:0};
  if(s.kind==='sphere')return {center,q,half:v(),radius:s.radius};
  const h=s.halfHeight;
  return {center,q,half:v(s.direction==='x'?h:0,s.direction==='y'?h:0,s.direction==='z'?h:0),radius:s.radius};
 });
}
/**
 * The 2D collider of an object as a rounded rectangle (z = 0), in the script frame: metres, y up when the
 * project uses Unity axes (scene y flipped), else scene axes.
 * @param {any} o @param {boolean} unityAxes @returns {RoundedBox}
 */
export function roundedBox2d(o,unityAxes){
 const s=colliderShape2d(o),cx=s.cx/64,cy=(unityAxes?-s.cy:s.cy)/64;
 return {center:v(cx,cy,0),q:IDENTITY,half:v(Math.max(0,s.w/2-s.r)/64,Math.max(0,s.h/2-s.r)/64,0),radius:s.r/64};
}

// ---- Ray against primitives (local frame) ----------------------------------------------------------------------
/** Ray o + t·d (d unit) against an axis-aligned box of half extents h centred at the origin. */
function rayBox(o,d,h){
 let t0=-Infinity,t1=Infinity,axis=-1,sign=0;
 for(const [i,k] of /** @type {Array<[number,'x'|'y'|'z']>} */([[0,'x'],[1,'y'],[2,'z']])){
  if(Math.abs(d[k])<1e-12){if(o[k]<-h[k]-1e-12||o[k]>h[k]+1e-12)return null;continue}
  let a=(-h[k]-o[k])/d[k],b=(h[k]-o[k])/d[k],s=-1;if(a>b){[a,b]=[b,a];s=1}
  if(a>t0){t0=a;axis=i;sign=d[k]>0?-1:1}if(b<t1)t1=b;if(t0>t1)return null;
 }
 if(t1<0)return null;
 const normal=axis<0?mul(d,-1):v(axis===0?sign:0,axis===1?sign:0,axis===2?sign:0);
 return {t:t0,normal,inside:t0<0};
}
/** Ray against a sphere of radius r centred at c. */
function raySphere(o,d,c,r){
 const m=sub(o,c),b=dot(m,d),cc=dot(m,m)-r*r;if(cc>0&&b>0)return null;
 const disc=b*b-cc;if(disc<0)return null;const t=-b-Math.sqrt(disc);
 const hit=t<0?0:t;return {t,normal:norm(sub(add(o,mul(d,hit)),c)),inside:t<0};
}
/** Ray against a cylinder of radius r around the axis a (unit) through c, limited to |along| ≤ half. */
function rayCylinder(o,d,c,a,r,half){
 const m=sub(o,c),md=dot(m,a),dd=dot(d,a);
 const mp=sub(m,mul(a,md)),dp=sub(d,mul(a,dd));
 const A=dot(dp,dp);if(A<1e-12)return null;
 const B=dot(mp,dp),C=dot(mp,mp)-r*r,disc=B*B-A*C;if(disc<0)return null;
 const t=(-B-Math.sqrt(disc))/A;if(t<0)return null;
 const along=md+t*dd;if(Math.abs(along)>half)return null;
 return {t,normal:norm(sub(sub(add(m,mul(d,t)),mul(a,along)),v())),inside:false};
}
const AXES=[v(1,0,0),v(0,1,0),v(0,0,1)];
/**
 * Ray against a rounded box in its local frame: the core box grown by R (faces, edges, corners), exact.
 * @param {Vec3} o @param {Vec3} d @param {Vec3} h @param {number} R
 */
function rayRoundedLocal(o,d,h,R){
 /** @type {{t:number,normal:Vec3,inside:boolean}|null} */let best=null;
 const keep=hit=>{if(hit&&(!best||hit.t<best.t))best=hit};
 if(R<=1e-12){keep(rayBox(o,d,h));return best}
 // Inside the grown shape: reported at distance 0 (as before, for compatibility).
 for(const [i,k] of /** @type {Array<[number,'x'|'y'|'z']>} */([[0,'x'],[1,'y'],[2,'z']])){const grown={...h,[k]:h[k]+R};const hit=rayBox(o,d,grown);
  if(hit){const p=add(o,mul(d,Math.max(0,hit.t))),ok=['x','y','z'].every(j=>j===k||Math.abs(p[j])<=h[j]+1e-9);if(ok)keep(hit)}}
 const corners=[];for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1])corners.push(v(sx*h.x,sy*h.y,sz*h.z));
 for(const c of corners)keep(raySphere(o,d,c,R));
 for(let a=0;a<3;a++){
  const k=/** @type {'x'|'y'|'z'} */(['x','y','z'][a]);if(h[k]<=1e-12)continue;
  const others=/** @type {Array<'x'|'y'|'z'>} */(['x','y','z'].filter(j=>j!==k));
  for(const s1 of [-1,1])for(const s2 of [-1,1]){const c=v();c[others[0]]=s1*h[others[0]];c[others[1]]=s2*h[others[1]];keep(rayCylinder(o,d,c,AXES[a],R,h[k]))}
 }
 return best;
}

/**
 * Ray (origin, unit direction, max distance) against a rounded box grown by `inflate` (a swept sphere of that
 * radius). Returns {distance, normal, point} with point on the collider's surface, or null.
 * @param {Vec3} origin @param {Vec3} direction @param {number} max @param {RoundedBox} box @param {number} [inflate]
 */
export function castRoundedBox(origin,direction,max,box,inflate=0){
 if(![origin.x,origin.y,origin.z,direction.x,direction.y,direction.z,inflate].every(Number.isFinite)||Number.isNaN(max)||max<0)return null;
 const d=norm(direction);if(length(d)<1e-12)return null;
 const inv=conj(box.q),lo=rotate(inv,sub(origin,box.center)),ld=rotate(inv,d),radius=Math.max(0,box.radius+inflate);
 // Explicit containment in the Minkowski sum, including capsule cores.
 // Keep the historical zero-distance result for rays starting inside a collider.
 if(radius>1e-12&&distanceToRoundedBox(origin,box)<inflate-1e-12)return {distance:0,normal:mul(d,-1),point:{...origin},inside:true};
 const hit=rayRoundedLocal(lo,ld,box.half,radius);
 if(!hit)return null;const t=Math.max(0,hit.t);if(t>max)return null;
 const normal=hit.inside?mul(d,-1):norm(rotate(box.q,hit.normal));
 const centre=add(origin,mul(d,t));
 return {distance:t,normal,point:hit.inside?centre:sub(centre,mul(normal,inflate)),inside:hit.inside};
}

/** Distance from a point to the surface of a rounded box (negative inside). @param {Vec3} p @param {RoundedBox} box */
export function distanceToRoundedBox(p,box){
 const l=rotate(conj(box.q),sub(p,box.center)),q=v(Math.abs(l.x)-box.half.x,Math.abs(l.y)-box.half.y,Math.abs(l.z)-box.half.z);
 const outside=length(v(Math.max(q.x,0),Math.max(q.y,0),Math.max(q.z,0))),inside=Math.min(Math.max(q.x,q.y,q.z),0);
 return outside+inside-box.radius;
}

/**
 * Sweeps a set of spheres (the shape of a capsule or a box) along a direction: the nearest hit of any of them.
 * Exact for a sphere; for a capsule the spheres are spaced at most half a radius apart along its axis.
 * @param {Vec3[]} centres @param {number} radius @param {Vec3} direction @param {number} max @param {RoundedBox} box
 */
export function castSpheres(centres,radius,direction,max,box){
 let best=null;for(const c of centres){const hit=castRoundedBox(c,direction,max,box,radius);if(hit&&(!best||hit.distance<best.distance))best=hit}
 return best;
}
/** Sphere centres covering a capsule from p1 to p2 (radius r). @param {Vec3} p1 @param {Vec3} p2 @param {number} r */
export function capsuleSpheres(p1,p2,r){
 const span=length(sub(p2,p1)),steps=Math.min(32,Math.max(1,Math.ceil(span/Math.max(1e-3,r*.5))));
 return Array.from({length:steps+1},(_,i)=>add(p1,mul(sub(p2,p1),i/steps)));
}
const cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
/**
 * Sweeps an oriented box (centre, half extents, rotation q) along a direction against a rounded box: the
 * separating-axis test over the 15 axes of two boxes, solved for the first time of contact. Exact against box
 * colliders (faces, edges and corners of both boxes), exact against spheres (a ray from the sphere against the
 * box grown by its radius, swept the other way); against capsules and rounded rectangles the rounded part is
 * taken as its bounding box (a contact may be found a little early at a rounded corner, never missed).
 * Returns {distance, normal, point, inside} like castRoundedBox, or null.
 * @param {Vec3} centre @param {Vec3} half @param {{x:number,y:number,z:number,w:number}|undefined} q
 * @param {Vec3} direction @param {number} max @param {RoundedBox} box
 */
export function castBox(centre,half,q,direction,max,box){
 q=q||IDENTITY;const d=norm(direction);if(length(d)<1e-12)return null;
 const h=v(Math.max(0,half.x),Math.max(0,half.y),Math.max(0,half.z));
 if(box.radius>0&&box.half.x<=1e-12&&box.half.y<=1e-12&&box.half.z<=1e-12){
  const hit=castRoundedBox(box.center,mul(d,-1),max,{center:centre,q,half:h,radius:box.radius});
  if(!hit)return null;
  const normal=hit.inside?mul(d,-1):mul(hit.normal,-1);
  return {distance:hit.distance,normal,point:hit.inside?box.center:sub(box.center,mul(normal,-box.radius)),inside:hit.inside};
 }
 const R=Math.max(0,box.radius),hb=v(box.half.x+R,box.half.y+R,box.half.z+R);
 const A=AXES.map(a=>rotate(q,a)),B=AXES.map(a=>rotate(box.q,a)),ha=[h.x,h.y,h.z],hbs=[hb.x,hb.y,hb.z];
 const axes=[...A,...B];for(const a of A)for(const b of B){const c=cross(a,b);if(length(c)>1e-9)axes.push(norm(c))}
 const offset=sub(centre,box.center);
 let enter=-Infinity,exit=Infinity,normal=mul(d,-1);
 for(const L of axes){
  const r=A.reduce((s,a,i)=>s+Math.abs(dot(a,L))*ha[i],0)+B.reduce((s,b,i)=>s+Math.abs(dot(b,L))*hbs[i],0)+1e-9;
  const c=dot(offset,L),speed=dot(d,L);
  if(Math.abs(speed)<1e-12){if(Math.abs(c)>r)return null;continue}
  let t0=(-r-c)/speed,t1=(r-c)/speed;if(t0>t1)[t0,t1]=[t1,t0];
  if(t0>enter){enter=t0;const at=c+speed*t0;normal=mul(L,at>=0?1:-1)}
  if(t1<exit)exit=t1;
  if(enter>exit||exit<0)return null;
 }
 if(enter>max)return null;
 const inside=enter<0,t=Math.max(0,enter),moved=add(centre,mul(d,t));
 if(inside)normal=mul(d,-1);
 // Contact point: the point of the target nearest to the box's centre at contact, on its surface.
 const l=rotate(conj(box.q),sub(moved,box.center)),clampTo=(x,e)=>Math.max(-e,Math.min(e,x));
 const point=add(box.center,rotate(box.q,v(clampTo(l.x,hb.x),clampTo(l.y,hb.y),clampTo(l.z,hb.z))));
 return {distance:t,normal:norm(normal),point:inside?moved:point,inside};
}
/**
 * Sphere centres filling a box (centre, half extents, rotation q): radius = the smallest half extent, spaced at
 * most half that radius apart along the two other axes. The swept box is covered to within that spacing.
 * @param {Vec3} centre @param {Vec3} half @param {{x:number,y:number,z:number,w:number}} [q]
 */
export function boxSpheres(centre,half,q=IDENTITY){
 const r=Math.max(1e-3,Math.min(half.x,half.y,half.z>0?half.z:Infinity)),axes=/** @type {Array<'x'|'y'|'z'>} */(['x','y','z']);
 const ranges=axes.map(k=>{const extent=Math.max(0,half[k]-r),steps=extent>0?Math.min(16,Math.ceil(extent*2/(r*.5))):0;return Array.from({length:steps+1},(_,i)=>steps?-extent+2*extent*i/steps:0)});
 const out=[];for(const x of ranges[0])for(const y of ranges[1])for(const z of ranges[2])out.push(add(centre,rotate(q,v(x,y,z))));
 return {centres:out,radius:r};
}

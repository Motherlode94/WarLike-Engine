// @ts-check
// FP.07 — Placement Footprint: the ground area an object occupies for placement, independent of its visual size
// (a building whose roof overhangs, a round tower, a diamond-shaped isometric house, an L-shaped wall). Shapes:
// rectangle, diamond, circle or (convex) polygon, with an offset, turned with the object. Used by the overlap test
// (placement.js placementBlockedBy — the editor brush, Placement.CanPlace / BlockedBy, the Placement Ghost
// Preview) and by the outline drawn on the ground. An object without this component keeps its historical footprint
// (its rectangle; in isometric 2D, the diamond under its foot): nothing changes for existing projects.
//
// Units: 3D in metres on the ground (x across, z forward, around the object's centre); 2D in scene pixels (x across,
// y down, around the object's foot — the middle of its bottom edge, the point that stands on a cell).

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
export const FOOTPRINT_SHAPES=Object.freeze(['rectangle','diamond','circle','polygon']);
export const defaultPlacementFootprint=()=>({enabled:true,shape:'rectangle',width:0,depth:0,radius:0,points:'',offsetX:0,offsetZ:0});
export const placementFootprintLabels=Object.freeze({enabled:'Actif',shape:'Forme',width:'Largeur (0 = celle de l’objet) · m en 3D, px en 2D',depth:'Profondeur (0 = celle de l’objet en 3D ; la moitié de la largeur en 2D, sol isométrique 2:1)',radius:'Rayon du cercle (0 = moitié du plus petit côté)',points:'Polygone · « x,z ; x,z ; … » autour du centre (3D) ou du pied (2D)',offsetX:'Décalage X',offsetZ:'Décalage Z (3D) / Y (2D)'});
export const placementFootprintOptions=Object.freeze({shape:[['rectangle','Rectangle'],['diamond','Losange'],['circle','Cercle'],['polygon','Polygone (convexe)']]});

/** @typedef {[number,number]} Point2 */
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;
/** The object has a custom footprint (an enabled Placement Footprint component). @param {any} o */
export const hasCustomFootprint=o=>on(o?.placementFootprint);

/** "x,z ; x,z" → points (finite pairs only, 64 at most). @param {any} text @returns {Point2[]} */
export function parseFootprintPoints(text){
 return String(text??'').split(';').slice(0,64).map(p=>p.split(',').map(Number)).filter(p=>p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>/** @type {Point2} */([p[0],p[1]]));
}
/** Convex hull (counter-clockwise, Andrew's monotone chain). @param {Point2[]} points @returns {Point2[]} */
export function convexHull(points){
 const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(p.length<3)return p;
 const cross=(/** @type {Point2} */o,/** @type {Point2} */a,/** @type {Point2} */b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 /** @type {Point2[]} */const lower=[],upper=[];
 for(const q of p){while(lower.length>=2&&cross(lower[lower.length-2],lower[lower.length-1],q)<=0)lower.pop();lower.push(q)}
 for(const q of [...p].reverse()){while(upper.length>=2&&cross(upper[upper.length-2],upper[upper.length-1],q)<=0)upper.pop();upper.push(q)}
 return [...lower.slice(0,-1),...upper.slice(0,-1)];
}
/** Problems of a Placement Footprint component (Inspector warnings; the footprint still works, explicitly degraded). @param {any} c */
export function inspectPlacementFootprint(c){
 if(!c||typeof c!=='object')return [];const out=[];
 if(!FOOTPRINT_SHAPES.includes(c.shape))out.push('Placement Footprint : forme inconnue, rectangle utilisé.');
 if(c.shape==='polygon'){const pts=parseFootprintPoints(c.points);
  if(pts.length<3)out.push('Placement Footprint : polygone de moins de 3 points, rectangle de l’objet utilisé.');
  else if(convexHull(pts).length<pts.length)out.push('Placement Footprint : polygone concave ou points en double, son enveloppe convexe est utilisée.')}
 for(const k of ['width','depth','radius'])if(c[k]!==undefined&&!(n(c[k])>=0))out.push('Placement Footprint : '+k+' doit être positif ou nul.');
 return out;
}

/**
 * The footprint polygon on the ground, or null for an object without a custom footprint. 3D: metres [x, z];
 * 2D: scene pixels [x, y]. Turned with the object (its yaw in 3D, its rotation in 2D).
 * @param {any} o @param {'2d'|'3d'|string} mode @returns {Point2[]|null}
 */
export function footprintPolygon(o,mode){
 if(!hasCustomFootprint(o))return null;
 const c=o.placementFootprint,three=mode==='3d';
 // Default size: 3D the object's ground rectangle; 2D its width by half of it (the 2:1 ground of isometric maps —
 // a sprite's height is visual, not ground).
 const W=three?Math.max(0,n(o.w,64))/64:Math.max(0,n(o.w,32)),D=three?Math.max(0,n(o.depth3d??o.h,64))/64:W/2;
 const w=n(c.width)>0?n(c.width):W,d=n(c.depth)>0?n(c.depth):D;
 /** @type {Point2[]} */let local;
 const shape=FOOTPRINT_SHAPES.includes(c.shape)?c.shape:'rectangle';
 if(shape==='diamond')local=[[0,-d/2],[w/2,0],[0,d/2],[-w/2,0]];
 else if(shape==='circle'){const r=n(c.radius)>0?n(c.radius):Math.min(w,d)/2,seg=24;local=Array.from({length:seg},(_,i)=>/** @type {Point2} */([Math.cos(i/seg*Math.PI*2)*r,Math.sin(i/seg*Math.PI*2)*r]))}
 else if(shape==='polygon'&&parseFootprintPoints(c.points).length>=3)local=convexHull(parseFootprintPoints(c.points));
 else local=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
 const ox=n(c.offsetX),oz=n(c.offsetZ);
 // Centre: 3D the object's ground centre (metres); 2D its foot (pixels). The polygon turns with the object, as
 // placement.js turns its rectangle (3D: angle −yaw; 2D: the sprite's rotation).
 const cx=three?n(o.x)/64+W/2:n(o.x)+n(o.w,32)/2,cz=three?n(o.y)/64+Math.max(0,n(o.depth3d??o.h,64))/64/2:n(o.y)+n(o.h,32);
 // 3D: the axes of placement.js footprint3d (angle −yaw: local x along (cos, −sin), local z along (sin, cos)), so a
 // default-size rectangle is exactly the historical one. 2D: the sprite's rotation (canvas, y down).
 const a=(three?-1:1)*n(o.rotation)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
 return local.map(([x,z])=>{const px=x+ox,pz=z+oz;return /** @type {Point2} */(three?[cx+px*cos+pz*sin,cz-px*sin+pz*cos]:[cx+px*cos-pz*sin,cz+px*sin+pz*cos])});
}

/**
 * Do two convex polygons overlap? Separating axes; edges that only touch (within `margin`) do not count — objects
 * can stand side by side.
 * @param {Point2[]} A @param {Point2[]} B @param {number} margin
 */
export function convexOverlap(A,B,margin){
 if(A.length<3||B.length<3)return false;
 for(const P of [A,B])for(let i=0;i<P.length;i++){
  const a=P[i],b=P[(i+1)%P.length],ax=-(b[1]-a[1]),ay=b[0]-a[0],l=Math.hypot(ax,ay);if(l<1e-12)continue;
  const nx=ax/l,ny=ay/l;let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;
  for(const q of A){const v=q[0]*nx+q[1]*ny;a0=Math.min(a0,v);a1=Math.max(a1,v)}
  for(const q of B){const v=q[0]*nx+q[1]*ny;b0=Math.min(b0,v);b1=Math.max(b1,v)}
  if(a1<=b0+margin||b1<=a0+margin)return false;
 }
 return true;
}

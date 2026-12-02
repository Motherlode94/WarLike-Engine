// Axis-aligned rounded rectangles: box r=0 (or Edge Radius), circle r=w/2, capsule r=min(w,h)/2.
// The same geometry drives swept motion, contacts and the editor overlay.
const number=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const present=c=>!!c&&typeof c==='object';
// Unity's Box, Circle and Capsule Collider 2D, in the order the solver looks for an object's body shape.
export const UNITY_SHAPE_COLLIDERS_2D=Object.freeze(['boxCollider2d','circleCollider2d','capsuleCollider2d']);
// A collider marked Used By Composite belongs to the Composite Collider 2D of its object or of a parent:
// it has no body shape of its own (without a composite above it, it does not collide).
const merged=(o,c)=>c.usedByComposite===true;
/**
 * The collider that gives an object its body shape, as one record the solver reads: the WarLike
 * Collider 2D of older scenes, else the first Box, Circle or Capsule Collider 2D that is not merged
 * into a Composite Collider 2D. Null when the object has none (Edge, Polygon, Custom, Composite and
 * Tilemap Collider 2D collide through their own segments or cells).
 */
export function collider2dOf(object){
 if(!object)return null;
 if(present(object.collider2d))return object.collider2d;
 for(const key of UNITY_SHAPE_COLLIDERS_2D){
  const c=object[key];if(!present(c)||merged(object,c))continue;
  const base={enabled:c.enabled!==false,isTrigger:c.isTrigger===true,offsetX:number(c.offsetX),offsetY:number(c.offsetY),layer:Number.isInteger(c.layer)?c.layer:0,mask:Number.isInteger(c.mask)?c.mask:4294967295,source:key};
  if(key==='boxCollider2d')return {...base,shape:'box',width:number(c.sizeX),height:number(c.sizeY),edgeRadius:Math.max(0,number(c.edgeRadius)),radius:0};
  if(key==='circleCollider2d')return {...base,shape:'circle',radius:Math.max(0,number(c.radius)),width:0,height:0};
  return {...base,shape:'capsule',width:number(c.sizeX),height:number(c.sizeY),direction:c.direction==='horizontal'?'horizontal':'vertical',radius:0};
 }
 return null;
}
export function colliderShape2d(object){
 const c=collider2dOf(object)||{};
 let w=Math.max(.01,number(c.width)>0?number(c.width):number(object.w,32));
 let h=Math.max(.01,number(c.height)>0?number(c.height):number(object.h,32));
 let x=number(object.x)+number(c.offsetX),y=number(object.y)+number(c.offsetY),r=0;
 if(c.shape==='circle'){
  r=number(c.radius)>0?Math.min(100000,number(c.radius)):Math.min(w,h)/2;
  x+=w/2-r;y+=h/2-r;w=h=2*r;
 }else if(c.shape==='capsule'){
  // Unity Capsule Collider 2D: Direction sets the long axis; the short side is the diameter.
  if(c.direction==='horizontal'){r=h/2;if(w<h){x-=(h-w)/2;w=h}}
  else if(c.direction==='vertical'){r=w/2;if(h<w){y-=(w-h)/2;h=w}}
  else r=Math.min(w,h)/2;
 }else if(number(c.edgeRadius)>0){
  // Box Collider 2D Edge Radius rounds the corners and grows the box by that radius.
  r=Math.min(100000,number(c.edgeRadius));x-=r;y-=r;w+=2*r;h+=2*r;
 }
 return {x,y,w,h,r,cx:x+w/2,cy:y+h/2};
}
function minkowski(a,b){return {x:a.cx-b.cx,y:a.cy-b.cy,hx:(a.w+b.w)/2-a.r-b.r,hy:(a.h+b.h)/2-a.r-b.r,r:a.r+b.r}}
export function colliderSeparation2d(a,b){
 const m=minkowski(a,b),x=Math.abs(m.x)-m.hx,y=Math.abs(m.y)-m.hy;
 return Math.hypot(Math.max(0,x),Math.max(0,y))+Math.min(Math.max(x,y),0)-m.r;
}
export function colliderDepenetration2d(a,b){
 const m=minkowski(a,b),qx=Math.max(0,Math.abs(m.x)-m.hx),qy=Math.max(0,Math.abs(m.y)-m.hy),length=Math.hypot(qx,qy);
 if(length>0){const depth=m.r-length;if(depth<=1e-6)return null;return {x:(m.x<0?-1:1)*qx/length*depth,y:(m.y<0?-1:1)*qy/length*depth}}
 const dx=m.hx+m.r-Math.abs(m.x),dy=m.hy+m.r-Math.abs(m.y);
 if(dx<=1e-6||dy<=1e-6)return null;
 return dx<dy?{x:(m.x<0?-1:1)*dx,y:0}:{x:0,y:(m.y<0?-1:1)*dy};
}
// Exact intersection interval for an axis-aligned sweep through the Minkowski
// rounded rectangle. Thin walls cannot be skipped at high speed.
export function colliderSweep2d(a,b,axis,desired){
 const m=minkowski(a,b),horizontal=axis==='x',position=horizontal?m.x:m.y;
 const off=Math.max(0,Math.abs(horizontal?m.y:m.x)-(horizontal?m.hy:m.hx));
 if(m.r>0&&off>=m.r-1e-7)return desired;
 if(off>m.r+1e-7||m.r===0&&off>0)return desired;
 const half=(horizontal?m.hx:m.hy)+Math.sqrt(Math.max(0,m.r*m.r-off*off));
 // Tangential travel along a flat edge is allowed.
 if(m.r===0&&Math.abs(horizontal?m.y:m.x)>=(horizontal?m.hy:m.hx)-1e-7)return desired;
 if(desired>0&&position<=-half+1e-6)return Math.min(desired,Math.max(0,-half-position));
 if(desired<0&&position>=half-1e-6)return Math.max(desired,Math.min(0,half-position));
 return desired;
}

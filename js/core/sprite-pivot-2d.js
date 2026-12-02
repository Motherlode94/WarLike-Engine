// Normalized pivot within the unrotated sprite rectangle; legacy sprites default to center.
const unit=v=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(1,v)):.5;
export function spritePivot2d(o){return {x:Number(o.x)+Number(o.w)*unit(o.spriteRenderer2d?.pivotX),y:Number(o.y)+Number(o.h)*unit(o.spriteRenderer2d?.pivotY)}}
export function spriteCenterOffset2d(o){const p=spritePivot2d(o),dx=Number(o.x)+Number(o.w)/2-p.x,dy=Number(o.y)+Number(o.h)/2-p.y,a=(Number(o.rotation)||0)*Math.PI/180;return {x:Math.cos(a)*dx-Math.sin(a)*dy-dx,y:Math.sin(a)*dx+Math.cos(a)*dy-dy}}
export function visiblePivot2d(data,width,height){let l=width,r=-1,t=height,b=-1;for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(data[(y*width+x)*4+3]>16){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}return r<0?null:{x:(l+r+1)/(2*width),y:(t+b+1)/(2*height)}}
// ---- One pose for every 2D system (SP.02) ----
// A 2D object is its unrotated rectangle (x, y, w, h) turned by `rotation` degrees about
// its sprite pivot: the renderer, Rapier, the editor picking, the hierarchy and the
// Unity transform of scripts all read the geometry below.
const num=v=>Number(v)||0;
export function spritePivotUnit2d(o){return {x:unit(o?.spriteRenderer2d?.pivotX),y:unit(o?.spriteRenderer2d?.pivotY)}}
/** World point of a point given in pixels from the rectangle's top-left corner, as drawn. */
export function spriteLocalToWorld2d(o,lx,ly){const p=spritePivot2d(o),a=num(o.rotation)*Math.PI/180,dx=num(o.x)+lx-p.x,dy=num(o.y)+ly-p.y;return {x:p.x+Math.cos(a)*dx-Math.sin(a)*dy,y:p.y+Math.sin(a)*dx+Math.cos(a)*dy}}
/** Inverse of spriteLocalToWorld2d. */
export function spriteWorldToLocal2d(o,point){const p=spritePivot2d(o),a=-num(o.rotation)*Math.PI/180,dx=num(point.x)-p.x,dy=num(point.y)-p.y;return {x:p.x+Math.cos(a)*dx-Math.sin(a)*dy-num(o.x),y:p.y+Math.sin(a)*dx+Math.cos(a)*dy-num(o.y)}}
/** Is the world point inside the drawn (rotated) sprite rectangle? */
export function spriteContains2d(o,point){const l=spriteWorldToLocal2d(o,point),e=1e-6;return l.x>=-e&&l.y>=-e&&l.x<=num(o.w)+e&&l.y<=num(o.h)+e}
export function spriteCorners2d(o){const w=num(o.w),h=num(o.h);return [[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>spriteLocalToWorld2d(o,x,y))}
/** Axis-aligned box around the drawn sprite: {x,y,w,h}. Equals the rectangle when not rotated. */
export function spriteBounds2d(o){if(!num(o.rotation))return {x:num(o.x),y:num(o.y),w:num(o.w),h:num(o.h)};const c=spriteCorners2d(o),xs=c.map(p=>p.x),ys=c.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}}
/** Centre of the drawn sprite (differs from the rectangle centre when turned about another pivot). */
export function spriteVisualCenter2d(o){return spriteLocalToWorld2d(o,num(o.w)/2,num(o.h)/2)}
/**
 * Changes the pivot without moving the drawn sprite: the rectangle shifts so the new pivot
 * stays where it was drawn. Unturned sprites keep x and y.
 */
export function setSpritePivot2d(o,px,py){
 const x=unit(px),y=unit(py),at=spriteLocalToWorld2d(o,num(o.w)*x,num(o.h)*y);
 o.spriteRenderer2d??={enabled:true};o.spriteRenderer2d.pivotX=x;o.spriteRenderer2d.pivotY=y;
 if(num(o.rotation)){o.x=at.x-num(o.w)*x;o.y=at.y-num(o.h)*y}
 return o;
}
/**
 * After a resize, places the rectangle so the point at unit coordinates (ax, ay) of the
 * sprite stays where it was drawn in `before` ({x,y,w,h,rotation} with the same pivot).
 */
export function keepSpritePoint2d(o,before,ax,ay){
 const ref={...before,spriteRenderer2d:o.spriteRenderer2d},at=spriteLocalToWorld2d(ref,num(before.w)*ax,num(before.h)*ay);
 const u=spritePivotUnit2d(o),a=num(o.rotation)*Math.PI/180,dx=(ax-u.x)*num(o.w),dy=(ay-u.y)*num(o.h);
 o.x=at.x-(Math.cos(a)*dx-Math.sin(a)*dy)-num(o.w)*u.x;o.y=at.y-(Math.sin(a)*dx+Math.cos(a)*dy)-num(o.h)*u.y;
 return o;
}

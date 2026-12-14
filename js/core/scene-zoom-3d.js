// ED.SC.02 — Scene View zoom toward the pointer.
// Scaling the orbit rig about the world point under the cursor keeps that point on
// the same pixel: eye, target and radius all scale by the same factor around it.
// Pure functions plus a small smoother; nothing here allocates while the mouse moves.
const MAX_REACH=40; // anchor never farther than this many orbit radii from the eye

/** World point under the cursor: ray ∩ plane y = target.y, else the point at orbit distance. */
export function zoomAnchor3d(ray,view,out=[0,0,0]){
 const o=ray.origin,d=ray.direction,r=Math.max(1e-6,Number(view.radius)||1);
 const dy=d[1];let t=NaN;
 if(Math.abs(dy)>1e-5){t=(view.target[1]-o[1])/dy}
 if(!(t>0&&t<=r*MAX_REACH))t=r;
 out[0]=o[0]+d[0]*t;out[1]=o[1]+d[1]*t;out[2]=o[2]+d[2]*t;return out;
}

/** Scales the rig about `anchor`. Returns the factor actually applied (1 when clamped). */
export function zoomAboutAnchor3d(view,anchor,factor,min,max){
 const r=Number(view.radius)||1,next=Math.min(max,Math.max(min,r*factor)),f=next/r;
 if(f===1)return 1;
 const t=view.target;
 t[0]=anchor[0]+(t[0]-anchor[0])*f;t[1]=anchor[1]+(t[1]-anchor[1])*f;t[2]=anchor[2]+(t[2]-anchor[2])*f;
 view.radius=next;return f;
}

/**
 * Spreads wheel zoom over a few frames. The pending amount is a log-scale zoom, so the
 * result does not depend on the frame rate and many small steps equal one large one.
 */
export function createZoomSmoother3d({tau=.07,epsilon=1e-4}={}){
 let pending=0;const anchor=[0,0,0];
 return {
  get active(){return pending!==0},
  push(logDelta,point){pending+=logDelta;anchor[0]=point[0];anchor[1]=point[1];anchor[2]=point[2]},
  cancel(){pending=0},
  /** apply(factor, anchor) is called once per advance; returns true while more work remains. */
  advance(dt,apply){
   if(pending===0)return false;
   const k=1-Math.exp(-Math.max(0,dt)/tau);let step=pending*k;
   if(Math.abs(pending)<epsilon||Math.abs(pending-step)<epsilon)step=pending;
   pending-=step;if(Math.abs(pending)<epsilon)pending=0;
   apply(Math.exp(step),anchor);return pending!==0;
  },
 };
}

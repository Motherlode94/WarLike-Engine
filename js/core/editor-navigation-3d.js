// ED.SC.01 / ED.SC.03 — Scene View orbit / look / dolly / pan input, as pure functions.
// The handler used to read the canvas rectangle and build the camera pose on every
// pointermove, including plain hovering, although these three gestures only need the
// pointer delta since pointerdown. Angles are absolute from the drag start (no drift).
export const ORBIT_RATE=.009,PITCH_LIMIT=Math.PI/2,DOLLY_RATE=.01,MOVED_PIXELS=4,PAN_GAIN=1.9,PAN_MIN_HEIGHT=180;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

/** Yaw and pitch after a pointer delta of (dx, dy) pixels from the drag start. */
export function orbitAngles3d(start,dx,dy,out={yaw:0,pitch:0}){
 out.yaw=start.yaw-dx*ORBIT_RATE;
 out.pitch=clamp(start.pitch+dy*ORBIT_RATE,-PITCH_LIMIT,PITCH_LIMIT);
 return out;
}
/** Fly-look: the eye stays fixed, the target swings around it at the drag's radius. */
export function lookTarget3d(eye,radius,yaw,pitch,out=[0,0,0]){
 const c=radius*Math.cos(pitch);
 out[0]=eye[0]-c*Math.sin(yaw);out[1]=eye[1]-radius*Math.sin(pitch);out[2]=eye[2]-c*Math.cos(yaw);
 return out;
}
/**
 * Pan: the target slides along the camera's screen axes. `right` and `up` are the camera
 * vectors captured at pointerdown (a pan never turns the camera), so no pose is rebuilt.
 */
export function panTarget3d(base,right,up,dx,dy,amount,out=[0,0,0]){
 const rx=-dx*amount,uy=dy*amount;
 out[0]=base[0]+(right[0]*rx+up[0]*uy);out[1]=base[1]+(right[1]*rx+up[1]*uy);out[2]=base[2]+(right[2]*rx+up[2]*uy);
 return out;
}
export const dollyRadius3d=(startRadius,dy,min,max)=>clamp(startRadius*Math.exp(dy*DOLLY_RATE),min,max);

/**
 * Applies an orbit / look / dolly / pan move to `view`. Returns false for any other gesture so the
 * caller can run its general path (marquee, drag to move) which does need the camera.
 */
export function applyNavigationMove3d(drag,clientX,clientY,view,limits){
 const nav=drag.nav;
 if(nav!=='orbit'&&nav!=='look'&&nav!=='dolly'&&!(nav==='pan'&&drag.right&&drag.up))return false;
 const dx=clientX-drag.cx,dy=clientY-drag.cy;
 if(Math.hypot(dx,dy)>MOVED_PIXELS)drag.moved=true;
 if(nav==='pan'){view.target=panTarget3d(drag.target,drag.right,drag.up,dx,dy,view.radius/Math.max(PAN_MIN_HEIGHT,drag.h)*PAN_GAIN);return true}
 if(nav==='dolly'){view.radius=dollyRadius3d(drag.radius,dy,limits.min,limits.max);return true}
 orbitAngles3d(drag,dx,dy,view);
 if(nav==='look')view.target=lookTarget3d(drag.eye,drag.radius,view.yaw,view.pitch);
 return true;
}

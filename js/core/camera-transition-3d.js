// Native Camera3D blending: a visual transition, never a second camera system.
import {slerpQuaternion3,quaternionRotate3} from './math-kernel.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const vec=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const norm=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Convert [right, up, -forward] to a rotation. Choose the largest quaternion
// component so opposing shots and 180-degree rolls keep a well-defined basis.
function shotRotation(pose){
 const f=norm(pose.forward);
 const hint=pose.up||(Math.abs(f[1])>.999?[0,0,1]:[0,1,0]);
 const r=norm(cross(f,hint)),u=cross(r,f),z=f.map(v=>-v);
 const trace=r[0]+u[1]+z[2];
 if(trace>0)return [u[2]-z[1],z[0]-r[2],r[1]-u[0],1+trace];
 if(r[0]>=u[1]&&r[0]>=z[2])return [1+2*r[0]-trace,r[1]+u[0],r[2]+z[0],u[2]-z[1]];
 if(u[1]>=z[2])return [r[1]+u[0],1+2*u[1]-trace,u[2]+z[1],z[0]-r[2]];
 return [r[2]+z[0],u[2]+z[1],1+2*z[2]-trace,r[1]-u[0]];
}
export const blendCameraPose3d=(from,to,ratio)=>{
 if(!from||!to)return to||from||null;
 const t=clamp(Number.isFinite(ratio)?ratio:1,0,1);
 const eye=vec(from.eye,to.eye,t);
 const q=slerpQuaternion3(shotRotation(from),shotRotation(to),t);
 const forward=quaternionRotate3(q,[0,0,-1]);
 const right=quaternionRotate3(q,[1,0,0]),up=quaternionRotate3(q,[0,1,0]);
 return {eye,forward,right,up,
  fieldOfView:(from.fieldOfView||60)+((to.fieldOfView||60)-(from.fieldOfView||60))*t,
  projection:t<.5?from.projection:to.projection,
  orthographicSize:(from.orthographicSize||5)+((to.orthographicSize||5)-(from.orthographicSize||5))*t,
  nearClip:(from.nearClip||.1)+((to.nearClip||.1)-(from.nearClip||.1))*t,
  farClip:(from.farClip||1000)+((to.farClip||1000)-(from.farClip||1000))*t};
};
export class CameraTransition3d {
 constructor(){this.reset()}
 reset(){this.activeId=null;this.from=null;this.elapsed=0;this.last=null}
 // previous: the view drawn until now when no Scene Camera was driving it (the default game camera).
 update(camera,desired,dt,{previous=null}={}){
  if(!desired){this.reset();return null}
  const id=camera?String(camera.id)+':'+String(camera.sceneCamera3d?.mode||'fixed'):null;
  if(this.activeId!==id){
   // A Timeline shot written with its own blend time (« ~1.5 ») glides from the view the player was
   // looking at, whatever drew it. A camera's own « transition » setting still plays between Scene Cameras only.
   this.from=this.last||(camera?._timelineShot&&camera._timelineBlend>0&&previous?.eye&&previous.forward?previous:null);
   this.activeId=id;this.elapsed=0;
  }
  // A Timeline shot may carry its own blend time (« ~1.5 » on the camera track); it wins over the camera's setting.
  const duration=clamp(Number(camera?._timelineShot&&camera._timelineBlend!==undefined?camera._timelineBlend:camera?.sceneCamera3d?.transitionDuration)||0,0,5);
  if(!this.from||duration===0){this.from=null;this.last=desired;return desired}
  this.elapsed+=clamp(Number(dt)||0,0,.1);
  const u=clamp(this.elapsed/duration,0,1);
  const eased=u*u*(3-2*u);
  this.last=blendCameraPose3d(this.from,desired,eased);
  if(u===1)this.from=null;
  return this.last;
 }
}
export const sceneCameraTargets3d=(entities,camera)=>[
 {id:0,name:'Auto · joueur',type:'auto'},
 ...(entities||[]).filter(o=>o&&o!==camera&&Number.isSafeInteger(o.id)&&o.id>0)
 .map(o=>({id:o.id,name:String(o.name||'GameObject'),type:String(o.type||'object')}))
];

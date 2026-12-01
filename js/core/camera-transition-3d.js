// Native Camera3D blending: a visual transition, never a second camera system.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const vec=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const norm=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const blendCameraPose3d=(from,to,ratio)=>{
 if(!from||!to)return to||from||null;
 const t=clamp(Number.isFinite(ratio)?ratio:1,0,1);
 const eye=vec(from.eye,to.eye,t);
 const forward=norm(vec(from.forward,to.forward,t));
 // Blend the up vector too so rolled cameras (Transform Z) transition smoothly.
 const upHint=from.up&&to.up?norm(vec(from.up,to.up,t)):[0,1,0];
 let right=norm(cross(forward,upHint));
 if(Math.hypot(...cross(forward,upHint))<1e-6)right=norm(vec(from.right,to.right,t));
 const up=norm(cross(right,forward));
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

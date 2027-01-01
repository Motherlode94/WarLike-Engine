// Explicit authoring-only Camera component. This is a scene-view preview,
// not a replacement for the runtime camera/CameraRig or a virtual Unity Camera.
import {cameraLens3d,cameraBasis3d,sceneCameraView} from './scene-camera-3d.js';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const defaultEditorCamera3d=()=>({projection:'perspective',fieldOfView:60,orthographicSize:5,near:.1,far:1000,previewDistance:16,showFrustum:true});
export function editorCameraSettings3d(value={}){
 const base=defaultEditorCamera3d(),src=value&&typeof value==='object'?value:{};
 const finite=(name,min,max)=>Number.isFinite(Number(src[name]))?clamp(Number(src[name]),min,max):base[name];
 const near=finite('near',.01,1000);
 return {projection:src.projection==='orthographic'?'orthographic':'perspective',
  fieldOfView:finite('fieldOfView',1,179),orthographicSize:finite('orthographicSize',.1,100),
  near,far:Math.max(near+.01,finite('far',.02,1000000)),
  previewDistance:finite('previewDistance',.1,100),
  showFrustum:src.showFrustum!==false};
}
// Read the same sceneCamera3d lens used in Play. Legacy editor-only fields remain readable.
export function nativeCameraFrustumSettings(value={}){
 // Same lens as Play: the frustum can no longer disagree with the render.
 const lens=cameraLens3d(value);
 return {...editorCameraSettings3d({...value,near:lens.nearClip,far:lens.farClip}),projection:lens.projection,fieldOfView:lens.fieldOfView,orthographicSize:lens.orthographicSize,near:lens.nearClip,far:lens.farClip};
}
// Frustum of a scene Camera entity, oriented exactly like the Play camera.
export function sceneCameraFrustum3d(entity,aspect=16/9,entities=[]){
 if(!entity?.sceneCamera3d)throw Error('Camera requise');
 const view=entity.sceneCamera3d.mode==='cinematic'?sceneCameraView(entity,entities,{aspect}):null;
 const origin=view?.eye||[(Number(entity.x)||0)/64,Number(entity.elevation3d)||0,(Number(entity.y)||0)/64];
 if(origin.some(n=>!Number.isFinite(n))||!Number.isFinite(aspect)||aspect<=0)throw Error('Paramètres de caméra invalides');
 const c=nativeCameraFrustumSettings(entity.sceneCamera3d),{forward,up,right}=view||cameraBasis3d(entity);
 if(view)c.orthographicSize=view.orthographicSize;
 const depth=Math.max(c.near+.01,Math.min(c.far,c.previewDistance));
 const plane=d=>{
  const halfHeight=c.projection==='orthographic'?c.orthographicSize:Math.tan(c.fieldOfView*Math.PI/360)*d,halfWidth=halfHeight*aspect;
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>origin.map((o,i)=>o+forward[i]*d+right[i]*sx*halfWidth+up[i]*sy*halfHeight));
 };
 return {near:plane(c.near),far:plane(depth),origin,settings:c,previewFar:depth};
}
export function cameraFrustumCorners3d(origin,rotation,settings,aspect=16/9){
 const c=nativeCameraFrustumSettings(settings);
 if(!Array.isArray(origin)||origin.length!==3||origin.some(n=>!Number.isFinite(n))||!Number.isFinite(aspect)||aspect<=0)throw Error('Paramètres de caméra invalides');
 const degrees=Array.isArray(rotation)&&rotation.length===3?rotation:[0,0,0];
 const [pitch,yaw,roll]=degrees.map(n=>(Number.isFinite(n)?n:0)*Math.PI/180);
 // Rotations local-to-world: Rx → Ry → Rz, forward points towards local -Z.
 const transform=([x,y,z])=>{
  let yy=y*Math.cos(pitch)-z*Math.sin(pitch),zz=y*Math.sin(pitch)+z*Math.cos(pitch);
  let xx=x*Math.cos(yaw)+zz*Math.sin(yaw);zz=-x*Math.sin(yaw)+zz*Math.cos(yaw);
  return [origin[0]+xx*Math.cos(roll)-yy*Math.sin(roll),origin[1]+xx*Math.sin(roll)+yy*Math.cos(roll),origin[2]+zz];
 };
 const depth=Math.max(c.near+.01,Math.min(c.far,c.previewDistance));
 const plane=d=>{
  const halfHeight=c.projection==='orthographic'?c.orthographicSize:Math.tan(c.fieldOfView*Math.PI/360)*d;
  const halfWidth=halfHeight*aspect;
  return [[-halfWidth,-halfHeight,-d],[halfWidth,-halfHeight,-d],[halfWidth,halfHeight,-d],[-halfWidth,halfHeight,-d]].map(transform);
 };
 return {near:plane(c.near),far:plane(depth),origin:origin.slice(),settings:c,previewFar:depth};
}

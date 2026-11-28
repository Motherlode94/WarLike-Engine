// Native Camera component: mouse yaw/pitch are shared by first- and third-person play.
// A scene without a Camera continues to use WarLike's existing legacy camera rig.
import {cameraPose} from './play-camera.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {quaternionRotate3} from './math-kernel.js';

export const defaultSceneCamera=()=>({
 enabled:true,priority:0,mode:'thirdPerson',targetId:0,
 distance:4.8,height:1.5,shoulderOffset:0,
 fieldOfView:60,nearClip:.3,farClip:1000,
 clearFlags:'skybox',depth:0,
 // Transform rotation follows Unity: same Y as a GameObject = same facing,
 // +Y turns right, +X looks down, Z rolls. Absent = legacy mirrored yaw.
 orientation:'unity'
});
// One lens for Play, the Scene frustum, the preview and the Inspector.
// Ranges follow Unity's Camera: FOV 1–179°, 0 < near < far.
export const cameraLensLimits3d=Object.freeze({fieldOfView:[1,179],nearClip:[.01,1000],farClip:[.02,1000000],orthographicSize:[.01,100000]});
export function cameraLens3d(settings={}){
 const src=settings&&typeof settings==='object'?settings:{},L=cameraLensLimits3d;
 const pick=(key,fallback,alias)=>{const v=Number(src[key]??(alias?src[alias]:undefined));return Number.isFinite(v)?clamp(v,L[key][0],L[key][1]):fallback};
 // Missing near keeps the legacy runtime fallback (0.1); new cameras store 0.3.
 const nearClip=pick('nearClip',.1,'near');
 const farClip=Math.max(nearClip+.01,pick('farClip',1000,'far'));
 return {projection:src.projection==='orthographic'?'orthographic':'perspective',
  fieldOfView:pick('fieldOfView',60),orthographicSize:pick('orthographicSize',5),nearClip,farClip};
}
export const cameraUsesUnityOrientation=camera=>camera?.sceneCamera3d?.orientation==='unity';
// Legacy cameras looked along (-sin r, -cos r): the mirror of a GameObject.
// Object yaw 180 - r reproduces that view exactly (pitch is already Unity-like).
// Range (-180, 180], like the values Unity's Inspector shows.
const wrapDegrees=value=>{const v=((finite(value,0)+180)%360+360)%360-180;return v===-180?180:Object.is(v,-0)?0:v};
export function unityCameraEuler(camera){
 const rotation=cameraUsesUnityOrientation(camera)?finite(camera?.rotation,0):wrapDegrees(180-finite(camera?.rotation,0));
 // Legacy Play ignored roll; keep the legacy render identical.
 const roll=cameraUsesUnityOrientation(camera)?finite(camera?.rotationZ3d,0):0;
 return {rotation,rotationX3d:finite(camera?.rotationX3d,0),rotationZ3d:roll};
}
// Camera basis from the same quaternion as every GameObject: local +Z forward.
export function cameraBasis3d(camera){
 const q=rotationQuaternion3d(unityCameraEuler(camera)),Q=[q.x,q.y,q.z,q.w];
 const forward=quaternionRotate3(Q,[0,0,1]),up=quaternionRotate3(Q,[0,1,0]);
 const right=[forward[1]*up[2]-forward[2]*up[1],forward[2]*up[0]-forward[0]*up[2],forward[0]*up[1]-forward[1]*up[0]];
 return {forward,up,right};
}
// Versioned, idempotent data migration: rewrites legacy rotation values into the
// Unity convention without changing what the camera shows. Returns true if changed.
export function migrateSceneCamera3d(entity){
 const settings=entity?.sceneCamera3d;
 if(!settings||typeof settings!=='object'||settings.orientation==='unity')return false;
 const euler=unityCameraEuler(entity);
 if(finite(entity.rotationZ3d,0)!==0)settings.legacyIgnoredRoll=finite(entity.rotationZ3d,0);
 entity.rotation=euler.rotation;entity.rotationZ3d=0;
 settings.orientation='unity';
 return true;
}
export function migrateSceneCameras3d(entities){
 let changed=0;for(const entity of Array.isArray(entities)?entities:[])if(migrateSceneCamera3d(entity))changed++;
 return changed;
}
const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const rad=Math.PI/180;
export function activeSceneCamera(entities){
 return (entities||[])
  .filter(e=>e?.sceneCamera3d?.enabled!==false&&e?.sceneCamera3d&&e.enabled!==false)
  .sort((a,b)=>(finite(b.sceneCamera3d.priority,0)-finite(a.sceneCamera3d.priority,0))||a.id-b.id)[0]||null;
}
// Explicit authoring action: link the existing active camera without touching its
// authored FOV, clipping, transform, other cameras or any actor settings.
export function linkActorSceneCamera(entities,actor){
 if(!actor||!entities?.includes(actor)||!actor.cameraRig)return null;
 const camera=activeSceneCamera(entities);if(!camera||camera===actor)return null;
 const rig=actor.cameraRig;
 Object.assign(camera.sceneCamera3d,{mode:rig.mode==='firstPerson'?'firstPerson':'thirdPerson',targetId:actor.id,
  distance:clamp(finite(rig.distance,4.8),.3,40),height:clamp(finite(rig.height,1.5),-5,12),shoulderOffset:clamp(finite(rig.shoulderOffset,0),-3,3)});
 return camera;
}
export function cameraTargetEntity(camera,entities){
 if(!camera?.sceneCamera3d)return null;
 const id=Number(camera.sceneCamera3d.targetId);
 return (entities||[]).find(e=>e!==camera&&id>0&&e.id===id)||
  (entities||[]).find(e=>e!==camera&&(e.playable3d===true||e.type==='player'))||null;
}
export function sceneCameraView(camera,entities,{yaw=0,pitch=0}={}){
 if(!camera?.sceneCamera3d)return null;
 const settings=camera.sceneCamera3d;
 // Both FPS and TPS share the same look vector and therefore movement heading.
 const safeYaw=finite(yaw,0),safePitch=clamp(finite(pitch,0),-1.48,1.48);
 const forward=[
  -Math.sin(safeYaw)*Math.cos(safePitch),
  -Math.sin(safePitch),
  -Math.cos(safeYaw)*Math.cos(safePitch)
 ];
 const position=[finite(camera.x,0)/64,finite(camera.elevation3d,0),finite(camera.y,0)/64];
 let target=null;
 const mode=settings.mode==='follow'?'thirdPerson':settings.mode; // migration alias
 // Preserve the input heading independently of camera pitch, boom height and shoulder offset.
 // The rendered look vector still points from the real camera eye to its target.
 if(['firstPerson','thirdPerson'].includes(mode)){
  const actor=cameraTargetEntity(camera,entities);
  if(actor){
   const center=[
    finite(actor.x,0)/64+finite(actor.w,0)/128,
    finite(actor.elevation3d,0)+finite(actor.h,0)/64*(mode==='firstPerson'?.85:.65),
    finite(actor.y,0)/64+finite(actor.depth3d??actor.h,0)/128
   ];
   if(mode==='firstPerson'){
    position.splice(0,3,...center);
    target=center.map((n,i)=>n+forward[i]);
   }else{
    // Orbit around the target: mouse yaw rotates the boom as well as look.
    const distance=clamp(finite(settings.distance,4.8),.3,40);
    const height=clamp(finite(settings.height,1.5),-5,12);
    const shoulder=clamp(finite(settings.shoulderOffset,0),-3,3);
    const right=[Math.cos(safeYaw),0,-Math.sin(safeYaw)];
    const eye=center.map((n,i)=>n-forward[i]*distance+right[i]*shoulder);
    eye[1]+=height;
    position.splice(0,3,...eye);
    target=center;
   }
  }
 }
 if(!target){
  const basis=cameraBasis3d(camera);
  const lens=cameraLens3d(settings);
  return {eye:position,forward:basis.forward,right:basis.right,up:basis.up,headingYaw:null,...lens};
 }
 if(Math.hypot(...target.map((n,i)=>n-position[i]))<1e-5)return null;
 const pose=cameraPose(target,position);
 return {...pose,
  headingYaw:['firstPerson','thirdPerson'].includes(mode)?safeYaw:null,
  ...cameraLens3d(settings)};
}
export function cameraMovementYaw(view){
 if(!view)return null;
 if(Number.isFinite(view.headingYaw))return view.headingYaw;
 return Math.atan2(-view.forward[0],-view.forward[2]);
}

// Native Camera component: mouse yaw/pitch are shared by first- and third-person play.
// A scene without a Camera continues to use WarLike's existing legacy camera rig.
import {underInactiveParent} from './active-hierarchy.js';
import {cameraPose,cameraDamping,cameraObstacleForEntity,resolveCameraBoom} from './play-camera.js';
import {STRATEGY_MODES_3D,strategyView3d} from './strategy-camera.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {quaternionRotate3} from './math-kernel.js';
import {hasTag} from './object-tags.js';

export const defaultSceneCamera=()=>({
 enabled:true,priority:0,mode:'thirdPerson',targetId:0,
 distance:4.8,height:1.5,shoulderOffset:0,
 fieldOfView:60,nearClip:.3,farClip:1000,
 clearFlags:'skybox',depth:0,backgroundColor:'#314d79',
 viewportRect:{x:0,y:0,w:1,h:1},
 // false: Cinemachine-like virtual camera (highest priority drives the view).
 // true: independent Unity Camera rendered in addition, ordered by Depth.
 independent:false,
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
export const clearFlagModes3d=Object.freeze(['skybox','solidColor','depthOnly','dontClear']);
const hexColor=value=>{const m=/^#([0-9a-f]{6})$/i.exec(String(value||''));const v=m?m[1]:'314d79';return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255)};
// Output of a Unity Camera: normalized Viewport Rect (origin bottom-left, like
// Unity and WebGL), Clear Flags, Background colour and Depth (draw order).
export function cameraOutput3d(camera){
 const s=camera?.sceneCamera3d||{},r=s.viewportRect&&typeof s.viewportRect==='object'?s.viewportRect:{};
 const x0=clamp(finite(r.x,0),0,1),y0=clamp(finite(r.y,0),0,1);
 const x1=clamp(x0+Math.max(0,finite(r.w,1)),0,1),y1=clamp(y0+Math.max(0,finite(r.h,1)),0,1);
 return {rect:{x:x0,y:y0,w:x1-x0,h:y1-y0},clearFlags:clearFlagModes3d.includes(s.clearFlags)?s.clearFlags:'skybox',
  background:hexColor(s.backgroundColor),depth:finite(s.depth,0),independent:s.independent===true};
}
export const isFullViewport3d=rect=>rect.x<=1e-6&&rect.y<=1e-6&&rect.w>=1-1e-6&&rect.h>=1-1e-6;
// Pixel rectangle in a drawing buffer (WebGL convention: origin bottom-left).
export function viewportPixels3d(rect,width,height){
 const x=Math.round(rect.x*width),y=Math.round(rect.y*height);
 return {x,y,width:Math.max(0,Math.round((rect.x+rect.w)*width)-x),height:Math.max(0,Math.round((rect.y+rect.h)*height)-y)};
}
// Every camera that renders this frame, in Unity order (low Depth first):
// the live virtual camera plus enabled independent cameras.
export function renderingCameras3d(entities,live=activeSceneCamera(entities)){
 const list=(entities||[]).filter(e=>e?.sceneCamera3d&&e.enabled!==false&&e.sceneCamera3d.enabled!==false&&(e===live||e.sceneCamera3d.independent===true)&&!cameraRenderTextureSettings3d(e));
 return list.map(entity=>({entity,live:entity===live,...cameraOutput3d(entity)}))
  .sort((a,b)=>a.depth-b.depth||(a.live?-1:b.live?1:0)||a.entity.id-b.entity.id)
  .filter(c=>c.rect.w>0&&c.rect.h>0);
}
// Parts of rectangle a not covered by b (up to four bands), in pixels.
export function subtractRect(a,b){
 const ax1=a.x+a.width,ay1=a.y+a.height,bx1=b.x+b.width,by1=b.y+b.height;
 if(b.x>=ax1||bx1<=a.x||b.y>=ay1||by1<=a.y)return [a];
 const out=[],ix0=Math.max(a.x,b.x),ix1=Math.min(ax1,bx1),iy0=Math.max(a.y,b.y),iy1=Math.min(ay1,by1);
 if(iy0>a.y)out.push({x:a.x,y:a.y,width:a.width,height:iy0-a.y});
 if(iy1<ay1)out.push({x:a.x,y:iy1,width:a.width,height:ay1-iy1});
 if(ix0>a.x)out.push({x:a.x,y:iy0,width:ix0-a.x,height:iy1-iy0});
 if(ix1<ax1)out.push({x:ix1,y:iy0,width:ax1-ix1,height:iy1-iy0});
 return out.filter(r=>r.width>0&&r.height>0);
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
 // A Timeline camera shot (Cinemachine Track) is live while its clip plays.
 const shot=(entities||[]).find(e=>e?._timelineShot&&e.sceneCamera3d&&e.enabled!==false);if(shot)return shot;
 return (entities||[])
  .filter(e=>e?.sceneCamera3d?.enabled!==false&&e?.sceneCamera3d&&e.enabled!==false&&e.sceneCamera3d.independent!==true&&!underInactiveParent(e,entities))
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
  (entities||[]).find(e=>e!==camera&&hasTag(e,'Player'))||
  (entities||[]).find(e=>e!==camera&&(e.playable3d===true||e.type==='player'))||null;
}
// FIX.CAMERA.01: where a camera object looks on its own (yaw, pitch as sceneCameraView reads them). Outside Play nothing drives the
// look of a first / third person camera, so the Game view uses this — never the editor's orbit.
export function cameraOwnLook(camera){
 const f=cameraBasis3d(camera).forward;
 return {yaw:Math.atan2(-f[0],-f[2]),pitch:Math.asin(clamp(-f[1],-1,1))};
}
// Cinematic controller. Only the settings belong to a scene. A viewport owns its
// history and advances it once per Play frame. Inspector reads are stateless.
export const cinematicRanges3d=Object.freeze({
 distance:[8,.3,5000,.1],yaw:[0,-360,360,1],pitch:[18,-85,85,1],
 orbitSpeed:[20,-360,360,1],offsetY:[0,-100,100,.1],
 damping:[.22,0,5,.01],deadZone:[0,0,50,.05],lookAhead:[0,0,2,.05]
});
export function cinematicSettings3d(raw){
 const s={shot:['orbit','duo','aim'].includes(raw?.shot)?raw.shot:'follow',
  targetId:Number.isSafeInteger(raw?.targetId)&&raw.targetId>0?raw.targetId:0,
  collision:raw?.collision!==false};
 for(const [key,[fallback,min,max]] of Object.entries(cinematicRanges3d))
  s[key]=clamp(finite(raw?.[key]??fallback,fallback),min,max);
 return s;
}
function subjectBounds(actor){
 const x=finite(actor.w,0)/128,y=finite(actor.h,0)/128,z=finite(actor.depth3d??actor.h,0)/128;
 return {center:[finite(actor.x,0)/64+x,finite(actor.elevation3d,0)+y,finite(actor.y,0)/64+z],
  radius:Math.hypot(x,y,z)};
}
const difference=(a,b)=>a.map((v,i)=>v-b[i]);
function cinematicView(camera,entities,{tracking={},dt=0,aspect=16/9,solid}){
 const config=camera.sceneCamera3d,s=cinematicSettings3d(config.cinematic),lens=cameraLens3d(config);
 const valid=e=>e&&e!==camera&&e.enabled!==false&&!e._sequenceDestroyed&&!underInactiveParent(e,entities);
 const subject=cameraTargetEntity(camera,entities);
 const origin=[finite(camera.x,0)/64,finite(camera.elevation3d,0),finite(camera.y,0)/64];
 // A deleted explicit target must never silently select an unrelated Player.
 if(!valid(subject)||(Number(config.targetId)>0&&subject.id!==Number(config.targetId))){
  tracking.camera=null;
  return {eye:origin,...cameraBasis3d(camera),headingYaw:null,...lens};
 }
 const other=s.shot==='duo'&&s.targetId?entities.find(e=>e?.id===s.targetId):null;
 const second=other!==subject&&valid(other)?other:null;
 const a=subjectBounds(subject),b=second?subjectBounds(second):null;
 const center=b?a.center.map((v,i)=>(v+b.center[i])/2):a.center.slice();
 center[1]+=s.offsetY;
 const h=tracking,t=Math.max(0,finite(dt,0));
 const reset=h.camera!==camera||h.subject!==subject||h.second!==second||h.shot!==s.shot||
  Math.hypot(...difference(center,h.previous))>Math.max(20,s.distance*3);
 if(reset){
  Object.assign(h,{camera,subject,second,shot:s.shot,anchor:center,previous:center,
   velocity:[0,0,0],angle:0,boom:null,fit:0});
 }else if(t>0){
  // Filter direction changes before prediction, and bound the lead after a hitch.
  const k=cameraDamping(10,t),movement=difference(center,h.previous);
  h.velocity=h.velocity.map((v,i)=>v+(movement[i]/t-v)*k);
  const ahead=Math.min(s.lookAhead,s.distance*.5/Math.max(.001,Math.hypot(...h.velocity)));
  const delta=difference(center.map((v,i)=>v+h.velocity[i]*ahead),h.anchor);
  const gain=Math.max(0,1-s.deadZone/Math.max(1e-8,Math.hypot(...delta)))*
   (s.damping===0?1:cameraDamping(1/s.damping,t));
  h.anchor=h.anchor.map((v,i)=>v+delta[i]*gain);
  h.previous=center;
 }
 if(s.shot==='orbit')h.angle=(h.angle+t*s.orbitSpeed)%360;
 const target=h.anchor;
 let distance=s.distance;
 if(b){
  // Bound both subjects around the actual damped pivot, including portrait screens.
  const radius=Math.max(...[a,b].map(o=>Math.hypot(...difference(o.center,target))+o.radius));
  const scale=.9*clamp(finite(aspect,16/9),.001,1);
  const ortho=lens.projection==='orthographic';
  const fit=ortho?radius/scale:Math.max(radius+lens.nearClip,radius/Math.sin(Math.atan(Math.tan(lens.fieldOfView*rad/2)*scale)));
  // Zoom out immediately to keep both visible, ease back in as they approach.
  h.fit=Math.max(fit,h.fit+(fit-h.fit)*(s.damping===0?1:cameraDamping(1/s.damping,t)));
  if(ortho)lens.orthographicSize=Math.max(lens.orthographicSize,h.fit);
  distance=Math.max(distance,ortho?radius+lens.nearClip:h.fit);
 }
 const yaw=(s.yaw+h.angle)*rad,pitch=s.pitch*rad,horizontal=distance*Math.cos(pitch);
 let eye=s.shot==='aim'?origin:[target[0]-horizontal*Math.sin(yaw),
  target[1]+distance*Math.sin(pitch),target[2]-horizontal*Math.cos(yaw)];
 if(s.shot!=='aim'&&s.collision&&solid){
  const obstacles=[];
  for(const e of entities)if(e&&e!==subject&&e!==second&&e!==camera&&!e.sceneCamera3d&&!e.terrainHeightfield&&solid(e))
   obstacles.push(cameraObstacleForEntity(e));
  // Filter the obstructed fraction, not the desired zoom of a two-subject shot.
  const boom=resolveCameraBoom(target,eye,obstacles,{previousDistance:h.boom===null?null:h.boom*distance,
   dt:t,padding:Math.max(.18,lens.nearClip)});
  h.boom=boom.distance/distance;
  eye=boom.eye;
 }else h.boom=null;
 return {...cameraPose(target,eye),headingYaw:null,...lens};
}
export function sceneCameraView(camera,entities,options={}){
 const {yaw=0,pitch=0}=options;
 if(!camera?.sceneCamera3d)return null;
 const settings=camera.sceneCamera3d;
 if(settings.mode==='cinematic')return cinematicView(camera,entities||[],options);
 // Both FPS and TPS share the same look vector and therefore movement heading.
 const safeYaw=finite(yaw,0),safePitch=clamp(finite(pitch,0),-1.48,1.48);
 const forward=[
  -Math.sin(safeYaw)*Math.cos(safePitch),
  -Math.sin(safePitch),
  -Math.cos(safeYaw)*Math.cos(safePitch)
 ];
 // Isometric (orthographic) and strategy (perspective) rigs: a pivot seen from a heading and an angle.
 if(STRATEGY_MODES_3D.includes(settings.mode)){
  // Target 0 = « Auto · joueur », resolved like the other modes.
  const actor=cameraTargetEntity(camera,entities);
  const center=actor?[finite(actor.x,0)/64+finite(actor.w,0)/128,finite(actor.elevation3d,0)+finite(actor.h,0)/128,finite(actor.y,0)/64+finite(actor.depth3d??actor.h,0)/128]:null;
  const rig=strategyView3d(camera,center),lens=cameraLens3d(settings);
  return {...cameraPose(rig.target,rig.eye),headingYaw:null,...lens,projection:rig.orthographic?'orthographic':'perspective',orthographicSize:rig.orthographicSize,farClip:Math.max(lens.farClip,rig.distance+800)};
 }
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

// First runtime target: one independent camera, bounded RGBA readback.
// An explicit target-only camera is excluded from the screen camera stack.
export function cameraRenderTextureSettings3d(camera){
 const s=camera?.sceneCamera3d;
 if(!s||s.independent!==true||s.renderTexture!==true||s.enabled===false||camera.enabled===false||camera._timelineShot)return null;
 return {width:Math.round(clamp(finite(s.renderTextureWidth,320),64,512)),height:Math.round(clamp(finite(s.renderTextureHeight,180),64,512)),fps:clamp(finite(s.renderTextureFps,5),1,10)};
}
export function cameraRenderTextureSource3d(entities=[]){
 return entities.filter(e=>cameraRenderTextureSettings3d(e)).sort((a,b)=>a.id-b.id)[0]||null;
}
let renderTextureFrame3d=null,renderTextureVersion3d=0;
export function publishCameraRenderTexture3d(camera,canvas){
 renderTextureFrame3d={camera,canvas,version:++renderTextureVersion3d};return renderTextureFrame3d;
}
export function clearCameraRenderTexture3d(){renderTextureFrame3d=null}
export function cameraRenderTextureFrame3d(entities,id){
 if(!renderTextureFrame3d||!Number.isSafeInteger(id)||renderTextureFrame3d.camera.id!==id)return null;
 return cameraRenderTextureSource3d(entities)===renderTextureFrame3d.camera?renderTextureFrame3d:null;
}

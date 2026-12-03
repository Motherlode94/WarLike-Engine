// See-through objects in front of the followed object (ISO.10, 3D): with an isometric or strategy camera
// whose « Objets transparents devant la cible » option is on, every object crossed by the line of sight
// from the target to the camera is drawn see-through in Play, so walls and roofs never hide the player.
// Pure: the renderer gives the entities, the camera pose and a bounds function; it gets id → opacity.
import {STRATEGY_MODES_3D,strategySettings3d} from './strategy-camera.js';
import {activeSceneCamera,cameraTargetEntity} from './scene-camera-3d.js';

const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
// Segment (a → b) against an axis-aligned box {x,y,z,w,h,d} (centre and size): true when they cross.
export function segmentHitsBox3d(a,b,box){
 let t0=0,t1=1;const min=[box.x-box.w/2,box.y-box.h/2,box.z-box.d/2],max=[box.x+box.w/2,box.y+box.h/2,box.z+box.d/2];
 for(let i=0;i<3;i++){
  const d=b[i]-a[i];
  if(Math.abs(d)<1e-9){if(a[i]<min[i]||a[i]>max[i])return false;continue}
  let u=(min[i]-a[i])/d,v=(max[i]-a[i])/d;if(u>v)[u,v]=[v,u];
  t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return false;
 }
 return true;
}
const inside=(p,box)=>Math.abs(p[0]-box.x)<=box.w/2&&Math.abs(p[1]-box.y)<=box.h/2&&Math.abs(p[2]-box.z)<=box.d/2;
// Objects that never fade: the target and its children, the ground (terrain, water, roads), helpers.
function skipped(o,target,byId){
 if(o===target||o.terrainHeightfield||o.type==='water'||o.roadSpline||o.roadJunction3d||o.sceneCamera3d||o.lightType||o.visible===false||o.enabled===false)return true;
 for(let p=o,guard=0;p&&p.parentId!=null&&guard<64;guard++){if(p.parentId===target.id)return true;p=byId.get(p.parentId)}
 return false;
}
// id → opacity of the objects to draw see-through this frame (empty when the option is off).
export function occlusionFades3d(entities,cam,boundsOf){
 const out=new Map(),camera=activeSceneCamera(entities),settings=camera?.sceneCamera3d;
 if(!settings||!STRATEGY_MODES_3D.includes(settings.mode)||!cam?.eye||!cam?.forward)return out;
 const s=strategySettings3d(settings.strategy,settings.mode);if(!s.fadeOccluders)return out;
 const target=cameraTargetEntity(camera,entities);if(!target)return out;
 const tb=boundsOf(target),from=[tb.x,tb.y,tb.z];
 // Towards the camera: its eye (perspective), or far back along the view (orthographic: the eye can be
 // anywhere behind, what matters is the direction).
 const back=cam.projection==='orthographic'?n(cam.farClip,1000):Math.hypot(...cam.eye.map((e,i)=>e-from[i]));
 const to=cam.projection==='orthographic'?from.map((v,i)=>v-cam.forward[i]*back):cam.eye;
 // Aim at the top and the middle of the target: a low wall hiding only its feet stays solid.
 const head=[from[0],tb.y+tb.h*.35,from[2]],headTo=to.map((v,i)=>v+(head[i]-from[i]));
 const byId=new Map(entities.map(o=>[o.id,o]));
 for(const o of entities){
  if(skipped(o,target,byId))continue;
  let box;try{box=boundsOf(o)}catch{continue}
  if(!box||inside(from,box))continue;// standing inside it (a room, a big volume): never fade it
  if(segmentHitsBox3d(from,to,box)||segmentHitsBox3d(head,headTo,box))out.set(o.id,s.fadeAlpha);
 }
 return out;
}

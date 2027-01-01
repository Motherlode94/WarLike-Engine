import {hasObjectMesh3d} from './object-visual.js';
import {textMeshActive} from './text-mesh.js';import {textMeshProActive} from './text-pro-component.js';
// WarLike 3D viewport — picking: camera rays, projection, ground hits, mesh hits, surface snapping
// and object picking under the pointer.
import {V,isOrtho,objectBounds3d,view3d,viewScaleDistance3d} from './viewport-3d-shared.js';
import {affineCorrection3d,boxSnapFeature3d,drawnBoxCorners3d,buildMeshSnapIndex3d,nearestMeshSnapFeature3d,placeEntityOnSurface3d} from './scene-graph-v2.js';
import {editorHiddenIds,editorHiddenInactiveIds} from './active-hierarchy.js';
import {createPickIndex3d} from './pick-index-3d.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {glbVisualPlacement3d} from './glb-visual-transform-3d.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {state} from './state.js';
import {terrainSurfaceMesh3d} from './gaia-terrain-sculpt.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
// Screen point to world ray for both projections (picking, ground hits).
export function cameraRay3d(sx,sy,cam,width,height){
 const nx=(sx-width/2)*2/height,ny=(height/2-sy)*2/height;
 if(isOrtho(cam)){
  const size=Math.max(.01,Number(cam.orthographicSize)||5);
  // The Scene view also shows what is behind its eye (negative near plane): the ray starts there.
  const start=V.add(cam.eye,V.mul(cam.forward,Math.min(0,Number(cam.nearClip)||0)));
  return {origin:V.add(start,V.add(V.mul(cam.right,nx*size),V.mul(cam.up,ny*size))),direction:V.norm(cam.forward)};
 }
 const f=1/Math.tan((cam.fieldOfView||60)*Math.PI/360);
 return {origin:[...cam.eye],direction:V.norm(V.add(cam.forward,V.add(V.mul(cam.right,nx/f),V.mul(cam.up,ny/f))))};
}
export const project3d=(p,cam,width,height)=>{
 if(isOrtho(cam)){
  const rel=V.sub(p,cam.eye),d=V.dot(rel,cam.forward);if(d<=Math.min(0,Number(cam.nearClip)||0))return null;
  const k=height/(2*Math.max(.01,Number(cam.orthographicSize)||5));
  return {x:width/2+V.dot(rel,cam.right)*k,y:height/2-V.dot(rel,cam.up)*k,depth:d};
 }
 const rel=V.sub(p,cam.eye),d=V.dot(rel,cam.forward);
 if(d<=(Number.isFinite(cam.nearClip)&&cam.nearClip>0?cam.nearClip:.1))return null;
 const f=1/Math.tan((cam.fieldOfView||60)*Math.PI/360);
 return {x:width/2+V.dot(rel,cam.right)*f*height/(2*d),y:height/2-V.dot(rel,cam.up)*f*height/(2*d),depth:d};
};
export const groundHit3d=(sx,sy,cam,width,height)=>{
 const {origin,direction:r}=cameraRay3d(sx,sy,cam,width,height);
 if(Math.abs(r[1])<1e-5)return null;
 const t=-origin[1]/r[1];return t>0?V.add(origin,V.mul(r,t)):null;
};
// Triangle-accurate raycasting against the same normalized vertex positions the
// WebGL renderer draws. Double-sided Moller-Trumbore; nearest positive hit.
// Largest distance from the model origin to any vertex, per loaded geometry (computed once).
const localRadii=new WeakMap();
function modelLocalRadius3d(geometry){
 let radius=localRadii.get(geometry);
 if(radius!==undefined)return radius;
 let max=0;
 for(const part of geometry.parts){const v=part.vertices;if(!v)continue;for(let i=0;i+2<v.length;i+=6){const d=v[i]*v[i]+v[i+1]*v[i+1]+v[i+2]*v[i+2];if(d>max)max=d}}
 radius=Math.sqrt(max);localRadii.set(geometry,radius);return radius;
}
// Conservative: world sphere around the transformed origin, scaled by the largest axis scale.
export function rayMissesModelSphere3d(ray,transform,geometry,glbScale,correction,maxDistance){
 const local=modelLocalRadius3d(geometry);
 if(!Number.isFinite(local))return false;
 let scale=Math.max(Math.abs(glbScale[0]),Math.abs(glbScale[1]),Math.abs(glbScale[2]));
 if(correction)scale*=Math.max(Math.hypot(correction[0],correction[1],correction[2]),Math.hypot(correction[4],correction[5],correction[6]),Math.hypot(correction[8],correction[9],correction[10]),1);
 const radius=local*scale*1.01+.01,c=transform([0,0,0]);
 if(!c.every(Number.isFinite))return false;
 const ox=c[0]-ray.origin[0],oy=c[1]-ray.origin[1],oz=c[2]-ray.origin[2];
 const along=ox*ray.direction[0]+oy*ray.direction[1]+oz*ray.direction[2];
 if(along<-radius||along-radius>maxDistance)return true;
 return ox*ox+oy*oy+oz*oz-along*along>radius*radius;
}
// Allocation-free version for transforms that can write into a buffer (`transform.into`).
// Identical arithmetic to the generic loop below, so hits are bit-for-bit the same.
function raycastTrianglesInto3d(origin,direction,vertices,into,maxDistance){
 const dx=direction[0],dy=direction[1],dz=direction[2],ox=origin[0],oy=origin[1],oz=origin[2],A=[0,0,0],B=[0,0,0],C=[0,0,0];
 let result=null,best=maxDistance;
 for(let i=0;i<vertices.length;i+=18){
  into(vertices[i],vertices[i+1],vertices[i+2],A);into(vertices[i+6],vertices[i+7],vertices[i+8],B);into(vertices[i+12],vertices[i+13],vertices[i+14],C);
  const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2];
  const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;
  const inv=1/det,tx=ox-A[0],ty=oy-A[1],tz=oz-A[2],x=(tx*px+ty*py+tz*pz)*inv;if(x<-1e-7||x>1+1e-7)continue;
  const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,y=(dx*qx+dy*qy+dz*qz)*inv;if(y<-1e-7||x+y>1+1e-7)continue;
  const distance=(vx*qx+vy*qy+vz*qz)*inv;if(distance<=1e-6||distance>=best)continue;
  let n0=uy*vz-uz*vy,n1=uz*vx-ux*vz,n2=ux*vy-uy*vx;const length=Math.hypot(n0,n1,n2);if(length<1e-9)continue;
  n0/=length;n1/=length;n2/=length;if(n0*dx+n1*dy+n2*dz>0){n0=-n0;n1=-n1;n2=-n2}
  best=distance;result={distance,point:[ox+dx*distance,oy+dy*distance,oz+dz*distance],normal:[n0,n1,n2],triangle:i/18,vertices:[[A[0],A[1],A[2]],[B[0],B[1],B[2]],[C[0],C[1],C[2]]],barycentric:[1-x-y,x,y]};
 }
 return result;
}
export function raycastTriangles3d(origin,direction,vertices,transform,{maxDistance=1e4}={}){
 if(!vertices||vertices.length%18!==0||!Array.isArray(origin)||!Array.isArray(direction))return null;
 if(typeof transform?.into==='function')return raycastTrianglesInto3d(origin,direction,vertices,transform.into,maxDistance);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
 let result=null,best=maxDistance;
 for(let i=0;i<vertices.length;i+=18){
  const point=j=>transform([vertices[i+j],vertices[i+j+1],vertices[i+j+2]]);
  const a=point(0),b=point(6),c=point(12),u=sub(b,a),v=sub(c,a);
  const p=cross(direction,v),det=dot(u,p);if(Math.abs(det)<1e-9)continue;
  const inv=1/det,tvec=sub(origin,a),x=dot(tvec,p)*inv;if(x<-1e-7||x>1+1e-7)continue;
  const q=cross(tvec,u),y=dot(direction,q)*inv;if(y<-1e-7||x+y>1+1e-7)continue;
  const distance=dot(v,q)*inv;if(distance<=1e-6||distance>=best)continue;
  let normal=cross(u,v),length=Math.hypot(...normal);if(length<1e-9)continue;
  normal=normal.map(n=>n/length);if(dot(normal,direction)>0)normal=normal.map(n=>-n);
  best=distance;result={distance,point:origin.map((n,k)=>n+direction[k]*distance),normal,triangle:i/18,vertices:[a,b,c],barycentric:[1-x-y,x,y]};
 }
 return result;
}
// Oriented bounds fallback for native primitives only; loaded GLBs use triangles.
export function raycastPlacementBox3d(origin,direction,box,q,{maxDistance=1e4}={}){
 const rotate=(v,r)=>{const t=[2*(r.y*v[2]-r.z*v[1]),2*(r.z*v[0]-r.x*v[2]),2*(r.x*v[1]-r.y*v[0])];return [v[0]+r.w*t[0]+r.y*t[2]-r.z*t[1],v[1]+r.w*t[1]+r.z*t[0]-r.x*t[2],v[2]+r.w*t[2]+r.x*t[1]-r.y*t[0]]};
 const inv={x:-q.x,y:-q.y,z:-q.z,w:q.w},p=rotate(origin.map((v,i)=>v-[box.x,box.y,box.z][i]),inv),d=rotate(direction,inv),half=[box.w/2,box.h/2,box.d/2];
 let enter=-Infinity,exit=Infinity,axis=-1,sign=0,exitAxis=-1,exitSign=0;
 for(let i=0;i<3;i++){if(Math.abs(d[i])<1e-9){if(Math.abs(p[i])>half[i])return null;continue}let a=(-half[i]-p[i])/d[i],b=(half[i]-p[i])/d[i],sa=-1,sb=1;if(a>b){[a,b]=[b,a];[sa,sb]=[sb,sa]}if(a>enter){enter=a;axis=i;sign=sa}if(b<exit){exit=b;exitAxis=i;exitSign=sb}if(enter>exit)return null}
 const distance=enter>1e-6?enter:exit;if(distance<=1e-6||distance>=maxDistance||!Number.isFinite(distance))return null;
 const normal=[0,0,0];normal[enter>1e-6?axis:exitAxis]=enter>1e-6?sign:exitSign;
 return {distance,point:origin.map((v,i)=>v+direction[i]*distance),normal:rotate(normal,q)};
}
export function sceneRay3d(x,y,cam,width,height){return cameraRay3d(x,y,cam,width,height)}
// Ray against oriented scene boxes. Thin ground tiles cannot swallow actor clicks.
// ED.SC.06: one cached index per entity list; refreshed only when an entity's bounds inputs changed.
const pickIndexes=new WeakMap();
export const pickIndexFor=entities=>{let index=pickIndexes.get(entities);if(!index){index=createPickIndex3d(objectBounds3d);pickIndexes.set(entities,index)}return index};
const pickScratch=[];
// Ray vs yaw-rotated box in the box's frame; returns the entry distance or -1 (same maths as before).
function rayBoxEntry3d(rec,eye,direction,limit){
 const b=rec.b,cs=rec.cs,sn=rec.sn,dx=eye[0]-b.x,dy=eye[1]-b.y,dz=eye[2]-b.z;
 const o0=dx*cs+dz*sn,o1=dy,o2=-dx*sn+dz*cs,r0=direction[0]*cs+direction[2]*sn,r1=direction[1],r2=-direction[0]*sn+direction[2]*cs;
 let near=0,far=limit;
 for(let a=0;a<3;a++){
  const origin=a===0?o0:a===1?o1:o2,ray=a===0?r0:a===1?r1:r2,extent=(a===0?b.w:a===1?b.h:b.d)/2;
  if(Math.abs(ray)<1e-8){if(Math.abs(origin)>extent)return -1}
  else{const t1=(-extent-origin)/ray,t2=(extent-origin)/ray;near=Math.max(near,Math.min(t1,t2));far=Math.min(far,Math.max(t1,t2));if(near>far)return -1}
 }
 return far>0&&near<limit?near:-1;
}
export function pickEntity3d(entities,point,cam,{playing=false,skip=null}={}){
 const ray=cameraRay3d(point.x,point.y,cam,point.w,point.h),direction=ray.direction,eye=ray.origin;let selected=null,distance=Math.max(300,(Number(cam.farClip)||0)-Math.min(0,Number(cam.nearClip)||0));
 const inactiveUnpickable=playing?null:editorHiddenIds(entities);
 const index=pickIndexFor(entities);index.refresh(entities);
 for(const rec of index.candidates(eye,direction,distance,pickScratch)){
  const o=rec.o;
  if(skip&&skip(o))continue;
  if(o.type==='object'&&!hasObjectMesh3d(o)&&!textMeshActive(o)&&!textMeshProActive(o))continue;
  if(!playing&&inactiveUnpickable.has(o.id)||playing&&(o.enabled===false||o.visible===false||o.sequenceEnabled===false||o._hiddenInVehicle||o._sequenceDestroyed||o._fogHidden))continue;
  const near=rayBoxEntry3d(rec,eye,direction,distance);
  if(near>=0){distance=near;selected=o}
 }
 pickScratch.length=0;return selected;
}

// Default insertion of a new upright catalogue mesh; explicit poses and runtime spawns are untouched.
// query takes world metres. Do not invent a floor when no surface is present.
export function placeNewAssetOnSupport3d(entity,query=view3d.supportAt3d){
 if(!entity||!hasObjectMesh3d(entity)||entity.terrainHeightfield||entity.sceneCamera3d||entity.lightType||
    entity.audioEnabled||entity.parentId!=null||Array.isArray(entity.worldMatrix3d)||
    (Number(entity.elevation3d)||0)!==0||(Number(entity.rotationX3d)||0)!==0||(Number(entity.rotationZ3d)||0)!==0||
    get3dAsset(entity.assetId)?.nativePrefab||typeof query!=='function')return false;
 const box=objectBounds3d(entity),hit=query(box.x,box.z);
 if(!hit||!Array.isArray(hit.point)||hit.point.length!==3||!hit.point.every(Number.isFinite)||!(hit.normal?.[1]>.2))return false;
 // Horizontal surfaces touch the base exactly without waiting for a GLB download.
 if(Math.abs(hit.normal[1]-1)<1e-8){entity.elevation3d=hit.point[1];return true}
 const geometry=view3d.placementGeometryFor?.(entity)||{box};
 placeEntityOnSurface3d(entity,hit,{smartContact:true,geometry});return true;
}

/** Installs pointer picking helpers (rectPoint, pick, meshHit) on the viewport context.
 * @param {import('./viewport-3d-shared.js').Viewport3dContext} vp
 */
export function createPicking3d(vp){
 const {canvas,host,buttons}=vp;

 const rectPoint=vp.rectPoint=e=>{const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top,w:r.width,h:r.height}};
 const meshSnapCache=vp.meshSnapCache=new WeakMap();
 const nearbySnap=(hit,contexts,mode,cam)=>{
  if(!hit||!['vertex','edge'].includes(mode))return hit;
  const radius=Math.min(1,Math.max(.03,viewScaleDistance3d(cam,hit.distance)*.018));
  let best=null;
  for(const {entity,loaded,deformed,transform,correction} of contexts){
   const bounds=objectBounds3d(entity);
   // Reject distant models before creating their spatial indices.
   const center=[bounds.x,(Number(entity.elevation3d)||0)+bounds.h/2,bounds.z];
   if(Math.hypot(...center.map((v,i)=>v-hit.point[i]))>Math.max(bounds.w,bounds.h,bounds.d)*2+radius)continue;
   const signature=JSON.stringify([entity.model3dId||entity.assetId,entity.x,entity.y,entity.elevation3d,entity.w,entity.h,entity.depth3d,entity.rotation,entity.rotationX3d,entity.rotationZ3d,correction]);
   let cached=meshSnapCache.get(entity);
   if(!cached||cached.signature!==signature){
    const parts=loaded.geometry.parts.map((part,i)=>({vertices:deformed?.[i]||part.vertices}));
    cached={signature,index:buildMeshSnapIndex3d(parts,transform,{cellSize:.2})};
    // Animated vertex buffers are updated in place: invalidate this cache
    // after every evaluated animated rig pose.
    meshSnapCache.set(entity,cached);
   }
   const found=nearestMeshSnapFeature3d(cached.index,hit.point,mode,{radius});
   if(found&&(!best||found.snapDistance<best.snapDistance))best={...found,entity};
  }
  return best?{...hit,...best}:hit;
 };
 const meshHit=(point,cam,{excludeIds=[],ray=sceneRay3d(point.x,point.y,cam,point.w,point.h),snapFeatures=true}={})=>{
  let nearest=null;
  const contexts=[],hidden=state.playing?null:editorHiddenIds(state.entities);
  for(const entity of state.entities){
   if(excludeIds.includes(entity.id)||(hidden?hidden.has(entity.id):entity.editorHidden)||entity.enabled===false||entity.visible===false)continue;
   const id=entity.model3dId||entity.assetId,loaded=vp.realGlbBuffers.get(id);
   if(loaded?.status!=='ready')continue;
   const box=objectBounds3d(entity),size=loaded.normalizedSize||[1,1,1];
   const {position:glbPosition,scale:glbScale}=glbVisualPlacement3d(box,Number(entity.elevation3d)||0,size);
   const renderY=glbPosition[1];
   const q=rotationQuaternion3d(entity),qx=q.x,qy=q.y,qz=q.z,qw=q.w;
   let correction=null;try{correction=affineCorrection3d(entity)}catch{}
   const transform=pos=>{
    const v=pos.map((n,i)=>n*glbScale[i]);
    const t=[2*(qy*v[2]-qz*v[1]),2*(qz*v[0]-qx*v[2]),2*(qx*v[1]-qy*v[0])];
    const rotated=[v[0]+qw*t[0]+qy*t[2]-qz*t[1],v[1]+qw*t[1]+qz*t[0]-qx*t[2],v[2]+qw*t[2]+qx*t[1]-qy*t[0]];
    const world=[rotated[0]+box.x,rotated[1]+renderY,rotated[2]+box.z];
    return correction?[
     correction[0]*world[0]+correction[4]*world[1]+correction[8]*world[2]+correction[12],
     correction[1]*world[0]+correction[5]*world[1]+correction[9]*world[2]+correction[13],
     correction[2]*world[0]+correction[6]*world[1]+correction[10]*world[2]+correction[14]
    ]:world;
   };
   // Same operations in the same order as `transform`, writing into a buffer (no per-vertex arrays).
   const sx=glbScale[0],sy=glbScale[1],sz=glbScale[2],bx=box.x,bz=box.z;
   transform.into=(px,py,pz,out)=>{
    const v0=px*sx,v1=py*sy,v2=pz*sz,t0=2*(qy*v2-qz*v1),t1=2*(qz*v0-qx*v2),t2=2*(qx*v1-qy*v0);
    const w0=v0+qw*t0+qy*t2-qz*t1+bx,w1=v1+qw*t1+qz*t0-qx*t2+renderY,w2=v2+qw*t2+qx*t1-qy*t0+bz;
    if(correction){out[0]=correction[0]*w0+correction[4]*w1+correction[8]*w2+correction[12];out[1]=correction[1]*w0+correction[5]*w1+correction[9]*w2+correction[13];out[2]=correction[2]*w0+correction[6]*w1+correction[10]*w2+correction[14]}
    else{out[0]=w0;out[1]=w1;out[2]=w2}
   };
   const master=vp.animatedHitVertices.get(entity);
   const deformed=typeof master==="function"?master():master;
   contexts.push({entity,loaded,deformed,transform,correction});
   // ED.SC.06: a rest-pose model whose bounding sphere the ray misses cannot be hit.
   if(!deformed&&rayMissesModelSphere3d(ray,transform,loaded.geometry,glbScale,correction,nearest?.distance??1e4))continue;
   for(const [partIndex,part] of loaded.geometry.parts.entries()){
    const hit=raycastTriangles3d(ray.origin,ray.direction,deformed?.[partIndex]||part.vertices,transform,{maxDistance:nearest?.distance??1e4});
    if(hit&&(!nearest||hit.distance<nearest.distance))nearest={...hit,entity,kind:'triangle'};
   }
  }
  const snapping=snapFeatures&&localStorage.getItem('warlike.snap3d.enabled')==='true';
  const mode=snapping?(localStorage.getItem('warlike.snap3d.mode')||'grid'):'grid';
  return snapping&&['vertex','edge'].includes(mode)?nearbySnap(nearest,contexts,mode,cam):nearest;
 };
 view3d.placementGeometryFor=entity=>{
  if(!hasObjectMesh3d(entity))return null;
  const id=entity.model3dId||entity.assetId,box=objectBounds3d(entity);
  if(entity.model3dId||get3dAsset(entity.assetId)?.shape==='glb'){vp.ensureModel(id);const loaded=vp.realGlbBuffers.get(id);if(loaded?.status!=='ready')return null;return {box,parts:loaded.geometry.parts,normalizedSize:loaded.normalizedSize}}
  return {box};
 };
 const placementTerrainCache=new WeakMap();
 const surfaceOnRay=(ray,mesh,{excludeIds=[],hiddenTerrain=false}={})=>{
  const hidden=state.playing?null:editorHiddenIds(state.entities);
  for(const entity of state.entities){
   if(excludeIds.includes(entity.id)||(hidden?hidden.has(entity.id):entity.editorHidden)||entity.enabled===false||entity.visible===false&&!(hiddenTerrain&&entity.terrainHeightfield))continue;
   if(entity.terrainHeightfield&&validTerrainHeightfield(entity.terrainHeightfield)){
    const t=entity.terrainHeightfield,signature=[entity.terrainRevision3d||0,t.resolution,t.size,t.height].join('|');
    let cached=placementTerrainCache.get(entity);
    if(!cached||cached.signature!==signature||cached.source!==t){cached={signature,source:t,vertices:terrainSurfaceMesh3d(t).vertices};placementTerrainCache.set(entity,cached)}
    const hit=raycastTriangles3d(ray.origin,ray.direction,cached.vertices,v=>[v[0]+t.offsetX,v[1]+(Number(entity.elevation3d)||0),v[2]+t.offsetZ],{maxDistance:mesh?.distance??1e4});
    if(hit)mesh={...hit,entity,kind:'terrain'};
   }else if(hasObjectMesh3d(entity)&&!entity.roadSpline&&!entity.roadJunction3d&&!entity.water3d?.enabled&&!entity.model3dId&&get3dAsset(entity.assetId)?.shape!=='glb'&&!entity.sceneCamera3d&&!entity.lightType&&!entity.audioEnabled){
    const b=objectBounds3d(entity),q=rotationQuaternion3d(entity);
    const hit=raycastPlacementBox3d(ray.origin,ray.direction,b,q,{maxDistance:mesh?.distance??1e4});
    if(hit)mesh={...hit,entity,kind:'bounds'};
   }
  }
  return mesh;
 };
 // Vertical world ray, independent of editor camera and snap mode. Highest actual
 // surface under the insertion point wins; a negative-height surface is valid.
 view3d.supportAt3d=(x,z)=>{
  if(![x,z].every(Number.isFinite))return null;
  const excludeIds=[...editorHiddenInactiveIds(state.entities)];
  let top=0;
  for(const entity of state.entities){
   if(excludeIds.includes(entity.id)||entity.editorHidden||entity.enabled===false)continue;
   if(entity.terrainHeightfield&&validTerrainHeightfield(entity.terrainHeightfield)){
    top=Math.max(top,(Number(entity.elevation3d)||0)+entity.terrainHeightfield.height);continue;
   }
   if(entity.visible===false||!hasObjectMesh3d(entity)||entity.sceneCamera3d||entity.lightType||entity.audioEnabled)continue;
   const b=objectBounds3d(entity),extent=b.y+Math.hypot(b.w,b.h,b.d)/2;
   if(Number.isFinite(extent))top=Math.max(top,extent);
  }
  const ray={origin:[x,top+1,z],direction:[0,-1,0]};
  return surfaceOnRay(ray,meshHit(null,null,{excludeIds,ray,snapFeatures:false}),{excludeIds,hiddenTerrain:true});
 };
 view3d.surfaceAt=(clientX,clientY,{excludeIds=[],groundFallback=true}={})=>{
  const rect=canvas.getBoundingClientRect(),point={x:clientX-rect.left,y:clientY-rect.top,w:rect.width,h:rect.height},cam=vp.camera();
  const ray=sceneRay3d(point.x,point.y,cam,point.w,point.h);
  const mesh=surfaceOnRay(ray,meshHit(point,cam,{excludeIds}),{excludeIds});
  // A native primitive has no loaded mesh: its corners and edges are those of its box.
  if(mesh?.kind==='bounds'&&localStorage.getItem('warlike.snap3d.enabled')==='true')
   return boxSnapFeature3d(mesh,drawnBoxCorners3d(mesh.entity,objectBounds3d(mesh.entity)),localStorage.getItem('warlike.snap3d.mode')||'grid',{radius:Math.min(1,Math.max(.03,viewScaleDistance3d(cam,mesh.distance)*.018))});
  // A real surface below zero must win over the invisible editor grid.
  if(mesh)return mesh;
  const floor=groundFallback?groundHit3d(point.x,point.y,cam,point.w,point.h):null;
  return floor?{point:floor,normal:[0,1,0],distance:Math.hypot(...floor.map((v,i)=>v-cam.eye[i])),kind:'ground'}:null;
 };
 const pick=vp.pick=(point,cam)=>{
  const mesh=meshHit(point,cam);
  if(mesh)return mesh.entity;
  // A loaded GLB missed by triangle raycasting must not be selected by its
  // much larger oriented bounding box (e.g. through a doorway).
  return pickEntity3d(state.entities,point,cam,{playing:state.playing,skip:o=>vp.realGlbBuffers.get(o.model3dId||o.assetId)?.status==='ready'});
 };
 view3d.groundAt=(clientX,clientY)=>{const r=canvas.getBoundingClientRect(),hit=groundHit3d(clientX-r.left,clientY-r.top,vp.camera(),r.width,r.height);return hit?{x:hit[0]*64,y:hit[2]*64}:null};
 view3d.pickAt=(clientX,clientY)=>{const r=canvas.getBoundingClientRect();return pick({x:clientX-r.left,y:clientY-r.top,w:r.width,h:r.height},vp.camera())};
}

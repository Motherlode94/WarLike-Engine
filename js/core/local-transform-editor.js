import {scaleBase,sizeOf} from './transform-scale.js';
import {objectBounds3d} from './viewport-3d-shared.js';
import {updateEditorEntityHierarchy3d,composeTransformMatrix,decomposeTransformMatrix,multiplyMatrix4,legacyReferenceMatrix3d} from './scene-graph-v2.js';
import {spritePivot2d,spritePivotUnit2d} from './sprite-pivot-2d.js';
const n=v=>Number(v)||0;
// 2D hierarchy origin: the sprite pivot (rectangle centre by default), as Unity's transform.position.
const center=o=>spritePivot2d(o);
// Rectangle corner that puts the pivot of `o` at `point`.
const place=(o,point)=>{const u=spritePivotUnit2d(o);o.x=point.x-n(o.w)*u.x;o.y=point.y-n(o.h)*u.y};
const rotate=(x,y,a)=>({x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a)});
const angle=o=>n(o.rotation)*Math.PI/180;
export function localPose2d(o,p){const a=center(o);if(!p)return {x:n(o.x),y:n(o.y),rotation:n(o.rotation)};const b=center(p),v=rotate(a.x-b.x,a.y-b.y,-angle(p));const bscale=scaleBase(p,'2d');return {x:v.x/(sizeOf(p,'w')/bscale.w),y:v.y/(sizeOf(p,'h')/bscale.h),rotation:n(o.rotation)-n(p.rotation)}}
export function snapshotPose2d(o){return {...center(o),rotation:n(o.rotation),w:n(o.w),h:n(o.h)}}
export function propagatePose2d(entities,o,before,excluded=new Set()){
 const after=snapshotPose2d(o),sx=before.w>0?after.w/before.w:1,sy=before.h>0?after.h/before.h:1,delta=(after.rotation-before.rotation)*Math.PI/180,seen=new Set([o.id]),stack=[o.id];
 while(stack.length){const id=stack.pop();for(const child of entities){if(child.parentId!==id||seen.has(child.id))continue;seen.add(child.id);if(excluded.has(child.id))continue;stack.push(child.id);const c=center(child),local=rotate(c.x-before.x,c.y-before.y,-before.rotation*Math.PI/180),r=rotate(local.x*sx,local.y*sy,after.rotation*Math.PI/180);child.w=n(child.w)*sx;child.h=n(child.h)*sy;place(child,{x:after.x+r.x,y:after.y+r.y});child.rotation=n(child.rotation)+after.rotation-before.rotation}}
}
export function setLocalPose2d(entities,o,pose){const before=snapshotPose2d(o),p=entities.find(e=>e.id===o.parentId);if(p){const c=center(p),b=scaleBase(p,'2d'),r=rotate(pose.x*sizeOf(p,'w')/b.w,pose.y*sizeOf(p,'h')/b.h,angle(p));place(o,{x:c.x+r.x,y:c.y+r.y});o.rotation=n(p.rotation)+pose.rotation}else{Object.assign(o,pose)}propagatePose2d(entities,o,before)}
/** Root mesh Transform uses horizontal centre and ground contact (not centre height). */
export function usesRootMeshPivot3d(o){return o.parentId==null&&(o.type==='mesh3d'||!!o.model3dId)}
export function rootMeshInspectorPose3d(o){
 const b=objectBounds3d(o);
 // The built-in Plane is a slab: its walkable top is the reference height.
 const groundPlane=o.assetId==='primitive-platform'&&!o.model3dId;
 return {x:b.x*64,y:b.z*64,elevation3d:b.y+(groundPlane?b.h/2:-b.h/2),rotation:n(o.rotation),rotationX3d:n(o.rotationX3d),rotationZ3d:n(o.rotationZ3d)};
}
function putRootMeshPivot3d(o,pose){
 const b=rootMeshInspectorPose3d(o);
 o.x=n(o.x)+pose.x-b.x;o.y=n(o.y)+pose.y-b.y;
 o.elevation3d=n(o.elevation3d)+pose.elevation3d-b.elevation3d;
}
export function localInspectorPose(entities,o,mode){if(mode==='3d'&&usesRootMeshPivot3d(o))return rootMeshInspectorPose3d(o);if(mode!=='3d')return localPose2d(o,entities.find(e=>e.id===o.parentId));updateEditorEntityHierarchy3d(entities);const p=decomposeTransformMatrix(o.localMatrix3d||legacyReferenceMatrix3d(o));return p?{x:p.position[0]*64,elevation3d:p.position[1],y:p.position[2]*64,rotationX3d:p.rotation[0],rotation:-p.rotation[1],rotationZ3d:p.rotation[2]}:null}
export function setLocalInspectorPose(entities,o,mode,pose){if(mode!=='3d'){setLocalPose2d(entities,o,pose);return}const worlds=updateEditorEntityHierarchy3d(entities),p=worlds.get(o.parentId);if(!p){if(usesRootMeshPivot3d(o)){putRootMeshPivot3d(o,pose);o.rotation=pose.rotation;o.rotationX3d=pose.rotationX3d;o.rotationZ3d=pose.rotationZ3d;updateEditorEntityHierarchy3d(entities,{worldOverrideIds:new Set([o.id])})}return}const old=decomposeTransformMatrix(o.localMatrix3d);o.localMatrix3d=composeTransformMatrix([pose.x/64,pose.elevation3d,pose.y/64],[pose.rotationX3d,-pose.rotation,pose.rotationZ3d],old?.scale||[1,1,1]);updateEditorEntityHierarchy3d(entities)}
export function resetLocalTransform(entities,o,mode){const p=entities.find(e=>e.id===o.parentId);if(mode!=='3d'){setLocalPose2d(entities,o,{x:0,y:0,rotation:0});return}if(p){updateEditorEntityHierarchy3d(entities);const old=decomposeTransformMatrix(o.localMatrix3d);o.localMatrix3d=composeTransformMatrix([0,0,0],[0,0,0],old?.scale||[1,1,1]);updateEditorEntityHierarchy3d(entities)}else{Object.assign(o,{x:0,y:0,elevation3d:0,rotation:0,rotationX3d:0,rotationZ3d:0});updateEditorEntityHierarchy3d(entities,{worldOverrideIds:new Set([o.id])})}}

// Capture around physics only: scripted/editor transforms already propagate immediately.
export function captureHierarchyPhysics2d(entities){return new Map(entities.map(o=>[o.id,snapshotPose2d(o)]))}
export function propagateHierarchyPhysics2d(entities,before){
 const driven=new Set(entities.filter(o=>{const b=before.get(o.id),a=snapshotPose2d(o);return b&&(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)+Math.abs(a.rotation-b.rotation)>1e-8)}).map(o=>o.id));
 // Independent dynamic bodies remain world-authoritative even when their parent moves.
 const excluded=new Set([...driven,...entities.filter(o=>o.rigidbody2d?.enabled!==false&&o.rigidbody2d?.bodyType==='dynamic').map(o=>o.id)]);
 for(const o of entities)if(driven.has(o.id))propagatePose2d(entities,o,before.get(o.id),excluded);
}

export function inheritedScale(entities,o,mode){
 const p=entities.find(e=>e.id===o.parentId),keys=mode==='3d'?['w','h','depth3d']:['w','h'];
 if(!p)return Object.fromEntries(keys.map(k=>[k,1]));
 const base=scaleBase(p,mode);return Object.fromEntries(keys.map(k=>[k,sizeOf(p,k)/base[k]]));
}
export function inspectorLocalScale(entities,o,mode){const base=scaleBase(o,mode),parent=inheritedScale(entities,o,mode);return Object.fromEntries(Object.keys(base).map(k=>[k,sizeOf(o,k)/base[k]/parent[k]]))}
export function sizeForLocalScale(entities,o,mode,key,value){if(!Number.isFinite(value)||value<=0)throw Error('Échelle locale positive requise');return value*scaleBase(o,mode)[key]*inheritedScale(entities,o,mode)[key]}
export function resetTransformComplete(entities,o,mode){
 const sizes=Object.fromEntries(Object.keys(scaleBase(o,mode)).map(k=>[k,sizeForLocalScale(entities,o,mode,k,1)]));
 if(mode==='3d'&&usesRootMeshPivot3d(o)){setHierarchySize3d(entities,o,sizes,{keepRootPivot:true});setLocalInspectorPose(entities,o,mode,{x:0,y:0,elevation3d:0,rotation:0,rotationX3d:0,rotationZ3d:0});return}
 resetLocalTransform(entities,o,mode);
 if(mode==='2d'){const before=snapshotPose2d(o);Object.assign(o,sizes);place(o,before);propagatePose2d(entities,o,before)}else{Object.assign(o,sizes);updateEditorEntityHierarchy3d(entities)}
}

// Mesh dimensions already scale the object's own geometry. Apply only the
// dimension ratio to its children's local matrices to avoid double scaling.
// Multiplication (rather than TRS decomposition) preserves nonuniform shear.
export function setHierarchySize3d(entities,o,sizes,{keepRootPivot=false}={}){
 const keys=['w','h','depth3d'];
 const ratios=keys.map(k=>Object.hasOwn(sizes,k)?sizes[k]/sizeOf(o,k):1);
 if(ratios.some(v=>!Number.isFinite(v)||v<=0))throw Error('Échelle 3D invalide');
 updateEditorEntityHierarchy3d(entities);
 const pivot=keepRootPivot&&usesRootMeshPivot3d(o)?rootMeshInspectorPose3d(o):null;
 const delta=composeTransformMatrix([0,0,0],[0,0,0],ratios);
 for(const child of entities)if(child.parentId===o.id&&Array.isArray(child.localMatrix3d)){
  child.localMatrix3d=multiplyMatrix4(delta,child.localMatrix3d);
 }
 for(const k of keys)if(Object.hasOwn(sizes,k))o[k]=sizes[k];
 if(pivot)putRootMeshPivot3d(o,pivot);
 updateEditorEntityHierarchy3d(entities);
}

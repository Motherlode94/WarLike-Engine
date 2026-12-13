// Authored GLB dimensions: scene pixels to metres, with caller-owned legacy
// fallbacks only for missing/invalid dimensions. Zero is a valid flat axis.
export function glbAuthoredDimensions3d(o,fallback){
 const exact=(value,otherwise)=>Number.isFinite(value)&&value>=0?value/64:otherwise;
 return {w:exact(o.w,fallback.w),h:exact(o.h,fallback.h),d:exact(o.depth3d??o.h,fallback.d)};
}
// Single source of truth for imported GLB bounds in the 3D editor.
// Inspector Dimensions are physical metres; renderer and mesh picking must use
// the same per-axis dimensions. Never collapse them into a uniform min-scale.
export function glbVisualScale3d(box,normalizedSize=[1,1,1]){
 if(!box||![box.w,box.h,box.d].every(v=>Number.isFinite(v)&&v>=0))throw Error('Dimensions 3D invalides');
 const size=normalizedSize.map(value=>Number(value));
 if(size.length!==3||size.some(v=>!Number.isFinite(v)||v<0)||!size.some(v=>v>0))throw Error('Dimensions GLB invalides');
 const desired=[box.w,box.h,box.d],uniform=Math.min(...desired.flatMap((value,axis)=>size[axis]>0?[value/size[axis]]:[]));
 // The empty axis stays empty at rest. Its finite uniform fallback also keeps
 // an animated flat leaf from amplifying its out-of-plane motion by 1/epsilon.
 const scale=desired.map((value,axis)=>size[axis]===0?uniform:value/size[axis]);
 if(!scale.every(Number.isFinite))throw Error('Échelle GLB non finie');
 return scale;
}
// Uniform fitting is used by sockets/IK. A zero source axis imposes no fit constraint.
export function glbUniformScale3d(box,normalizedSize=[1,1,1]){
 const scale=glbVisualScale3d(box,normalizedSize);
 return Math.min(...scale.filter((_,axis)=>Number(normalizedSize[axis])>0));
}
export function glbVisualPlacement3d(box,elevation=0,normalizedSize=[1,1,1]){
 const scale=glbVisualScale3d(box,normalizedSize);
 if(![box.x,box.z,elevation].every(Number.isFinite))throw Error('Position GLB invalide');
 return {position:[box.x,elevation+box.h/2,box.z],scale};
}

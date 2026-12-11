// @ts-check
// FP.06 — Placement Ghost Preview: the Future Position & Ghost Preview System for objects that do not walk there —
// a building, a wall, a piece of decor placed by the player. A ghost of the object to place stands where it would go
// (snapped, turned), green where it fits and red where it is blocked, with its footprint outlined on the ground (the
// very area the overlap test checks). Confirming places a copy exactly there — after checking the place again: if
// the scene changed and the place is now blocked, nothing is created. Cancelling removes the preview.
//
// The rule is the editor brush's (placement.js placementBlockedBy): what blocks, what does not (ground, cameras,
// lights, UI, hidden objects never block). A tool (WL-ENGINE-001): the game decides which object, inputs, costs or
// extra rules (Placement.Preview takes its own validity on top: a game may forbid a place for its own reasons).
// Scripts: Placement.Preview / Confirm / Cancel / GetPreviewPosition (C#, WarScript), ctx.Placement (JavaScript),
// WarNode nodes.

import {placementBlockedBy,footprint3d,footprint2d} from './placement.js';
import {showGhosts,clearGhosts} from './ghost-preview.js';
import {showMarkers,clearMarkers} from './ground-markers.js';
import {spritePivot2d} from './sprite-pivot-2d.js';

export const PLACEMENT_COLORS=Object.freeze({valid:'#46e07a',invalid:'#ff4040'});
const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;

/** @typedef {{sourceId:any,probe:{x:number,y:number,elevation3d:number,rotation:number},mode:string,valid:boolean,blockerId:any,reason:null|'blocked'|'refused',meta?:any}} PlacementPlan */
/** @type {Map<string,PlacementPlan>} */
const previews=new Map();

/**
 * Where a copy of `source` would stand, and whether it fits there. `probe` is the copy's transform, already placed by
 * the caller (scene pixels, as the object's own x, y, elevation3d, rotation). allowed=false: the game refuses the
 * place for its own reasons (cost, territory…) — shown red as well.
 * @param {any[]} entities @param {any} source @param {{x:number,y:number,elevation3d?:number,rotation?:number}} probe @param {string} mode
 */
export function checkPlacement(entities,source,probe,mode){
 const candidate={...source,id:-1,parentId:null,x:n(probe.x),y:n(probe.y),elevation3d:n(probe.elevation3d,n(source.elevation3d)),rotation:n(probe.rotation,n(source.rotation))};
 const blocker=placementBlockedBy(entities.filter(o=>!o._sequenceDestroyed),candidate,{mode:mode==='3d'?'3d':'2d',ignore:[source.id]});
 return {candidate,blocker};
}

/**
 * Show (or update, while the pointer moves or the object turns) the placement preview of `source`. Nothing is created.
 * @param {string} key @param {any[]} entities @param {any} source @param {{x:number,y:number,elevation3d?:number,rotation?:number}} probe @param {string} mode
 * @param {{allowed?:boolean,opacity?:number,markers?:boolean,meta?:any}} [options] meta: kept with the plan (the caller's own data)
 */
export function previewPlacement(key,entities,source,probe,mode,options={}){
 const id=String(key||'');if(!id||!source)return null;
 const {candidate,blocker}=checkPlacement(entities,source,probe,mode),allowed=options.allowed!==false,valid=allowed&&!blocker,three=mode==='3d';
 // The ghost: centre on the ground (3D) or sprite pivot (2D), the copy's facing and height.
 const point=three?{x:candidate.x+n(source.w,64)/2,y:candidate.y+n(source.depth3d??source.h,64)/2}:spritePivot2d(candidate);
 const spec=/** @type {any} */({source,x:point.x,y:point.y,state:valid?'valid':'invalid',rotation:candidate.rotation});
 if(three)spec.elevation3d=candidate.elevation3d;
 if(Number.isFinite(options.opacity))spec.opacity=options.opacity;
 showGhosts(id,[spec]);
 // The footprint on the ground: the area the overlap test checks.
 if(options.markers!==false){
  const color=valid?PLACEMENT_COLORS.valid:PLACEMENT_COLORS.invalid;let points;
  if(three){const F=footprint3d(candidate),h=candidate.elevation3d*64,corner=(/** @type {number} */sx,/** @type {number} */sz)=>({x:(F.cx+sx*F.hx*F.axes[0][0]+sz*F.hz*F.axes[1][0])*64,y:(F.cz+sx*F.hx*F.axes[0][1]+sz*F.hz*F.axes[1][1])*64,h});points=[corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),corner(-1,-1)]}
  else{const F=footprint2d(candidate);points=[{x:F.x,y:F.y},{x:F.x+F.w,y:F.y},{x:F.x+F.w,y:F.y+F.h},{x:F.x,y:F.y+F.h},{x:F.x,y:F.y}]}
  showMarkers(id,/** @type {any} */([{type:'path',points,color,dashed:!valid,width:three?3:2}]));
 }else clearMarkers(id);
 const plan={sourceId:source.id,probe:{x:candidate.x,y:candidate.y,elevation3d:candidate.elevation3d,rotation:candidate.rotation},mode,valid,blockerId:blocker?.id??null,reason:/** @type {null|'blocked'|'refused'} */(valid?null:!allowed?'refused':'blocked'),meta:options.meta};
 previews.set(id,plan);
 return {...plan};
}
/** The preview last shown under this key (null if none). @param {string} key */
export function placementPreview(key){const p=previews.get(String(key||''));return p?{...p,probe:{...p.probe}}:null}
/**
 * Place a copy exactly where the preview stood, after checking the place again (the scene may have changed since):
 * blocked, or shown red → nothing created. `place(source, plan)` makes the copy and puts it at plan.probe (the
 * game's own Instantiate, so children and scripts are copied as Instantiate does). The preview is removed either
 * way. Returns the copy or null, with the reason.
 * @param {string} key @param {any[]} entities @param {(source:any,plan:PlacementPlan)=>any} place
 */
export function confirmPlacement(key,entities,place){
 const id=String(key||''),p=previews.get(id);if(!p)return {copy:null,reason:/** @type {const} */('none')};
 cancelPlacement(id);
 const source=entities.find(o=>o.id===p.sourceId&&!o._sequenceDestroyed);
 if(!source)return {copy:null,reason:/** @type {const} */('missing')};
 if(!p.valid)return {copy:null,reason:p.reason||'blocked'};
 if(checkPlacement(entities,source,p.probe,p.mode).blocker)return {copy:null,reason:/** @type {const} */('blocked')};
 const copy=place(source,p);if(!copy)return {copy:null,reason:/** @type {const} */('missing')};
 return {copy,reason:null};
}
/** Remove the preview, nothing created. @param {string} key */
export function cancelPlacement(key){const id=String(key||'');previews.delete(id);clearGhosts(id);clearMarkers(id)}
export function clearPlacementPreviews(){for(const id of [...previews.keys()])cancelPlacement(id)}

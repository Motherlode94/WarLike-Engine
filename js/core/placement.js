// @ts-check
// Placement: the rules the editor's placement tool and the scripts share, for 2D, isometric 2D (2.5D) and 3D.
// A tool, not gameplay: it snaps a position to a grid (or to the centre of an isometric diamond), varies
// rotation and scale from a seed, and tells whether an object's footprint would overlap another object.
// What is placed, where and when is decided by the user in the editor, or by the project's scripts.
// Pure functions (no DOM); positions in scene units (2D) or metres (3D, 64 scene units = 1 m).
import {hasCustomFootprint,footprintPolygon,convexOverlap} from './placement-footprint.js';
import {isoCellAt2d,isoTilemaps2d} from './isometric-2d.js';

/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {{grid:number,rotationStep:number,randomYaw:boolean,scaleMin:number,scaleMax:number,spacing:number,avoidOverlap:boolean,alignToNormal:boolean,snapIso:boolean,group:boolean}} PlacementBrush */
const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.min(b,Math.max(a,v));

/** Settings of the placement tool (editor preference, never stored in the scene). @returns {PlacementBrush} */
export const defaultPlacementBrush=()=>({grid:0,rotationStep:15,randomYaw:false,scaleMin:1,scaleMax:1,spacing:0,avoidOverlap:true,alignToNormal:false,snapIso:true,group:true});
/** A brush read from saved or edited values: every field valid, unknown fields dropped. @param {any} value @returns {PlacementBrush} */
export function placementBrush(value){
 const d=defaultPlacementBrush(),v=value&&typeof value==='object'?value:{};
 const scaleMin=clamp(n(v.scaleMin,d.scaleMin),.05,20),scaleMax=clamp(n(v.scaleMax,d.scaleMax),.05,20);
 return {grid:clamp(n(v.grid,d.grid),0,1024),rotationStep:clamp(n(v.rotationStep,d.rotationStep),1,180),randomYaw:v.randomYaw===true,
  scaleMin:Math.min(scaleMin,scaleMax),scaleMax:Math.max(scaleMin,scaleMax),spacing:clamp(n(v.spacing,d.spacing),0,1024),
  avoidOverlap:v.avoidOverlap!==false,alignToNormal:v.alignToNormal===true,snapIso:v.snapIso!==false,group:v.group!==false};
}
/** Rounds to the nearest multiple of `step` (no change when step ≤ 0). @param {number} value @param {number} step */
export const snapValue=(value,step)=>step>0?Math.round(n(value)/step)*step:n(value);

// Deterministic 0..1 values from a seed, so a placement can be reproduced (tests, scripts, undo/redo).
function random(/** @type {number} */seed){let t=(Math.floor(n(seed))>>>0)+0x6d2b79f5;return ()=>{t=(t+0x6d2b79f5)>>>0;let r=Math.imul(t^(t>>>15),1|t);r^=r+Math.imul(r^(r>>>7),61|r);return ((r^(r>>>14))>>>0)/4294967296}}
/** Rotation (degrees, multiple of rotationStep when random) and uniform scale for one placement. @param {PlacementBrush} brush @param {number} seed @param {number} [baseYaw] */
export function placementVariation(brush,seed,baseYaw=0){
 const b=placementBrush(brush),r=random(seed);
 const turns=Math.max(1,Math.round(360/b.rotationStep)),yaw=b.randomYaw?(n(baseYaw)+Math.floor(r()*turns)*b.rotationStep)%360:n(baseYaw);
 const scale=b.scaleMin===b.scaleMax?b.scaleMin:b.scaleMin+(b.scaleMax-b.scaleMin)*r();
 return {yaw,scale:Math.round(scale*1000)/1000};
}
/** True when a painted stroke has moved far enough from the last placed point. @param {{x:number,y:number,z?:number}|null} last @param {{x:number,y:number,z?:number}} point @param {number} spacing */
export function spacingReached(last,point,spacing){if(!last)return true;if(!(spacing>0))return false;return Math.hypot(point.x-last.x,n(point.y)-n(last.y),n(point.z)-n(last.z))>=spacing}

// ---- What blocks a placement -------------------------------------------------------------------------------------
// Ground and helpers never block: tilemaps, terrains, roads, water, cameras, lights, audio, UI, invisible objects.
/** @param {SceneObject} o */
export function placementObstacle(o){
 if(!o||o.enabled===false||o.visible===false||o._sequenceDestroyed||o._pooled)return false;
 if(o.tilemap2d||o.terrainHeightfield||o.terrainCollider||o.roadSpline||o.roadJunction3d||o.gaiaRiver3d||o.gaiaLake3d||o.water2d)return false;
 if(o.sceneCamera3d||o.camera2d||o.lightType||o.light2d||o.audioEnabled||o.uiCanvas||o.uiRect||o.uiElement||o.sky||o.weather||o.volume)return false;
 if(o.placementIgnore===true)return false;
 return true;
}
/** The 2D footprint: the object's rectangle, or its foot's diamond row on an isometric map (one cell). @param {SceneObject} o */
export function footprint2d(o){return {x:n(o.x),y:n(o.y),w:Math.max(0,n(o.w,32)),h:Math.max(0,n(o.h,32))}}
/** The 3D footprint: centre (metres), half sizes on the ground and the height range, turned by the yaw. @param {SceneObject} o */
export function footprint3d(o){
 const w=Math.max(0,n(o.w,64))/64,d=Math.max(0,n(o.depth3d??o.h,64))/64,h=Math.max(0,n(o.h,64))/64,a=-n(o.rotation)*Math.PI/180;
 return {cx:n(o.x)/64+w/2,cz:n(o.y)/64+d/2,hx:w/2,hz:d/2,y0:n(o.elevation3d),y1:n(o.elevation3d)+h,axes:[[Math.cos(a),-Math.sin(a)],[Math.sin(a),Math.cos(a)]]};
}
// Separating axes for two turned rectangles on the ground (touching edges do not overlap).
function obbOverlap(/** @type {ReturnType<typeof footprint3d>} */A,/** @type {ReturnType<typeof footprint3d>} */B,/** @type {number} */margin){
 const dx=B.cx-A.cx,dz=B.cz-A.cz;
 for(const axis of [...A.axes,...B.axes]){
  const project=(/** @type {ReturnType<typeof footprint3d>} */F)=>F.hx*Math.abs(F.axes[0][0]*axis[0]+F.axes[0][1]*axis[1])+F.hz*Math.abs(F.axes[1][0]*axis[0]+F.axes[1][1]*axis[1]);
  if(Math.abs(dx*axis[0]+dz*axis[1])>=project(A)+project(B)-margin)return false;
 }
 return true;
}
/**
 * The first object that the candidate would overlap, or null. 2D: rectangles (isometric: same diamond);
 * 3D: turned ground rectangles whose heights overlap. Edges that only touch do not count, so objects can be
 * lined up side by side on a grid.
 * @param {SceneObject[]} entities @param {SceneObject} candidate
 * @param {{mode?:'2d'|'3d',ignore?:number[],margin?:number}} [options]
 */
export function placementBlockedBy(entities,candidate,{mode='3d',ignore=[],margin}={}){
 const skip=new Set([candidate.id,...ignore]);
 if(mode==='2d'){
  const iso=isoTilemaps2d(entities).length>0,m=n(margin,.5);
  const cellOf=(/** @type {SceneObject} */o)=>{if(!iso)return null;const f={x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32)};const c=isoCellAt2d(entities,f.x,f.y);return c?c.tilemap.id+':'+c.col+','+c.row:null};
  const own=cellOf(candidate),a=footprint2d(candidate),custom=hasCustomFootprint(candidate),A2=outline2d(candidate);
  for(const o of entities){
   if(skip.has(o.id)||!placementObstacle(o))continue;
   // FP.07: a custom footprint (either object) is compared as a shape, not by cell.
   if(custom||hasCustomFootprint(o)){if(convexOverlap(A2,outline2d(o),m))return o;continue}
   if(own){if(cellOf(o)===own)return o;continue}
   const b=footprint2d(o);
   if(a.x+m<b.x+b.w&&b.x+m<a.x+a.w&&a.y+m<b.y+b.h&&b.y+m<a.y+a.h)return o;
  }
  return null;
 }
 const A=footprint3d(candidate),m=n(margin,.01);
 for(const o of entities){
  if(skip.has(o.id)||!placementObstacle(o))continue;
  const B=footprint3d(o);
  if(A.y1<=B.y0+m||B.y1<=A.y0+m)continue;
  // FP.07: a custom footprint (either object) is compared as a shape; otherwise the turned rectangles, as always.
  if(hasCustomFootprint(candidate)||hasCustomFootprint(o)){if(convexOverlap(footprintOutline(candidate,'3d'),footprintOutline(o,'3d'),m))return o;continue}
  if(obbOverlap(A,B,m))return o;
 }
 return null;
}

/**
 * Puts a freshly instantiated 3D hierarchy at the pose its root was placed with (on a surface, say): the root
 * takes the placed pose, and every other member — socket equipment included — is translated by the same delta,
 * so its authored offset from the root is kept in world coordinates. Without this the children keep their raw
 * prefab elevation (0 for Tactical Pack equipment) while the root stands on the surface, and the overlap test
 * then rejects the whole variant against the platform under it. Returns the root, or null when it is absent.
 * @param {SceneObject[]} entities @param {number} rootId @param {SceneObject} placed
 */
export function applyPlacedRootPose3d(entities,rootId,placed){
 const root=entities.find(o=>o.id===rootId);if(!root||!placed)return root||null;
 const dx=placed.x===undefined?0:n(placed.x)-n(root.x),dy=placed.y===undefined?0:n(placed.y)-n(root.y);
 const dElevation=placed.elevation3d===undefined?0:n(placed.elevation3d)-n(root.elevation3d);
 for(const o of entities){
  if(o===root)continue;
  o.x=n(o.x)+dx;o.y=n(o.y)+dy;o.elevation3d=n(o.elevation3d)+dElevation;
 }
 for(const key of ['x','y','elevation3d','rotation','rotationX3d','rotationZ3d','w','h','depth3d'])if(placed[key]!==undefined)root[key]=placed[key];
 return root;
}

/** The 2D footprint as a polygon (pixels): the custom one, else the object's rectangle. @param {SceneObject} o @returns {[number,number][]} */
function outline2d(o){const c=footprintPolygon(o,'2d');if(c)return c;const r=footprint2d(o);return [[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]]}
/**
 * The footprint the overlap test uses, as a polygon — the outline to draw on the ground. 3D: metres [x, z] (the
 * custom footprint, else the turned rectangle); 2D: pixels [x, y] (the custom footprint, else the rectangle).
 * @param {SceneObject} o @param {'2d'|'3d'|string} mode @returns {[number,number][]}
 */
export function footprintOutline(o,mode){
 if(mode!=='3d')return outline2d(o);
 const c=footprintPolygon(o,'3d');if(c)return c;
 const F=footprint3d(o),corner=(/** @type {number} */sx,/** @type {number} */sz)=>/** @type {[number,number]} */([F.cx+sx*F.hx*F.axes[0][0]+sz*F.hz*F.axes[1][0],F.cz+sx*F.hx*F.axes[0][1]+sz*F.hz*F.axes[1][1]]);
 return [corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)];
}

// ---- Where the object goes -----------------------------------------------------------------------------------------
/**
 * 2D: puts the object's foot (middle of its bottom edge) on the point, snapped to the grid, or to the centre of the
 * isometric diamond under it. Changes x and y; returns the cell when it landed on an isometric map.
 * @param {SceneObject} o @param {{x:number,y:number}} point @param {SceneObject[]} entities @param {PlacementBrush} brush
 */
export function placeAt2d(o,point,entities,brush){
 const b=placementBrush(brush),w=n(o.w,32),h=n(o.h,32);
 if(b.snapIso){const hit=isoCellAt2d(entities,point.x,point.y);if(hit){o.x=Math.round(hit.center.x-w/2);o.y=Math.round(hit.center.y-h);return {col:hit.col,row:hit.row,tilemap:hit.tilemap.id}}}
 const fx=snapValue(point.x,b.grid),fy=snapValue(point.y,b.grid);
 o.x=Math.round(fx-w/2);o.y=Math.round(fy-h);return null;
}
/** 3D: the ground point snapped to the grid (metres); y is kept (the surface height). @param {number[]} point @param {PlacementBrush} brush */
export function snapPoint3d(point,brush){const b=placementBrush(brush);return [snapValue(point[0],b.grid),n(point[1]),snapValue(point[2],b.grid)]}
/** Applies a uniform scale to an object's size (w, h, depth3d) around its footprint centre. @param {SceneObject} o @param {number} scale */
export function scaleObject(o,scale){
 if(!(scale>0)||scale===1)return o;
 const cx=n(o.x)+n(o.w,64)/2,cy=n(o.y)+n(o.depth3d??o.h,64)/2;
 o.w=n(o.w,64)*scale;o.h=n(o.h,64)*scale;if(o.depth3d!=null)o.depth3d=n(o.depth3d)*scale;
 o.x=cx-o.w/2;o.y=cy-n(o.depth3d??o.h)/2;return o;
}
/** Objects under an eraser: 2D within `radius` scene units of the point, 3D within `radius` metres on the ground. @param {SceneObject[]} entities @param {{x:number,y:number,z?:number}} point @param {number} radius @param {'2d'|'3d'} mode @param {(o:SceneObject)=>boolean} [accept] */
export function objectsInRadius(entities,point,radius,mode,accept=()=>true){
 return entities.filter(o=>{
  if(!placementObstacle(o)||!accept(o))return false;
  if(mode==='2d'){const f={x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32)};return Math.hypot(f.x-point.x,f.y-point.y)<=radius}
  const F=footprint3d(o);return Math.hypot(F.cx-point.x,F.cz-n(point.z))<=radius+Math.min(F.hx,F.hz);
 });
}

// @ts-check
/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
/** @typedef {{a:number[],b:number[],radius:number,owner:SceneObject}} Segment2d */
/** @typedef {{x:number,y:number,w:number,h:number}} Rect2d */
// Unity Physics 2D colliders on the WarLike 2D solver.
//
//   Box Collider 2D, Circle Collider 2D, Capsule Collider 2D: the body shape of the object
//     (collider-shapes-2d.js collider2dOf). Axis-aligned: the solver does not rotate bodies.
//   Composite Collider 2D: merges the Box/Circle/Capsule Collider 2D and Tilemap Collider 2D marked
//     « Used By Composite » on its object and its children (those without their own Rigidbody 2D)
//     into one shape: Polygons = solid merged rectangles, Outlines = hollow edges, like Unity.
//   Custom Collider 2D: shapes written in the Inspector (box, circle, polygon, edges), the
//     authored equivalent of Unity's PhysicsShapeGroup2D.
//   Tilemap Collider 2D: one collider per solid tile of the Tilemap.
import {collider2dOf,colliderShape2d,UNITY_SHAPE_COLLIDERS_2D} from './collider-shapes-2d.js';
import {tilemapCellRects2d} from './tilemap-2d.js';

const n=(/** @type {unknown} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const on=(/** @type {any} */c)=>!!c&&typeof c==='object'&&c.enabled!==false;

const layers=()=>({layer:0,mask:4294967295});
export const defaultBoxCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,sizeX:0,sizeY:0,edgeRadius:0,...layers()});
export const defaultCircleCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,radius:0,...layers()});
export const defaultCapsuleCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,sizeX:0,sizeY:0,direction:'vertical',...layers()});
export const defaultCompositeCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,geometryType:'polygons',offsetX:0,offsetY:0,...layers()});
export const defaultCustomCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,offsetX:0,offsetY:0,shapes:'box 0,0 64,64',...layers()});
export const defaultTilemapCollider2d=()=>({enabled:true,isTrigger:false,usedByEffector:false,usedByComposite:false,offsetX:0,offsetY:0,...layers()});

const common={enabled:'Actif',isTrigger:'Is Trigger',usedByEffector:'Used By Effector',offsetX:'Offset X · px',offsetY:'Offset Y · px',layer:'Layer (0–31)',mask:'Layer Mask · contacts (bits)'};
export const unityPhysics2dLabels=Object.freeze({
 boxCollider2d:{...common,usedByComposite:'Used By Composite · fusionné au Composite Collider 2D de l’objet ou d’un parent',sizeX:'Size X · px (0 = sprite)',sizeY:'Size Y · px (0 = sprite)',edgeRadius:'Edge Radius · px'},
 circleCollider2d:{...common,usedByComposite:'Used By Composite · fusionné au Composite Collider 2D de l’objet ou d’un parent',radius:'Radius · px (0 = ajusté)'},
 capsuleCollider2d:{...common,usedByComposite:'Used By Composite · fusionné au Composite Collider 2D de l’objet ou d’un parent',sizeX:'Size X · px (0 = sprite)',sizeY:'Size Y · px (0 = sprite)',direction:'Direction'},
 compositeCollider2d:{...common,geometryType:'Geometry Type'},
 customCollider2d:{...common,shapes:'Shapes · box x,y w,h ; circle x,y r ; polygon x,y x,y … ; edges x,y x,y …'},
 tilemapCollider2d:{...common,usedByComposite:'Used By Composite · fusionné au Composite Collider 2D de l’objet ou d’un parent'}
});
export const unityPhysics2dOptions=Object.freeze({
 capsuleCollider2d:{direction:[['vertical','Vertical'],['horizontal','Horizontal']]},
 compositeCollider2d:{geometryType:[['polygons','Polygons · formes pleines'],['outlines','Outlines · contours seuls']]}
});
export const unityPhysics2dComponentIds=Object.freeze(['boxCollider2d','circleCollider2d','capsuleCollider2d','compositeCollider2d','customCollider2d','tilemapCollider2d']);
/** @param {string} id */
export function createUnityPhysics2dComponent(id){
 /** @type {Record<string,()=>any>} */
 const factories={boxCollider2d:defaultBoxCollider2d,circleCollider2d:defaultCircleCollider2d,capsuleCollider2d:defaultCapsuleCollider2d,compositeCollider2d:defaultCompositeCollider2d,customCollider2d:defaultCustomCollider2d,tilemapCollider2d:defaultTilemapCollider2d};
 return factories[id]?.()??null;
}
/** Has any 2D collider component (WarLike or Unity). @param {any} o */
export const hasCollider2dComponent=o=>!!o&&(!!o.collider2d||[...UNITY_SHAPE_COLLIDERS_2D,'edgeCollider2d','polygonCollider2d','compositeCollider2d','customCollider2d','tilemapCollider2d'].some(k=>o[k]&&typeof o[k]==='object'));

// ---- Composite Collider 2D ------------------------------------------------------------------------
/** @param {any} o @param {any[]} entities */
function compositeSources(o,entities){
 const byParent=new Map();for(const e of entities)if(e?.parentId!=null){if(!byParent.has(e.parentId))byParent.set(e.parentId,[]);byParent.get(e.parentId).push(e)}
 const out=[o],queue=[o.id];
 while(queue.length){for(const child of byParent.get(queue.shift())||[]){if(child.enabled===false||child.rigidbody2d||child.compositeCollider2d||out.includes(child))continue;out.push(child);queue.push(child.id)}}
 return out;
}
/** Rectangles merged by the composite (world px). @param {any} o @param {any[]} entities @returns {Rect2d[]} */
function compositeInputs(o,entities){
 /** @type {Rect2d[]} */const rects=[];
 for(const source of compositeSources(o,entities)){
  for(const key of UNITY_SHAPE_COLLIDERS_2D){
   const c=source[key];if(!on(c)||c.usedByComposite!==true)continue;
   // The shape of this collider alone (circles and capsules enter as their bounding box).
   const view={...source,collider2d:undefined,boxCollider2d:undefined,circleCollider2d:undefined,capsuleCollider2d:undefined,compositeCollider2d:undefined,[key]:{...c,usedByComposite:false}};
   const s=colliderShape2d(view);rects.push({x:s.x,y:s.y,w:s.w,h:s.h});
  }
  const t=source.tilemapCollider2d;if(on(t)&&t.usedByComposite===true)rects.push(...tilemapCellRects2d(source).map(r=>({x:r.x+n(t.offsetX),y:r.y+n(t.offsetY),w:r.w,h:r.h})));
 }
 const ox=n(o.compositeCollider2d.offsetX),oy=n(o.compositeCollider2d.offsetY);
 return rects.filter(r=>r.w>0&&r.h>0).map(r=>({x:r.x+ox,y:r.y+oy,w:r.w,h:r.h}));
}
/** Union of rectangles on a compressed grid: covered cells, xs, ys. @param {Rect2d[]} rects */
function unionGrid(rects){
 const xs=[...new Set(rects.flatMap(r=>[r.x,r.x+r.w]))].sort((a,b)=>a-b),ys=[...new Set(rects.flatMap(r=>[r.y,r.y+r.h]))].sort((a,b)=>a-b);
 const ix=new Map(xs.map((v,i)=>[v,i])),iy=new Map(ys.map((v,i)=>[v,i])),cols=Math.max(0,xs.length-1),covered=new Uint8Array(cols*Math.max(0,ys.length-1));
 for(const r of rects){const x0=/** @type {number} */(ix.get(r.x)),x1=/** @type {number} */(ix.get(r.x+r.w)),y0=/** @type {number} */(iy.get(r.y)),y1=/** @type {number} */(iy.get(r.y+r.h));for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++)covered[j*cols+i]=1}
 return {xs,ys,cols,rows:Math.max(0,ys.length-1),covered};
}
/** Merged solid rectangles (Geometry Type Polygons): runs per row, then identical runs stacked. @param {Rect2d[]} rects */
export function mergeRects2d(rects){
 if(!rects.length)return [];
 const {xs,ys,cols,rows,covered}=unionGrid(rects),out=[];/** @type {Map<string,Rect2d>} */let open=new Map();
 for(let j=0;j<rows;j++){
  /** @type {Map<string,Rect2d>} */const next=new Map();
  for(let i=0;i<cols;){
   if(!covered[j*cols+i]){i++;continue}
   let k=i;while(k<cols&&covered[j*cols+k])k++;
   const key=i+':'+k,above=open.get(key);
   if(above){above.h=ys[j+1]-above.y;next.set(key,above)}else{const r={x:xs[i],y:ys[j],w:xs[k]-xs[i],h:ys[j+1]-ys[j]};out.push(r);next.set(key,r)}
   i=k;
  }
  open=next;
 }
 return out;
}
/** Outline edges of the union (Geometry Type Outlines), collinear pieces joined. @param {Rect2d[]} rects @returns {Array<[number,number,number,number]>} */
export function outlineEdges2d(rects){
 if(!rects.length)return [];
 const {xs,ys,cols,rows,covered}=unionGrid(rects),at=(/** @type {number} */i,/** @type {number} */j)=>i>=0&&j>=0&&i<cols&&j<rows&&covered[j*cols+i]===1;
 /** @type {Array<[number,number,number,number]>} */const edges=[];
 // Horizontal edges: between row j-1 and j.
 for(let j=0;j<=rows;j++){let start=-1;for(let i=0;i<=cols;i++){const edge=i<cols&&at(i,j)!==at(i,j-1);if(edge&&start<0)start=i;if(!edge&&start>=0){edges.push([xs[start],ys[j],xs[i],ys[j]]);start=-1}}}
 for(let i=0;i<=cols;i++){let start=-1;for(let j=0;j<=rows;j++){const edge=j<rows&&at(i,j)!==at(i-1,j);if(edge&&start<0)start=j;if(!edge&&start>=0){edges.push([xs[i],ys[start],xs[i],ys[j]]);start=-1}}}
 return edges;
}
/** @type {WeakMap<object,{signature:string,rects:Rect2d[],edges:Array<[number,number,number,number]>}>} */
const compositeCache=new WeakMap();
/** @param {any} o @param {any[]} entities */
function composite(o,entities){
 const inputs=compositeInputs(o,entities),signature=JSON.stringify(inputs),cached=compositeCache.get(o);
 if(cached&&cached.signature===signature)return cached;
 const value={signature,rects:mergeRects2d(inputs),edges:outlineEdges2d(inputs)};compositeCache.set(o,value);return value;
}
/** @param {any} c */
const layerOf=c=>({layer:Number.isInteger(c?.layer)?c.layer:0,mask:Number.isInteger(c?.mask)?c.mask:4294967295});
/**
 * Rectangular collider parts that are not the body shape of an object: composite rectangles
 * (Polygons). Each is a pseudo-object the solver treats like a tile: {id, x, y, w, h, collider2d}.
 * @param {any[]} entities
 */
export function compositeParts2d(entities){
 const parts=[];
 for(const o of entities||[]){
  const c=o?.compositeCollider2d;if(!on(c)||o.enabled===false||o._sequenceDestroyed||c.geometryType==='outlines')continue;
  for(const r of composite(o,entities).rects)parts.push({id:o.id,name:o.name,x:r.x,y:r.y,w:r.w,h:r.h,collider2d:{enabled:true,isTrigger:c.isTrigger===true,...layerOf(c)},_compositeOwnerId:o.id});
 }
 return parts;
}

// ---- Custom Collider 2D ---------------------------------------------------------------------------
/** @param {string} text @returns {Array<{kind:string,values:number[][]}>} */
export function parseCustomShapes2d(text){
 return String(text??'').split(';').slice(0,64).map(part=>{
  const match=/^\s*(box|circle|polygon|edges)\s+(.*)$/i.exec(part);if(!match)return null;
  const values=match[2].trim().split(/\s+/).map(pair=>pair.split(',').map(v=>Number(v.trim()))).filter(v=>v.every(Number.isFinite));
  return {kind:match[1].toLowerCase(),values};
 }).filter(shape=>!!shape&&shape.values.length>0).map(shape=>/** @type {{kind:string,values:number[][]}} */(shape));
}
/** Segments of the custom shapes, in world px. @param {any} o @param {any} c */
function customSegments(o,c){
 /** @type {Segment2d[]} */const out=[];const ox=n(o.x)+n(c.offsetX),oy=n(o.y)+n(c.offsetY);
 const loop=(/** @type {number[][]} */points,/** @type {boolean} */closed)=>{for(let i=1;i<points.length;i++)out.push({a:[ox+points[i-1][0],oy+points[i-1][1]],b:[ox+points[i][0],oy+points[i][1]],radius:0,owner:o});if(closed&&points.length>2)out.push({a:[ox+points[points.length-1][0],oy+points[points.length-1][1]],b:[ox+points[0][0],oy+points[0][1]],radius:0,owner:o})};
 for(const shape of parseCustomShapes2d(c.shapes)){
  const v=shape.values;
  if(shape.kind==='box'&&v[0]?.length>=2&&v[1]?.length>=2){const [x,y]=v[0],[w,h]=v[1];loop([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true)}
  else if(shape.kind==='circle'&&v[0]?.length>=2&&v[1]?.length>=1&&v[1][0]>0){const [cx,cy]=v[0],r=v[1][0],sides=16;loop(Array.from({length:sides},(_,i)=>[cx+Math.cos(i/sides*Math.PI*2)*r,cy+Math.sin(i/sides*Math.PI*2)*r]),true)}
  else if(shape.kind==='polygon'&&v.length>=3)loop(v,true);
  else if(shape.kind==='edges'&&v.length>=2)loop(v,false);
 }
 return out;
}
/**
 * Segments of Custom Collider 2D and of Composite Collider 2D in Outlines mode.
 * @param {any[]} entities @param {any} [body] excluded object @param {{triggers?:boolean}} [options] triggers instead of solids
 * @returns {Segment2d[]}
 */
export function unitySegments2d(entities,body=null,{triggers=false}={}){
 /** @type {Segment2d[]} */const out=[];
 for(const o of entities||[]){
  if(!o||o===body||o.enabled===false||o._sequenceDestroyed)continue;
  const custom=o.customCollider2d;if(on(custom)&&(custom.isTrigger===true)===triggers)out.push(...customSegments(o,custom));
  const c=o.compositeCollider2d;if(on(c)&&c.geometryType==='outlines'&&(c.isTrigger===true)===triggers)for(const [x1,y1,x2,y2] of composite(o,entities).edges)out.push({a:[x1,y1],b:[x2,y2],radius:0,owner:o});
 }
 return out;
}
/** Layer and mask of the collider an object collides with (body shape, else its other collider). @param {any} o */
export function colliderLayers2d(o){
 const c=collider2dOf(o)||o?.compositeCollider2d||o?.customCollider2d||o?.tilemapCollider2d||o?.collider2d;return layerOf(c);
}

// TextMesh Pro by WarLike (TMP.03) — rendering of the Text Pro component in the scene.
// One renderer owns the font registry and the SDF atlas, lays a component out, shades it with the reference
// rasteriser (text-pro-raster.js: face, outline, underlay, glow) and keeps the result as a canvas per distinct look
// and size. The 2D scene draws that canvas; the 3D viewport uploads it as a texture on a quad. Everything that
// decides the look comes from the same layout and the same shading, so 2D, 2.5D and 3D match.
// The canvas is rebuilt only when the text, the settings or the on-screen size bucket change, not every frame.
import {createTextProAtlas} from './text-pro-atlas.js';
import {createTextProFonts} from './text-pro-font-asset.js';
import {layoutTextPro} from './text-pro-layout.js';
import {rasterizeTextPro} from './text-pro-raster.js';
import {normalizeTextMeshPro,textMeshProLayout,textMeshProActive} from './text-pro-component.js';

export {textMeshProActive};
export const TEXT_PRO_RENDER_LIMITS=Object.freeze({maxSide:4096,maxPixels:4*1024*1024,maxEntries:96,idleFrames:240});
const SYSTEM='system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const DEFAULT_FAMILIES={default:SYSTEM,sans:SYSTEM,serif:'Georgia, "Times New Roman", serif',mono:'ui-monospace, Consolas, "Courier New", monospace',rounded:'"Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif'};
/** On-screen pixels per layout unit, kept to a few buckets so that zooming does not rebuild the text at every step. */
export const textProScaleBucket=pixelsPerUnit=>{const v=Number.isFinite(pixelsPerUnit)&&pixelsPerUnit>0?pixelsPerUnit:1;return Math.max(.125,Math.min(8,2**Math.ceil(Math.log2(v)-1e-9)))};
const cssCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
/**
 * @param {{createCanvas?:(w:number,h:number)=>any,atlas?:any,fonts?:any,families?:Record<string,string>}} [options]
 */
export function createTextProRenderer({createCanvas=cssCanvas,atlas=createTextProAtlas({pageSize:1024,maxPages:8}),fonts=null,families=DEFAULT_FAMILIES}={}){
 const registry=fonts||(()=>{const f=createTextProFonts({atlas,createCanvas});for(const [name,family] of Object.entries(families))f.add(name,{regular:{family},bold:{family,weight:700}});return f})();
 /** @type {Map<string,any>} */const cache=new Map();let frame=0,builds=0,lastBuildMs=0;
 const keyOf=(c,bucket)=>bucket+'|'+JSON.stringify(c);
 /** Layout of a component in layout units (origin: top-left of the text box). */
 const layoutOf=component=>layoutTextPro(component.text,textMeshProLayout(component),registry,{styles:component.styleSheet});
 function build(component,bucket){
  const started=typeof performance!=='undefined'?performance.now():Date.now();
  const layout=layoutOf(component),m=component.material,size=layout.fontSize||component.fontSize;
  // Room around the text for the effects: the distance field range (1/8 em), glow and underlay offsets.
  const pad=Math.ceil(size*(.14+(m.underlay.enabled?Math.max(Math.abs(m.underlay.offsetX),Math.abs(m.underlay.offsetY)):0))+2);
  const b=layout.bounds,minX=Math.min(b.x,0),minY=Math.min(b.y,0);
  const unitsW=Math.max(1,(layout.clip?Math.max(layout.clip.x+layout.clip.width,b.x+b.width):b.x+b.width)-minX)+pad*2,unitsH=Math.max(1,Math.max(layout.clip?layout.clip.y+layout.clip.height:0,b.y+b.height)-minY)+pad*2;
  let scale=bucket;const L=TEXT_PRO_RENDER_LIMITS;
  // Very large or very long texts are drawn at a lower resolution rather than not at all.
  scale=Math.min(scale,L.maxSide/unitsW,L.maxSide/unitsH,Math.sqrt(L.maxPixels/(unitsW*unitsH)));
  const W=Math.max(1,Math.min(L.maxSide,Math.ceil(unitsW*scale))),H=Math.max(1,Math.min(L.maxSide,Math.ceil(unitsH*scale)));
  const image=rasterizeTextPro(layout,registry,{material:m,scale,width:W,height:H,offsetX:pad-minX,offsetY:pad-minY});
  const canvas=createCanvas(W,H);canvas.getContext('2d').putImageData(typeof ImageData!=='undefined'?new ImageData(image.data,W,H):{data:image.data,width:W,height:H},0,0);
  builds++;lastBuildMs=(typeof performance!=='undefined'?performance.now():Date.now())-started;
  return {canvas,width:W,height:H,scale,x:minX-pad,y:minY-pad,unitsWidth:unitsW,unitsHeight:unitsH,layout,missing:image.missing,glyphs:image.glyphs};
 }
 const api={
  fonts:registry,atlas,
  /** Rendered text of an object at a given on-screen size, or null when the object shows no Text Pro. */
  render(o,pixelsPerUnit=1){
   if(!textMeshProActive(o))return null;
   const component=normalizeTextMeshPro(o.textMeshPro),bucket=textProScaleBucket(pixelsPerUnit),key=keyOf(component,bucket);
   let entry=cache.get(key);
   if(!entry){try{entry=build(component,bucket)}catch(/** @type {any} */error){console.warn('[WarLike Text Pro]',error);entry={failed:true,error:String(error?.message||error)}}cache.set(key,entry);api.sweep(true)}
   entry.frame=frame;return entry.failed?null:entry;
  },
  /** Layout only (no pixels): bounds, lines, links and counts, for scripts and the Inspector. */
  layout:o=>textMeshProActive(o)?layoutOf(normalizeTextMeshPro(o.textMeshPro)):null,
  beginFrame(){frame++;atlas.beginFrame?.();if(frame%120===0)api.sweep()},
  /** Drops looks nobody asked for in a while; with `overflowOnly`, only trims what exceeds the entry limit. */
  sweep(overflowOnly=false){
   const L=TEXT_PRO_RENDER_LIMITS;
   for(const [key,entry] of cache)if(!overflowOnly&&frame-(entry.frame??0)>L.idleFrames)cache.delete(key);
   if(cache.size>L.maxEntries){const old=[...cache].sort((a,b)=>(a[1].frame??0)-(b[1].frame??0));for(const [key] of old.slice(0,cache.size-L.maxEntries))cache.delete(key)}
  },
  stats:()=>({entries:cache.size,builds,lastBuildMs,atlas:atlas.stats?.()}),
  clear(){cache.clear()}
 };
 return api;
}
let shared=null;
/** The renderer shared by the 2D scene and the 3D viewport (one atlas for the whole page). */
export const textProRenderer=()=>shared??=createTextProRenderer();
/**
 * 2D scene: text at the object's top-left corner, turned with the object. `zoom` is the camera zoom times the pixel ratio.
 * @param {CanvasRenderingContext2D} ctx @param {any[]} entities @param {{zoom?:number,renderer?:any}} [options]
 */
export function drawTextPro2d(ctx,entities,{zoom=1,renderer=textProRenderer()}={}){
 for(const o of entities||[]){
  if(!textMeshProActive(o)||o.visible===false)continue;
  const entry=renderer.render(o,zoom);if(!entry)continue;
  const n=(v,f)=>Number.isFinite(Number(v))?Number(v):f,w=n(o.w,32),h=n(o.h,32);
  ctx.save();ctx.translate(n(o.x,0)+w/2,n(o.y,0)+h/2);if(n(o.rotation,0))ctx.rotate(n(o.rotation,0)*Math.PI/180);ctx.translate(-w/2,-h/2);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(entry.canvas,entry.x,entry.y,entry.unitsWidth,entry.unitsHeight);
  ctx.restore();
 }
}
/**
 * Unit quad for the 3D viewport (same layout as the Text Mesh quad: x right, y up, facing the viewer) whose pivot is
 * the point at fraction (px, py) from the left and from the top of the quad.
 * @param {number} px @param {number} py
 */
export function textProQuad(px,py){
 const x0=0-px,x1=1-px,y1=py,y0=py-1,corners=[[x0,y0,0,1],[x1,y0,1,1],[x1,y1,1,0],[x0,y0,0,1],[x1,y1,1,0],[x0,y1,0,0]];
 return {vertices:new Float32Array(corners.flatMap(([x,y])=>[x,y,0,0,0,-1])),uvs:new Float32Array(corners.flatMap(([, ,u,v])=>[u,v]))};
}
/**
 * Where a rendered text sits relative to its object, in the plane of the text: the object's centre is at fraction
 * (px, py) of the canvas, so that the layout origin lands on the top-left corner of the object's box, as in 2D.
 * @param {{x:number,y:number,unitsWidth:number,unitsHeight:number}} entry @param {number} w @param {number} h
 */
export const textProPivot=(entry,w,h)=>[(w/2-entry.x)/entry.unitsWidth,(h/2-entry.y)/entry.unitsHeight];
/** Scene units per world unit in the 3D viewport (the viewport draws a 64-unit scene as one world unit). */
export const TEXT_PRO_UNITS_PER_WORLD=64;

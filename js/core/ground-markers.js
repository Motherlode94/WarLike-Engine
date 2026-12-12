// @ts-check
// FP.03 — Ground markers of the Future Position & Ghost Preview System: rings, lines (solid or dashed) and arrows
// drawn on the ground, in 2D and 3D, by the Line Renderer's strip renderer (effect-renderers.js). What strategy,
// tactics and building games draw under a selection, from a unit to where it will go, or to show a facing.
// Markers are not entities: never saved, simulated or picked; they live in named groups and are all removed when
// Play stops. A ring can follow an object (by id): it stays under it as it moves.
// A group shown with {editorOnly:true} (editor gizmos, e.g. the Placement Footprint outline) is drawn only in the
// editor's Scene view: never in the Game view (in the editor or detached, in Edit or Play) nor in an exported game.
import {editorViewActive} from './play-view.js';

/** @typedef {{x:number,y:number}|string|number} MarkerPoint  a scene point (pixels: x across, y along the ground) or an object id */
/** @typedef {{type:'ring',at:MarkerPoint,radius?:number,color?:string,alpha?:number,width?:number,dashed?:boolean}
 *  |{type:'line',from:MarkerPoint,to:MarkerPoint,color?:string,alpha?:number,width?:number,dashed?:boolean}
 *  |{type:'path',points:{x:number,y:number}[],color?:string,alpha?:number,width?:number,dashed?:boolean}
 *  |{type:'arrow',at:MarkerPoint,forward:{x:number,y:number},length?:number,color?:string,alpha?:number,width?:number}} Marker */

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const HEX=/^#[0-9a-f]{6}$/i;
/** @type {Map<string,Marker[]>} */
const groups=new Map();
/** Groups drawn only in the editor's Scene view. @type {Set<string>} */
const editorOnly=new Set();
/** The pass being drawn is the editor's Scene view (never in an exported game). */
const sceneViewPass=()=>/** @type {any} */(globalThis).__WARLIKE_BUILD__!==true&&editorViewActive();
const LIFT=2; // above the ground (scene pixels: 64 = 1 m), so a marker is not hidden by the surface it lies on

/**
 * Show (or replace) a group of markers. @param {string} key @param {Marker[]} markers
 * @param {{editorOnly?:boolean}} [options] editorOnly: drawn in the editor's Scene view only
 */
export function showMarkers(key,markers,options={}){
 const id=String(key||'');if(!id)return 0;
 const list=(Array.isArray(markers)?markers:[]).filter(m=>m&&['ring','line','path','arrow'].includes(m.type)).slice(0,1024);
 if(!list.length){groups.delete(id);editorOnly.delete(id);return 0}
 groups.set(id,list.map(m=>({...m})));
 if(options?.editorOnly===true)editorOnly.add(id);else editorOnly.delete(id);
 return list.length;
}
/** @param {string} key */
export function clearMarkers(key){const id=String(key||'');editorOnly.delete(id);return groups.delete(id)}
export function clearAllMarkers(){groups.clear();editorOnly.clear()}
export function markerGroups(){return [...groups.keys()]}

/** Centre on the ground of an object (agentPoint in 3D) or a point. */
function resolve(/** @type {MarkerPoint} */at,/** @type {Map<any,any>} */byId,/** @type {string} */mode){
 if(at&&typeof at==='object')return Number.isFinite(at.x)&&Number.isFinite(at.y)?{x:at.x,y:at.y,h:n(/** @type {any} */(at).h)}:null;
 const o=byId.get(at);if(!o||o.enabled===false||o.visible===false)return null;
 if(mode==='3d')return {x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.depth3d,n(o.h,32))/2,h:n(o.elevation3d)*64};
 return {x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(o.h,32),h:0};
}
const style=(/** @type {any} */m,/** @type {number} */width)=>{const c=typeof m.color==='string'&&HEX.test(m.color)?m.color:'#5ec8ff',a=Math.max(0,Math.min(1,n(m.alpha,.9)));return {startWidth:width,endWidth:width,startColor:c,endColor:c,startAlpha:a,endAlpha:a}};
/** Polyline → strips, cut into dashes when asked (dash and gap in scene pixels). */
function strips(/** @type {number[][]} */pts,/** @type {any} */st,/** @type {boolean} */dashed,dash=10,gap=8){
 if(pts.length<2)return [];
 if(!dashed)return [{points:pts,style:st,ts:pts.map((_,i)=>i/(pts.length-1))}];
 const out=[];let on=true,left=dash,cur=[pts[0]];
 for(let i=1;i<pts.length;i++){
  let a=pts[i-1];const b=pts[i];let seg=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  while(seg>1e-6){
   const step=Math.min(left,seg),t=step/seg,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
   if(on)cur.push(p);
   left-=step;seg-=step;a=p;
   if(left<=1e-6){if(on&&cur.length>1)out.push({points:cur,style:st,ts:cur.map((_,k)=>k/(cur.length-1))});on=!on;left=on?dash:gap;cur=[p]}
  }
 }
 if(on&&cur.length>1)out.push({points:cur,style:st,ts:cur.map((_,k)=>k/(cur.length-1))});
 return out;
}

/**
 * The strips to draw this frame (effect-renderers.js): points [x, y, height] in scene pixels, Line Renderer styles.
 * @param {any[]} entities @param {'2d'|'3d'|string} mode
 */
export function markerStrips(entities,mode){
 if(!groups.size)return [];
 const byId=new Map((entities||[]).map(o=>[o.id,o])),out=[],three=mode==='3d';
 // In 2D the scene has no height: rings are flattened ellipses (seen from above at an angle) and lines lie flat.
 const P=(/** @type {{x:number,y:number,h:number}} */p,dx=0,dy=0)=>three?[p.x+dx,p.y+dy,p.h+LIFT]:[p.x+dx,p.y+dy*.5,0];
 const scene=sceneViewPass();
 for(const [key,list] of groups)if(scene||!editorOnly.has(key))for(const m of list){
  const width=Math.max(.5,Math.min(32,n(m.width,three?3:2))),st=style(m,width);
  if(m.type==='ring'){
   const c=resolve(m.at,byId,mode);if(!c)continue;const r=Math.max(2,n(m.radius,24)),seg=32,pts=[];
   for(let i=0;i<=seg;i++){const t=i/seg*Math.PI*2;pts.push(P(c,Math.cos(t)*r,Math.sin(t)*r))}
   out.push(...strips(pts,st,!!m.dashed,r*.35,r*.25));
  }else if(m.type==='line'){
   const a=resolve(m.from,byId,mode),b=resolve(m.to,byId,mode);if(!a||!b)continue;
   out.push(...strips([P(a),P(b)],st,!!m.dashed));
  }else if(m.type==='path'){
   const pts=(Array.isArray(m.points)?m.points:[]).filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)).map(p=>P({x:p.x,y:p.y,h:n(/** @type {any} */(p).h)}));
   out.push(...strips(pts,st,!!m.dashed));
  }else if(m.type==='arrow'){
   const c=resolve(m.at,byId,mode),f=m.forward,l=Math.hypot(n(f?.x),n(f?.y));if(!c||l<1e-6)continue;
   const fx=f.x/l,fy=f.y/l,len=Math.max(8,n(m.length,64)),head=Math.min(len*.4,28),tip={x:c.x+fx*len,y:c.y+fy*len,h:c.h};
   const back=(/** @type {number} */s)=>({x:tip.x-fx*head+(-fy)*head*.6*s,y:tip.y-fy*head+fx*head*.6*s,h:c.h});
   out.push(...strips([P(c),P(tip)],st,false),...strips([P(back(1)),P(tip),P(back(-1))],st,false));
  }
 }
 return out;
}

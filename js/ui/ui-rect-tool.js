// @ts-check
// Unity's Rect Tool for the game UI in the Scene view, 2D and 3D: the Canvas is shown while editing; the
// selected RectTransform gets its outline, resize handles, pivot and anchors; dragging moves or resizes it.
// Works on rotated elements (handles turn with them) and on World Space canvases (seen in perspective).
// Only RectTransform data changes (one undo step per drag); nothing runs in the editor.
import {uiLayoutTree} from '../core/ui-canvas-layout.js';
import {dragUiRect} from '../core/ui-rect-edit.js';
import {worldCanvasQuad,quadHomography} from '../core/ui-world-canvas.js';

const SVG='http://www.w3.org/2000/svg';
const PREF='warlike.sceneUi.v1';
/** Scene view preference (editor display only, never project data). */
export function sceneUiVisible(){try{return globalThis.localStorage?.getItem(PREF)!=='off'}catch{return true}}
/** @param {boolean} on */
export function setSceneUiVisible(on){try{globalThis.localStorage?.setItem(PREF,on?'on':'off')}catch{}}

/** @typedef {{x:number,y:number}} P */
const HANDLES=/** @type {Array<[string,number,number]>} */([['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]]);
/** Opposite point of a handle (stays fixed while resizing). */
const OPPOSITE=/** @type {Record<string,[number,number]>} */({nw:[1,1],n:[.5,1],ne:[0,1],e:[0,.5],se:[0,0],s:[.5,0],sw:[1,0],w:[1,.5]});

/**
 * @param {HTMLElement} host the viewport
 * @param {{entities:()=>any[],selected:()=>number[],select:(id:number)=>void,changed:(label?:string)=>void,editing:()=>boolean,tool:()=>string,view?:()=>any}} api
 */
export function createUiRectTool(host,api){
 const layer=document.createElement('div');layer.className='warlike-ui-rect-tool';
 layer.style.cssText='position:absolute;inset:0;z-index:19;pointer-events:none;overflow:hidden';layer.hidden=true;
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.style.cssText='position:absolute;inset:0;overflow:visible';
 layer.append(svg);host.append(layer);
 /** @type {any[]} */let items=[];/** @type {any} */let drag=null;
 const el=(/** @type {string} */name,/** @type {Record<string,any>} */attrs)=>{const n=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const selectedItem=()=>{const ids=api.selected();return items.find(i=>ids.includes(i.id))||null};
 // ---- geometry: element frame (unrotated rect) → canvas units → screen
 const rotateAbout=(/** @type {P} */p,/** @type {P} */c,/** @type {number} */deg)=>{if(!deg)return p;const a=deg*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),x=p.x-c.x,y=p.y-c.y;return {x:c.x+x*cos-y*sin,y:c.y+x*sin+y*cos}};
 const centre=(/** @type {any} */r)=>({x:r.x+r.width/2,y:r.y+r.height/2});
 /** A point at fractions (u, v) of an item's rectangle, in canvas units (rotation applied). */
 const at=(/** @type {any} */i,/** @type {number} */u,/** @type {number} */v,r=i.local)=>rotateAbout({x:r.x+r.width*u,y:r.y+r.height*v},centre(r),i.rotation);
 const toScreen=(/** @type {any} */i,/** @type {P} */p)=>i.map(p.x,p.y);
 const polygon=(/** @type {P[]} */ps)=>ps.map(p=>p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
 const corners=[[0,0],[1,0],[1,1],[0,1]];
 function draw(){
  svg.replaceChildren();
  const sel=selectedItem(),rectMode=api.tool()==='rect';
  // Rect Tool: thin outlines of every UI rectangle, like Unity's Scene view.
  if(rectMode)for(const i of items)if(i!==sel)el('polygon',{points:polygon(corners.map(([u,v])=>toScreen(i,at(i,u,v)))),fill:'none',stroke:'#9fb4c8','stroke-opacity':.35,'stroke-width':1,'data-ui-outline':i.id});
  if(!sel)return;
  const u=sel.entity?.uiRect;
  if(sel.parentLocal)el('polygon',{points:polygon(corners.map(([a,b])=>toScreen(sel,{x:sel.parentLocal.x+sel.parentLocal.width*a,y:sel.parentLocal.y+sel.parentLocal.height*b}))),fill:'none',stroke:'#ffffff','stroke-opacity':.35,'stroke-dasharray':'4 4'});
  el('polygon',{points:polygon(corners.map(([a,b])=>toScreen(sel,at(sel,a,b)))),fill:'none',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-selected':sel.id});
  if(u&&sel.parentLocal){
   const p=sel.parentLocal,ax=[p.x+p.width*u.anchorMin[0],p.x+p.width*u.anchorMax[0]],ay=[p.y+p.height*(1-u.anchorMax[1]),p.y+p.height*(1-u.anchorMin[1])];
   for(const [x,y,dx,dy] of [[ax[0],ay[0],-1,-1],[ax[1],ay[0],1,-1],[ax[0],ay[1],-1,1],[ax[1],ay[1],1,1]]){const s=toScreen(sel,{x,y});el('path',{d:`M${s.x} ${s.y} l${dx*9} ${dy*3} l${-dx*6} ${dy*6} z`,fill:'#ffffff',stroke:'#1b2530','stroke-width':1,'data-ui-anchor':'1'})}
   const pv=toScreen(sel,at(sel,u.pivot[0],1-u.pivot[1]));el('circle',{cx:pv.x,cy:pv.y,r:5,fill:'none',stroke:'#4aa8ff','stroke-width':2,'data-ui-pivot':'1'});
  }
  if(!sel.driven&&rectMode)for(const [name,a,b] of HANDLES){const s=toScreen(sel,at(sel,a,b));el('rect',{x:s.x-4,y:s.y-4,width:8,height:8,fill:'#ffffff',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-handle':name})}
 }
 function update(){
  const visible=api.editing()&&sceneUiVisible();
  if(!visible){layer.hidden=true;if(!drag)items=[];return}
  const w=host.clientWidth,h=host.clientHeight,view=api.view?.()||null;
  try{
   const entities=api.entities(),byId=new Map(entities.map(e=>[e.id,e])),maps=new Map();
   items=[];
   for(const i of w>0&&h>0?uiLayoutTree(entities,w,h,{all:true,editor:true}):[]){
    // Canvas units → screen: the Canvas Scaler for screen canvases, the projected quad for World Space.
    let map=maps.get(i.canvasId);
    if(map===undefined){
     if(i.world!=null){const canvas=byId.get(i.world),quad=canvas&&view?worldCanvasQuad(canvas,i.worldSize,{...view,width:w,height:h}):null;map=quad?quadHomography(i.worldSize[0],i.worldSize[1],quad):null}
     else{const k=i.scale||1;map={map:(/** @type {number} */x,/** @type {number} */y)=>({x:x*k,y:y*k}),invert:(/** @type {number} */x,/** @type {number} */y)=>({x:x/k,y:y/k})}}
     maps.set(i.canvasId,map)}
    if(!map)continue;
    const k=i.world!=null?1:i.scale||1,unit=(/** @type {any} */r)=>r&&{x:r.x/k,y:r.y/k,width:r.width/k,height:r.height/k};
    items.push({...i,entity:byId.get(i.id),local:unit(i.rect),parentLocal:unit(i.parentRect),rotation:i.rect.rotation||0,map:map.map,invert:map.invert});
   }
  }catch{items=[]}
  layer.hidden=items.length===0;draw();
 }
 const local=(/** @type {PointerEvent} */e)=>{const b=host.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}};
 /** Screen point → the item's own frame (canvas units, rotation undone). */
 const inFrame=(/** @type {any} */i,/** @type {P} */s,r=i.local)=>rotateAbout(i.invert(s.x,s.y),centre(r),-i.rotation);
 const inside=(/** @type {any} */i,/** @type {P} */s)=>{const p=inFrame(i,s),r=i.local;return p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height};
 host.addEventListener('pointerdown',event=>{
  if(event.button!==0||layer.hidden||!api.editing())return;
  const tool=api.tool();if(tool==='hand')return;
  const p=local(event),sel=selectedItem();let target=null,handle='move';
  if(sel&&!sel.driven&&['rect','scale','transform'].includes(tool)){const hit=HANDLES.find(([,a,b])=>{const s=toScreen(sel,at(sel,a,b));return Math.abs(p.x-s.x)<=6&&Math.abs(p.y-s.y)<=6});if(hit){target=sel;handle=hit[0]}}
  // The Rect Tool picks the top-most UI rectangle; other tools keep dragging the selected one.
  if(!target&&['rect','move','rotate','scale','transform'].includes(tool))target=[...items].reverse().find(i=>!i.empty&&inside(i,p))||null;
  if(!target&&sel&&inside(sel,p)&&['move','rect','transform'].includes(tool))target=sel;
  if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(!api.selected().includes(target.id))api.select(target.id);
  const entity=target.entity;if(!entity?.uiRect||target.driven)return;
  if(handle==='move'&&tool==='rotate')handle='rotate';
  if(handle==='move'&&tool==='scale')handle='se';
  drag={item:target,entity,handle,startScreen:p,startCanvas:target.invert(p.x,p.y),startRect:{...target.local},parent:{...target.parentLocal},before:JSON.stringify(entity.uiRect),pointerId:event.pointerId};
  host.setPointerCapture?.(event.pointerId);
 },true);
 globalThis.addEventListener?.('pointermove',event=>{
  if(!drag)return;const e=/** @type {PointerEvent} */(event);if(e.pointerId!==drag.pointerId)return;const p=local(e),i=drag.item,start=drag.startRect;
  if(drag.handle==='rotate'){const c=centre(start),a=drag.startCanvas,b=i.invert(p.x,p.y);const delta=(Math.atan2(b.y-c.y,b.x-c.x)-Math.atan2(a.y-c.y,a.x-c.x))*180/Math.PI;drag.entity.uiRect={...JSON.parse(drag.before),rotation:i.rotation+delta};api.changed();return}
  if(drag.handle==='move'){const c=i.invert(p.x,p.y);drag.entity.uiRect=dragUiRect(drag.entity.uiRect,drag.parent,start,'move',c.x-drag.startCanvas.x,c.y-drag.startCanvas.y);api.changed();return}
  // Resize in the element's own frame, then keep the opposite corner where it was (rotation about the centre).
  const a=inFrame(i,drag.startScreen,start),b=inFrame(i,p,start);
  let next=dragUiRect(drag.entity.uiRect,drag.parent,start,drag.handle,b.x-a.x,b.y-a.y,{symmetric:e.altKey});
  if(i.rotation&&!e.altKey){
   const [ou,ov]=OPPOSITE[drag.handle],before=at(i,ou,ov,start);
   const r=resolveLocal(next,drag.parent),after=rotateAbout({x:r.x+r.width*ou,y:r.y+r.height*ov},centre(r),i.rotation);
   next={...next,anchoredPosition:[next.anchoredPosition[0]+before.x-after.x,next.anchoredPosition[1]-(before.y-after.y)]};
  }
  drag.entity.uiRect=next;api.changed();
 });
 const end=()=>{if(!drag)return;const moved=JSON.stringify(drag.entity.uiRect)!==drag.before;const label=drag.handle==='move'?'Déplacer':drag.handle==='rotate'?'Rotation':'Redimensionner';drag=null;if(moved)api.changed('Rect Tool · '+label)};
 globalThis.addEventListener?.('pointerup',end);globalThis.addEventListener?.('pointercancel',end);
 return {layer,update,get items(){return items},get dragging(){return !!drag}};
}
/** Rectangle of a uiRect in its parent (same maths as resolveUiRect, without validation). @param {any} r @param {any} parent */
function resolveLocal(r,parent){
 const ext=[parent.width*(r.anchorMax[0]-r.anchorMin[0]),parent.height*(r.anchorMax[1]-r.anchorMin[1])],width=Math.max(0,ext[0]+r.sizeDelta[0]),height=Math.max(0,ext[1]+r.sizeDelta[1]);
 const ax=parent.x+parent.width*r.anchorMin[0]+ext[0]*r.pivot[0],ay=parent.y+parent.height*(1-r.anchorMax[1])+ext[1]*(1-r.pivot[1]);
 return {x:ax+r.anchoredPosition[0]-width*r.pivot[0],y:ay-r.anchoredPosition[1]-height*(1-r.pivot[1]),width,height};
}

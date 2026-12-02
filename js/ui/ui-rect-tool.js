// @ts-check
// Unity's Rect Tool for the game UI in the Scene view: the Canvas is shown while editing; the selected
// RectTransform gets its outline, resize handles, pivot and anchors; dragging moves or resizes it.
// Only RectTransform data changes (one undo step per drag); nothing runs in the editor.
import {uiLayoutTree} from '../core/ui-canvas-layout.js';
import {dragUiRect} from '../core/ui-rect-edit.js';

const SVG='http://www.w3.org/2000/svg';
const PREF='warlike.sceneUi.v1';
/** Scene view preference (editor display only, never project data). */
export function sceneUiVisible(){try{return globalThis.localStorage?.getItem(PREF)!=='off'}catch{return true}}
/** @param {boolean} on */
export function setSceneUiVisible(on){try{globalThis.localStorage?.setItem(PREF,on?'on':'off')}catch{}}

/**
 * @param {HTMLElement} host the viewport
 * @param {{entities:()=>any[],selected:()=>number[],select:(id:number)=>void,changed:(label?:string)=>void,editing:()=>boolean,tool:()=>string}} api
 */
export function createUiRectTool(host,api){
 const layer=document.createElement('div');layer.className='warlike-ui-rect-tool';
 layer.style.cssText='position:absolute;inset:0;z-index:19;pointer-events:none;overflow:hidden';layer.hidden=true;
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.style.cssText='position:absolute;inset:0;overflow:visible';
 layer.append(svg);host.append(layer);
 /** @type {any[]} */let items=[];/** @type {any} */let drag=null;
 const el=(/** @type {string} */name,/** @type {Record<string,any>} */attrs)=>{const n=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const selectedItem=()=>{const ids=api.selected();return items.find(i=>ids.includes(i.id))||null};
 const handlesOf=(/** @type {any} */r)=>{const xs={w:r.x,c:r.x+r.width/2,e:r.x+r.width},ys={n:r.y,c:r.y+r.height/2,s:r.y+r.height};
  return [['nw',xs.w,ys.n],['n',xs.c,ys.n],['ne',xs.e,ys.n],['e',xs.e,ys.c],['se',xs.e,ys.s],['s',xs.c,ys.s],['sw',xs.w,ys.s],['w',xs.w,ys.c]]};
 function draw(){
  svg.replaceChildren();
  const sel=selectedItem(),rectMode=api.tool()==='rect';
  // Rect Tool: thin outlines of every UI rectangle, like Unity's Scene view.
  if(rectMode)for(const i of items)if(i!==sel)el('rect',{x:i.rect.x,y:i.rect.y,width:i.rect.width,height:i.rect.height,fill:'none',stroke:'#9fb4c8','stroke-opacity':.35,'stroke-width':1,'data-ui-outline':i.id});
  if(!sel)return;
  const r=sel.rect,p=sel.parentRect,u=sel.entity?.uiRect;
  if(p)el('rect',{x:p.x,y:p.y,width:p.width,height:p.height,fill:'none',stroke:'#ffffff','stroke-opacity':.35,'stroke-dasharray':'4 4'});
  el('rect',{x:r.x,y:r.y,width:r.width,height:r.height,fill:'none',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-selected':sel.id,transform:r.rotation?`rotate(${r.rotation} ${r.x+r.width/2} ${r.y+r.height/2})`:''});
  if(u&&p){
   // Anchors: four triangles where the anchors sit in the parent.
   const ax=[p.x+p.width*u.anchorMin[0],p.x+p.width*u.anchorMax[0]],ay=[p.y+p.height*(1-u.anchorMax[1]),p.y+p.height*(1-u.anchorMin[1])];
   for(const [x,y,dx,dy] of [[ax[0],ay[0],-1,-1],[ax[1],ay[0],1,-1],[ax[0],ay[1],-1,1],[ax[1],ay[1],1,1]])
    el('path',{d:`M${x} ${y} l${dx*9} ${dy*3} l${-dx*6} ${dy*6} z`,fill:'#ffffff',stroke:'#1b2530','stroke-width':1,'data-ui-anchor':'1'});
   // Pivot: blue ring.
   el('circle',{cx:r.x+r.width*u.pivot[0],cy:r.y+r.height*(1-u.pivot[1]),r:5,fill:'none',stroke:'#4aa8ff','stroke-width':2,'data-ui-pivot':'1'});
  }
  if(!sel.driven&&!r.rotation)for(const [name,x,y] of handlesOf(r))el('rect',{x:x-4,y:y-4,width:8,height:8,fill:'#ffffff',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-handle':name});
 }
 function update(){
  const visible=api.editing()&&sceneUiVisible();
  if(!visible){layer.hidden=true;if(!drag)items=[];return}
  const w=host.clientWidth,h=host.clientHeight;
  try{const entities=api.entities(),byId=new Map(entities.map(e=>[e.id,e]));items=w>0&&h>0?uiLayoutTree(entities,w,h,{all:true}).filter(i=>i.world==null).map(i=>({...i,entity:byId.get(i.id)})):[]}catch{items=[]}
  layer.hidden=items.length===0;draw();
 }
 const local=(/** @type {PointerEvent} */e)=>{const b=host.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}};
 const inside=(/** @type {any} */r,/** @type {{x:number,y:number}} */p)=>p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height;
 host.addEventListener('pointerdown',event=>{
  if(event.button!==0||layer.hidden||!api.editing())return;
  const tool=api.tool();if(tool==='hand')return;
  const p=local(event),sel=selectedItem();let target=null,handle='move';
  if(sel&&!sel.driven&&!sel.rect.rotation&&['rect','move','scale','transform'].includes(tool)){const hit=handlesOf(sel.rect).find(([,x,y])=>Math.abs(p.x-x)<=6&&Math.abs(p.y-y)<=6);if(hit){target=sel;handle=String(hit[0])}}
  // The Rect Tool picks the top-most UI rectangle; other tools keep dragging the selected one.
  if(!target&&tool==='rect')target=[...items].reverse().find(i=>!i.empty&&inside(i.rect,p))||[...items].reverse().find(i=>inside(i.rect,p))||null;
  if(!target&&sel&&inside(sel.rect,p)&&['move','rect','transform'].includes(tool))target=sel;
  if(!target)return;
  event.preventDefault();event.stopPropagation();
  if(!api.selected().includes(target.id))api.select(target.id);
  const entity=target.entity;if(!entity?.uiRect||target.driven)return;
  const scale=target.scale||1,toCanvas=(/** @type {any} */r)=>({x:r.x/scale,y:r.y/scale,width:r.width/scale,height:r.height/scale});
  drag={id:target.id,entity,handle,start:p,startRect:toCanvas(target.rect),parent:toCanvas(target.parentRect),scale,before:JSON.stringify(entity.uiRect)};
  host.setPointerCapture?.(event.pointerId);
 },true);
 globalThis.addEventListener?.('pointermove',event=>{
  if(!drag)return;const p=local(/** @type {PointerEvent} */(event)),dx=(p.x-drag.start.x)/drag.scale,dy=(p.y-drag.start.y)/drag.scale;
  drag.entity.uiRect=dragUiRect(drag.entity.uiRect,drag.parent,drag.startRect,drag.handle,dx,dy,{symmetric:/** @type {PointerEvent} */(event).altKey});
  api.changed();
 });
 const end=()=>{if(!drag)return;const moved=JSON.stringify(drag.entity.uiRect)!==drag.before;const label=drag.handle==='move'?'Déplacer':'Redimensionner';drag=null;if(moved)api.changed('Rect Tool · '+label)};
 globalThis.addEventListener?.('pointerup',end);globalThis.addEventListener?.('pointercancel',end);
 return {layer,update,get items(){return items},get dragging(){return !!drag}};
}

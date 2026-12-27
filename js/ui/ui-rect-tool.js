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
 * @param {{entities:()=>any[],selected:()=>number[],select:(id:number)=>void,changed:(label?:string)=>void,editing:()=>boolean,tool:()=>string,view?:()=>any,canvasView?:any}} api
 */
export function createUiRectTool(host,api){
 const layer=document.createElement('div');layer.className='warlike-ui-rect-tool';
 layer.style.cssText='position:absolute;inset:0;z-index:19;pointer-events:none;overflow:hidden';layer.hidden=true;
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('width','100%');svg.setAttribute('height','100%');svg.style.cssText='position:absolute;inset:0;overflow:visible';
 layer.append(svg);host.append(layer);
 /** @type {any[]} */let items=[];/** @type {any} */let drag=null;
 const el=(/** @type {string} */name,/** @type {Record<string,any>} */attrs)=>{const n=document.createElementNS(SVG,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const flat=()=>api.canvasView?.open?api.canvasView:null;
 /** The active object is the last one selected, like everywhere in the editor. */
 const selectedItem=()=>{const ids=api.selected();for(let k=ids.length-1;k>=0;k--){const i=items.find(i=>i.id===ids[k]);if(i)return i}return null};
 const resizing=(/** @type {string} */tool)=>['rect','scale','transform'].includes(tool)||!!flat()&&tool==='move';
 /** Where the rotation handle stands: above the element, 26 screen pixels from its edge. @param {any} i */
 const spin=i=>{const top=toScreen(i,at(i,.5,0)),mid=toScreen(i,at(i,.5,.5)),l=Math.hypot(top.x-mid.x,top.y-mid.y)||1;return {x:top.x+(top.x-mid.x)/l*26,y:top.y+(top.y-mid.y)/l*26,from:top}};
 /** @type {{a:P,b:P}[]} */let guides=[];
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
  const sel=selectedItem(),tool=api.tool(),rectMode=resizing(tool),ids=api.selected(),hover=flat()?.hover;
  // Rect Tool: thin outlines of every UI rectangle, like Unity's Scene view.
  if(tool==='rect'||flat())for(const i of items)if(i!==sel){const chosen=ids.includes(i.id)||i.id===hover;el('polygon',{points:polygon(corners.map(([u,v])=>toScreen(i,at(i,u,v)))),fill:i.id===hover?'#4aa8ff33':'none',stroke:chosen?'#4aa8ff':'#c4d3e2','stroke-opacity':chosen?1:.4,'stroke-width':1,'data-ui-outline':i.id})}
  if(!sel)return;
  const u=sel.entity?.uiRect;
  if(sel.parentLocal)el('polygon',{points:polygon(corners.map(([a,b])=>toScreen(sel,{x:sel.parentLocal.x+sel.parentLocal.width*a,y:sel.parentLocal.y+sel.parentLocal.height*b}))),fill:'none',stroke:'#ffffff','stroke-opacity':.35,'stroke-dasharray':'4 4'});
  el('polygon',{points:polygon(corners.map(([a,b])=>toScreen(sel,at(sel,a,b)))),fill:'none',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-selected':sel.id});
  if(u&&sel.parentLocal){
   const p=sel.parentLocal,ax=[p.x+p.width*u.anchorMin[0],p.x+p.width*u.anchorMax[0]],ay=[p.y+p.height*(1-u.anchorMax[1]),p.y+p.height*(1-u.anchorMin[1])];
   for(const [x,y,dx,dy] of [[ax[0],ay[0],-1,-1],[ax[1],ay[0],1,-1],[ax[0],ay[1],-1,1],[ax[1],ay[1],1,1]]){const s=toScreen(sel,{x,y});el('path',{d:`M${s.x} ${s.y} m${dx*5} ${dy*5} l${dx*7} ${dy*2} l${-dx*5} ${dy*5} z`,fill:'#ffffff','fill-opacity':.55,stroke:'#1b2530','stroke-opacity':.5,'stroke-width':1,'data-ui-anchor':'1'})}
   const pv=toScreen(sel,at(sel,u.pivot[0],1-u.pivot[1]));el('circle',{cx:pv.x,cy:pv.y,r:3.5,fill:'none',stroke:'#4aa8ff','stroke-opacity':.7,'stroke-width':1.5,'data-ui-pivot':'1'});
  }
  if(!sel.driven&&rectMode)for(const [name,a,b] of HANDLES){const s=toScreen(sel,at(sel,a,b));el('rect',{x:s.x-4,y:s.y-4,width:8,height:8,fill:'#ffffff',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-handle':name})}
  if(!sel.driven&&(rectMode||tool==='rotate')){const s=spin(sel);el('line',{x1:s.from.x,y1:s.from.y,x2:s.x,y2:s.y,stroke:'#4aa8ff','stroke-width':1.5});el('circle',{cx:s.x,cy:s.y,r:5,fill:'#ffffff',stroke:'#4aa8ff','stroke-width':1.5,'data-ui-rotate':'1'})}
  if(drag){const s=toScreen(sel,at(sel,.5,1));const t=el('text',{x:s.x,y:s.y+20,'text-anchor':'middle',fill:'#ffffff',stroke:'#10151b','stroke-width':3,'paint-order':'stroke','font-size':12,'font-family':'system-ui'});t.textContent=drag.handle==='rotate'?Math.round(sel.rotation)+'°':drag.handle==='move'?sel.entity.uiRect.anchoredPosition.map(Math.round).join(' , '):Math.round(sel.local.width)+' × '+Math.round(sel.local.height)}
  for(const g of guides)el('line',{x1:g.a.x,y1:g.a.y,x2:g.b.x,y2:g.b.y,stroke:'#ff5fa2','stroke-width':1,'data-ui-guide':'1'});
 }
 function update(){
  const visible=api.editing()&&sceneUiVisible();
  if(!visible){layer.hidden=true;if(!drag)items=[];return}
  const page=flat(),[w,h]=page?page.size():[host.clientWidth,host.clientHeight],view=api.view?.()||null,shift=page?.frame||{x:0,y:0,zoom:1};
  try{
   const entities=page?page.entities():api.entities(),byId=new Map(api.entities().map(e=>[e.id,e])),maps=new Map();
   items=[];
   for(const i of w>0&&h>0?uiLayoutTree(entities,w,h,{all:true,editor:true}):[]){
    // Canvas units → screen: the Canvas Scaler for screen canvases, the projected quad for World Space.
    let map=maps.get(i.canvasId);
    if(map===undefined){
     if(i.world!=null){const canvas=byId.get(i.world),quad=canvas&&view?worldCanvasQuad(canvas,i.worldSize,{...view,width:w,height:h}):null;map=quad?quadHomography(i.worldSize[0],i.worldSize[1],quad):null}
     else{const k=(i.scale||1)*shift.zoom;map={map:(/** @type {number} */x,/** @type {number} */y)=>({x:shift.x+x*k,y:shift.y+y*k}),invert:(/** @type {number} */x,/** @type {number} */y)=>({x:(x-shift.x)/k,y:(y-shift.y)/k})}}
     maps.set(i.canvasId,map)}
    if(!map)continue;
    const k=i.world!=null?1:i.scale||1,unit=(/** @type {any} */r)=>r&&{x:r.x/k,y:r.y/k,width:r.width/k,height:r.height/k};
    items.push({...i,entity:byId.get(i.id),local:unit(i.rect),parentLocal:unit(i.parentRect),rotation:i.rect.rotation||0,map:map.map,invert:map.invert});
   }
  }catch{items=[]}
  if(page){page.items=()=>items;page.hit=inside}
  layer.hidden=items.length===0;draw();
 }
 const local=(/** @type {PointerEvent} */e)=>{const b=host.getBoundingClientRect();return {x:(e.clientX-b.left)*host.clientWidth/(b.width||1),y:(e.clientY-b.top)*host.clientHeight/(b.height||1)}};
 /** Screen point → the item's own frame (canvas units, rotation undone). */
 const inFrame=(/** @type {any} */i,/** @type {P} */s,r=i.local)=>rotateAbout(i.invert(s.x,s.y),centre(r),-i.rotation);
 const inside=(/** @type {any} */i,/** @type {P} */s)=>{const p=inFrame(i,s),r=i.local;return p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height};
 const handleAt=(/** @type {any} */sel,/** @type {P} */p)=>{if(!sel||sel.driven||!sel.entity?.uiRect)return null;const near=(/** @type {P} */s)=>Math.abs(p.x-s.x)<=8&&Math.abs(p.y-s.y)<=8;if(near(spin(sel))&&(resizing(api.tool())||api.tool()==='rotate'))return 'rotate';return resizing(api.tool())?HANDLES.find(([,a,b])=>near(toScreen(sel,at(sel,a,b))))?.[0]||null:null};
 const cursors=['ew-resize','nwse-resize','ns-resize','nesw-resize'];
 host.addEventListener('pointermove',event=>{
  if(layer.hidden||!api.editing()||drag||!flat()){if(host.style.cursor&&!drag)host.style.cursor='';return}
  const p=local(event),sel=selectedItem(),handle=api.tool()==='hand'?null:handleAt(sel,p);let cursor=api.tool()==='hand'?'grab':'';
  if(handle==='rotate')cursor='grab';else if(handle){const a=toScreen(sel,at(sel,.5,.5)),s=toScreen(sel,at(sel,...(/** @type {[number,number]} */(HANDLES.find(h=>h[0]===handle)?.slice(1)))));cursor=cursors[((Math.round(Math.atan2(s.y-a.y,s.x-a.x)/(Math.PI/4))%4)+4)%4]}
  else if(!cursor&&items.some(i=>!i.empty&&inside(i,p)))cursor='move';
  if(host.style.cursor!==cursor)host.style.cursor=cursor;
 },true);
 /** Lines an element can align with: the edges and the centre of its parent and of its neighbours. @param {any} i */
 const magnets=i=>{const x=/** @type {number[][]} */([]),y=/** @type {number[][]} */([]);if(i.rotation)return {x,y};
  for(const r of [i.parentLocal,...items.filter(o=>o.parentId===i.parentId&&o.id!==i.id&&!o.rotation&&!api.selected().includes(o.id)).map(o=>o.local)])if(r){x.push([r.x,r.x+r.width/2,r.x+r.width]);y.push([r.y,r.y+r.height/2,r.y+r.height])}return {x,y}};
 host.addEventListener('pointerdown',event=>{
  if(event.button!==0||layer.hidden||!api.editing()||/** @type {any} */(event.target)?.closest?.('.warlike-canvas-bar,.warlike-canvas-open,.warlike-text-edit,.warlike-text-bar'))return;
  const tool=api.tool();if(tool==='hand')return;
  const p=local(event),sel=selectedItem();let target=null,handle='move';
  {const hit=handleAt(sel,p);if(hit){target=sel;handle=hit}}
  // The Rect Tool picks the top-most UI rectangle; other tools keep dragging the selected one.
  if(!target&&['rect','move','rotate','scale','transform'].includes(tool))target=[...items].reverse().find(i=>!i.empty&&inside(i,p))||null;
  if(!target&&sel&&inside(sel,p)&&['move','rect','transform'].includes(tool))target=sel;
  if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  // From the scene, a click on the interface opens it flat: the drag starts there, not under a view that changes.
  if(api.canvasView&&!flat()&&target.world==null){api.select(target.id);api.canvasView.show();return}
  const several=event.shiftKey||event.ctrlKey||event.metaKey;
  if(handle==='move'&&several&&api.canvasView){const ids=api.selected();api.canvasView.pick(ids.includes(target.id)?ids.filter(id=>id!==target.id):[...ids,target.id]);return}
  if(!api.selected().includes(target.id))api.select(target.id);
  const entity=target.entity;if(!entity?.uiRect||target.driven)return;
  if(handle==='move'&&tool==='rotate')handle='rotate';
  if(handle==='move'&&tool==='scale')handle='se';
  // The other selected elements follow, unless their parent already carries them.
  const ids=api.selected(),carried=(/** @type {any} */i)=>{const byId=new Map(api.entities().map(e=>[e.id,e]));for(let e=byId.get(i.entity?.parentId),k=0;e&&k<64;e=byId.get(e.parentId),k++)if(ids.includes(e.id))return true;return false};
  const others=handle==='move'?items.filter(i=>i!==target&&ids.includes(i.id)&&i.entity?.uiRect&&!i.driven&&i.canvasId===target.canvasId&&!carried(i)).map(i=>({entity:i.entity,start:JSON.stringify(i.entity.uiRect),local:{...i.local},parent:{...i.parentLocal}})):[];
  if(handle==='move'&&carried(target))return;
  drag={others,magnets:magnets(target),item:target,entity,handle,startScreen:p,startCanvas:target.invert(p.x,p.y),startRect:{...target.local},parent:{...target.parentLocal},before:JSON.stringify(entity.uiRect),pointerId:event.pointerId};
  host.setPointerCapture?.(event.pointerId);
 },true);
 /** Within ±180°, by steps of 15° with Shift. @param {number} a @param {boolean} step */
 const turn=(a,step)=>{const v=((a+180)%360+360)%360-180;return step?Math.round(v/15)*15:Math.round(v*10)/10};
 globalThis.addEventListener?.('pointermove',event=>{
  if(!drag)return;const e=/** @type {PointerEvent} */(event);if(e.pointerId!==drag.pointerId)return;const p=local(e),i=drag.item,start=drag.startRect;
  if(drag.handle==='rotate'){const c=centre(start),a=drag.startCanvas,b=i.invert(p.x,p.y);const delta=(Math.atan2(b.y-c.y,b.x-c.x)-Math.atan2(a.y-c.y,a.x-c.x))*180/Math.PI;drag.entity.uiRect={...JSON.parse(drag.before),rotation:turn(i.rotation+delta,e.shiftKey)};api.changed();return}
  if(drag.handle==='move'){
   const c=i.invert(p.x,p.y);let dx=c.x-drag.startCanvas.x,dy=c.y-drag.startCanvas.y;guides=[];
   if(!drag.moved&&Math.hypot(p.x-drag.startScreen.x,p.y-drag.startScreen.y)<3)return;drag.moved=true;
   if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}
   // Alignment: same edge or same centre, within 5 screen pixels. Ctrl moves freely.
   if(!e.ctrlKey&&!e.metaKey){const unit=i.invert(p.x+5,p.y),reach=Math.abs(unit.x-c.x)||5,box=drag.parent;
    const snap=(/** @type {number} */from,/** @type {number} */size,/** @type {number} */delta,/** @type {number[][]} */lines)=>{let best=/** @type {{d:number,line:number}|null} */(null);for(const l of lines)[0,.5,1].forEach((f,k)=>{const d=l[k]-(from+size*f+delta);if(Math.abs(d)<=reach&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,line:l[k]}});return best};
    const sx=snap(start.x,start.width,dx,drag.magnets.x),sy=snap(start.y,start.height,dy,drag.magnets.y);
    if(sx){dx+=sx.d;guides.push({a:toScreen(i,{x:sx.line,y:box.y}),b:toScreen(i,{x:sx.line,y:box.y+box.height})})}if(sy){dy+=sy.d;guides.push({a:toScreen(i,{x:box.x,y:sy.line}),b:toScreen(i,{x:box.x+box.width,y:sy.line})})}}
   // Whole pixels of the Canvas, so positions stay readable.
   dx=Math.round(dx);dy=Math.round(dy);drag.entity.uiRect=dragUiRect(drag.entity.uiRect,drag.parent,start,'move',dx,dy);for(const o of drag.others)o.entity.uiRect=dragUiRect(JSON.parse(o.start),o.parent,o.local,'move',dx,dy);api.changed();return}
  // Resize in the element's own frame, then keep the opposite corner where it was (rotation about the centre).
  const a=inFrame(i,drag.startScreen,start),b=inFrame(i,p,start);
  let next=dragUiRect(drag.entity.uiRect,drag.parent,start,drag.handle,i.rotation?b.x-a.x:Math.round(b.x-a.x),i.rotation?b.y-a.y:Math.round(b.y-a.y),{symmetric:e.altKey,ratio:e.shiftKey});
  if(i.rotation&&!e.altKey){
   const [ou,ov]=OPPOSITE[drag.handle],before=at(i,ou,ov,start);
   const r=resolveLocal(next,drag.parent),after=rotateAbout({x:r.x+r.width*ou,y:r.y+r.height*ov},centre(r),i.rotation);
   next={...next,anchoredPosition:[next.anchoredPosition[0]+before.x-after.x,next.anchoredPosition[1]-(before.y-after.y)]};
  }
  drag.entity.uiRect=next;api.changed();
 },true);
 const end=()=>{guides=[];if(!drag)return;const moved=JSON.stringify(drag.entity.uiRect)!==drag.before;const label=drag.handle==='move'?'Déplacer':drag.handle==='rotate'?'Rotation':'Redimensionner';drag=null;if(moved)api.changed('Rect Tool · '+label)};
 globalThis.addEventListener?.('pointerup',end,true);globalThis.addEventListener?.('pointercancel',end,true);
 return {layer,update,get items(){return items},get dragging(){return !!drag}};
}
/** Rectangle of a uiRect in its parent (same maths as resolveUiRect, without validation). @param {any} r @param {any} parent */
function resolveLocal(r,parent){
 const ext=[parent.width*(r.anchorMax[0]-r.anchorMin[0]),parent.height*(r.anchorMax[1]-r.anchorMin[1])],width=Math.max(0,ext[0]+r.sizeDelta[0]),height=Math.max(0,ext[1]+r.sizeDelta[1]);
 const ax=parent.x+parent.width*r.anchorMin[0]+ext[0]*r.pivot[0],ay=parent.y+parent.height*(1-r.anchorMax[1])+ext[1]*(1-r.pivot[1]);
 return {x:ax+r.anchoredPosition[0]-width*r.pivot[0],y:ay-r.anchoredPosition[1]-height*(1-r.pivot[1]),width,height};
}

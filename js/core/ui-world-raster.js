// @ts-check
// Draws a canvas of the game UI into an image (Canvas 2D), so the 3D renderer can place it in the scene with
// depth (World Space, and Screen Space - Camera in 3D) and the 2D renderer can sort it with the sprites.
// The interactive DOM overlay stays above it, transparent, for clicks, focus and typing.
import {underInactiveParent} from './active-hierarchy.js';
import {uiLayoutTree} from './ui-canvas-layout.js';
import {uiTextStyle,uiFontFamily,uiFontVersion,uiFontElement,selectableTint,selectableState,selectableSprite,rawImageUrl,parseDropdownOptions,drawUiNineSlice,uiMinimapMarkers,drawUiMinimapMarkers} from './ui-layout-components.js';
import {gameProject} from './game-project.js';
import {uiPointerState} from './ui-events.js';
import {gameUiBinding,uiOpacity} from './ui-game-overlay.js';
import {urlFor} from '../assets/catalog.js';
import {uiTextProPicture} from './ui-text-pro.js';

const hex=(/** @type {any} */v,/** @type {string} */fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {number} */v,/** @type {number} */a,/** @type {number} */b)=>Math.max(a,Math.min(b,v));
/** @type {Map<string,{image:HTMLImageElement,ready:boolean,failed:boolean}>} */
const images=new Map();let imageVersion=0;
function image(/** @type {string} */url){
 if(!url||!globalThis.Image)return null;let entry=images.get(url);
 if(!entry){const img=new Image();entry={image:img,ready:false,failed:false};const e=entry;img.onload=()=>{e.ready=true;imageVersion++};img.onerror=()=>{e.failed=true};img.src=url;images.set(url,entry)}
 return entry.ready?entry.image:null;
}
/** Canvas kinds the rasterizer draws (the overlay's kinds). */
const textKinds=new Set(['text','button','panel','image','rawImage']);

/** Lines of a text wrapped to a width. @param {CanvasRenderingContext2D} ctx @param {string} text @param {number} width @param {boolean} wrap */
function lines(ctx,text,width,wrap){
 const out=[];for(const paragraph of String(text).split('\n')){
  if(!wrap){out.push(paragraph);continue}
  let line='';for(const word of paragraph.split(/(\s+)/)){const next=line+word;if(line&&ctx.measureText(next).width>width&&word.trim()){out.push(line.trimEnd());line=word.trimStart()}else line=next}
  out.push(line)}
 return out;
}
/** @param {CanvasRenderingContext2D} ctx @param {any} e @param {{x:number,y:number,width:number,height:number}} r @param {string} content @param {string} colour */
function drawText(ctx,e,r,content,colour){
 if(!content)return;const style=uiTextStyle(e),size=parseFloat(style.fontSize)||15;
 ctx.font=`${style.fontStyle==='italic'?'italic ':''}${style.fontWeight} ${size}px ${uiFontFamily(uiFontElement(gameProject,e))||'system-ui'}, sans-serif`;ctx.fillStyle=colour;
 const pad=e.kind==='text'?0:4,width=Math.max(1,r.width-pad*2),list=lines(ctx,content,width,style.whiteSpace==='pre-wrap'),lineHeight=size*1.2,total=list.length*lineHeight;
 const top=style.alignItems==='flex-start'?r.y:style.alignItems==='flex-end'?r.y+r.height-total:r.y+(r.height-total)/2;
 ctx.textBaseline='middle';ctx.textAlign=/** @type {CanvasTextAlign} */(style.textAlign);
 const x=style.textAlign==='left'?r.x+pad:style.textAlign==='right'?r.x+r.width-pad:r.x+r.width/2;
 list.forEach((line,i)=>ctx.fillText(line,x,top+lineHeight*(i+.5)));
}
/** @param {CanvasRenderingContext2D} ctx @param {HTMLImageElement} img @param {any} e @param {{x:number,y:number,width:number,height:number}} r */
function drawImage(ctx,img,e,r,scale=1){
 if(e.imageType==='sliced'&&drawUiNineSlice(ctx,img,e,r,scale))return;
 let {x,y,width,height}=r;
 if(e.preserveAspect===true&&img.naturalWidth&&img.naturalHeight){const k=Math.min(width/img.naturalWidth,height/img.naturalHeight);const w=img.naturalWidth*k,h=img.naturalHeight*k;x+=(width-w)/2;y+=(height-h)/2;width=w;height=h}
 ctx.drawImage(img,x,y,width,height);
}
/** Clip of a Filled image (Fill Method horizontal / vertical, Fill Origin start / end). @param {CanvasRenderingContext2D} ctx @param {any} e @param {any} r */
function fillClip(ctx,e,r){
 if(e.imageType!=='filled')return;const a=clamp(n(e.fillAmount,1),0,1),vertical=e.fillMethod==='vertical',reverse=e.fillOrigin==='end';
 ctx.beginPath();
 if(vertical){const h=r.height*a;ctx.rect(r.x,reverse?r.y:r.y+r.height-h,r.width,h)}else{const w=r.width*a;ctx.rect(reverse?r.x+r.width-w:r.x,r.y,w,r.height)}
 ctx.clip();
}

/**
 * Draws laid-out UI items (uiLayoutTree items of one canvas) on a 2D context of size w × h.
 * @param {CanvasRenderingContext2D} ctx @param {any[]} items @param {any[]} entities
 */
export function drawUiItems(ctx,items,entities){
 for(const item of items){
  const e=item.element||{},r=item.rect,kind=e.kind;if(!r||r.width<=0&&r.height<=0)continue;
  ctx.save();ctx.globalAlpha*=clamp(n(item.alpha,1),0,1)*uiOpacity(e);
  if(item.clip){ctx.beginPath();ctx.rect(item.clip.x,item.clip.y,item.clip.width,item.clip.height);ctx.clip()}
  if(r.rotation){const cx=r.x+r.width/2,cy=r.y+r.height/2;ctx.translate(cx,cy);ctx.rotate(r.rotation*Math.PI/180);ctx.translate(-cx,-cy)}
  const hidden=item.hiddenGraphic===true,c=e.control||{},disabled=item.interactable===false||c.interactable===false||e.interactable===false;
  const pointer=uiPointerState(item.id),state=selectableState({disabled,pressed:pointer?.pressed,hovered:pointer?.hovered});
  const textColor=hex(e.textColor,'#ffffff');
  if(!hidden){
   if(kind==='button'){
    const tint=selectableTint(e,state),sprite=selectableSprite(e,state),img=sprite?image(urlFor(sprite)):null;
    ctx.globalAlpha*=disabled&&!tint?.55:1;
    if(img)drawImage(ctx,img,e,r,item.sliceScale||1);else{ctx.fillStyle=tint?.color||hex(e.color,'#283e50');ctx.fillRect(r.x,r.y,r.width,r.height)}
   }else if(kind==='image'||kind==='panel'&&e.imageType==='sliced'&&e.sprite){
    const img=e.sprite?image(urlFor(String(e.sprite))):null;ctx.save();fillClip(ctx,e,r);
    if(img)drawImage(ctx,img,e,r,item.sliceScale||1);else{ctx.fillStyle=hex(e.color,'#283e50');ctx.fillRect(r.x,r.y,r.width,r.height)}ctx.restore();
   }else if(kind==='minimap'){
    ctx.fillStyle=hex(e.color,'#283e50');ctx.fillRect(r.x,r.y,r.width,r.height);
    const img=e.sprite?image(urlFor(String(e.sprite))):null;if(img)ctx.drawImage(img,r.x,r.y,r.width,r.height);
    drawUiMinimapMarkers(ctx,e,r,uiMinimapMarkers(e,entities));
   }else if(kind==='rawImage'){const img=image(rawImageUrl(e.texture));if(img)ctx.drawImage(img,r.x,r.y,r.width,r.height)}
   else if(kind==='progress'){const bound=gameUiBinding(e,entities),max=n(bound?.max,1)||1,v=clamp(bound?n(bound.value)/max:n(e.fillAmount),0,1);ctx.fillStyle=hex(e.backColor,'#1e2630');ctx.fillRect(r.x,r.y,r.width,r.height);ctx.fillStyle=hex(e.color,'#48cba9');ctx.fillRect(r.x,r.y,r.width*v,r.height)}
   else if(kind!=='text'&&kind!=='scrollRect'){ctx.fillStyle=hex(e.color,'#283e50');ctx.fillRect(r.x,r.y,r.width,r.height)}
   // Controls (Toggle, Slider, Scrollbar, Dropdown, Input Field), drawn like their overlay widgets.
   ctx.globalAlpha*=disabled&&['toggle','slider','scrollbar','dropdown','inputField'].includes(kind)?.55:1;
   if(kind==='toggle'){const s=Math.min(18,r.height-4),y=r.y+(r.height-s)/2,x=r.x+10;ctx.fillStyle='#ffffff';ctx.fillRect(x,y,s,s);ctx.strokeStyle='#6b7785';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,s-1,s-1);
    if(c.isOn===true){ctx.strokeStyle=hex(c.checkColor,'#48cba9');ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(x+s*.2,y+s*.55);ctx.lineTo(x+s*.42,y+s*.78);ctx.lineTo(x+s*.82,y+s*.25);ctx.stroke()}
    drawText(ctx,{...e,kind:'text',alignment:'middleLeft'},{x:x+s+8,y:r.y,width:r.width-s-28,height:r.height},String(c.label??''),textColor)}
   if(kind==='slider'||kind==='scrollbar'){
    const vertical=String(c.direction||'').startsWith('bottom')||String(c.direction||'').startsWith('top');
    const lo=kind==='slider'?n(c.minValue):0,hi=kind==='slider'?n(c.maxValue,1):1,t=hi===lo?0:clamp((n(c.value)-lo)/(hi-lo),0,1),rev=String(c.direction||'').startsWith('right')||String(c.direction||'').startsWith('top');
    const along=vertical?r.height:r.width,track=vertical?{x:r.x+r.width/2-3,y:r.y+10,width:6,height:r.height-20}:{x:r.x+10,y:r.y+r.height/2-3,width:r.width-20,height:6};
    ctx.fillStyle='#d5dbe2';ctx.fillRect(track.x,track.y,track.width,track.height);
    const p=rev?1-t:t;
    if(kind==='slider'){ctx.fillStyle=hex(c.fillColor,'#48cba9');if(vertical){const h=track.height*t;ctx.fillRect(track.x,rev?track.y:track.y+track.height-h,track.width,h)}else{const w=track.width*t;ctx.fillRect(rev?track.x+track.width-w:track.x,track.y,w,track.height)}
     const cx=vertical?r.x+r.width/2:track.x+track.width*p,cy=vertical?track.y+track.height*(1-p):r.y+r.height/2;ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(cx,cy,8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#6b7785';ctx.lineWidth=1;ctx.stroke()}
    else{const size=clamp(n(c.size,.2),.05,1),len=(vertical?track.height:track.width)*size,free=(vertical?track.height:track.width)-len;ctx.fillStyle=hex(c.handleColor,'#8f7dff');if(vertical)ctx.fillRect(track.x-2,track.y+free*(1-p),track.width+4,len);else ctx.fillRect(track.x+free*p,track.y-2,len,track.height+4)}
    void along}
   if(kind==='dropdown'){const options=parseDropdownOptions(c.options),label=options[Math.trunc(n(c.value))]??'';drawText(ctx,{...e,kind:'text',alignment:'middleLeft'},{x:r.x+10,y:r.y,width:r.width-34,height:r.height},String(label),textColor);ctx.fillStyle=textColor;ctx.beginPath();const ax=r.x+r.width-18,ay=r.y+r.height/2;ctx.moveTo(ax-5,ay-3);ctx.lineTo(ax+5,ay-3);ctx.lineTo(ax,ay+3);ctx.fill()}
   if(kind==='inputField'){const text=String(c.text??''),shown=c.contentType==='password'?'•'.repeat(text.length):text;drawText(ctx,{...e,kind:'text',alignment:'middleLeft',overflow:'truncate'},{x:r.x+8,y:r.y,width:r.width-16,height:r.height},shown||String(c.placeholder??''),shown?textColor:'#9aa4ae')}
  }
  if(!hidden&&textKinds.has(kind)){const bound=gameUiBinding(e,entities),content=bound?String(e.text||'{value}').replaceAll('{value}',bound.text):String(e.text||'');if(kind==='text'&&hex(e.backColor,'')){ctx.fillStyle=e.backColor;ctx.fillRect(r.x,r.y,r.width,r.height)}const picture=item.textPro?uiTextProPicture(item,content.slice(0,1024),gameProject,2):null;if(picture)ctx.drawImage(picture.canvas,r.x+picture.x,r.y+picture.y,picture.width,picture.height);else drawText(ctx,e,r,content.slice(0,1024),textColor)}
  ctx.restore();
 }
}

/** @type {Map<number,{canvas:HTMLCanvasElement,signature:string,version:number}>} */
const rasters=new Map();
/**
 * The image of one canvas, redrawn only when what it shows changes. `items` are the canvas's laid-out items
 * (canvas units), `size` its size in canvas units.
 * @param {number} id @param {any[]} items @param {number[]} size @param {any[]} entities @param {{maxSide?:number}} [options]
 * @returns {{canvas:HTMLCanvasElement,version:number,width:number,height:number}|null}
 */
export function rasterizeUiCanvas(id,items,size,entities,{maxSide=2048}={}){
 if(!globalThis.document)return null;
 const [w,h]=size;if(!(w>0&&h>0))return null;
 const k=Math.min(2,maxSide/Math.max(w,h)),pw=Math.max(1,Math.round(w*k)),ph=Math.max(1,Math.round(h*k));
 const signature=JSON.stringify([pw,ph,imageVersion,uiFontVersion(),gameProject.id,items.map(i=>[i.id,i.rect,i.element,i.textPro,i.sliceScale,i.alpha,i.clip,i.hiddenGraphic,i.interactable,uiPointerState(i.id),i.element?.kind==='minimap'?uiMinimapMarkers(i.element,entities):null,i.element?.dataBinding&&i.element.dataBinding!=='none'?gameUiBinding(i.element,entities):null])]);
 let entry=rasters.get(id);
 if(entry&&entry.signature===signature)return {canvas:entry.canvas,version:entry.version,width:w,height:h};
 const canvas=entry?.canvas||document.createElement('canvas');canvas.width=pw;canvas.height=ph;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);drawUiItems(ctx,items,entities);
 entry={canvas,signature,version:(entry?.version||0)+1};rasters.set(id,entry);
 return {canvas,version:entry.version,width:w,height:h};
}
/** Forgets the images of canvases that are gone. @param {Set<number>} live */
export function pruneUiRasters(live){for(const id of rasters.keys())if(!live.has(id))rasters.delete(id)}

/**
 * World Space canvases of the scene with their image: [{canvas entity, raster}].
 * @param {any[]} entities
 */
export function worldCanvasRasters(entities,options={}){
 const worlds=entities.filter(e=>e.uiCanvas&&e.uiCanvas.enabled!==false&&e.uiCanvas.renderMode==='world'&&e.enabled!==false&&!underInactiveParent(e,entities)&&!e._sequenceDestroyed);
 if(!worlds.length){if(rasters.size)pruneUiRasters(new Set());return []}
 let items=[];try{items=uiLayoutTree(entities,1,1,options)}catch{return []}
 const out=[];
 for(const canvas of worlds){
  const own=items.filter(i=>i.world===canvas.id),size=own[0]?.worldSize||(()=>{const sd=canvas.uiRect?.sizeDelta;return Array.isArray(sd)&&sd[0]>0&&sd[1]>0?sd:canvas.uiCanvas.referenceResolution||[800,600]})();
  const raster=rasterizeUiCanvas(canvas.id,own,size,entities);if(raster)out.push({canvas,raster,size})}
 return out;
}

/**
 * Screen Space - Camera canvases in 3D: their image at the size of the view (screen pixels), drawn by the 3D
 * renderer on a plane planeDistance metres in front of the camera.
 * @param {any[]} entities @param {number} width @param {number} height
 */
export function cameraCanvasRasters(entities,width,height,options={}){
 const cams=entities.filter(e=>e.uiCanvas&&e.uiCanvas.enabled!==false&&e.uiCanvas.renderMode==='camera'&&e.enabled!==false&&!underInactiveParent(e,entities)&&!e._sequenceDestroyed);
 if(!cams.length||!(width>0&&height>0))return [];
 let items=[];try{items=uiLayoutTree(entities,width,height,options)}catch{return []}
 const out=[];
 for(const canvas of cams){const raster=rasterizeUiCanvas(canvas.id,items.filter(i=>i.canvasId===canvas.id),[width,height],entities,{maxSide:Math.max(width,height)});if(raster)out.push({canvas,raster,size:[width,height]})}
 return out;
}

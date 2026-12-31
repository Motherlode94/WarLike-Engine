import {underInactiveParent,eyeHiddenIds} from './active-hierarchy.js';
import {applyAspectRatioFitter,applyContentSizeFitter,groupContentSize,layoutChildren,layoutGroupOf,layoutParticipant,preferredSize,inheritGroup,intersectRect,maskRectFor,scrollOffsetFor,uiControlKinds} from './ui-layout-components.js';
// WarLike UI v0.1 — deterministic, dependency-free layout model inspired by
// Unity uGUI RectTransform + Canvas Scaler. No arbitrary HTML or script execution.
const number=(v,fallback)=>Number.isFinite(v)?v:fallback;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const vector=(v,fallback)=>Array.isArray(v)&&v.length===2?v.map((x,i)=>number(x,fallback[i])):[...fallback];
export function defaultUiCanvas(){return {renderMode:'overlay',referenceResolution:[1920,1080],scaleMode:'scaleWithScreenSize',matchWidthOrHeight:.5,sortOrder:0,enabled:true,scaleText:false}}
export function defaultUiRect(){return {anchorMin:[.5,.5],anchorMax:[.5,.5],pivot:[.5,.5],anchoredPosition:[0,0],sizeDelta:[200,60],rotation:0,enabled:true}}
export function defaultUiElement(){return {kind:'panel',text:'',color:'#283e50',textColor:'#ffffff',interactable:true,eventName:''}}
export function validateUiCanvas(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Canvas invalide');
 const canvas={...defaultUiCanvas(),...value};
 // Unity render modes: Screen Space - Overlay, Screen Space - Camera (drawn over the view, at planeDistance)
 // and World Space (a plane in the scene, worldScale metres per canvas pixel).
 if(!['overlay','camera','world'].includes(canvas.renderMode))throw Error('Mode de rendu du Canvas inconnu');
 canvas.planeDistance=clamp(number(canvas.planeDistance,100),.01,100000);
 canvas.worldScale=clamp(number(canvas.worldScale,.01),.0001,10);
 if(!['constantPixelSize','scaleWithScreenSize'].includes(canvas.scaleMode))throw Error('Mode Canvas Scaler inconnu');
 canvas.referenceResolution=vector(canvas.referenceResolution,[1920,1080]);
 if(canvas.referenceResolution.some(n=>n<64||n>16384))throw Error('Résolution de référence invalide');
 canvas.matchWidthOrHeight=clamp(number(canvas.matchWidthOrHeight,.5),0,1);
 canvas.sortOrder=clamp(Math.trunc(number(canvas.sortOrder,0)),-100,100);
 canvas.enabled=canvas.enabled!==false;
 // Canvas Scaler also scales font sizes (opt-in: canvases saved before this option keep their look).
 canvas.scaleText=canvas.scaleText===true;
 return canvas;
}
export function validateUiRect(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('RectTransform invalide');
 const rect={...defaultUiRect(),...value};
 for(const key of ['anchorMin','anchorMax','pivot']){
  rect[key]=vector(rect[key],defaultUiRect()[key]);
  if(rect[key].some(n=>n<0||n>1))throw Error('Ancrages et pivot entre 0 et 1');
 }
 if(rect.anchorMin.some((v,i)=>v>rect.anchorMax[i]))throw Error('Anchor Min dépasse Anchor Max');
 rect.anchoredPosition=vector(rect.anchoredPosition,[0,0]);
 rect.sizeDelta=vector(rect.sizeDelta,[200,60]);
 if([...rect.anchoredPosition,...rect.sizeDelta].some(n=>Math.abs(n)>100000))throw Error('Dimensions UI trop grandes');
 rect.rotation=clamp(number(rect.rotation,0),-360,360);
 rect.enabled=rect.enabled!==false;
 return rect;
}
// Reading a saved scene must never let one corrupt Canvas/RectTransform (legacy save, script,
// imported scene) take down the whole HUD, the Scene View Rect Tool or the Inspector: layout and
// display repair a copy deterministically (clamp, swap inverted anchors, fall back to defaults)
// without mutating the authored data. validateUiCanvas/validateUiRect stay strict for authoring.
export function repairUiCanvas(value){
 const canvas=value&&typeof value==='object'&&!Array.isArray(value)?{...value}:{};
 if(!['overlay','camera','world'].includes(canvas.renderMode))canvas.renderMode='overlay';
 if(!['constantPixelSize','scaleWithScreenSize'].includes(canvas.scaleMode))canvas.scaleMode='scaleWithScreenSize';
 canvas.referenceResolution=vector(canvas.referenceResolution,[1920,1080]).map(n=>clamp(n,64,16384));
 return validateUiCanvas(canvas);
}
export function repairUiRect(value){
 const rect=value&&typeof value==='object'&&!Array.isArray(value)?{...value}:{};
 for(const key of ['anchorMin','anchorMax','pivot'])rect[key]=vector(rect[key],defaultUiRect()[key]).map(n=>clamp(n,0,1));
 for(let i=0;i<2;i++)if(rect.anchorMin[i]>rect.anchorMax[i])[rect.anchorMin[i],rect.anchorMax[i]]=[rect.anchorMax[i],rect.anchorMin[i]];
 rect.anchoredPosition=vector(rect.anchoredPosition,[0,0]).map(n=>clamp(n,-100000,100000));
 rect.sizeDelta=vector(rect.sizeDelta,[200,60]).map(n=>clamp(n,-100000,100000));
 return validateUiRect(rect);
}
export function uiCanvasScale(canvas,width,height){
 const c=repairUiCanvas(canvas);
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Viewport UI invalide');
 if(c.scaleMode==='constantPixelSize')return 1;
 const [rw,rh]=c.referenceResolution;
 // Geometric blend follows Unity Canvas Scaler's logarithmic width/height interpolation.
 return Math.pow(2,(1-c.matchWidthOrHeight)*Math.log2(width/rw)+c.matchWidthOrHeight*Math.log2(height/rh));
}
// Coordinates use top-left origin on screen and Unity-style Y-up anchoredPosition.
export function resolveUiRect(rect,parent){
 const r=repairUiRect(rect);
 if(!parent||![parent.x,parent.y,parent.width,parent.height].every(Number.isFinite))throw Error('Parent RectTransform invalide');
 const min=[parent.x+parent.width*r.anchorMin[0],parent.y+parent.height*(1-r.anchorMax[1])];
 const extent=[parent.width*(r.anchorMax[0]-r.anchorMin[0]),parent.height*(r.anchorMax[1]-r.anchorMin[1])];
 const width=Math.max(0,extent[0]+r.sizeDelta[0]),height=Math.max(0,extent[1]+r.sizeDelta[1]);
 const anchorX=min[0]+extent[0]*r.pivot[0],anchorY=min[1]+extent[1]*(1-r.pivot[1]);
 const x=anchorX+r.anchoredPosition[0]-width*r.pivot[0];
 const y=anchorY-r.anchoredPosition[1]-height*(1-r.pivot[1]);
 return {x,y,width,height,rotation:r.rotation};
}
// The Canvas frame, its toolbar and the actual layout must agree on which canvases are visible.
const uiActive=e=>e.enabled!==false&&e.sequenceEnabled!==false&&!e._sequenceDestroyed;
export function visibleUiCanvases(entities,{editor=false}={}){
 const hidden=editor?eyeHiddenIds(entities):new Set();
 return entities.filter(e=>e.uiCanvas&&e.uiCanvas.enabled!==false&&uiActive(e)&&!underInactiveParent(e,entities)&&!hidden.has(e.id));
}
// all: also list RectTransforms that draw nothing (empty UI objects) and give each item its parent's
// rectangle and the canvas scale, for the editor's Rect Tool.
export function uiLayoutTree(entities,viewportWidth,viewportHeight,{maxNodes=1024,all=false,editor=false}={}){
 if(!Array.isArray(entities))throw Error('Entités UI invalides');
 const result=[],visiting=new Set();
 // An inactive GameObject (Actif unchecked, or switched off by a Blueprint
 // « Activer / désactiver l'objet ») draws nothing, and neither do its children, like in Unity.
 const active=uiActive;
 // Keep hidden children in layout so hiding a sibling does not rearrange authored UI.
 const hiddenIds=editor?eyeHiddenIds(entities):new Set();
 const hidden=entity=>hiddenIds.has(entity.id);
 const canvasNodes=visibleUiCanvases(entities,{editor});
 if(!canvasNodes.length)return result;
 // Build a parent index once per layout pass, retaining original sibling order.
 // No persistent cache: in-place script changes remain visible on the next pass.
 const childrenByParent=new Map();
 for(const e of entities){
  if(e.uiCanvas||e.uiRect?.enabled===false||!active(e))continue;
  const siblings=childrenByParent.get(e.parentId);
  if(siblings)siblings.push(e);else childrenByParent.set(e.parentId,[e]);
 }
 const childrenOf=id=>childrenByParent.get(id)||[];
 // Unity layout pass: Aspect Ratio Fitter, Content Size Fitter, Layout Groups,
 // Canvas Group (alpha / interactable / raycasts), Mask / Rect Mask 2D, Scroll Rect.
 const render=(entity,canvas,parentRect,depth,inherited,override=null,driven=false)=>{
  if(depth>32||result.length>=maxNodes||visiting.has(entity.id))return;
  if(entity.uiRect?.enabled===false)return;
  visiting.add(entity.id);
  const ownRect=repairUiRect(entity.uiRect||{});
  let rect=override||resolveUiRect(entity.uiRect||{},parentRect);
  rect=applyAspectRatioFitter(entity,rect,parentRect);
  const children=childrenOf(entity.id),group=layoutGroupOf(entity);
  const sized=child=>{const r=resolveUiRect(child.uiRect||{},rect);return {id:child.id,entity:child,rectSize:{width:r.width,height:r.height},preferred:preferredSize(child,r)}};
  let participants=group?children.filter(layoutParticipant).map(sized):[];
  if(entity.contentSizeFitter&&entity.contentSizeFitter.enabled!==false){
   const content=group?groupContentSize(group,participants):preferredSize(entity,rect);
   rect=applyContentSizeFitter(entity,rect,content,ownRect.pivot);
   if(group)participants=children.filter(layoutParticipant).map(sized);
  }
  const state=inheritGroup(inherited,entity);
  const control=Object.entries(uiControlKinds).find(([key])=>entity[key]&&entity[key].enabled!==false);
  const element=control?{...(entity.uiElement||{}),kind:control[1],control:entity[control[0]],componentKey:control[0]}:entity.uiElement;
  if(!hidden(entity)&&(element?.kind&&element.kind!=='none'||all))result.push({...(all?{parentRect,driven,empty:!(element?.kind&&element.kind!=='none')}:{}),id:entity.id,canvasId:canvas.id,textScale:canvas.uiCanvas.scaleText===true?uiCanvasScale(canvas.uiCanvas,viewportWidth,viewportHeight):1,parentId:entity.parentId??null,...(entity.uiTextPro&&entity.uiTextPro.enabled!==false&&['text','button'].includes(element?.kind)?{textPro:entity.uiTextPro}:{}),rect,element,sortOrder:repairUiCanvas(canvas.uiCanvas).sortOrder,depth,alpha:state.alpha,interactable:state.interactable,blocksRaycasts:state.blocksRaycasts,clip:inherited.clip||null,
   ...(entity.uiMask&&entity.uiMask.enabled!==false&&entity.uiMask.showMaskGraphic===false||entity.uiElement?.enabled===false?{hiddenGraphic:true}:{})});
  const placed=new Map(group?layoutChildren(group,rect,participants).map(r=>[r.id,r.rect]):[]);
  const childRects=children.map(child=>({child,rect:placed.get(child.id)||resolveUiRect(child.uiRect||{},rect)}));
  let clip=intersectRect(inherited.clip,maskRectFor(entity,rect));
  if(entity.uiScrollRect&&entity.uiScrollRect.enabled!==false){
   const right=Math.max(rect.x+rect.width,...childRects.map(c=>c.rect.x+c.rect.width)),bottom=Math.max(rect.y+rect.height,...childRects.map(c=>c.rect.y+c.rect.height));
   const content={x:0,y:0,width:right-rect.x,height:bottom-rect.y},offset=scrollOffsetFor(entity);
   const item=result.find(r=>r.id===entity.id);if(item){item.scrollContent=content;item.scrollViewport={x:0,y:0,width:rect.width,height:rect.height}}
   for(const c of childRects){c.rect={...c.rect,x:c.rect.x-offset.x,y:c.rect.y-offset.y}}
  }
  for(const {child,rect:childRect} of childRects)render(child,canvas,rect,depth+1,{...state,clip},childRect,placed.has(child.id));
  visiting.delete(entity.id);
 };
 for(const canvas of canvasNodes){
  const settings=repairUiCanvas(canvas.uiCanvas),world=settings.renderMode==='world';
  // World Space: the canvas has its own size (its RectTransform) and no Canvas Scaler.
  const worldSize=world?(()=>{const sd=Array.isArray(canvas.uiRect?.sizeDelta)?canvas.uiRect.sizeDelta:[];return sd[0]>0&&sd[1]>0?[sd[0],sd[1]]:settings.referenceResolution})():null;
  const scale=world?1:uiCanvasScale(settings,viewportWidth,viewportHeight);
  const root=world?{x:0,y:0,width:worldSize[0],height:worldSize[1]}:{x:0,y:0,width:viewportWidth/scale,height:viewportHeight/scale};
  const start=result.length;
  const base=inheritGroup({alpha:1,interactable:true,blocksRaycasts:true},canvas);
  for(const child of childrenOf(canvas.id))render(child,canvas,root,0,{...base,clip:null});
  if(world)for(const item of result.slice(start)){item.world=canvas.id;item.worldSize=worldSize}
  const sc=r=>r&&{x:r.x*scale,y:r.y*scale,width:r.width*scale,height:r.height*scale};
  for(const item of result.slice(start)){item.rect={...sc(item.rect),rotation:item.rect.rotation};if(all){item.parentRect=sc(item.parentRect);item.scale=scale}if(item.element?.imageType==='sliced')item.sliceScale=scale;item.clip=sc(item.clip);if(item.scrollContent){item.scrollContent=sc(item.scrollContent);item.scrollViewport=sc(item.scrollViewport)}}
 }
 return result.sort((a,b)=>a.sortOrder-b.sortOrder);
}

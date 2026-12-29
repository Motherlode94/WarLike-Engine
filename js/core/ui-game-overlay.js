// Native game UI overlay: UI components are Engine scene data, not Editor windows.
// No HTML markup from projects is interpreted, and buttons emit signals only.
import {gameCursor,gameCursorCss,gameCursorActive} from './pointer-state.js';
import {cameraRenderTextureFrame3d,activeSceneCamera} from './scene-camera-3d.js';
import {activeSceneCamera2d} from './scene-camera-2d.js';
import {strategyState3d,strategyState2d,strategySettings3d,strategySettings2d,STRATEGY_MODES_3D,strategyInput} from './strategy-camera.js';
import {uiLayoutTree,uiCanvasScale} from './ui-canvas-layout.js';
import {emitUiEvent,takeUiFocus,setUiPointerState,createUiHover} from './ui-events.js';
import {worldCanvasQuad,quadMatrix3d} from './ui-world-canvas.js';
import {scenePlayer} from './scene-progress.js';
import {gameSession} from './game-session.js';
import {sequenceRuntime} from './logic-sequences.js';
import {safeKey,gameProject} from './game-project.js';
import {controlValue,parseDropdownOptions,scrollBy,uiTextStyle,uiFontFamily,uiFontElement,selectableTint,selectableState,applyToggleChange,uiImageStyle,selectableSprite,rawImageUrl,navigateUi,navigationDirections,activeEventSystem,uiEffectStyle,uiSliceBorders,drawUiNineSlice,uiMinimapMarkers,drawUiMinimapMarkers,uiMinimapClickPoint,uiMinimapBounds} from './ui-layout-components.js';
import {urlFor} from '../assets/catalog.js';
import {uiTextProPicture} from './ui-text-pro.js';
// The tactical HUD preset ships with the overlay so exported games can build it.
import {hudAlertText} from './ui-hud-preset.js';
export {tacticalHudPreset,ensureTacticalHud,createHudAlertQueue,pushHudAlert,hudAlertText,clearHudAlerts,hudContrastRatio,HUD_CONTRAST_PRESET} from './ui-hud-preset.js';

const color=(v,fallback)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const safeSignal=/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/;
// The game's UI keeps its authored colours inside the Editor's Game view too:
// editor themes restyle every <button> with !important, an inline priority wins.
const paint=(element,property,value)=>element.style.setProperty(property,value,'important');
// Keep the interactive DOM button/text and use the exact same nine-region geometry as world UI.
function syncSlicedGraphic(entry,url,e,r,scale){
 const el=entry.element;
 if(!url||e.imageType!=='sliced'){
  if(entry.slice){entry.slice.canvas.remove();entry.slice=null;el.style.isolation=''}
  return false;
 }
 let s=entry.slice;
 if(!s||s.url!==url){
  s?.canvas.remove();
  const canvas=document.createElement('canvas'),image=new Image();
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1';
  s=entry.slice={url,canvas,image,key:''};image.src=url;
 }
 if(!s.image.complete||!s.image.naturalWidth)return false;
 const k=Math.min(1,2048/Math.max(r.width,r.height)),w=Math.max(1,Math.round(r.width*k)),h=Math.max(1,Math.round(r.height*k));
 const key=JSON.stringify([r.width,r.height,w,h,scale,uiSliceBorders(e)]);
 if(s.key!==key){
  s.canvas.width=w;s.canvas.height=h;
  const ctx=s.canvas.getContext('2d');if(!ctx)return false;
  ctx.setTransform(w/r.width,0,0,h/r.height,0,0);ctx.clearRect(0,0,r.width,r.height);
  if(!drawUiNineSlice(ctx,s.image,e,{x:0,y:0,width:r.width,height:r.height},scale))return false;
  s.key=key;
 }
 el.style.isolation='isolate';
 if(s.canvas.parentNode!==el)el.append(s.canvas);
 paint(el,'background','transparent');
 return true;
}

/** WarTextMesh: the text is a picture inside the element; the words stay readable by assistive tools. */
function syncTextPro(entry,item,content,sharpness){
 const el=entry.element,picture=uiTextProPicture(item,content,gameProject,sharpness);let s=entry.textPro;
 if(!s){el.textContent='';const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;pointer-events:none;max-width:none';s=entry.textPro={canvas,source:null}}
 if(el.getAttribute('aria-label')!==content)el.setAttribute('aria-label',content);
 if(!picture){s.canvas.remove();s.source=null;return}
 if(s.source!==picture.canvas){s.canvas.width=picture.canvas.width;s.canvas.height=picture.canvas.height;s.canvas.getContext('2d')?.drawImage(picture.canvas,0,0);s.source=picture.canvas}
 Object.assign(s.canvas.style,{left:picture.x+'px',top:picture.y+'px',width:picture.width+'px',height:picture.height+'px'});if(s.canvas.parentNode!==el)el.append(s.canvas);
}
function syncRawCameraGraphic(entry,frame){
 if(!frame){entry.cameraGraphic?.canvas.remove();entry.cameraGraphic=null;return}
 let s=entry.cameraGraphic;if(!s){const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';s=entry.cameraGraphic={canvas,version:-1}}
 if(s.version!==frame.version){s.canvas.width=frame.canvas.width;s.canvas.height=frame.canvas.height;const ctx=s.canvas.getContext('2d');if(!ctx)return;ctx.drawImage(frame.canvas,0,0);s.version=frame.version}
 if(s.canvas.parentNode!==entry.element)entry.element.append(s.canvas);
}
function syncMinimapGraphic(entry,e,r,entities,hidden,frame=null){
 if(e.kind!=='minimap'||hidden){entry.minimap?.canvas.remove();entry.minimap=null;return}
 const el=entry.element,markers=uiMinimapMarkers(e,entities),url=e.sprite?urlFor(String(e.sprite)):'';
 if(url){const style=uiImageStyle({},url);paint(el,'background',color(e.color,'#283e50')+' '+style.backgroundImage+' center / 100% 100% no-repeat')}
 let s=entry.minimap;
 if(!s){const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';s=entry.minimap={canvas,key:''}}
 const k=Math.min(1,1024/Math.max(r.width,r.height)),w=Math.max(1,Math.round(r.width*k)),h=Math.max(1,Math.round(r.height*k));
 const key=JSON.stringify([r.width,r.height,w,h,e.mapMarkerSize,markers,frame?.version]);
 if(s.key!==key){s.canvas.width=w;s.canvas.height=h;const ctx=s.canvas.getContext('2d');if(!ctx)return;ctx.setTransform(w/r.width,0,0,h/r.height,0,0);if(frame)ctx.drawImage(frame.canvas,0,0,r.width,r.height);drawUiMinimapMarkers(ctx,e,{x:0,y:0,width:r.width,height:r.height},markers);s.key=key}
 if(s.canvas.parentNode!==el)el.append(s.canvas);
 el.style.pointerEvents='none';
}
// Named numeric variables are written before the signal, so the receiving graph reads one consistent point.
export function gameUiMinimapClick(item,x,y,globals,onSignal){
 const p=uiMinimapClickPoint(item,x,y);if(!p||!globals||!Number.isSafeInteger(item.id)||item.id<=0)return false;
 const e=item.element,valid=k=>typeof k==='string'&&safeKey(k)&&/^[a-zA-Z_][a-zA-Z0-9_.:-]{0,79}$/.test(k);
 const xKey=String(e.mapVariableX||'').trim()||'minimap_'+item.id+'_x',yKey=String(e.mapVariableY||'').trim()||'minimap_'+item.id+'_y';
 if(!valid(xKey)||!valid(yKey)||xKey===yKey)return false;
 const signal=String(e.eventName||'').trim();
 globals[xKey]=p.x;globals[yKey]=p.y;
 onSignal?.(safeSignal.test(signal)&&signal.length<=60?signal:'ui:minimap:'+item.id,item.id);
 return true;
}
// Explicit opt-in; old minimaps keep their signal-only behaviour. Runtime state
// only: authoring transforms and the saved scene must never be changed.
export function gameUiMinimapNavigate(item,x,y,entities,mode){
 if(item?.element?.mapNavigateCamera!==true)return false;
 const p=uiMinimapClickPoint(item,x,y);if(!p)return false;
 if(mode==='3d'&&item.element.mapPlane==='xz'){
  const camera=activeSceneCamera(entities),settings=camera?.sceneCamera3d;
  if(!STRATEGY_MODES_3D.includes(settings?.mode)||!strategySettings3d(settings.strategy,settings.mode).controls)return false;
  const st=strategyState3d(camera);st.pivot[0]=p.x;st.pivot[2]=p.y;
 }else if(mode==='2d'&&item.element.mapPlane!=='xz'){
  const camera=activeSceneCamera2d(entities);
  if(camera?.camera2d?.mode!=='strategy'||!strategySettings2d(camera.camera2d).controls)return false;
  const st=strategyState2d(camera);st.x=p.x*64;st.y=p.y*64;
 }else return false;
 // Do not continue edge-scrolling from the last canvas pointer location.
 strategyInput.inside=false;
 return true;
}
/** Opacity of one element (0 to 1), on top of its Canvas Groups. @param {any} e */
export const uiOpacity=e=>e?.opacity===undefined||e.opacity===null||!Number.isFinite(Number(e.opacity))?1:Math.max(0,Math.min(1,Number(e.opacity)));
export function gameUiSignal(node){
 const value=String(node?.element?.eventName||'').trim();
 return safeSignal.test(value)?value:'ui:click:'+String(node?.id??'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48);
}
export function gameUiElements(entities,width,height,options={}){
 return uiLayoutTree(entities,width,height,options)
  .filter(node=>['panel','text','button','image','rawImage','minimap','progress','scrollbar','toggle','slider','dropdown','inputField','scrollRect'].includes(node.element?.kind)&&node.rect.width>0&&node.rect.height>0);
}
export function createGameUiOverlay(host,{onSignal=()=>{}}={}){
 if(!host?.append||!globalThis.document)throw Error('Viewport DOM nécessaire pour Game UI');
 const root=document.createElement('div');
 root.className='warlike-game-ui-overlay';
 root.setAttribute('aria-label','Interface du jeu WarLike');
 root.style.cssText='position:absolute;inset:0;z-index:18;pointer-events:none;overflow:hidden';
 root.hidden=true;host.append(root);
 const cursorStyle=document.createElement('style');cursorStyle.textContent='progress[data-bar]{appearance:none;-webkit-appearance:none;border:0;background:var(--bar-back)!important}progress[data-bar]::-webkit-progress-bar{background:var(--bar-back)}progress[data-bar]::-webkit-progress-value{background:var(--bar)}progress[data-bar]::-moz-progress-bar{background:var(--bar)}[data-warlike-game-cursor], [data-warlike-game-cursor] * {cursor:var(--warlike-game-cursor)!important}';root.append(cursorStyle);
 const syncCursor=playing=>{const css=gameCursorActive(playing)?gameCursorCss(gameCursor,urlFor):'';if(css){if(host.style.getPropertyValue('--warlike-game-cursor')!==css)host.style.setProperty('--warlike-game-cursor',css);host.setAttribute('data-warlike-game-cursor','')}else{host.removeAttribute('data-warlike-game-cursor');host.style.removeProperty('--warlike-game-cursor')}};
 const elements=new Map();let entitiesRef=[],viewMode=null;
 // Scroll Rect: the wheel scrolls the top-most Scroll Rect under the pointer,
 // also over its child items (Unity bubbles scroll events to the Scroll Rect).
 root.addEventListener('wheel',event=>{
  const box=root.getBoundingClientRect(),x=event.clientX-box.left,y=event.clientY-box.top;
  const hit=[...elements.values()].map(e=>e.item).filter(item=>item.element.kind==='scrollRect'&&x>=item.rect.x&&x<=item.rect.x+item.rect.width&&y>=item.rect.y&&y<=item.rect.y+item.rect.height).at(-1);
  if(!hit)return;const entity=entitiesRef.find(e=>e.id===hit.id);if(!entity)return;
  const scale=hit.rect.width/Math.max(1e-6,hit.scrollViewport?.width||hit.rect.width);
  event.preventDefault();event.stopPropagation();scrollBy(entity,event.deltaX/scale,event.deltaY/scale,{width:hit.scrollContent.width/scale,height:hit.scrollContent.height/scale},{width:hit.scrollViewport.width/scale,height:hit.scrollViewport.height/scale});
 },{passive:false});
 // Unity UI controls: value written to the component, to a Blueprint variable
 // and announced with a signal (On Value Changed).
 const commitControl=(item,raw)=>{
  const c=item.element.control;if(!c||item.interactable===false||c.interactable===false)return;
  const value=controlValue(item.element.kind,c,raw);
  if(item.element.kind==='toggle'){
   // Toggle Group: the other toggles of the group are switched off, each with
   // its own variable and On Value Changed signal; a refused change is ignored.
   const owner=entitiesRef.find(e=>e.id===item.id);
   if(owner?.uiToggle===c){
    for(const change of applyToggleChange(entitiesRef,owner,value)){
     const t=change.entity.uiToggle;if(safeKey(String(t.variable||'')))sequenceRuntime.globals[t.variable]=change.value;
     const name=String(t.eventName||'').trim();if(safeSignal.test(name))onSignal(name,change.entity.id);emitUiEvent(change.entity.id,'valueChanged',change.value);
    }
    return;
   }
   c.isOn=value;
  }else if(item.element.kind==='inputField')c.text=value;else c.value=value;
  if(safeKey(String(c.variable||'')))sequenceRuntime.globals[c.variable]=value;
  const signal=String(c.eventName||'').trim();if(safeSignal.test(signal))onSignal(signal,item.id);
  emitUiEvent(item.id,'valueChanged',value);
 };
 let lastOrder='',firstSelected=false;
 // Event System · Send Navigation Events: arrows move the selection to the
 // closest control in that direction; Enter / Space activate it natively.
 root.addEventListener('keydown',event=>{
  const direction=navigationDirections[event.key];if(!direction)return;
  const events=activeEventSystem(entitiesRef);if(!events||events.sendNavigationEvents===false)return;
  const focused=event.target.closest?.('[data-game-ui-id]');if(!focused)return;
  // Sliders, scrollbars, dropdowns and text fields use the arrows along their own axis.
  const kind=elements.get(Number(focused.dataset.gameUiId))?.kind,horizontal=direction[0]!==0;
  if(kind==='inputField'&&horizontal||['slider','scrollbar'].includes(kind)&&horizontal||kind==='dropdown'&&!horizontal)return;
  const selectable=[...elements.values()].filter(e=>e.kind==='button'||controlKinds.has(e.kind)&&e.kind!=='scrollRect').filter(e=>!(e.element.matches('button')?e.element:e.element.querySelector('input,select'))?.disabled).map(e=>({id:e.item.id,rect:e.item.rect}));
  const nextId=navigateUi(selectable,Number(focused.dataset.gameUiId),direction);if(nextId==null)return;
  const entry=elements.get(nextId),target=entry&&(entry.element.matches('button')?entry.element:entry.element.querySelector('input,select'));
  if(target){event.preventDefault();event.stopPropagation();target.focus({preventScroll:true})}
 },true);
 const ensure=(item)=>{
  let entry=elements.get(item.id),kind=item.element.kind;
  if(entry?.kind!==kind){
   entry?.hover?.set(false,!root.inert&&!root.hidden);setUiPointerState(item.id,{hovered:false,pressed:false});
   entry?.element.remove();
   const element=controlKinds.has(kind)?createControl(kind,item,(value)=>{const current=elements.get(item.id)?.item;if(current)commitControl(current,value)}):document.createElement(kind==='button'?'button':kind==='progress'?'progress':'div');
   element.dataset.gameUiId=String(item.id);
   element.style.cssText='position:absolute;box-sizing:border-box;overflow:hidden;display:flex;align-items:center;justify-content:center;text-align:center;font:600 15px system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere';
   // Controls receive the pointer (the base style above resets it).
   if(controlKinds.has(kind)){element.style.pointerEvents='auto';if(kind!=='scrollRect'){element.style.padding='0 10px';element.style.justifyContent=kind==='toggle'?'flex-start':'center'}}
   if(kind==='button'){
    element.type='button';element.style.cursor='pointer';element.style.pointerEvents='auto';
    element.addEventListener('click',event=>{
     event.preventDefault();event.stopPropagation();
     if(root.hidden||element.disabled)return;
     const current=elements.get(item.id)?.item;
     if(current){onSignal(gameUiSignal(current),current.id);emitUiEvent(current.id,'click')}
    });
    element.addEventListener('pointerdown',event=>event.stopPropagation());
    element.addEventListener('keydown',event=>{if(event.key!=='Escape')event.stopPropagation()});
    // Selectable states for Transition = Color Tint (highlighted / pressed).
    const pointer={hovered:false,pressed:false};element._selectable=pointer;const share=()=>setUiPointerState(item.id,pointer);
    element.addEventListener('pointerenter',()=>{pointer.hovered=true;share()});
    element.addEventListener('pointerleave',()=>{pointer.hovered=false;pointer.pressed=false;share()});
    element.addEventListener('pointerdown',()=>{pointer.pressed=true;share()});
    for(const type of ['pointerup','pointercancel','blur'])element.addEventListener(type,()=>{pointer.pressed=false;share()});
    element.addEventListener('focus',()=>{pointer.hovered=true;share()});element.addEventListener('blur',()=>{pointer.hovered=false;share()});
   }
   if(kind==='minimap'){
    const allowed=()=>!root.hidden&&!root.inert&&element._mapInteractive===true;
    let dragId=null;
    const navigate=event=>{
     const current=elements.get(item.id)?.item,bounds=root.getBoundingClientRect();
     if(!current||!bounds.width||!bounds.height)return false;
     return gameUiMinimapNavigate(current,(event.clientX-bounds.left)*root.clientWidth/bounds.width,(event.clientY-bounds.top)*root.clientHeight/bounds.height,entitiesRef,viewMode);
    };
    element.addEventListener('pointerdown',event=>{
     if(!allowed())return;
     event.stopPropagation();
     if(event.button!==0||!navigate(event))return;
     event.preventDefault();dragId=event.pointerId;
     try{element.setPointerCapture(event.pointerId)}catch{}
    });
    element.addEventListener('pointermove',event=>{
     if(!allowed())return;
     event.stopPropagation();strategyInput.inside=false;
     if(dragId===event.pointerId&&(event.buttons&1))navigate(event);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,event=>{
     if(allowed())event.stopPropagation();
     if(dragId===event.pointerId)dragId=null;
    });
    element.addEventListener('contextmenu',event=>{if(allowed()){event.preventDefault();event.stopPropagation()}});
    element.addEventListener('click',event=>{
     if(!allowed()||event.button!==0||event.target!==element)return;
     event.preventDefault();event.stopPropagation();
     const current=elements.get(item.id)?.item,bounds=root.getBoundingClientRect();
     if(!current)return;
     gameUiMinimapClick(current,(event.clientX-bounds.left)*root.clientWidth/bounds.width,(event.clientY-bounds.top)*root.clientHeight/bounds.height,sequenceRuntime.globals,onSignal);
    });
   }
   const hover=kind==='button'||controlKinds.has(kind)&&kind!=='scrollRect'?createUiHover(item.id):null;
   if(hover){
    element.addEventListener('pointerenter',event=>{
     if(event.pointerType==='touch'||root.hidden||root.inert||!element._hoverEligible)return;
     hover.set(true);
    });
    element.addEventListener('pointerleave',()=>hover.set(false,!root.hidden&&!root.inert));
    element.addEventListener('pointercancel',()=>hover.set(false,!root.hidden&&!root.inert));
   }
   elements.set(item.id,entry={element,kind,item,hover});
  }
  entry.item=item;
  return entry;
 };
 /** World Space canvases: one layer per canvas, placed with a perspective transform. @type {Map<number,HTMLElement>} */
 const worldLayers=new Map();
 const update=(entities,{playing=false,edit=false,width=host.clientWidth,height=host.clientHeight,view=null,frame=null}={})=>{
  // Flat view of the editor: the same page at the chosen screen size, moved and zoomed as a whole.
  {const key=frame&&!playing?[width,height,frame.x,frame.y,frame.zoom].join():'';if(root._frame!==key){root._frame=key;Object.assign(root.style,key?{inset:'auto',left:'0',top:'0',width:width+'px',height:height+'px',transformOrigin:'0 0',transform:`translate(${frame.x}px,${frame.y}px) scale(${frame.zoom})`,overflow:'visible'}:{inset:'0',left:'0',top:'0',width:'',height:'',transform:'',transformOrigin:'',overflow:'hidden'})}}
  syncCursor(playing&&Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0);
  if(!playing&&!edit||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0){
   for(const entry of elements.values()){entry.hover?.set(false,false);entry.element._hoverEligible=false;setUiPointerState(entry.item.id,{hovered:false,pressed:false})}
   root.hidden=true;firstSelected=false;return [];
  }
  // Edit mode (Scene view): the same layout, shown but inert — no click, focus or signal.
  if(root.inert!==!playing){root.inert=!playing;root.dataset.mode=playing?'play':'edit'}
  if(!playing)for(const entry of elements.values())entry.hover?.set(false,false);
  let items;entitiesRef=entities;viewMode=view?.mode??null;
  try{items=gameUiElements(entities,width,height,{editor:edit&&!playing})}catch(error){console.warn('[WarLike UI] Invalid Canvas:',error);for(const entry of elements.values())entry.hover?.set(false,false);root.hidden=true;return [];}
  root.hidden=items.length===0;
  const active=new Set(items.map(x=>x.id));
  // Unity Shadow / Outline: looked up only when the scene uses them.
  const effectOwners=entities.some(o=>o?.uiShadow||o?.uiOutline)?new Map(entities.map(o=>[o.id,o])):null,canvasScales=new Map();
  const canvasScaleOf=id=>{if(!canvasScales.has(id)){let scale=1;try{scale=uiCanvasScale(effectOwners.get(id)?.uiCanvas,width,height)}catch{}canvasScales.set(id,scale)}return canvasScales.get(id)};
  for(const [id,entry] of elements)if(!active.has(id)){entry.hover?.set(false,playing);setUiPointerState(id,{hovered:false,pressed:false});entry.element.remove();elements.delete(id);}
  const cameraCanvases=new Set(view?.mode==='3d'?entities.filter(e=>e.uiCanvas?.renderMode==='camera').map(e=>e.id):[]);
  // World Space: project each canvas's corners with the view's camera (hidden when behind it or unknown).
  const worldIds=new Set(items.filter(i=>i.world!=null).map(i=>i.world));
  for(const [id,layer] of worldLayers)if(!worldIds.has(id)){layer.remove();worldLayers.delete(id)}
  for(const id of worldIds){
   let layer=worldLayers.get(id);if(!layer){layer=document.createElement('div');layer.dataset.worldCanvas=String(id);layer.style.cssText='position:absolute;left:0;top:0;transform-origin:0 0;overflow:visible';root.append(layer);worldLayers.set(id,layer)}
   const canvas=entities.find(e=>e.id===id),size=items.find(i=>i.world===id)?.worldSize||[1,1];
   const quad=canvas&&view?worldCanvasQuad(canvas,size,{...view,width,height}):null,matrix=quad?quadMatrix3d(size[0],size[1],quad):null;
   layer.style.width=size[0]+'px';layer.style.height=size[1]+'px';layer.style.transform=matrix||'';layer.style.visibility=matrix?'':'hidden';
  }
  for(const item of items){
   const entry=ensure(item),{element}=entry,{rect}=item,e=item.element;
   if(entry.hover)element.style.pointerEvents='auto';
   element.style.left=rect.x+'px';element.style.top=rect.y+'px';
   element.style.width=rect.width+'px';element.style.height=rect.height+'px';
   element.style.transform=rect.rotation?'rotate('+rect.rotation+'deg)':'';
   paint(element,'background',item.element.kind==='text'?color(e.backColor,'transparent'):color(e.color,'#283e50'));
   paint(element,'color',color(e.textColor,'#ffffff'));
   const bound=gameUiBinding(e,entities),content=bound?String(e.text||'{value}').replaceAll('{value}',bound.text).slice(0,1024):String(e.text||'').slice(0,1024);
   if(e.kind==='progress'){const own=!bound&&Number.isFinite(Number(e.fillAmount??NaN));element.max=bound?.max||1;element.value=bound?.value??(own?Math.max(0,Math.min(1,Number(e.fillAmount))):0);element.toggleAttribute('data-bar',e.fillAmount!==undefined);element.style.setProperty('--bar',color(e.color,'#48cba9'));element.style.setProperty('--bar-back',color(e.backColor,'#1e2630'));element.setAttribute('aria-label',content||'Progression');element.style.accentColor=color(e.color,'#48cba9');}
   if(item.textPro)syncTextPro(entry,item,content,(globalThis.devicePixelRatio||1)*(frame?.zoom||1));
   else{if(entry.textPro){entry.textPro.canvas.remove();entry.textPro=null}if(e.kind!=='minimap'&&!controlKinds.has(e.kind)&&element.textContent!==content)element.textContent=content}
   if(item.element.kind==='button'){
    element.disabled=e.interactable===false;
    element.style.opacity=e.interactable===false?'.55':'1';
    element.setAttribute('aria-label',content||'Bouton');
   }
   // Unity Text: Font Size, Font Style, Alignment, Overflow (absent = historical look).
   if(!controlKinds.has(e.kind)&&e.kind!=='progress'){const text=uiTextStyle(e);if(item.textScale&&item.textScale!==1)text.fontSize=Math.max(1,Math.round(parseFloat(text.fontSize)*item.textScale*100)/100)+'px';Object.assign(element.style,text);element.style.fontFamily=uiFontFamily(uiFontElement(gameProject,e))}
   {const fx=effectOwners?uiEffectStyle(effectOwners.get(item.id),e.kind,canvasScaleOf(item.canvasId)):null;if(fx||element._uiEffect){element.style.textShadow=fx?.textShadow||'';element.style.filter=fx?.filter||'';element._uiEffect=!!(fx&&(fx.textShadow||fx.filter))}}
   // Unity Image: source sprite from the asset library, Simple or Filled.
   if(e.kind==='image'){const image=uiImageStyle(e,e.sprite?urlFor(String(e.sprite)):'');if(image.backgroundImage)paint(element,'background','transparent '+image.backgroundImage+' center / '+image.backgroundSize+' no-repeat');Object.assign(element.style,{maskImage:image.maskImage,webkitMaskImage:image.maskImage,pointerEvents:'none'})}
   // Unity Raw Image: a texture address shown stretched over the rectangle.
   if(e.kind==='rawImage'){const url=rawImageUrl(e.texture);if(url)paint(element,'background','transparent url("'+url.replace(/["\\\n\r]/g,'')+'") center / 100% 100% no-repeat');element.style.pointerEvents='none'}
   // Selectable · Color Tint: one colour per state with a fade between states.
   const tint=e.kind==='button'?selectableTint(e,selectableState({disabled:e.interactable===false||item.interactable===false,pressed:element._selectable?.pressed,hovered:element._selectable?.hovered})):null;
   if(tint){element.style.transition='background-color '+tint.fadeDuration+'s linear';paint(element,'background',tint.color)}else if(e.kind==='button')element.style.transition='';
   // Button graphic: Source Image, swapped per state with Transition = Sprite Swap.
   if(e.kind==='button'){const sprite=selectableSprite(e,selectableState({disabled:e.interactable===false||item.interactable===false,pressed:element._selectable?.pressed,hovered:element._selectable?.hovered}));if(sprite){const image=uiImageStyle({preserveAspect:e.preserveAspect},urlFor(sprite));if(image.backgroundImage)paint(element,'background',(tint?tint.color:color(e.color,'#283e50'))+' '+image.backgroundImage+' center / '+image.backgroundSize+' no-repeat')}}
   const slicedSprite=!item.hiddenGraphic&&e.imageType==='sliced'&&['image','panel','button'].includes(e.kind)?(e.kind==='button'?selectableSprite(e,selectableState({disabled:e.interactable===false||item.interactable===false,pressed:element._selectable?.pressed,hovered:element._selectable?.hovered})):e.sprite):'';
   syncSlicedGraphic(entry,slicedSprite?urlFor(String(slicedSprite)):'',e,rect,item.sliceScale||1);
   const cameraFrame=playing&&view?.mode==='3d'&&!item.hiddenGraphic&&item.world==null&&!cameraCanvases.has(item.canvasId)&&['rawImage','minimap'].includes(e.kind)?cameraRenderTextureFrame3d(entities,Number(e.renderTextureCameraId)):null;
   syncRawCameraGraphic(entry,e.kind==='rawImage'?cameraFrame:null);
   syncMinimapGraphic(entry,e,rect,entities,item.hiddenGraphic,cameraFrame);
   if(item.element.kind==='panel')element.style.pointerEvents='none';
   if(e.kind==='minimap'){
    const interactive=playing&&e.mapInteractive===true&&e.interactable!==false&&item.interactable!==false&&item.blocksRaycasts!==false&&!item.hiddenGraphic&&item.world==null&&!cameraCanvases.has(item.canvasId)&&!!uiMinimapBounds(e)&&(!item.clip||item.clip.width>0&&item.clip.height>0);
    element._mapInteractive=interactive;
    element.style.pointerEvents=interactive?'auto':'none';element.style.cursor=interactive?'crosshair':'';
   }
   if(controlKinds.has(item.element.kind)){syncControl(element,item);element.style.fontSize=item.textScale&&item.textScale!==1?Math.round(1500*item.textScale)/100+'px':'15px'}
   // Canvas Group and masks (Mask / Rect Mask 2D / Scroll Rect viewport).
   element.style.opacity=String((e.interactable===false&&item.element.kind==='button'&&!tint?.55:1)*(Number.isFinite(item.alpha)?item.alpha:1)*uiOpacity(e));
   if(item.hiddenGraphic){paint(element,'background','transparent');paint(element,'color','transparent')}
   if(item.blocksRaycasts===false)element.style.pointerEvents='none';
   if(item.interactable===false&&'disabled' in element)element.disabled=true;
   const clip=item.clip;
   element.style.clipPath=clip?`inset(${Math.max(0,clip.y-rect.y)}px ${Math.max(0,rect.x+rect.width-clip.x-clip.width)}px ${Math.max(0,rect.y+rect.height-clip.y-clip.height)}px ${Math.max(0,clip.x-rect.x)}px)`:'';
   if(clip&&(clip.width<=0||clip.height<=0))element.style.visibility='hidden';else element.style.visibility='';
   if(entry.hover){
    element._hoverEligible=playing&&item.interactable!==false&&e.interactable!==false&&e.control?.interactable!==false&&item.blocksRaycasts!==false&&!item.hiddenGraphic&&element.style.visibility!=='hidden'&&(item.world==null||worldLayers.get(item.world)?.style.visibility!=='hidden');
    if(!element._hoverEligible)entry.hover.set(false,playing);
   }
   // Drawn by the scene renderer (with depth / sorting): here only an invisible layer that takes the clicks.
   if(view?.rasterized&&(item.world!=null||view.mode==='3d'&&cameraCanvases.has(item.canvasId)))element.style.opacity='0';
  }
  // The key holds each element's layer too: a Canvas switched between Overlay and World Space moves its elements.
  const next=items.map(x=>x.id+(x.world!=null?'@'+x.world:'')).join('|');
  if(next!==lastOrder){for(const item of items)(item.world!=null&&worldLayers.get(item.world)||root).append(elements.get(item.id).element);lastOrder=next;}
  // Selectable.Select() from a script.
  if(playing){const want=takeUiFocus();if(want!=null){const entry=elements.get(want),target=entry&&(entry.element.matches('button')?entry.element:entry.element.querySelector('input,select'));if(target&&!target.disabled)target.focus({preventScroll:true})}}
  // Event System: select the First Selected control once it is in the page.
  const events=activeEventSystem(entities);
  if(!events||!playing)firstSelected=false;
  else if(!firstSelected){const first=elements.get(Math.trunc(Number(events.firstSelectedId)||0)),target=first&&(first.element.matches('button')?first.element:first.element.querySelector('input,select'));if(target&&!target.disabled&&target.isConnected){target.focus({preventScroll:true});firstSelected=document.activeElement===target}else if(!first)firstSelected=true}
  return items;
 };
 return {root,update,destroy(){syncCursor(false);for(const entry of elements.values()){entry.hover?.set(false,false);setUiPointerState(entry.item.id,{hovered:false,pressed:false})}root.remove();elements.clear()},elements};
}

export function gameUiHealthText(actor){
 const health=actor?.stats?.health??actor?.hp,max=actor?.stats?.maxHealth??(Number.isFinite(health)?Math.max(100,health):null);
 if(!Number.isFinite(health)||!Number.isFinite(max)||max<=0)return '';
 return Math.round(Math.max(0,Math.min(health,max)))+' / '+Math.round(max);
}
export function gameUiBinding(element,entities){
 if(['objective','timer','variable'].includes(element.dataBinding)){
  const key=element.dataKey,empty={value:0,max:1,text:'—'};
  if(!safeKey(key))return empty;
  const max=Number.isFinite(element.dataMax)&&element.dataMax>0?element.dataMax:1;
  if(element.dataBinding==='objective'){
   const o=Object.hasOwn(gameSession.objectives,key)?gameSession.objectives[key]:null;
   if(!o||!Number.isFinite(o.current)||!Number.isFinite(o.total)||o.total<=0)return empty;
   const value=Math.max(0,Math.min(o.current,o.total));return {value,max:o.total,text:value+' / '+o.total};
  }
  if(element.dataBinding==='timer'){
   const t=Object.hasOwn(gameSession.timers,key)?gameSession.timers[key]:null;
   if(!t||!Number.isFinite(t.remaining))return empty;
   const remaining=Math.max(0,t.remaining),seconds=Math.ceil(remaining);
   return {value:Math.min(remaining,max),max,text:Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')};
  }
  const value=Object.hasOwn(sequenceRuntime.globals,key)?sequenceRuntime.globals[key]:null;
  if(!['number','string','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value))return empty;
  return {value:typeof value==='number'?Math.max(0,Math.min(value,max)):0,max,text:String(value).slice(0,1024)};
 }

 // Selection bindings (HUD H4): the project script that owns selection
 // writes the selected entity id (number) into the named variable
 // (Inspector "Clé", default selectedId). The HUD only reads it, every
 // frame, so a selection change shows immediately; a dead, disabled,
 // destroyed or missing unit reads as empty, never as a stale value, and
 // the variable is cleared with the other globals on scene reload.
 // Alert binding: the wired runtime queue (Hud.Alert / pushHudAlert)
 // wins; a project script writing the named variable directly still works
 // when the queue is empty. Expired alerts read as empty, never stale.
 if(element.dataBinding==='alert'){
  const queued=hudAlertText();
  if(queued)return {value:1,max:1,text:queued};
  const key=safeKey(element.dataKey)?element.dataKey:'alert';
  const value=Object.hasOwn(sequenceRuntime.globals,key)?sequenceRuntime.globals[key]:null;
  return {value:0,max:1,text:typeof value==='string'?value.slice(0,1024):''};
 }
 if(['selection','selectedHealth','selectedStamina'].includes(element.dataBinding)){
  const none=element.dataBinding==='selection'&&typeof element.dataNoneText==='string'&&element.dataNoneText.trim()?element.dataNoneText.trim().slice(0,256):'—';
  const empty={value:0,max:1,text:none},selectionKey=safeKey(element.dataKey)?element.dataKey:'selectedId';
  const id=Object.hasOwn(sequenceRuntime.globals,selectionKey)?sequenceRuntime.globals[selectionKey]:null;
  const actor=Number.isFinite(id)?entities.find(o=>o.id===id&&o.enabled!==false&&!o._sequenceDestroyed):null;
  const hp=actor?.stats?.health??actor?.hp;
  if(!actor||Number.isFinite(hp)&&hp<=0)return empty;
  if(element.dataBinding==='selection')return {value:1,max:1,text:String(actor.name||('#'+actor.id)).slice(0,256)};
  return gameUiBinding({...element,dataBinding:element.dataBinding==='selectedHealth'?'health':'stamina',healthTargetId:actor.id},entities);
 }
 if(!['health','stamina'].includes(element.dataBinding))return null;
 const actor=element.healthTargetId?entities.find(o=>o.id===element.healthTargetId&&o.enabled!==false&&!o._sequenceDestroyed):scenePlayer(entities.filter(o=>o.enabled!==false&&!o._sequenceDestroyed));
 const health=element.dataBinding==='health',value=health?(actor?.stats?.health??actor?.hp):actor?.stats?.stamina;
 const max=health?(actor?.stats?.maxHealth??(Number.isFinite(value)?Math.max(100,value):null)):actor?.stats?.maxStamina;
 if(!Number.isFinite(value)||!Number.isFinite(max)||max<=0)return {value:0,max:1,text:'—'};
 const bounded=Math.max(0,Math.min(value,max));return {value:bounded,max,text:health?gameUiHealthText(actor):Math.round(bounded)+' / '+Math.round(max)};
}

const controlKinds=new Set(['scrollbar','toggle','slider','dropdown','inputField','scrollRect']);
function createControl(kind,item,onValue){
 const root=document.createElement(kind==='toggle'?'label':'div');
 if(kind==='toggle'){const box=document.createElement('input');box.type='checkbox';const text=document.createElement('span');root.append(box,text);root.style.gap='8px';box.addEventListener('change',()=>onValue(box.checked));}
 else if(kind==='slider'||kind==='scrollbar'){const range=document.createElement('input');range.type='range';range.style.width='100%';root.append(range);range.addEventListener('input',()=>onValue(Number(range.value)));}
 else if(kind==='dropdown'){const select=document.createElement('select');select.style.cssText='width:100%;height:100%;font:inherit;background:inherit;color:inherit;border:0';root.append(select);select.addEventListener('change',()=>onValue(Number(select.value)));}
 else if(kind==='inputField'){const input=document.createElement('input');input.style.cssText='width:100%;height:100%;box-sizing:border-box;font:inherit;background:transparent;color:inherit;border:0;padding:0 8px';root.append(input);input.addEventListener('input',()=>{const v=controlValue('inputField',item.element.control,input.value);if(v!==input.value)input.value=v;onValue(v)});input.addEventListener('change',()=>emitUiEvent(item.id,'endEdit',input.value));}
 for(const type of ['pointerdown','keydown','click'])root.addEventListener(type,event=>{if(!(type==='keydown'&&event.key==='Escape'))event.stopPropagation()});
 if(kind!=='scrollRect')root.style.pointerEvents='auto';
 return root;
}
function syncControl(element,item){
 const c=item.element.control||{},kind=item.element.kind,disabled=item.interactable===false||c.interactable===false;
 if(kind==='toggle'){const [box,text]=element.children;box.checked=c.isOn===true;box.disabled=disabled;box.style.accentColor=color(c.checkColor,'#48cba9');const label=String(c.label??'').slice(0,256);if(text.textContent!==label)text.textContent=label}
 else if(kind==='slider'){const range=element.firstChild,min=Number(c.minValue)||0,max=Math.max(min,Number(c.maxValue)||1);range.min=String(min);range.max=String(max);range.step=c.wholeNumbers?'1':'any';if(document.activeElement!==range)range.value=String(c.value??min);range.disabled=disabled;range.style.accentColor=color(c.fillColor,'#48cba9');
  const vertical=c.direction==='bottomToTop'||c.direction==='topToBottom';range.style.writingMode=vertical?'vertical-lr':'';range.style.direction=c.direction==='rightToLeft'||c.direction==='bottomToTop'?'rtl':'ltr';range.style.height=vertical?'100%':''}
 else if(kind==='scrollbar'){const range=element.firstChild,steps=Math.trunc(Number(c.numberOfSteps)||0);range.min='0';range.max='1';range.step=steps>1?String(1/(steps-1)):'any';if(document.activeElement!==range)range.value=String(Math.max(0,Math.min(1,Number(c.value)||0)));range.disabled=disabled;range.style.accentColor=color(c.handleColor,'#8f7dff');
  const vertical=c.direction==='bottomToTop'||c.direction==='topToBottom';range.style.writingMode=vertical?'vertical-lr':'';range.style.direction=c.direction==='rightToLeft'||c.direction==='bottomToTop'?'rtl':'ltr';range.style.height=vertical?'100%':'';element.dataset.handleSize=String(Math.max(0,Math.min(1,Number(c.size)||0)))}
 else if(kind==='dropdown'){const select=element.firstChild,options=parseDropdownOptions(c.options),key=options.join('\u0000');if(select.dataset.key!==key){select.replaceChildren(...options.map((label,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=label;return o}));select.dataset.key=key}select.value=String(Math.max(0,Math.min(options.length-1,Math.trunc(Number(c.value)||0))));select.disabled=disabled}
 else if(kind==='inputField'){const input=element.firstChild;input.type=c.contentType==='password'?'password':'text';input.placeholder=String(c.placeholder??'').slice(0,256);if(document.activeElement!==input)input.value=String(c.text??'');input.disabled=disabled;const limit=Math.max(0,Math.trunc(Number(c.characterLimit)||0));if(limit)input.maxLength=limit;else input.removeAttribute('maxlength')}
}

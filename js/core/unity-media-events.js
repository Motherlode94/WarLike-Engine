// Unity Video Player, Event Trigger and Physics Raycaster for Play and the
// exported game. DOM-only runtime: nothing here is serialized.
import {mouseOver,mouseDown,mouseUp,mouseTarget,resetMouseEvents,mouseCancel} from './mouse-events.js';
import {state} from './state.js';
import {workspace} from './workspaces.js';
import {view3d} from './viewport-3d-shared.js';
import {pickEntity3d} from './viewport-3d-picking.js';
import {sortRenderers2d} from './sprite-2d-unity.js';
import {ySortActive2d} from './scene-camera-2d.js';
import {videos} from './video-frames.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>c&&typeof c==='object'&&c.enabled!==false;

export {defaultVideoPlayer,defaultEventTrigger,defaultPhysicsRaycaster,mediaComponentLabels,mediaComponentOptions} from './unity-media-defs.js';
// Only project files, blob: and https: sources; never javascript: or remote HTTP.
export function safeVideoUrl(url){
 const value=String(url||'').trim();if(!value||value.length>2048)return null;
 if(/^(blob:|https:\/\/)/i.test(value))return value;
 if(/^[a-z][a-z0-9+.-]*:/i.test(value)||value.startsWith('//')||value.includes('..'))return null;
 return value.replace(/^\/+/,'');
}
export function controlVideo(entity,action){
 const entry=videos.get(entity?.id);if(!entry)return false;const v=entry.video;
 if(action==='play'){v.play()?.catch?.(()=>{});entry.started=true}else if(action==='pause')v.pause();else if(action==='stop'){v.pause();v.currentTime=0}
 return true;
}
// Pointer hit test: top-most object carrying an Event Trigger.
export function hitTest2d(entities,point,camera){
 const world={x:(point.x-n(camera?.x))/n(camera?.zoom,1),y:(point.y-n(camera?.y))/n(camera?.zoom,1)};
 // Same order as the renderer, so a click reaches the sprite drawn on top.
 const list=sortRenderers2d((entities||[]).filter(o=>o&&o.enabled!==false&&o.visible!==false&&!o._sequenceDestroyed),{ySort:ySortActive2d(entities||[])});
 for(let i=list.length-1;i>=0;i--){const o=list[i];if(world.x>=n(o.x)&&world.x<=n(o.x)+n(o.w,32)&&world.y>=n(o.y)&&world.y<=n(o.y)+n(o.h,32))return o}
 return null;
}
export function raycasterAllows(entities,hit,cam){
 const caster=(entities||[]).find(o=>on(o?.physicsRaycaster)&&o.enabled!==false);if(!caster||!hit||!cam)return true;
 const c=[n(hit.x)/64+n(hit.w,32)/128,n(hit.elevation3d)+n(hit.h,32)/128,n(hit.y)/64+n(hit.depth3d,n(hit.h,32))/128];
 return Math.hypot(...c.map((v,i)=>v-cam.eye[i]))<=Math.max(0,n(caster.physicsRaycaster.maxDistance,100));
}
export function createUnityMediaRuntime(host,{emit=()=>{}}={}){
 if(!host?.append||!globalThis.document)throw Error('Viewport DOM nécessaire');
 let hovered=null,entities=[],playing=false;
 const signal=(o,kind)=>{const c=o?.eventTrigger;if(!on(c))return;emit('pointer:'+kind+':'+o.id,o.id);const key={click:'pointerClick',down:'pointerDown',up:'pointerUp',enter:'pointerEnter',exit:'pointerExit'}[kind];const custom=String(c[key]||'').trim();if(/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/.test(custom))emit(custom,o.id)};
 const pick=event=>{
  if(!playing)return null;const box=host.getBoundingClientRect(),p={x:event.clientX-box.left,y:event.clientY-box.top};
  if(workspace.mode==='3d'){const cam=view3d.lastCamera,size=view3d.lastViewport||{width:box.width,height:box.height};if(!cam)return null;const hit=pickEntity3d(entities,{x:p.x,y:p.y,w:size.width,h:size.height},cam,{playing:true});return hit&&raycasterAllows(entities,hit,cam)?hit:null}
  return hitTest2d(entities,p,state.camera);
 };
 const withTrigger=o=>o&&on(o.eventTrigger)?o:null;
 // Unity OnMouse… messages: objects with a Collider under the pointer (mouse-events.js).
 const mouse=event=>{const hit=pick(event);return mouseTarget(hit)?hit.id:null};
 host.addEventListener('pointermove',event=>{if(playing)mouseOver(mouse(event))});
 host.addEventListener('pointerdown',event=>{if(playing&&event.button===0)mouseDown(mouse(event))});
 host.addEventListener('pointerup',event=>{if(playing&&event.button===0)mouseUp(mouse(event))});
 // Released outside the game view, cancelled, or the window lost focus: the press ends (OnMouseUp) instead of dragging on.
 globalThis.addEventListener?.('pointerup',event=>{if(event.button===0&&!host.contains(/** @type {any} */(event.target)))mouseCancel()},true);
 host.addEventListener('pointercancel',()=>mouseCancel());globalThis.addEventListener?.('blur',()=>mouseCancel());
 host.addEventListener('pointermove',event=>{const hit=withTrigger(pick(event));if(hit!==hovered){if(hovered)signal(hovered,'exit');if(hit)signal(hit,'enter');hovered=hit}});
 host.addEventListener('pointerdown',event=>{const hit=withTrigger(pick(event));if(hit)signal(hit,'down')});
 host.addEventListener('pointerup',event=>{const hit=withTrigger(pick(event));if(hit)signal(hit,'up')});
 host.addEventListener('click',event=>{const hit=withTrigger(pick(event));if(hit)signal(hit,'click')});
 const layer=document.createElement('div');layer.className='warlike-video-layer';layer.style.cssText='position:absolute;inset:0;z-index:17;pointer-events:none;overflow:hidden';host.append(layer);
 function update(list,{playing:isPlaying=false}={}){
  entities=Array.isArray(list)?list:[];playing=!!isPlaying;
  if(!playing){for(const [,e] of videos){e.video.pause();e.video.remove()}videos.clear();hovered=null;resetMouseEvents();return}
  const live=new Set();
  for(const o of entities){
   const c=o?.videoPlayer;if(!on(c)||o.enabled===false)continue;const url=safeVideoUrl(c.url);if(!url)continue;live.add(o.id);
   let entry=videos.get(o.id);
   if(!entry||entry.url!==url){entry?.video.remove();const video=document.createElement('video');video.playsInline=true;video.preload='auto';video.src=url;video.dataset.videoPlayerId=String(o.id);
    video.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    video.addEventListener('ended',()=>emit('video:'+o.id+':finished',o.id));entry={video,url,started:false};videos.set(o.id,entry);layer.append(video)}
   const v=entry.video;v.loop=c.loop!==false;v.playbackRate=clamp(c.playbackSpeed??1,.0625,10);v.volume=clamp(c.volume??1,0,1);v.muted=v.volume===0;
   const near=c.renderMode!=='object2d';v.style.display=near?'block':'none';v.style.opacity=String(clamp(c.alpha??1,0,1));
   v.style.objectFit=c.aspectRatio==='stretch'?'fill':c.aspectRatio==='fitOutside'?'cover':'contain';
   if(!entry.started&&c.playOnAwake!==false){entry.started=true;v.play()?.catch?.(()=>{})}
   // Blueprint instructions (Play / Pause / Stop Video) leave a one-shot command.
   if(o._videoCommand){controlVideo(o,o._videoCommand);delete o._videoCommand}
  }
  for(const [id,e] of videos)if(!live.has(id)){e.video.pause();e.video.remove();videos.delete(id)}
 }
 return {update,layer};
}

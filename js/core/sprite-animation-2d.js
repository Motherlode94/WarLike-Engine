// Sprite-sheet animation driven by rendering time; no gameplay state duplication.
import {animatorBlendSamples,animatorStateMirrored,animatorPosePhase} from './animator-graph.js';
const finite=(v,fallback)=>Number.isFinite(Number(v))?Number(v):fallback;
export const defaultSpriteAnimation2d=()=>({enabled:false,frames:4,fps:8,loop:true,preview:false});
export function spriteSheetFrame2d(animation,timeSeconds,playing=false){
 if(!animation?.enabled||!(playing||animation.preview))return {index:0,count:1};
 const count=Math.max(1,Math.min(256,Math.floor(finite(animation.frames,1))));
 const fps=Math.max(.1,Math.min(120,finite(animation.fps,8)));
 const elapsed=Math.max(0,finite(timeSeconds,0))*fps;
 const durations=animation.grid?.durations;
 if(Array.isArray(durations)&&durations.length===count&&durations.every(v=>Number.isFinite(v)&&v>=.1&&v<=100)){
  const total=durations.reduce((a,b)=>a+b,0);let cursor=animation.loop===false?Math.min(elapsed,total):elapsed%total;
  for(let i=0;i<count;i++){if(cursor<durations[i])return {index:i,count};cursor-=durations[i];}
  return {index:count-1,count};
 }
 const frame=Math.max(0,Math.floor(elapsed));
 return {index:animation.loop===false?Math.min(count-1,frame):frame%count,count};
}
function drawSpriteSheetBase2d(ctx,image,entity,timeSeconds,playing=false){
 if(!image?.complete||!image.naturalWidth||!image.naturalHeight)return false;
 const drawFrame=(sx,sy,sw,sh)=>drawTintedSpriteRegion2d(ctx,image,spriteTint2d(entity),entity.spriteRenderer2d?.materialMask,sx,sy,sw,sh,entity.x,entity.y,entity.w,entity.h);
 const base=entity.spriteAnimation2d;
 const frameState=playing?entity._animatorFrame:null;
 const named=frameState&&Array.isArray(base?.clips)?base.clips.find(c=>c.name===entity.animation):null;
 const animation=named?{...base,...named,grid:named.grid,preview:false}:base;
 if(named&&Number.isFinite(frameState.time))timeSeconds=frameState.time;
 const {index,count}=spriteSheetFrame2d(animation,timeSeconds,playing);
 if(animation?.enabled&&animation.grid){
  const grid=animation.grid,columns=grid.columns,rows=grid.rows;
  if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<1||rows<1||columns*rows>4096)return false;
  const sequence=Array.isArray(grid.sequence)?grid.sequence:Array.from({length:Math.min(256,columns*rows)},(_,i)=>i);
  if(!sequence.length||sequence.length>256||sequence.some(i=>!Number.isInteger(i)||i<0||i>=columns*rows))return false;
  const frame=!playing&&!animation.preview&&Number.isInteger(animation.editorFrame)?Math.max(0,Math.min(sequence.length-1,animation.editorFrame)):spriteSheetFrame2d({...animation,frames:sequence.length},timeSeconds,playing).index;
  const cell=sequence[frame],fw=image.naturalWidth/columns,fh=image.naturalHeight/rows;
  if(fw<1||fh<1)return false;
  drawFrame((cell%columns)*fw,Math.floor(cell/columns)*fh,fw,fh);
  return true;
 }
 const frameWidth=image.naturalWidth/count;
 if(!Number.isFinite(frameWidth)||frameWidth<1)return false;
 const manual=!playing&&animation?.enabled&&!animation.preview&&Number.isInteger(animation.editorFrame)?Math.max(0,Math.min(Math.max(1,Math.min(256,Math.floor(finite(animation.frames,1))))-1,animation.editorFrame)):null;
 const width=manual===null?frameWidth:image.naturalWidth/Math.max(1,Math.min(256,Math.floor(finite(animation.frames,1))));
 if(width<1)return false;drawFrame((manual??index)*width,0,width,image.naturalHeight);
 return true;
}

/** Real duration of a named sprite clip, including variable-length grid cells. */
export function spriteClipDuration2d(clip){
 const count=Math.max(1,Math.min(256,clip.grid?.sequence?.length||Math.floor(finite(clip.frames,1))));
 const fps=Math.max(.1,Math.min(120,finite(clip.fps,8))),durations=clip.grid?.durations;
 return (Array.isArray(durations)&&durations.length===count&&durations.every(v=>Number.isFinite(v)&&v>=.1&&v<=100)?durations.reduce((a,b)=>a+b,0):count)/fps;
}
const unitWeight=v=>Math.max(0,Math.min(1,finite(v,0)));
/** @param {any} entity */
export function spriteLayerDrawPlan2d(entity){
 const base=entity?.spriteAnimation2d,frame=entity?._animatorFrame;
 if(!base?.enabled||!Array.isArray(base.clips)||!Array.isArray(frame?.layers))return [];
 const clips=new Map(base.clips.map(c=>[c.name,c])),plan=[];
 for(const layer of frame.layers){
  if(layer.spriteComposite!==true||layer.enabled===false)continue;
  const weight=unitWeight(layer.weight)*(layer.weightParameter?unitWeight(frame.parameters?.[layer.weightParameter]):1);
  if(!weight)continue;
  const machine=layer.stateMachine??(Array.isArray(layer.states)?layer:null);
  const own=layer.frame;
  if(machine&&!own)continue;
  const append=(samples,time,loop,mirror,factor)=>{
   for(const sample of samples||[]){
    const clip=clips.get(sample.clip),alpha=weight*factor*unitWeight(sample.weight);
    if(!clip||sample.rest===true||!alpha)continue;
    const duration=spriteClipDuration2d(clip);
    const seconds=layer.syncPhase===true?animatorPosePhase(frame)*duration:finite(sample.time??time,0);
    plan.push({clip,alpha,time:seconds,loop:layer.syncPhase===true?false:sample.loop??loop??clip.loop!==false,mirror:sample.mirror===true||mirror===true});
   }
  };
  if(own){
   const blend=own.previous?unitWeight(own.blend):1;
   if(own.previous&&blend<1){const p=own.previous;if(p.composite)append(p.composite,p.time,p.state.loop!==false,false,1-blend);
    else append(animatorBlendSamples(p.state,p.parameters),p.time,p.state.loop!==false,animatorStateMirrored(p.state,p.parameters),1-blend);}
   append(own.samples,own.time,own.loop,own.mirror,blend);
  }else{
   const clip=clips.get(layer.clip);if(!clip)continue;
   const duration=spriteClipDuration2d(clip),time=finite(frame.layerTime??frame.time,0)*finite(layer.speed,1)+finite(layer.offset,0)*duration;
   append([{clip:layer.clip,weight:1}],time,layer.loop??clip.loop!==false,false,1);
  }
 }
 return plan;
}
/** Draw the base sheet unchanged, then opt-in alpha overlays in Controller order.
 * Overlay frames must be authored on the same atlas with transparent backgrounds.
 * The surrounding renderer already applies the base sprite flip and opacity.
 */
export function drawSpriteSheet2d(ctx,image,entity,timeSeconds,playing=false){
 const drawn=drawSpriteSheetBase2d(ctx,image,entity,timeSeconds,playing);
 if(!drawn||!playing||!entity._animatorFrame?.layers?.some(l=>l.spriteComposite===true))return drawn;
 for(const item of spriteLayerDrawPlan2d(entity)){
  const animation={...entity.spriteAnimation2d,...item.clip,enabled:true,grid:item.clip.grid,preview:false,loop:item.loop};
  // Isolate draw-only data: no scene mutation, no new GameObject or animator tick.
  const overlay={...entity,spriteAnimation2d:animation,_animatorFrame:null};
  ctx.save();
  try{
   ctx.globalAlpha*=item.alpha;
   if(item.mirror!==(entity._animatorFrame?.mirror===true)){ctx.translate(2*entity.x+entity.w,0);ctx.scale(-1,1);}
   drawSpriteSheetBase2d(ctx,image,overlay,item.time,true);
  }finally{ctx.restore();}
 }
 return true;
}

const spriteClipSnapshot=a=>({frames:a.frames??4,fps:a.fps??8,loop:a.loop!==false,...(a.grid?{grid:structuredClone(a.grid)}:{})});
export function saveSpriteClip2d(animation){
 const before=String(animation.activeClip||'');
 if(!Array.isArray(animation.clips))animation.clips=[{name:'default',...spriteClipSnapshot(animation)}];
 const clip=animation.clips.find(c=>c.name===animation.activeClip)||animation.clips[0];
 if(!clip)return false;Object.assign(clip,spriteClipSnapshot(animation));if(!animation.grid)delete clip.grid;animation.activeClip=clip.name;
 // A sheet that had no named clip keeps its sprite sockets under '': they move to the clip just created.
 if(before!==clip.name)for(const socket of Object.values(animation.sockets||{}))if(socket&&Object.hasOwn(socket,before)&&!Object.hasOwn(socket,clip.name)){socket[clip.name]=socket[before];delete socket[before]}
 return true;
}
export function switchSpriteClip2d(animation,name){
 if(!Array.isArray(animation.clips)||!animation.clips.some(c=>c.name===name))return false;
 saveSpriteClip2d(animation);const clip=animation.clips.find(c=>c.name===name);
 animation.activeClip=name;animation.editorFrame=0;animation.frames=clip.frames;animation.fps=clip.fps;animation.loop=clip.loop;animation.preview=false;
 if(clip.grid)animation.grid=structuredClone(clip.grid);else delete animation.grid;return true;
}
export function addSpriteClip2d(animation,name){
 name=String(name??'').trim();if(!name||name.length>60)return false;
 saveSpriteClip2d(animation);if(animation.clips.length>=64||animation.clips.some(c=>c.name===name))return false;
 animation.clips.push({name,...spriteClipSnapshot(animation)});return switchSpriteClip2d(animation,name);
}
export function renameSpriteClip2d(animation,name){
 name=String(name??'').trim();if(!name||name.length>60||!Array.isArray(animation.clips)||animation.clips.some(c=>c.name===name))return false;
 const clip=animation.clips.find(c=>c.name===animation.activeClip);if(!clip)return false;
 // Sprite sockets are stored per clip name: they follow the renamed clip.
 for(const socket of Object.values(animation.sockets||{}))if(socket&&Object.hasOwn(socket,clip.name)){socket[name]=socket[clip.name];delete socket[clip.name]}
 clip.name=name;animation.activeClip=name;return true;
}

// Non-destructive RGB modulation, independent of renderer opacity.
/** @param {unknown} value */
export function normalizeSpriteTint2d(value){return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toLowerCase():'#ffffff'}
/** @param {any} entity */
export function spriteTint2d(entity){return normalizeSpriteTint2d(entity?.spriteRenderer2d?.tint)}
/** @param {string} color */
const tintRgb2d=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
/** @param {string} base @param {unknown} tint */
export function multiplySpriteColor2d(base,tint){
 const c=normalizeSpriteTint2d(tint);
 if(c==='#ffffff'||typeof base!=='string'||!/^#[0-9a-f]{6}$/i.test(base))return base;
 const a=tintRgb2d(base),b=tintRgb2d(c);return '#'+a.map((v,i)=>Math.round(v*b[i]/255).toString(16).padStart(2,'0')).join('');
}
/** @param {Uint8ClampedArray} pixels @param {unknown} tint */
export function tintSpritePixels2d(pixels,tint){
 const c=normalizeSpriteTint2d(tint);if(c==='#ffffff')return pixels;
 const [r,g,b]=tintRgb2d(c);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=Math.round(pixels[i]*r/255);pixels[i+1]=Math.round(pixels[i+1]*g/255);pixels[i+2]=Math.round(pixels[i+2]*b/255)}
 return pixels;
}
// Shared bounded LRU by image identity, URL and tint. The neutral path never allocates.
// Cache is not serialized and does not modify the source image, including shared sprite sheets.
const tintedImages2d=new Map();
const tintPixelLimit2d=32*1024*1024; // 128 MiB nominal RGBA canvas storage, excluding browser overhead
const tintEntryLimit2d=512;
const tintSingleRegionLimit2d=8*1024*1024; // retain the previous single allocation bound
let tintPixels2d=0,tintImageSerial2d=0;
const tintImageKeys2d=new WeakMap();
function tintImageKey2d(image){
 const url=image.currentSrc||image.src,previous=tintImageKeys2d.get(image);
 if(previous&&previous.url===url)return previous.id;
 const id=++tintImageSerial2d;tintImageKeys2d.set(image,{url,id});return id;
}
/** Cache diagnostics: pixel count is an allocation bound, not a process memory reading. */
export function spriteTintCacheStats2d(){return {entries:tintedImages2d.size,pixels:tintPixels2d,entryLimit:tintEntryLimit2d,pixelLimit:tintPixelLimit2d}}

/** @param {HTMLImageElement} image @param {unknown} tint @param {any} [material] @returns {CanvasImageSource} */
export function tintedSpriteImage2d(image,tint,material){return tintedSpriteRegion2d(image,tint,material,null).source}

// Cache only the region sampled by drawImage, with a one-pixel filtering gutter.
// A full-sheet request keeps the original public API and behavior.
export function spriteTintRegion2d(width,height,sx,sy,sw,sh){
 if(![width,height,sx,sy,sw,sh].every(Number.isFinite)||sw<=0||sh<=0||sx<0||sy<0||sx+sw>width+1e-8||sy+sh>height+1e-8)return null;
 const x=Math.max(0,Math.floor(sx)-1),y=Math.max(0,Math.floor(sy)-1);
 return {x,y,w:Math.min(width,Math.ceil(sx+sw)+1)-x,h:Math.min(height,Math.ceil(sy+sh)+1)-y};
}
function drawTintedSpriteRegion2d(ctx,image,tint,material,sx,sy,sw,sh,dx,dy,dw,dh){
 const region=spriteTintRegion2d(image.naturalWidth,image.naturalHeight,sx,sy,sw,sh);
 const result=tintedSpriteRegion2d(image,tint,material,region);
 ctx.drawImage(result.source,sx-result.x,sy-result.y,sw,sh,dx,dy,dw,dh);
}
function tintedSpriteRegion2d(image,tint,material,region){
 const original={source:image,x:0,y:0};
 const c=normalizeSpriteTint2d(tint),config=normalizeSpriteMaterials2d(material);
 const active=config?.slots.some(s=>typeof material.colors?.[s.id]==='string'&&/^#[0-9a-f]{6}$/i.test(material.colors[s.id])&&material.colors[s.id].toLowerCase()!==s.default);
 const mask=active?materialImage2d(material):null;
 const ready=!!mask?.complete&&mask.naturalWidth===image?.naturalWidth&&mask.naturalHeight===image?.naturalHeight;
 const signature=ready?JSON.stringify([config,config.slots.map(s=>material.colors?.[s.id]||null)]):'';
 if(c==='#ffffff'&&!ready||!image?.complete||!image.naturalWidth||!image.naturalHeight||typeof document==='undefined')return original;
 const {x,y,w,h}=region||{x:0,y:0,w:image.naturalWidth,h:image.naturalHeight},size=w*h;
 if(size>tintSingleRegionLimit2d)return original;
 const key=JSON.stringify([tintImageKey2d(image),ready?tintImageKey2d(mask):0,c,x,y,w,h,signature]);
 const cached=tintedImages2d.get(key);
 if(cached){tintedImages2d.delete(key);tintedImages2d.set(key,cached);return cached.canvas?{source:cached.canvas,x,y}:original}
 let canvas=null;
 try{
  const target=document.createElement('canvas');target.width=w;target.height=h;
  const ctx=target.getContext('2d',{willReadFrequently:true});if(!ctx)return original;
  ctx.drawImage(image,x,y,w,h,0,0,w,h);const data=ctx.getImageData(0,0,w,h);if(ready){ctx.clearRect(0,0,w,h);ctx.drawImage(mask,x,y,w,h,0,0,w,h);const weights=ctx.getImageData(0,0,w,h);recolorSpritePixels2d(data.data,weights.data,material)}tintSpritePixels2d(data.data,c);ctx.putImageData(data,0,0);canvas=target;
 }catch(error){console.warn('[WarLike Sprite Tint] source non lisible, rendu original conservé',error)}
 const pixels=canvas?size:0;
 while(tintedImages2d.size&&(tintedImages2d.size>=tintEntryLimit2d||tintPixels2d+pixels>tintPixelLimit2d)){
  const oldest=tintedImages2d.keys().next().value;tintPixels2d-=tintedImages2d.get(oldest).pixels;tintedImages2d.delete(oldest);
 }
 tintedImages2d.set(key,{canvas,pixels});tintPixels2d+=pixels;return canvas?{source:canvas,x,y}:original;
}


// RGB slot weights, compatible with WarLike Originals .materials.png files.
// Source alpha and unassigned pixels are never changed by selective recoloring.
/** @param {any} value */
export function normalizeSpriteMaterials2d(value){
 const white=value?.encoding==='rgb-white-slot-weights';
 if((!white&&value?.encoding!=='rgb-slot-weights')||!Array.isArray(value.slots)||value.slots.length<1||value.slots.length>(white?4:3))return null;
 const ids=new Set(),channels=new Set(),slots=[];
 for(const s of value.slots){
  if(!s||!(white?['r','g','b','white']:['r','g','b']).includes(s.channel)||channels.has(s.channel)||typeof s.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(s.id)||ids.has(s.id)||typeof s.default!=='string'||!/^#[0-9a-f]{6}$/i.test(s.default))return null;
  channels.add(s.channel);ids.add(s.id);slots.push({channel:s.channel,id:s.id,label:String(s.label||s.id).slice(0,120),default:s.default.toLowerCase()});
 }
 return {encoding:value.encoding,slots};
}
/** @param {any} entity @param {string} id @param {string} color */
export function setSpriteMaterialColor2d(entity,id,color){
 const m=entity?.spriteRenderer2d?.materialMask,s=normalizeSpriteMaterials2d(m);
 if(!s?.slots.some(x=>x.id===id)||typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))return false;
 m.colors={...m.colors,[id]:color.toLowerCase()};return true;
}
const luminance2d=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
/** @param {Uint8ClampedArray} pixels @param {Uint8ClampedArray} mask @param {any} material */
export function recolorSpritePixels2d(pixels,mask,material){
 const config=normalizeSpriteMaterials2d(material);
 if(!config||mask.length!==pixels.length)return pixels;
 const slots=config.slots.map(s=>{
  const color=material.colors?.[s.id];
  if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||color.toLowerCase()===s.default)return null;
  return {channel:s.channel==='white'?3:'rgb'.indexOf(s.channel),rgb:tintRgb2d(color),lum:Math.max(1,luminance2d(tintRgb2d(s.default)))};
 }).filter(Boolean);
 if(!slots.length)return pixels;
 for(let i=0;i<pixels.length;i+=4){
  if(!pixels[i+3]||!mask[i+3])continue;
  const original=[pixels[i],pixels[i+1],pixels[i+2]],lum=luminance2d(original);
  // Opt-in categorical white encoding: common RGB weight belongs only to the fourth slot.
  // Legacy RGB encoding is intentionally unchanged.
  const common=config.encoding==='rgb-white-slot-weights'?Math.min(mask[i],mask[i+1],mask[i+2]):0;
  const slotWeight=s=>(s.channel===3?common:mask[i+s.channel]-common)/255;
  const weight=slots.reduce((sum,s)=>sum+slotWeight(s),0),den=Math.max(1,weight);
  if(!weight)continue;
  for(let k=0;k<3;k++){
   let v=original[k]*(1-weight/den);
   for(const s of slots)v+=Math.min(255,s.rgb[k]*lum/s.lum)*slotWeight(s)/den;
   pixels[i+k]=Math.round(v);
  }
 }
 return pixels;
}
const maskImages2d=new Map();
/** @param {any} material */
function materialImage2d(material){
 const src=material?.dataUrl;
 if(typeof src!=='string'||src.length>6*1024*1024||typeof Image==='undefined')return null;
 // Only previously validated URLs can hit this cache; avoid scanning large base64 on every draw.
 if(maskImages2d.has(src)){const img=maskImages2d.get(src);maskImages2d.delete(src);maskImages2d.set(src,img);return img}
 if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src))return null;
 const img=new Image();img.src=src;maskImages2d.set(src,img);
 if(maskImages2d.size>12)maskImages2d.delete(maskImages2d.keys().next().value);
 return img;
}

// Sprite-sheet animation driven by rendering time; no gameplay state duplication.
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
export function drawSpriteSheet2d(ctx,image,entity,timeSeconds,playing=false){
 if(!image?.complete||!image.naturalWidth||!image.naturalHeight)return false;
 const source=tintedSpriteImage2d(image,spriteTint2d(entity));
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
  ctx.drawImage(source,(cell%columns)*fw,Math.floor(cell/columns)*fh,fw,fh,entity.x,entity.y,entity.w,entity.h);
  return true;
 }
 const frameWidth=image.naturalWidth/count;
 if(!Number.isFinite(frameWidth)||frameWidth<1)return false;
 const manual=!playing&&animation?.enabled&&!animation.preview&&Number.isInteger(animation.editorFrame)?Math.max(0,Math.min(Math.max(1,Math.min(256,Math.floor(finite(animation.frames,1))))-1,animation.editorFrame)):null;
 const width=manual===null?frameWidth:image.naturalWidth/Math.max(1,Math.min(256,Math.floor(finite(animation.frames,1))));
 if(width<1)return false;ctx.drawImage(source,(manual??index)*width,0,width,image.naturalHeight,entity.x,entity.y,entity.w,entity.h);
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
const tintedImages2d=[];
const tintPixelLimit2d=8*1024*1024;
let tintPixels2d=0;
/** @param {HTMLImageElement} image @param {unknown} tint @returns {CanvasImageSource} */
export function tintedSpriteImage2d(image,tint){
 const c=normalizeSpriteTint2d(tint);
 if(c==='#ffffff'||!image?.complete||!image.naturalWidth||!image.naturalHeight||typeof document==='undefined')return image;
 const url=image.currentSrc||image.src,w=image.naturalWidth,h=image.naturalHeight,size=w*h;
 if(size>tintPixelLimit2d)return image;
 const i=tintedImages2d.findIndex(x=>x.image===image&&x.url===url&&x.tint===c&&x.w===w&&x.h===h);
 if(i>=0){const item=tintedImages2d.splice(i,1)[0];tintedImages2d.push(item);return item.canvas||image}
 let canvas=null;
 try{
  const target=document.createElement('canvas');target.width=w;target.height=h;
  const ctx=target.getContext('2d',{willReadFrequently:true});if(!ctx)return image;
  ctx.drawImage(image,0,0);const data=ctx.getImageData(0,0,w,h);tintSpritePixels2d(data.data,c);ctx.putImageData(data,0,0);canvas=target;
 }catch(error){console.warn('[WarLike Sprite Tint] source non lisible, rendu original conservé',error)}
 const pixels=canvas?size:0;
 while(tintedImages2d.length&&(tintedImages2d.length>=64||tintPixels2d+pixels>tintPixelLimit2d)){tintPixels2d-=tintedImages2d.shift().pixels}
 tintedImages2d.push({image,url,tint:c,w,h,canvas,pixels});tintPixels2d+=pixels;return canvas||image;
}

// Post-processing of the 2D picture by the page itself: the third path, after the canvas
// operations of atmosphere-2d.js and the WebGL pass of post-2d-gl.js.
// Where the canvas filters and blends do not hold the pace of the screen, the same arithmetic is
// asked of the compositor of the page. Measured in a real game (2D showcase, full screen, Firefox
// 149): 14 images per second on the canvas path, 42 to 47 on these layers; Edge holds 60 on both.
//   · Color Adjustments (exposure, contrast, saturation, hue): a CSS filter on the game canvas —
//     the same functions, in the same order, as the canvas filter of the canvas path;
//   · Color Filter and White Balance: a layer of one colour, blended in 'multiply';
//   · Vignette: a layer holding the same radial gradient, blended in 'multiply';
//   · Film Grain: a layer tiled with noise, blended in 'overlay', moved at every image;
//   · the interface of the game: its own canvas above these layers, so that it is not graded.
// The layers are siblings put right after the game canvas, over the same box; they take no
// pointer event. Nothing is added to the page until a game asks for this path, and everything is
// put away (filter removed, layers hidden) as soon as an image does not ask for it.
// Bloom is added by atmosphere-2d.js before: a glow worked out on a quarter-size copy through WebGL
// and drawn into the canvas. (Showing that glow as one more layer, with the grade as a layer filtering
// both, was built and measured in that Firefox: 42 images per second against 47 — withdrawn.)
// Chromatic Aberration has no equivalent here, so a picture that uses it keeps another path.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
const round=(v,p=1000)=>Math.round(v*p)/p;
const rgb=c=>'rgb('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+')';

// What the page is asked for, from the settings resolved by the volumes. Pure: no page needed.
//   colour : Color Filter × White Balance (0–1) ; dpr : device pixels per CSS pixel.
export function postLayerStyles2d(post,{colour=[1,1,1],dpr=1}={}){
 const exposure=2**post.postExposure,grade=[];
 if(Math.abs(exposure-1)>.001)grade.push('brightness('+round(exposure)+')');
 if(Math.abs(post.contrast-1)>.001)grade.push('contrast('+round(post.contrast)+')');
 if(Math.abs(post.saturation-1)>.001)grade.push('saturate('+round(post.saturation)+')');
 if(Math.abs(post.hueShift)>.05)grade.push('hue-rotate('+round(post.hueShift,10)+'deg)');
 let vignette='';
 if(post.vignette>0){
  // The gradient of the canvas path: untouched inside, the colour reached at 80 % of the way to a corner.
  const outer=.8*Math.SQRT2,inner=Math.max(0,.8-Math.max(post.vignetteSmoothness,.01)*.8)*Math.SQRT2,edge=post.vignetteColor.map(v=>1+(v-1)*post.vignette),stops=[];
  for(let i=0;i<=6;i++){const t=i/6,s=t*t*(3-2*t);stops.push(rgb(edge.map(v=>1+(v-1)*s))+' '+round((inner+(outer-inner)*t)/outer*100,100)+'%')}
  vignette='radial-gradient(ellipse '+round(outer*50,1000)+'% '+round(outer*50,1000)+'% at 50% 50%,'+stops.join(',')+')';
 }
 return {filter:grade.join(' '),colour:colour.some(v=>v<.999)?rgb(colour):'',vignette,
  grain:post.grain>0?{opacity:round(Math.min(1,post.grain*.4)),size:round(128/Math.max(.25,dpr),100)}:null};
}
// A canvas shown in a page whose browser blends layers and filters elements.
let blends;
const pageBlends=()=>{if(blends===undefined){try{blends=typeof document!=='undefined'&&typeof CSS!=='undefined'&&CSS.supports('mix-blend-mode','multiply')&&CSS.supports('mix-blend-mode','overlay')&&CSS.supports('filter','contrast(1.1)')}catch{blends=false}}return blends};
export const postLayersSupported2d=canvas=>!!canvas?.parentElement&&typeof canvas.after==='function'&&pageBlends();

const sets=new WeakMap();let tile='';
function grainTile(){
 if(tile)return tile;
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),image=g.createImageData(128,128);
 for(let i=0;i<image.data.length;i+=4){image.data[i]=image.data[i+1]=image.data[i+2]=Math.random()*255;image.data[i+3]=255}
 g.putImageData(image,0,0);tile='url('+c.toDataURL('image/png')+')';return tile;
}
function build(canvas){
 const make=(tag,role)=>{const e=document.createElement(tag);e.setAttribute('aria-hidden','true');e.dataset.warlikePostLayer=role;e.style.cssText='position:absolute;display:none;left:0;top:0;width:0;height:0;margin:0;padding:0;border:0;pointer-events:none';return e};
 const colour=make('div','colour'),vignette=make('div','vignette'),grain=make('div','grain'),hud=make('canvas','interface');
 colour.style.mixBlendMode=vignette.style.mixBlendMode='multiply';grain.style.mixBlendMode='overlay';
 return {colour,vignette,grain,hud,ctx:hud.getContext('2d'),shown:false,fresh:false,filter:'',box:'',since:0,state:new Map()};
}
// Shows the layers for this image. False when the page cannot (the caller then keeps another path).
export function showPostLayers2d(canvas,post,{colour=[1,1,1],dpr=1}={}){
 let set=sets.get(canvas);
 if(!set){if(!postLayersSupported2d(canvas))return false;set=build(canvas);sets.set(canvas,set)}
 if(!canvas.parentElement)return false;
 const all=[set.colour,set.vignette,set.grain,set.hud];
 if(set.colour.parentElement!==canvas.parentElement||canvas.nextSibling!==set.colour)canvas.after(...all);
 const s=postLayerStyles2d(post,{colour,dpr});
 if(set.filter!==s.filter){set.filter=s.filter;canvas.style.filter=s.filter}
 const layer=(e,key,apply)=>{if(set.state.get(e)===key)return;set.state.set(e,key);e.style.display=key?'block':'none';if(key)apply(e)};
 layer(set.colour,s.colour,e=>{e.style.background=s.colour});
 layer(set.vignette,s.vignette,e=>{e.style.background=s.vignette});
 layer(set.grain,s.grain?s.grain.opacity+'|'+s.grain.size:'',e=>{e.style.backgroundImage=grainTile();e.style.backgroundSize=s.grain.size+'px '+s.grain.size+'px';e.style.opacity=String(s.grain.opacity)});
 if(s.grain)set.grain.style.backgroundPosition=-round(Math.floor(Math.random()*128)/dpr,100)+'px '+(-round(Math.floor(Math.random()*128)/dpr,100))+'px';
 if(set.hud.width!==canvas.width||set.hud.height!==canvas.height){set.hud.width=canvas.width;set.hud.height=canvas.height}
 if(set.state.get(set.hud)!=='on'){set.state.set(set.hud,'on');set.hud.style.display='block'}
 // Over the box of the canvas: read again when its size changes, and now and then (a panel may have moved it).
 const size=canvas.width+'x'+canvas.height;
 if(size!==set.size||++set.since>=30){
  set.size=size;set.since=0;const box=[canvas.offsetLeft,canvas.offsetTop,canvas.offsetWidth,canvas.offsetHeight].join(',');
  if(box!==set.box){set.box=box;const [left,top,width,height]=box.split(',');for(const e of all){e.style.left=left+'px';e.style.top=top+'px';e.style.width=width+'px';e.style.height=height+'px'}}
 }
 set.shown=true;set.fresh=true;return true;
}
// Once per image, after the atmosphere: the context on which the interface of the game is drawn
// when the layers show this image (same transform as the game canvas), or null — and then
// whatever was shown is put away.
export function postLayersContext2d(canvas,ctx){
 const set=sets.get(canvas);if(!set)return null;
 if(!set.fresh){hidePostLayers2d(canvas);return null}
 set.fresh=false;const g=set.ctx;
 g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,set.hud.width,set.hud.height);
 if(typeof ctx?.getTransform==='function')g.setTransform(ctx.getTransform());
 return g;
}
export function hidePostLayers2d(canvas){
 const set=sets.get(canvas);if(!set||!set.shown)return false;
 set.shown=false;set.fresh=false;set.filter='';set.size='';canvas.style.filter='';set.state=new Map();
 for(const e of [set.colour,set.vignette,set.grain,set.hud])e.style.display='none';
 return true;
}
export const postLayersShown2d=canvas=>!!sets.get(canvas)?.shown;

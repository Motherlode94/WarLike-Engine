// Atmosphere of a 2D scene: the same Sky, Weather and Volume components as in 3D, drawn with
// what a 2D canvas can do. A scene that has none of them is drawn exactly as before: every
// function here returns at once when there is no frame.
//   Sky     : gradient behind the scene (top of the screen = zenith, bottom = horizon), sun and
//             moon crossing the screen with the hour, stars, and the scene veiled by the time of
//             day (blue and dark at night, warm at dawn and dusk).
//   Weather : clouds dim the scene and grey the sky, fog veils the picture, lightning flashes
//             (rain and snow are the shared overlay, runtime/ui/weather-overlay.js).
//   Volume  : Bloom, Color Adjustments, White Balance, Vignette, Chromatic Aberration, Film
//             Grain and Fog. A 2D picture has no depth: fog reads Unity's curve at one distance
//             (FOG_PLANE_2D), and its height falloff thins it upwards in the world (side view).
//             A local volume counts when the centre of the view is inside its rectangle.
// Order in the frame (renderer.js): scene → daylight veils → sky behind → 2D lights and
// particles → fog, flash and post-processing → camera bars → interface of the game.
import {sunAt} from './lighting.js';
import {atmosphereFrame,skyOwner} from './atmosphere.js';
import {resolveVolumes} from './volume.js';
import {whiteBalanceGains} from './post-process-3d.js';
import {createPost2dGl} from './post-2d-gl.js';
import {postLayersSupported2d,showPostLayers2d,glowLayerSupported2d} from './post-2d-layers.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const css=(c,a=1)=>'rgba('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+','+Math.round(clamp(a,0,1)*1000)/1000+')';
const round=(v,p=1000)=>Math.round(v*p)/p;
// Distance (metres) at which the 2D scene is fogged: the same Fog settings veil a 2D picture
// as much as they veil a 3D object standing 15 m away.
export const FOG_PLANE_2D=15;
export const fogVeil2d=fog=>!fog||!(fog.blend>0)?0:Math.min(.94,fog.blend*(fog.mode===1?clamp((FOG_PLANE_2D-fog.start)/Math.max(fog.end-fog.start,.001),0,1):fog.mode===2?1-Math.exp(-FOG_PLANE_2D*fog.density):1-Math.exp(-((FOG_PLANE_2D*fog.density)**2))));
// Veils laid on the scene by the time of day and the clouds. Empty in full daylight.
export function daylightVeils2d(hour,{sky=false,cloud=0}={}){
 const veils=[];let dark=0;
 if(sky){
  const altitude=Math.sin(((hour-6)/24)*Math.PI*2),night=1-smooth(-.25,.3,altitude),twilight=Math.max(0,1-Math.abs(altitude)*4)*(1-cloud);
  dark=night;if(night>.002)veils.push({color:[.02,.045,.14],alpha:round(night*.66)});
  if(twilight>.002)veils.push({color:[1,.42,.16],alpha:round(twilight*.16)});
 }
 // Clouds grey the scene by day; at night they only make it darker.
 if(cloud>.002){const light=1-dark*.85;veils.push({color:[round(.4*light),round(.44*light),round(.5*light)],alpha:round(cloud*.36)})}
 return veils;
}
// What to draw this frame, or null when there is nothing to draw.
//   view : {x, y} world point at the middle of the view (scene units), zoom, originY (screen y of world y = 0)
export function atmosphere2dFrame(entities,view,hour,{playing=false}={}){
 let any=false;for(const o of entities)if(o&&(o.sky||o.weather||o.volume)){any=true;break}
 if(!any)return null;
 const h=((Number(hour)||0)%24+24)%24,air=atmosphereFrame(entities,sunAt(h,[]),h,{playing}),zoom=Math.max(.01,Number(view?.zoom)||1);
 const volumes=resolveVolumes(entities,[(Number(view?.x)||0)/64,0,(Number(view?.y)||0)/64],{post:{enabled:false},weatherFog:air.fog});
 const post=volumes.post&&volumes.post.enabled===true?volumes.post:null,veil=fogVeil2d(volumes.fog),cloud=air.weather?.cloud||0,flash=air.weather?.flash||0;
 const veils=daylightVeils2d(h,{sky:!!air.sky,cloud});
 if(!air.sky&&!veils.length&&!post&&!(veil>0)&&!(flash>0))return null;
 return {hour:h,playing:!!playing,sky:air.sky,sunSize:air.sky?clamp(skyOwner(entities)?.sky?.sunSize??1,.2,6):1,veils,flash,post,
  fog:veil>0?{color:[...volumes.fog.color],alpha:veil,falloff:volumes.fog.falloff,base:volumes.fog.base}:null,zoom,originY:Number(view?.originY)||0};
}
// Fog from the top to the bottom of the screen: [[offset 0–1, alpha]…]. With a height falloff
// the fog is whole under its base height and thins above it (up is −y, 64 units a metre).
export function fogBands2d(fog,height,{zoom=1,originY=0,steps=12}={}){
 if(!fog)return [];
 if(!(fog.falloff>0))return [[0,fog.alpha],[1,fog.alpha]];
 const bands=[];
 for(let i=0;i<=steps;i++){const t=i/steps,metres=-((t*height-originY)/zoom)/64;bands.push([t,round(fog.alpha*Math.exp(-fog.falloff*Math.max(0,metres-fog.base)))])}
 return bands;
}
const hash=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
// Where the sky puts things on a screen of w × h: the sun rises on the left at 6 h, is at its
// highest at noon and sets on the right at 18 h; the moon does the same twelve hours later.
export function skyPlan2d(frame,w,h){
 const sky=frame?.sky;if(!sky)return null;
 const theta=((frame.hour-6)/24)*Math.PI*2,cos=Math.cos(theta),sin=Math.sin(theta),radius=Math.max(5,Math.min(w,h)*.035*frame.sunSize);
 return {zenith:sky.zenith,horizon:sky.horizon,
  sun:sky.sunOn>0?{x:w*(.5-.42*cos),y:h*(.9-.72*sin),radius,alpha:Math.min(1,sky.sunOn),glow:sky.glow,color:[Math.min(1,sky.sunColor[0]*1.08),Math.min(1,sky.sunColor[1]*1.04),sky.sunColor[2]]}:null,
  moon:sky.moonOn>0?{x:w*(.5+.42*cos),y:h*(.9+.72*sin),radius:Math.max(4,Math.min(w,h)*.028),alpha:Math.min(1,sky.moonOn),glow:.3,color:[.92,.94,1]}:null,
  stars:sky.stars};
}
const layers={};
const layer=(name,width,height)=>{const c=layers[name]||(layers[name]=document.createElement('canvas'));if(c.width!==width||c.height!==height){c.width=width;c.height=height}return c};
let skyKey='';
// Behind the scene: the sky is painted under what is already drawn, so the scene hides it
// and the veils of the time of day, laid before, do not darken it twice.
// The backdrop (gradient and stars) is kept and repainted only when its colours change; the
// sun and the moon, which move at every image of a running clock, are drawn directly.
export function drawSky2d(ctx,canvas,w,h,frame){
 const plan=skyPlan2d(frame,w,h);if(!plan)return false;
 const key=[canvas.width,canvas.height,w,h,...plan.zenith.map(v=>round(v,255)),...plan.horizon.map(v=>round(v,255)),round(plan.stars,100)].join(','),buffer=layer('sky',canvas.width,canvas.height);
 if(key!==skyKey){
  skyKey=key;const g=buffer.getContext('2d');g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  const gradient=g.createLinearGradient(0,0,0,h);gradient.addColorStop(0,css(plan.zenith));gradient.addColorStop(1,css(plan.horizon));g.globalAlpha=1;g.fillStyle=gradient;g.fillRect(0,0,w,h);
  if(plan.stars>0){g.fillStyle='#ffffff';for(let i=0;i<150;i++){const x=hash(i)*w,y=hash(i+500)*h*.82,size=1+hash(i+300);g.globalAlpha=Math.min(1,plan.stars*(.3+.7*hash(i+900))*(1-y/h));g.fillRect(x,y,size,size)}g.globalAlpha=1}
 }
 ctx.save();ctx.globalCompositeOperation='destination-over';
 // Painted under: the disc first, then its halo beneath it, then the backdrop beneath everything.
 for(const body of [plan.sun,plan.moon]){
  if(!body)continue;
  ctx.globalAlpha=body.alpha;ctx.fillStyle=css(body.color);ctx.beginPath();ctx.arc(body.x,body.y,body.radius,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  if(body.glow>0){const reach=body.radius*7,halo=ctx.createRadialGradient(body.x,body.y,body.radius*.5,body.x,body.y,reach);halo.addColorStop(0,css(body.color,.5*body.glow*body.alpha));halo.addColorStop(.35,css(body.color,.16*body.glow*body.alpha));halo.addColorStop(1,css(body.color,0));ctx.fillStyle=halo;ctx.fillRect(body.x-reach,body.y-reach,reach*2,reach*2)}
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(buffer,0,0);ctx.restore();
 return true;
}
// On the scene only (not on the empty background, not on the sky): night, dusk and clouds.
export function drawDaylight2d(ctx,w,h,frame){
 if(!frame?.veils.length)return false;
 ctx.save();ctx.globalCompositeOperation='source-atop';
 for(const veil of frame.veils){ctx.fillStyle=css(veil.color,veil.alpha);ctx.fillRect(0,0,w,h)}
 ctx.restore();return true;
}
// Colour of the page behind the canvas (the editor and the player do not have the same).
let backdrop={color:'#121a24',at:-1e9,canvas:null};
function backdropColor(canvas){
 const now=typeof performance==='object'?performance.now():0;
 if(backdrop.canvas===canvas&&now-backdrop.at<1000)return backdrop.color;
 let color='#121a24';
 try{for(let node=canvas;node&&node.nodeType===1;node=node.parentElement){const value=getComputedStyle(node).backgroundColor,parts=/^rgba?\(([^)]+)\)$/.exec(value||'')?.[1].split(/[,\s/]+/).filter(Boolean).map(Number);if(parts&&parts.length>=3&&(parts.length<4||parts[3]>=.99)){color='rgb('+parts.slice(0,3).join(',')+')';break}}}catch{}
 backdrop={color,at:now,canvas};return color;
}
export const canvasFilters2d=ctx=>typeof ctx.filter==='string';
// The post-processing of the volumes has three paths that give the same picture:
//   'canvas' : the canvas operations below (filters and blends). The reference: exact, and the result
//              stays in the canvas (captures, pixel-perfect upscaling);
//   'gpu'    : one WebGL pass copied back into the canvas (post-2d-gl.js);
//   'layers' : the page does it (post-2d-layers.js) — grade by a CSS filter on the canvas, colour, vignette
//              and grain by blended layers over it, the interface of the game on its own canvas above; bloom
//              is a quarter-size WebGL glow, added to the canvas (or shown as one more layer: usePost2dGlow).
// Which one is faster depends on the browser, and only measuring tells (docs/browser-diagnostic.md). In a
// real game on one machine: Edge holds 60 images per second on every path; Firefox 14 on the canvas path and
// 30 on the layers — and it stays at 12 for the whole session if the canvas path is used while the canvas of
// the game is young (atmosphere-hold.js). So a built game starts on the layers whenever it can, and keeps them
// if they hold the pace; the comparison below is for the other cases.
// Timing the script does not see everything a browser pays for an image, so the choice is made on the real
// pace: in a running game, once the first images have settled, a number of images are shown on the canvas
// path, the same number on its challenger, and the median time between two images is compared. The canvas
// path stays unless the challenger is clearly faster. The challenger is 'layers' wherever the renderer
// allows it and the picture has no chromatic aberration, 'gpu' otherwise. The editor uses the canvas path.
// usePost2dPath('canvas' | 'gpu' | 'layers' | 'auto') forces a path.
let gpuPost,forced='auto',settled=0,lastAt=0,lastChoice='',used='';
const SETTLE=30,WARM=8,TIMED=24,trials={},youngGaps=[];
const post2d=()=>gpuPost===undefined?(gpuPost=createPost2dGl()):gpuPost;
export const usePost2dPath=mode=>{forced=['canvas','gpu','layers'].includes(mode)?mode:'auto'};
export const usePost2dGpu=mode=>usePost2dPath(mode===true?'gpu':mode===false?'canvas':'auto');
export const resetPost2dTrial=()=>{for(const key of Object.keys(trials))delete trials[key];settled=0;lastAt=0;lastChoice='';youngGaps.length=0};
// On the layers path, where the glow of Bloom goes: 'canvas' (added to the game canvas, the default) or 'layer'
// (shown by the page over it, the grade becoming a layer too — see post-2d-layers.js).
let glowMode='canvas';
export const usePost2dGlow=mode=>{glowMode=mode==='layer'?'layer':'canvas'};
// The path of the last post-processed image ('' before any).
export const post2dPathUsed=()=>used;
// A built game that started on the layers keeps them without comparing when they held the pace of a screen
// (20 ms between two images, most of the time) while its canvas was young.
export const keepsYoungLayers=gaps=>gaps.length>=12&&median(gaps)<=20;
const median=list=>{const sorted=[...list].sort((a,b)=>a-b);return sorted.length?sorted[Math.floor(sorted.length/2)]:0};
// The challenger must be clearly faster (15 %) to replace the canvas path, which is the reference.
export const pickPost2dPath=(challenger,challengerMs,canvasMs)=>challengerMs<canvasMs*.85?challenger:'canvas';
// The forced path, or the outcome of the last comparison ('' before a game and while it is compared).
export const post2dPath=()=>forced==='auto'?lastChoice:forced==='gpu'&&!post2d()?.alive?'canvas':forced;
export const post2dGpuActive=()=>!!post2d()?.alive&&(forced==='gpu'||forced==='auto'&&lastChoice==='gpu');
// During a comparison: warm-up images then timed ones on the canvas path, then as many on the challenger.
export const trialPath2d=(frames,challenger='gpu')=>frames<WARM+TIMED?'canvas':challenger;
// interval: milliseconds since the previous image — the pace really reached, whatever the browser hides.
// Returns the choice once it is made, '' before.
export function recordPost2dTrial(challenger,interval){
 const t=trials[challenger]||(trials[challenger]={frames:0,canvas:[],other:[],choice:''});
 if(t.choice)return t.choice;
 const list=t.frames<WARM+TIMED?t.canvas:t.other;
 if(t.frames%(WARM+TIMED)>=WARM&&interval>0&&interval<250)list.push(interval);
 t.frames+=1;
 if(t.frames>=(WARM+TIMED)*2){
  // A pause or a stutter left too few images on one side: the comparison starts again.
  if(t.canvas.length<TIMED/2||t.other.length<TIMED/2){delete trials[challenger];return ''}
  t.choice=lastChoice=pickPost2dPath(challenger,median(t.other),median(t.canvas));
 }
 return t.choice;
}
let grainTile=null;
// Over the scene and the sky, under the interface of the game: fog, lightning, then the
// post-processing of the volumes in the order of the 3D stack.
// layers: the renderer allows the interface of the game to be drawn on a canvas of its own (see 'layers' above).
// game: a game is running or shown (the editor at rest is not one) ; young: the canvas of a built game is young.
export function drawAtmosphere2d(ctx,canvas,w,h,frame,{layers=false,game=frame?.playing===true,young=false}={}){
 if(!frame||!(frame.fog||frame.flash>0||frame.post))return false;
 const post=frame.post,W=canvas.width,H=canvas.height,dpr=W/Math.max(1,w);
 ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
 // Post-processing grades the whole picture: the empty background becomes part of it.
 if(post&&!frame.sky){ctx.globalCompositeOperation='destination-over';ctx.fillStyle=backdropColor(canvas);ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over'}
 if(frame.fog){
  const bands=fogBands2d(frame.fog,h,frame);
  if(bands.length===2)ctx.fillStyle=css(frame.fog.color,frame.fog.alpha);
  else{const gradient=ctx.createLinearGradient(0,0,0,h);for(const [offset,alpha] of bands)gradient.addColorStop(offset,css(frame.fog.color,alpha));ctx.fillStyle=gradient}
  ctx.fillRect(0,0,w,h);
 }
 if(frame.flash>0){ctx.globalCompositeOperation='lighter';ctx.fillStyle=css([1,1,1],frame.flash*.6);ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over'}
 if(post){
  const filters=canvasFilters2d(ctx),copy=()=>{const buffer=layer('copy',W,H),g=buffer.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(canvas,0,0);return buffer};
  ctx.setTransform(1,0,0,1,0,0);
  // Color Filter and White Balance: one multiplied colour (gains brought back under 1).
  const gains=post.temperature||post.tint?whiteBalanceGains(post.temperature,post.tint):[1,1,1],peak=Math.max(1,...gains),colour=post.colorFilter.map((v,i)=>Math.min(1,v)*gains[i]/peak);
  // Which path for everything below (see above): forced, already chosen, or being compared on the real pace.
  const gpu=post2d(),able=!!gpu?.alive,glowing=!!(post.bloom&&post.bloomIntensity>0);
  const layered=layers&&!(post.chromaticAberration>0)&&(!glowing||able)&&postLayersSupported2d(canvas);
  let path='canvas';
  if(forced==='layers')path=layered?'layers':'canvas';
  else if(forced==='gpu')path=able?'gpu':'canvas';
  else if(forced==='auto'&&game){
   const challenger=layered?'layers':able?'gpu':'';
   if(challenger){
    const now=performance.now(),interval=lastAt?now-lastAt:0,known=trials[challenger]?.choice;lastAt=now;
    if(known)path=lastChoice=known;
    // A young canvas never sees the canvas path; the pace reached on the layers is noted meanwhile.
    else if(young&&layered){path='layers';if(interval>0&&interval<250){youngGaps.push(interval);if(youngGaps.length>24)youngGaps.shift()}}
    else if(layered&&keepsYoungLayers(youngGaps)){trials.layers={frames:0,canvas:[],other:[],choice:'layers'};path=lastChoice='layers';youngGaps.length=0}
    else if(settled<SETTLE)settled++;
    else{path=trialPath2d(trials[challenger]?.frames||0,challenger);path=recordPost2dTrial(challenger,interval)||path}
   }
  }
  if(path==='layers'){
   // Bloom: the bright parts of a quarter-size copy, blurred on the graphics card, then added to the canvas itself
   // or, when asked and possible, shown by the page as a layer over it.
   let soft=null;const laid=glowing&&glowMode==='layer'&&glowLayerSupported2d();
   if(glowing){
    const gw=Math.max(8,Math.ceil(W/4)),gh=Math.max(8,Math.ceil(H/4)),small=layer('glowIn',gw,gh),g=small.getContext('2d');
    g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.imageSmoothingEnabled=true;g.clearRect(0,0,gw,gh);g.drawImage(canvas,0,0,gw,gh);
    soft=gpu.glow(small,post,{dpr});
   }
   if(showPostLayers2d(canvas,post,{colour,dpr,glow:laid?soft:null,glowOpacity:Math.min(1,post.bloomIntensity*.5)})){
    if(soft&&!laid){ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,post.bloomIntensity*.5);ctx.imageSmoothingEnabled=true;ctx.drawImage(soft,0,0,W,H);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'}
    used='layers';ctx.restore();return true;
   }
  }
  if(path==='gpu'){const processed=gpu.apply(canvas,post,{colour,dpr});
   if(processed){ctx.globalCompositeOperation='copy';ctx.drawImage(processed,0,0);used='gpu';ctx.restore();return true}}
  used='canvas';
  // Chromatic Aberration: red and blue slide apart from the centre (as in 3D, 3 % at most).
  if(post.chromaticAberration>0){
   const source=copy(),channel=layer('channel',W,H),g=channel.getContext('2d'),shift=post.chromaticAberration*.03;
   ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='lighter';
   [['#ff0000',1+2*shift],['#00ff00',1+shift],['#0000ff',1]].forEach(([tone,scale])=>{g.globalCompositeOperation='copy';g.drawImage(source,0,0);g.globalCompositeOperation='multiply';g.fillStyle=tone;g.fillRect(0,0,W,H);ctx.drawImage(channel,(1-scale)*W/2,(1-scale)*H/2,W*scale,H*scale)});
   ctx.globalCompositeOperation='source-over';
  }
  // Bloom: what is brighter than the threshold, blurred and added back. Worked out on a quarter-size
  // copy (a glow has no fine detail): sixteen times fewer pixels go through the filters.
  if(post.bloom&&post.bloomIntensity>0&&filters){
   const t=clamp(post.bloomThreshold,0,.97),gw=Math.max(8,Math.ceil(W/4)),gh=Math.max(8,Math.ceil(H/4)),bright=layer('glow',gw,gh),g=bright.getContext('2d'),soft=layer('glowBlur',gw,gh),b=soft.getContext('2d');
   g.globalCompositeOperation='copy';g.filter='brightness('+round(1/(1+t))+') contrast('+round((1+t)/(1-t))+')';g.drawImage(canvas,0,0,gw,gh);g.filter='none';
   if(post.bloomTint.some(v=>v<.999)){g.globalCompositeOperation='multiply';g.fillStyle=css(post.bloomTint);g.fillRect(0,0,gw,gh)}
   b.globalCompositeOperation='copy';b.filter='blur('+round((3+18*post.bloomScatter)*dpr/4,10)+'px)';b.drawImage(bright,0,0);b.filter='none';
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,post.bloomIntensity*.5);ctx.imageSmoothingEnabled=true;ctx.drawImage(soft,0,0,W,H);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  // Color Adjustments: Post Exposure, Contrast, Saturation, Hue Shift.
  // Canvas filters are the costly path (in Firefox the picture is read back from the graphics card for each
  // of them): they are used only when contrast, saturation or hue ask for them. Exposure alone is a blend.
  const exposure=2**post.postExposure,exposed=Math.abs(exposure-1)>.001,grade=[];
  if(Math.abs(post.contrast-1)>.001)grade.push('contrast('+round(post.contrast)+')');
  if(Math.abs(post.saturation-1)>.001)grade.push('saturate('+round(post.saturation)+')');
  if(Math.abs(post.hueShift)>.05)grade.push('hue-rotate('+round(post.hueShift,10)+'deg)');
  if(grade.length&&filters){const source=copy();ctx.globalCompositeOperation='copy';ctx.filter=(exposed?'brightness('+round(exposure)+') ':'')+grade.join(' ');ctx.drawImage(source,0,0);ctx.filter='none';ctx.globalCompositeOperation='source-over'}
  else if(exposed||grade.length){
   // Exposure by blending; and in a browser without canvas filters, desaturation too (nothing else).
   if(!exposed){}else if(exposure<1){ctx.globalCompositeOperation='multiply';ctx.fillStyle=css([exposure,exposure,exposure]);ctx.fillRect(0,0,W,H)}
   else if(exposure>1){const v=1-1/exposure;ctx.globalCompositeOperation='color-dodge';ctx.fillStyle=css([v,v,v]);ctx.fillRect(0,0,W,H)}
   if(!filters&&post.saturation<1){ctx.globalCompositeOperation='saturation';ctx.globalAlpha=1-post.saturation;ctx.fillStyle='#808080';ctx.fillRect(0,0,W,H);ctx.globalAlpha=1}
   ctx.globalCompositeOperation='source-over';
  }
  if(colour.some(v=>v<.999)){ctx.globalCompositeOperation='multiply';ctx.fillStyle=css(colour);ctx.fillRect(0,0,W,H);ctx.globalCompositeOperation='source-over'}
  // Vignette: the 3D formula (untouched centre, colour reached at 80 % of the way to a corner).
  if(post.vignette>0){
   const outer=.8*Math.SQRT2,inner=Math.max(0,.8-Math.max(post.vignetteSmoothness,.01)*.8)*Math.SQRT2,edge=post.vignetteColor.map(v=>1+(v-1)*post.vignette);
   ctx.save();ctx.translate(W/2,H/2);ctx.scale(W/2,H/2);const gradient=ctx.createRadialGradient(0,0,inner,0,0,outer);
   for(let i=0;i<=6;i++){const t=i/6,s=t*t*(3-2*t);gradient.addColorStop(t,css(edge.map(v=>1+(v-1)*s)))}
   ctx.globalCompositeOperation='multiply';ctx.fillStyle=gradient;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  if(post.grain>0){
   if(!grainTile){grainTile=document.createElement('canvas');grainTile.width=grainTile.height=128;const g=grainTile.getContext('2d'),image=g.createImageData(128,128);for(let i=0;i<image.data.length;i+=4){image.data[i]=image.data[i+1]=image.data[i+2]=Math.random()*255;image.data[i+3]=255}g.putImageData(image,0,0)}
   ctx.globalCompositeOperation='overlay';ctx.globalAlpha=Math.min(1,post.grain*.4);ctx.translate(-Math.floor(Math.random()*128),-Math.floor(Math.random()*128));ctx.fillStyle=ctx.createPattern(grainTile,'repeat');ctx.fillRect(0,0,W+128,H+128);
  }
 }
 ctx.restore();return true;
}

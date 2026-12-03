// Volume (after Unity URP's Volume framework): the look of a scene is scene data.
//   Global : affects the camera wherever it is.
//   Local  : affects the camera inside the object's box, fading in over Blend Distance.
//   Weight and Priority decide how volumes mix; each effect is taken into account only
//   when its box is ticked (Unity ticks property by property; here, effect by effect).
// Effects: Bloom, Color Adjustments, White Balance, Vignette, Chromatic Aberration,
// Film Grain, and Fog (distance fog of the 3D renderer, as HDRP puts it in volumes).
// Pure maths: the 3D view asks once per frame what the camera should get.
import {inheritedInactiveIds} from './active-hierarchy.js';
import {postSettings} from './post-process-3d.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,n(value,fallback)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const lerp=(a,b,t)=>a+(b-a)*t;
const rgb=(value,fallback)=>{const m=/^#([0-9a-f]{6})$/i.exec(String(value||''));if(!m)return [...fallback];const v=parseInt(m[1],16);return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255]};
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];

// Fog. Without a volume the 3D renderer keeps its own light haze (display preference:
// density only, starts 22 m away, never fully opaque). A volume with Fog ticked lays
// Unity's fog over it: Linear (Start, End), Exponential or Exponential Squared (Density),
// plus height falloff, the share of the sky that takes the fog colour and the sun's glow.
export const fogModes=Object.freeze(['linear','exponential','exponentialSquared']);
const noFog=()=>({blend:0,mode:3,color:[.5,.5,.5],density:.01,start:0,end:300,base:0,falloff:0,sky:0,sun:0});
export const defaultVolume=()=>({enabled:true,mode:'global',blendDistance:0,weight:1,priority:0,
 bloom:false,bloomThreshold:.9,bloomIntensity:1,bloomScatter:.7,bloomTint:'#ffffff',
 colorAdjustments:false,postExposure:0,contrast:0,colorFilter:'#ffffff',hueShift:0,saturation:0,
 whiteBalance:false,temperature:0,tint:0,
 vignette:false,vignetteColor:'#000000',vignetteIntensity:.3,vignetteSmoothness:.2,
 chromaticAberration:false,chromaticIntensity:.3,
 filmGrain:false,grainIntensity:.3,grainResponse:.8,
 fog:false,fogMode:'exponentialSquared',fogColor:'#808080',fogDensity:.01,fogStart:0,fogEnd:300,fogBaseHeight:0,fogHeightFalloff:0,fogSky:1,fogSunScatter:0});
export const volumeLabels=Object.freeze({volume:{enabled:'Actif',mode:'Mode',blendDistance:'Blend Distance (m, mode Local)',weight:'Weight (0–1)',priority:'Priority (le plus élevé l’emporte)',
 bloom:'Bloom · activer',bloomThreshold:'Bloom · Threshold',bloomIntensity:'Bloom · Intensity',bloomScatter:'Bloom · Scatter (0–1)',bloomTint:'Bloom · Tint',
 colorAdjustments:'Color Adjustments · activer',postExposure:'Color Adjustments · Post Exposure (EV)',contrast:'Color Adjustments · Contrast (−100 à 100)',colorFilter:'Color Adjustments · Color Filter',hueShift:'Color Adjustments · Hue Shift (−180 à 180)',saturation:'Color Adjustments · Saturation (−100 à 100)',
 whiteBalance:'White Balance · activer',temperature:'White Balance · Temperature (−100 froid à 100 chaud)',tint:'White Balance · Tint (−100 vert à 100 magenta)',
 vignette:'Vignette · activer',vignetteColor:'Vignette · Color',vignetteIntensity:'Vignette · Intensity (0–1)',vignetteSmoothness:'Vignette · Smoothness (0–1)',
 chromaticAberration:'Chromatic Aberration · activer',chromaticIntensity:'Chromatic Aberration · Intensity (0–1)',
 filmGrain:'Film Grain · activer',grainIntensity:'Film Grain · Intensity (0–1)',grainResponse:'Film Grain · Response (0–1)',
 fog:'Fog · activer',fogMode:'Fog · Mode',fogColor:'Fog · Color',fogDensity:'Fog · Density (modes Exponential, 0 à 1)',fogStart:'Fog · Start (m, mode Linear)',fogEnd:'Fog · End (m, mode Linear)',fogBaseHeight:'Fog · hauteur de base (m)',fogHeightFalloff:'Fog · atténuation en hauteur (par mètre, 0 = uniforme)',fogSky:'Fog · part du ciel prise par le brouillard (0 = ciel intact, 1 = tout)',fogSunScatter:'Fog · lueur du soleil (0–1)'}});
export const volumeOptions=Object.freeze({volume:{mode:[['global','Global · toute la scène'],['local','Local · dans la boîte de l’objet']],fogMode:[['linear','Linear · de Start à End'],['exponential','Exponential · selon Density'],['exponentialSquared','Exponential Squared · selon Density']]}});
export const volumeEffects=Object.freeze(['bloom','colorAdjustments','whiteBalance','vignette','chromaticAberration','filmGrain','fog']);

// How much a volume counts for a camera at `eye` (metres): 0 to 1, Weight included.
export function volumeInfluence(o,eye){
 const c=o?.volume;if(!on(c)||o.enabled===false)return 0;
 const weight=clamp(c.weight??1,0,1,1);if(!(weight>0))return 0;
 if(c.mode!=='local')return weight;
 if(!eye||![eye[0],eye[1],eye[2]].every(Number.isFinite))return 0;
 const x0=n(o.x)/64,x1=x0+Math.max(0,n(o.w,64))/64,z0=n(o.y)/64,z1=z0+Math.max(0,n(o.depth3d??o.h,64))/64,y0=n(o.elevation3d),y1=y0+Math.max(0,n(o.h,64))/64;
 const outside=(v,a,b)=>Math.max(a-v,0,v-b),distance=Math.hypot(outside(eye[0],x0,x1),outside(eye[1],y0,y1),outside(eye[2],z0,z1)),blend=Math.max(0,n(c.blendDistance));
 return weight*(distance<=0?1:blend>0?Math.max(0,1-distance/blend):0);
}
// Volumes that count for this camera, lowest priority first (the last one applied wins).
export function activeVolumes(entities,eye){
 let any=false;for(const o of entities)if(o.volume){any=true;break}
 if(!any)return [];
 const off=inheritedInactiveIds(entities),list=[];
 entities.forEach((o,index)=>{if(off.has(o.id))return;const influence=volumeInfluence(o,eye);if(influence>0)list.push({entity:o,influence,priority:n(o.volume.priority),index})});
 return list.sort((a,b)=>a.priority-b.priority||a.index-b.index);
}
const neutralPost=()=>({...postSettings({}),enabled:true,fxaa:false,bloom:false,bloomIntensity:0,postExposure:0,contrast:1,saturation:1,vignette:0});
const untouched=s=>!(s.bloom&&s.bloomIntensity>0)&&s.postExposure===0&&s.contrast===1&&s.saturation===1&&s.hueShift===0&&s.colorFilter.every(v=>v===1)&&s.temperature===0&&s.tint===0&&s.vignette===0&&s.chromaticAberration===0&&s.grain===0;
// What the camera gets this frame: post-processing settings and fog.
//   post       : settings of the graphics level chosen by the player (the starting point)
//   weatherFog : fog asked by the Weather component, if any ({amount 0–1, color}); volumes come over it
// Without any volume in reach, `post` is returned as given and `fog.blend` is 0: nothing changes.
export function resolveVolumes(entities,eye,{post={},weatherFog=null,sceneFog=null}={}){
 // Lighting window fog first (the scene's own), then Weather, then Volumes over them.
 let fog=sceneFog&&sceneFog.blend>0?{...noFog(),...sceneFog,color:[...sceneFog.color]}:noFog();const volumes=activeVolumes(entities,eye);
 if(weatherFog&&weatherFog.amount>0){const a=clamp(weatherFog.amount,0,1);fog={...fog,blend:Math.max(fog.blend||0,Math.min(1,a*2.5)),mode:3,color:[...weatherFog.color],density:.006+a*.07,sky:1}}
 if(!volumes.length)return {post,fog,count:0};
 const base=postSettings(post);
 // A graphics level without post-processing starts from an untouched image; volumes add to it.
 let s=base.enabled?base:neutralPost();
 if(!s.bloom)s={...s,bloomIntensity:0};
 for(const {entity,influence:t} of volumes){
  const c=entity.volume;
  if(c.bloom===true){
   const fresh=!(s.bloomIntensity>0),intensity=clamp(c.bloomIntensity,0,4,1),tint=rgb(c.bloomTint,[1,1,1]),threshold=clamp(c.bloomThreshold,0,1,.9),scatter=clamp(c.bloomScatter,0,1,.7);
   // Bloom that was off has no shape yet: it takes this volume's and only its strength fades in.
   s={...s,bloomThreshold:fresh?threshold:lerp(s.bloomThreshold,threshold,t),bloomScatter:fresh?scatter:lerp(s.bloomScatter,scatter,t),bloomTint:fresh?tint:mix3(s.bloomTint,tint,t),bloomIntensity:lerp(s.bloomIntensity,intensity,t)};
  }
  if(c.colorAdjustments===true)s={...s,postExposure:lerp(s.postExposure,clamp(c.postExposure,-5,5,0),t),contrast:lerp(s.contrast,1+clamp(c.contrast,-100,100,0)/100,t),saturation:lerp(s.saturation,1+clamp(c.saturation,-100,100,0)/100,t),hueShift:lerp(s.hueShift,clamp(c.hueShift,-180,180,0),t),colorFilter:mix3(s.colorFilter,rgb(c.colorFilter,[1,1,1]),t)};
  if(c.whiteBalance===true)s={...s,temperature:lerp(s.temperature,clamp(c.temperature,-100,100,0),t),tint:lerp(s.tint,clamp(c.tint,-100,100,0),t)};
  if(c.vignette===true)s={...s,vignette:lerp(s.vignette,clamp(c.vignetteIntensity,0,1,.3),t),vignetteSmoothness:lerp(s.vignetteSmoothness,clamp(c.vignetteSmoothness,.01,1,.2),t),vignetteColor:mix3(s.vignetteColor,rgb(c.vignetteColor,[0,0,0]),t)};
  if(c.chromaticAberration===true)s={...s,chromaticAberration:lerp(s.chromaticAberration,clamp(c.chromaticIntensity,0,1,.3),t)};
  if(c.filmGrain===true)s={...s,grain:lerp(s.grain,clamp(c.grainIntensity,0,1,.3),t),grainResponse:lerp(s.grainResponse,clamp(c.grainResponse,0,1,.8),t)};
  if(c.fog===true){
   const mode=1+Math.max(0,fogModes.indexOf(c.fogMode)===-1?2:fogModes.indexOf(c.fogMode)),start=clamp(c.fogStart,0,5000,0);
   const mine={mode,color:rgb(c.fogColor,[.5,.5,.5]),density:clamp(c.fogDensity,0,1,.01),start,end:Math.max(start+.01,clamp(c.fogEnd,0,10000,300)),base:clamp(c.fogBaseHeight,-1000,1000,0),falloff:clamp(c.fogHeightFalloff,0,5,0),sky:clamp(c.fogSky,0,1,1),sun:clamp(c.fogSunScatter,0,1,0)};
   // First fog in reach: its own shape, fading in. Further ones blend from the fog already there;
   // the mode (a choice, not a number) is the one of the volume that weighs most.
   if(!(fog.blend>0))fog={...mine,blend:t};
   else fog={blend:lerp(fog.blend,1,t),mode:t>=.5?mine.mode:fog.mode,color:mix3(fog.color,mine.color,t),density:lerp(fog.density,mine.density,t),start:lerp(fog.start,mine.start,t),end:lerp(fog.end,mine.end,t),base:lerp(fog.base,mine.base,t),falloff:lerp(fog.falloff,mine.falloff,t),sky:lerp(fog.sky,mine.sky,t),sun:lerp(fog.sun,mine.sun,t)};
  }
 }
 s={...s,bloom:s.bloomIntensity>0};
 // Nothing left to draw on a level without post-processing: the stack stays off.
 if(!base.enabled&&untouched(s))return {post,fog,count:volumes.length};
 return {post:{...s,enabled:true},fog,count:volumes.length};
}

// Weight changed by the game (Blueprint « Volume · Weight »): at once, or over a duration.
// The fade lives on the object (`_volumeFade`), so it follows a saved game and Stop clears it.
export function fadeVolume(o,weight,seconds=0){
 if(!o?.volume||typeof o.volume!=='object')return false;
 const to=clamp(weight,0,1,1),duration=clamp(seconds,0,600,0);
 if(!(duration>0)){o.volume.weight=to;delete o._volumeFade;return true}
 o._volumeFade={to,rate:Math.abs(to-clamp(o.volume.weight??1,0,1,1))/duration};return true;
}
export function updateVolumeFades(entities,dt){
 const step=clamp(dt,0,.1,0);if(!(step>0))return;
 for(const o of entities){
  const fade=o._volumeFade;if(!fade)continue;
  if(!o.volume||typeof o.volume!=='object'||!Number.isFinite(fade.to)||!(fade.rate>0)){delete o._volumeFade;continue}
  const now=clamp(o.volume.weight??1,0,1,1),next=now<fade.to?Math.min(fade.to,now+fade.rate*step):Math.max(fade.to,now-fade.rate*step);
  o.volume.weight=Math.round(next*1e5)/1e5;if(next===fade.to)delete o._volumeFade;
 }
}

import {underInactiveParent} from './active-hierarchy.js';
// WarLike rendering controls shared by the existing 2D/3D workspaces.
const KEY='warlike.render.quality.v1';
const defaults={lighting2d:true,ambient2d:.72,lightRadius2d:210,shadows2d:true,shadows3d:true,exposure3d:1.15,fog3d:.01,graphics3d:'auto',lowResolution3d:.75};
/** Render resolutions offered by the « Bas » level (share of the view's pixels on each axis). */
export const LOW_RESOLUTIONS_3D=Object.freeze([.5,.67,.75,1]);
// 3D graphics levels (like Unity Quality Settings). A per-browser display preference:
// it never touches project or save data. 'legacy' reproduces the previous renderer exactly.
export const GRAPHICS_LEVELS_3D=Object.freeze({
 // « Bas » (low): for modest computers. No dynamic 3D shadows (sun and lamps), no post-processing, the image
 // drawn at a reduced resolution (setting lowResolution3d) then scaled to the view. Textures, materials, fog,
 // lights and colours are kept, and nothing of the game changes (physics, collisions, scripts).
 low:{label:'Bas',toneMapping:1,sceneBackdrop:true,exportMetalAsPlastic:true,softShadows:false,shadowSize:1024,shadows:false,post:{enabled:false}},
 legacy:{label:'Classique (ancien rendu)',toneMapping:0,softShadows:false,shadowSize:1024,post:{enabled:false}},
 // ambientNeutral / ambientBoost: neutral, slightly stronger sky light on shaded faces (absent = historical).
 // exportMetalAsPlastic: GLB materials left fully metallic and fully rough by their exporter are drawn as non-metal.
 high:{label:'Élevé',toneMapping:1,sceneBackdrop:true,exportMetalAsPlastic:true,softShadows:true,shadowSize:2048,ambientNeutral:.5,ambientBoost:1.15,post:{enabled:true,fxaa:true,bloom:true,bloomIntensity:.45,vignette:.18}},
 ultra:{label:'Ultra',toneMapping:1,sceneBackdrop:true,exportMetalAsPlastic:true,softShadows:true,shadowSize:4096,ambientNeutral:.5,ambientBoost:1.15,post:{enabled:true,fxaa:true,bloom:true,bloomIntensity:.6,bloomScatter:.7,vignette:.24,contrast:1.06,saturation:1.08}}
});
// 'auto' (default): 'high' on a GPU, 'legacy' on a software rasteriser (SwiftShader, llvmpipe…)
// where bloom passes and 12-tap PCF would cut the frame rate and with it gameplay timing.
let softwareRenderer3d=false;
export const isSoftwareRendererName=name=>/swiftshader|llvmpipe|softpipe|software|basic render driver/i.test(String(name||''));
export function setSoftwareRenderer3d(flag){softwareRenderer3d=!!flag;return softwareRenderer3d;}
export function resolvedGraphicsLevel3d(level=renderQuality.graphics3d){return level==='auto'||!Object.hasOwn(GRAPHICS_LEVELS_3D,level)?(softwareRenderer3d?'legacy':'high'):level;}
export function graphicsProfile3d(level=renderQuality.graphics3d){return GRAPHICS_LEVELS_3D[resolvedGraphicsLevel3d(level)];}
/** Dynamic 3D shadows this frame: the « Ombres du soleil 3D » option, unless the level has no shadows (« Bas »). */
export function shadows3dEnabled(){return !!renderQuality.shadows3d&&graphicsProfile3d().shadows!==false}
/** Post-processing of a frame at the « Bas » level: what Volume components ask for is kept (colour grading,
 *  vignette) except bloom, the costly multi-pass effect. Other levels: unchanged. */
export function levelPost3d(post){return resolvedGraphicsLevel3d()==='low'&&post&&post.bloom?{...post,bloom:false,bloomIntensity:0}:post}
/** Share of the view's pixels drawn on each axis by the level (« Bas »: lowResolution3d, others: 1). */
export function qualityRenderScale3d(){return resolvedGraphicsLevel3d()==='low'?renderQuality.lowResolution3d:1}
const clamp=(v,a,b,d)=>Number.isFinite(Number(v))?Math.min(b,Math.max(a,Number(v))):d;
export const renderQuality={...defaults};
// A Scene view convenience, never a project/quality edit. The Game/exports
// always use the authored fog and the historical atmospheric haze.
export function fogForView(fog,sceneView,showSceneFog,legacyDensity=renderQuality.fog3d){
 const suppressed=sceneView&&showSceneFog===false;
 return {fog:suppressed?{...fog,blend:0}:fog,legacyDensity:suppressed?0:legacyDensity,hazeEnabled:!suppressed};
}
// Keep the 3D drawing buffer bounded on high-DPI and large screens while preserving aspect ratio.
export function viewportPixelSize(width,height,devicePixelRatio=1,{maxRatio=2,maxPixels=2560*1440}={}){
 const w=Number(width),h=Number(height),ratio=Number(devicePixelRatio);
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return {width:1,height:1,scale:1};
 const d=Math.min(Math.max(Number.isFinite(ratio)?ratio:1,.5),Math.max(.5,maxRatio));
 const budget=Math.sqrt(Math.max(1,maxPixels)/(w*h));
 const scale=Math.min(d,budget);
 return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),scale};
}
export const horrorProfile={ambient2d:.24,lightRadius2d:125,exposure3d:.68,fog3d:.035};
export function applyHorrorAtmosphere(){return setRenderQuality(horrorProfile)}
export function setRenderQuality(next){
 if('lighting2d'in next)renderQuality.lighting2d=!!next.lighting2d;
 if('shadows2d'in next)renderQuality.shadows2d=!!next.shadows2d;
 if('shadows3d'in next)renderQuality.shadows3d=!!next.shadows3d;
 if('ambient2d'in next)renderQuality.ambient2d=clamp(next.ambient2d,.15,1,.72);
 if('lightRadius2d'in next)renderQuality.lightRadius2d=clamp(next.lightRadius2d,60,600,210);
 if('exposure3d'in next)renderQuality.exposure3d=clamp(next.exposure3d,.4,2.5,1.15);
 if('fog3d'in next)renderQuality.fog3d=clamp(next.fog3d,0,.045,.01);
 if('graphics3d'in next&&(next.graphics3d==='auto'||Object.hasOwn(GRAPHICS_LEVELS_3D,next.graphics3d)))renderQuality.graphics3d=next.graphics3d;
 if('lowResolution3d'in next){const v=Number(next.lowResolution3d);if(LOW_RESOLUTIONS_3D.includes(v))renderQuality.lowResolution3d=v}
 return renderQuality;
}
export function loadRenderQuality(storage=globalThis.localStorage){
 try{setRenderQuality(JSON.parse(storage?.getItem(KEY)||'{}'))}catch{}return renderQuality;
}
export function saveRenderQuality(storage=globalThis.localStorage){try{storage?.setItem(KEY,JSON.stringify(renderQuality));return true}catch{return false}}
export function drawLighting2d(ctx,entities,camera,width,height){
 if(!renderQuality.lighting2d)return;
 ctx.save();
 ctx.fillStyle='rgba(7,12,23,'+((1-renderQuality.ambient2d)*.76).toFixed(3)+')';ctx.fillRect(0,0,width,height);
 ctx.globalCompositeOperation='screen';
 for(const o of entities){
  if(!o||o.enabled===false||underInactiveParent(o,entities)||o.lightEnabled===false||!['point','spot'].includes(o.lightType))continue;
  const intensity=clamp(o.lightIntensity,0,10,1),radius=clamp(o.lightRange,1,120,10)*renderQuality.lightRadius2d/10;
  const x=(Number(o.x||0)+Number(o.w||0)/2)*camera.zoom+camera.x;
  const y=(Number(o.y||0)+Number(o.h||0)/2)*camera.zoom+camera.y;
  const r=radius*camera.zoom;if(r<=0||x+r<0||y+r<0||x-r>width||y-r>height)continue;
  const color=/^#[0-9a-f]{6}$/i.test(o.lightColor)?o.lightColor:'#fff0c9';
  const cr=parseInt(color.slice(1,3),16),cg=parseInt(color.slice(3,5),16),cb=parseInt(color.slice(5,7),16);
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,'rgba('+cr+','+cg+','+cb+','+Math.min(.55,intensity*.13)+')');
  gradient.addColorStop(.5,'rgba('+cr+','+cg+','+cb+','+Math.min(.17,intensity*.035)+')');
  gradient.addColorStop(1,'rgba('+cr+','+cg+','+cb+',0)');
  ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r);
 }
 ctx.restore();
}

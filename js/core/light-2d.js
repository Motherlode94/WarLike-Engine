// @ts-check
// Unity URP « Light 2D » (component light2d): Global and Spot (the old Point) lights that really light the
// sprites. When a scene has at least one enabled Light 2D, the 2D renderer multiplies what it drew of the
// world by a light map (which layers each light lights: see LIGHT.2D.01 below; never the editor's gizmos):
// the Global Light 2D colour × intensity (black without one, as in Unity), plus every Spot light.
// Scenes without a Light 2D are drawn exactly as before (the older halos of `lightType` stay as they were).
import {underInactiveParent} from './active-hierarchy.js';
import {spritePivot2d} from './sprite-pivot-2d.js';
/** @typedef {{enabled:boolean,lightType:'global'|'spot',color:string,intensity:number,innerRadius:number,outerRadius:number,innerAngle:number,outerAngle:number,falloffIntensity:number}} Light2D */
const n=(/** @type {any} */v,/** @type {number} */d)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {any} */v,/** @type {number} */a,/** @type {number} */b,/** @type {number} */d)=>Math.min(b,Math.max(a,n(v,d)));
const hex=(/** @type {any} */v,/** @type {string} */d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
/** Unity's defaults: radii in scene pixels (64 px = 1 m), angles in degrees, 360 = all around. @param {'global'|'spot'} [type] @returns {Light2D} */
export const defaultLight2d=(type='spot')=>({enabled:true,lightType:type,color:'#ffffff',intensity:1,innerRadius:0,outerRadius:192,innerAngle:360,outerAngle:360,falloffIntensity:.5});
/** Validated copy of a Light 2D. @param {any} c @returns {Light2D} */
export function light2dSettings(c){
 const d=defaultLight2d(c?.lightType==='global'?'global':'spot'),outer=clamp(c?.outerRadius,0,100000,d.outerRadius),outerAngle=clamp(c?.outerAngle,0,360,d.outerAngle);
 return {enabled:c?.enabled!==false,lightType:d.lightType,color:hex(c?.color,d.color),intensity:clamp(c?.intensity,0,20,d.intensity),
  innerRadius:clamp(c?.innerRadius,0,outer,d.innerRadius),outerRadius:outer,innerAngle:clamp(c?.innerAngle,0,outerAngle,Math.min(outerAngle,d.innerAngle)),outerAngle,
  falloffIntensity:clamp(c?.falloffIntensity,0,1,d.falloffIntensity),targets:light2dTargets(c?.targets)};
}
/**
 * LIGHT.2D.01 — selective lighting. Every 2D renderer belongs to one light layer (Unity's Target Sorting
 * Layers, with fixed names); each Light 2D lists the layers it lights. A layer no light targets is drawn
 * unlit (full colour), so the HUD stays readable: it is excluded by default, as are the camera background
 * and the effects, which a light lights only when its targets say so.
 */
export const LIGHT2D_LAYERS=Object.freeze(['background','tilemaps','sprites','props','effects','hud']);
export const DEFAULT_LIGHT2D_TARGETS=Object.freeze(['tilemaps','sprites','props']);
/** Validated target list (known layers, no duplicates, layer order); the default when absent. @param {any} v @returns {string[]} */
export function light2dTargets(v){
 if(!Array.isArray(v))return [...DEFAULT_LIGHT2D_TARGETS];
 return LIGHT2D_LAYERS.filter(layer=>v.includes(layer));
}
/** Choices of a renderer's « Light Layer » field: auto (from what the object is), a layer, or unlit. */
export const LIGHT2D_OBJECT_LAYERS=Object.freeze(['auto',...LIGHT2D_LAYERS,'unlit']);
/**
 * The light layer an object is drawn in. `lightLayer2d` on the object wins; « auto » reads what it is:
 * a Tilemap → tilemaps, a World Space Canvas, UI or a camera marker → hud, a particle emitter → effects,
 * anything else → sprites. « unlit » is never lit.
 * @param {any} o @param {{hud?:boolean}} [hint] @returns {string}
 */
export function lightLayerOf2d(o,hint={}){
 const own=o?.lightLayer2d;if(typeof own==='string'&&own!=='auto'&&LIGHT2D_OBJECT_LAYERS.includes(own))return own;
 if(o?.tilemap2d)return 'tilemaps';
 if(hint.hud||o?.uiCanvas||o?.uiRect||o?.uiElement||o?.camera2d)return 'hud';
 if(o?.particleSystem||o?.fxEmitter)return 'effects';
 return 'sprites';
}
/** Lights that light a layer (none for « unlit »). @param {any[]} entities @param {string} layer */
export const lightsForLayer2d=(entities,layer)=>layer==='unlit'?[]:activeLights2d(entities).filter(o=>light2dSettings(o.light2d).targets.includes(layer));
/** Does any enabled light light this layer? @param {any[]} entities @param {string} layer */
export const layerLit2d=(entities,layer)=>lightsForLayer2d(entities,layer).length>0;
/**
 * Draws the 2D scene in light segments: consecutive renderers lit by the same set of lights share one
 * offscreen layer, multiplied by that set's light map and put on the screen when the set changes. The
 * draw order is kept exactly; renderers no light targets go straight to the screen, unlit.
 * @param {{entities:any[],screen:CanvasRenderingContext2D,layer:()=>CanvasRenderingContext2D,light:()=>CanvasRenderingContext2D,scratch:()=>CanvasRenderingContext2D,view:{x:number,y:number,zoom:number,scale:number,width:number,height:number}}} o
 */
export function lightSegments2d({entities,screen,layer,light,scratch,view}){
 /** @type {Map<string,any[]>} */const sets=new Map();
 const lightsOf=(/** @type {string} */name)=>{let v=sets.get(name);if(!v){v=lightsForLayer2d(entities,name);sets.set(name,v)}return v};
 let key='',lights=/** @type {any[]} */([]),current=screen,flushes=0;
 const flush=()=>{
  if(current!==screen){const map=light();drawLightmap2d(map,lights,{...view,scratch});lightWorldLayer2d(current,map,scratch());
   screen.save();screen.setTransform(1,0,0,1,0,0);screen.globalCompositeOperation='source-over';screen.globalAlpha=1;screen.drawImage(current.canvas,0,0);screen.restore();flushes++}
  current=screen;key='';lights=[];
 };
 return {
  /** The context to draw a renderer of this light layer into. @param {string} name */
  use(name){
   const set=lightsOf(name),k=set.map(o=>o.id).join(',');
   if(k===key)return current;
   flush();if(!set.length)return screen;
   const l=layer();l.setTransform(1,0,0,1,0,0);l.globalCompositeOperation='source-over';l.globalAlpha=1;l.clearRect(0,0,l.canvas.width,l.canvas.height);
   l.setTransform(screen.getTransform());l.lineWidth=screen.lineWidth;key=k;lights=set;current=l;return l;
  },
  flush,
  get flushes(){return flushes}
 };
}
const live=(/** @type {any} */o)=>!!o&&o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed&&o.light2d&&typeof o.light2d==='object'&&o.light2d.enabled!==false;
/** Lights 2D in use (enabled objects with an enabled component). @param {any[]} entities */
export const activeLights2d=entities=>(entities||[]).filter((/** @type {any} */o)=>live(o)&&!underInactiveParent(o,entities));
/** Does this scene light its sprites with Light 2D? @param {any[]} entities */
export const lights2dActive=entities=>(entities||[]).some(live);
/** Where a Spot Light 2D shines from: its transform position (the sprite pivot, the centre by default). @param {any} o */
export const light2dCenter=o=>spritePivot2d({...o,x:n(o.x,0),y:n(o.y,0),w:n(o.w,0),h:n(o.h,0)});
/** Direction of a Spot Light 2D: its object's up (screen y down; rotation clockwise). @param {any} o */
export const light2dAngle=o=>(n(o.rotation,0)-90)*Math.PI/180;
const rgb=(/** @type {string} */c)=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
/** Brightness at a fraction t (0 = inner radius, 1 = outer radius) of a Spot light, with Unity's Falloff Intensity. */
export const falloff2d=(/** @type {number} */t,/** @type {number} */falloff)=>{const x=Math.min(1,Math.max(0,t));return Math.pow(1-x,.6+falloff*3.4)};
/** Ambient (Global Light 2D) colour × intensity, 0–255 per channel; black without a Global light. @param {any[]} entities */
export function globalLight2d(entities){
 const sum=[0,0,0];
 for(const o of activeLights2d(entities)){const c=light2dSettings(o.light2d);if(c.lightType!=='global')continue;const v=rgb(c.color);for(let i=0;i<3;i++)sum[i]+=v[i]*c.intensity}
 return sum.map(v=>Math.min(255,Math.round(v)));
}
/**
 * Draws the light map of the visible area into `ctx` (a canvas of width × height device pixels).
 * `view` turns scene pixels into device pixels: device = (scene × zoom + offset) × scale.
 * @param {CanvasRenderingContext2D} ctx
 * @param {any[]} entities
 * @param {{x:number,y:number,zoom:number,scale:number,width:number,height:number,scratch?:()=>CanvasRenderingContext2D}} view
 */
export function drawLightmap2d(ctx,entities,view){
 const {width,height,zoom,scale}=view,g=globalLight2d(entities);
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';
 ctx.fillStyle='rgb('+g.join(',')+')';ctx.fillRect(0,0,width,height);
 ctx.globalCompositeOperation='lighter';
 for(const o of activeLights2d(entities)){
  const c=light2dSettings(o.light2d);if(c.lightType!=='spot'||c.intensity<=0||c.outerRadius<=0||c.outerAngle<=0)continue;
  const p=light2dCenter(o),x=(p.x*zoom+view.x)*scale,y=(p.y*zoom+view.y)*scale,outer=c.outerRadius*zoom*scale,inner=Math.min(outer,c.innerRadius*zoom*scale);
  if(x+outer<0||y+outer<0||x-outer>width||y-outer>height)continue;
  const [r,gg,b]=rgb(c.color),gradient=ctx.createRadialGradient(x,y,0,x,y,outer);
  for(let i=0;i<=8;i++){const at=i/8,d=at*outer,t=outer>inner?(d-inner)/(outer-inner):1,k=Math.min(1,c.intensity*(d<=inner?1:falloff2d(t,c.falloffIntensity)));gradient.addColorStop(at,'rgba('+r+','+gg+','+b+','+k.toFixed(4)+')')}
  if(c.outerAngle>=360){ctx.fillStyle=gradient;ctx.fillRect(x-outer,y-outer,2*outer,2*outer);continue}
  // A cone: the disc of light drawn on a scratch canvas, kept only inside the outer angle and faded from the inner one.
  const s=view.scratch?.();if(!s){ctx.save();ctx.beginPath();const a=light2dAngle(o),half=c.outerAngle*Math.PI/360;ctx.moveTo(x,y);ctx.arc(x,y,outer,a-half,a+half);ctx.closePath();ctx.clip();ctx.fillStyle=gradient;ctx.fillRect(x-outer,y-outer,2*outer,2*outer);ctx.restore();continue}
  s.save();s.setTransform(1,0,0,1,0,0);s.globalCompositeOperation='source-over';s.clearRect(0,0,width,height);s.fillStyle=gradient;s.fillRect(x-outer,y-outer,2*outer,2*outer);
  s.globalCompositeOperation='destination-in';s.fillStyle=coneMask2d(s,x,y,light2dAngle(o),c.innerAngle,c.outerAngle);s.fillRect(x-outer,y-outer,2*outer,2*outer);s.restore();
  ctx.drawImage(s.canvas,0,0);
 }
 ctx.restore();
}
/** Opaque inside the inner angle, transparent past the outer angle (conic gradient; a hard wedge without it). */
function coneMask2d(/** @type {CanvasRenderingContext2D} */s,/** @type {number} */x,/** @type {number} */y,/** @type {number} */angle,/** @type {number} */innerAngle,/** @type {number} */outerAngle){
 const half=outerAngle/720,soft=innerAngle/720;
 if(typeof s.createConicGradient!=='function'){const p=new Path2D();p.moveTo(x,y);p.arc(x,y,1e5,angle-half*Math.PI*2,angle+half*Math.PI*2);p.closePath();s.clip(p);return '#000'}
 // The conic gradient starts at angle 0 and turns clockwise: put the cone's axis at 0.5 of the turn.
 const g=s.createConicGradient(angle-Math.PI,x,y);
 g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(Math.max(0,.5-half),'rgba(0,0,0,0)');
 g.addColorStop(Math.max(0,.5-soft),'rgba(0,0,0,1)');g.addColorStop(Math.min(1,.5+soft),'rgba(0,0,0,1)');
 g.addColorStop(Math.min(1,.5+half),'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,0)');
 return g;
}
/**
 * Applies the light map to the world layer (multiply, inside what was drawn only). `layer` holds the world
 * drawn this frame; `light` the light map; `scratch` a third canvas of the same size.
 * @param {CanvasRenderingContext2D} layer @param {CanvasRenderingContext2D} light @param {CanvasRenderingContext2D} scratch
 */
export function lightWorldLayer2d(layer,light,scratch){
 const w=layer.canvas.width,h=layer.canvas.height;
 scratch.save();scratch.setTransform(1,0,0,1,0,0);scratch.globalCompositeOperation='source-over';scratch.clearRect(0,0,w,h);
 scratch.drawImage(light.canvas,0,0);scratch.globalCompositeOperation='destination-in';scratch.drawImage(layer.canvas,0,0);scratch.restore();
 layer.save();layer.setTransform(1,0,0,1,0,0);layer.globalCompositeOperation='multiply';layer.drawImage(scratch.canvas,0,0);layer.restore();
}
/** Scene view gizmo of a selected Light 2D (scene pixels; the 2D overlay's transform). @param {CanvasRenderingContext2D} ctx @param {any} o @param {number} zoom */
export function drawLight2dGizmo(ctx,o,zoom=1){
 const c=light2dSettings(o.light2d),p=light2dCenter(o),line=1.2/Math.max(.01,zoom);
 ctx.save();ctx.lineWidth=line;ctx.strokeStyle='#f4dc72';
 if(c.lightType==='global'){ctx.setLineDash([4*line,3*line]);ctx.beginPath();ctx.arc(p.x,p.y,14/zoom,0,Math.PI*2);ctx.stroke();ctx.restore();return}
 const a=light2dAngle(o);
 const arc=(/** @type {number} */r,/** @type {number} */angle)=>{ctx.beginPath();if(angle>=360)ctx.arc(p.x,p.y,r,0,Math.PI*2);else{const h=angle*Math.PI/360;ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,r,a-h,a+h);ctx.closePath()}ctx.stroke()};
 arc(c.outerRadius,c.outerAngle);
 ctx.setLineDash([4*line,3*line]);if(c.innerRadius>0||c.innerAngle<c.outerAngle)arc(Math.max(c.innerRadius,1/zoom),c.innerAngle);
 ctx.restore();
}

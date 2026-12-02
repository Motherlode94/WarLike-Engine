// @ts-check
// Unity's Lighting window (Window › Rendering › Lighting): the scene's environment, saved in the project
// as gameProject.lighting (version 1). null = a project made before this window: the renderer keeps its
// historical values (hemispheric sky/ground ambient, fog only from Volumes and Weather, 65 m sun shadows).
const n=(/** @type {any} */v,/** @type {number} */d)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(/** @type {any} */v,/** @type {number} */a,/** @type {number} */b,/** @type {number} */d)=>Math.min(b,Math.max(a,n(v,d)));
const color=(/** @type {any} */v,/** @type {string} */d)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():d;
export const AMBIENT_SOURCES=Object.freeze(['skybox','gradient','color']);
export const FOG_MODES=Object.freeze(['linear','exponential','exponentialSquared']);
// The historical hemispheric ambient of the 3D shader, as colours: « Skybox » keeps exactly this look.
export const HISTORICAL_SKY='#99bae8',HISTORICAL_EQUATOR='#7a8597',HISTORICAL_GROUND='#3d4552';
/** Settings of a new Lighting window: identical to the historical rendering until something is changed. */
export const defaultRenderSettings=()=>({version:1,
 sunSourceId:0,
 ambientSource:'skybox',ambientIntensity:1,ambientSkyColor:HISTORICAL_SKY,ambientEquatorColor:HISTORICAL_EQUATOR,ambientGroundColor:HISTORICAL_GROUND,ambientColor:'#5b6575',
 fog:false,fogMode:'exponentialSquared',fogColor:'#8a96a3',fogDensity:.01,fogStart:0,fogEnd:300,
 shadowDistance:65,
 global2dColor:'#ffffff',global2dIntensity:1});
/**
 * Validated copy (unknown keys dropped, values clamped). null or a non-object gives null (no settings).
 * @param {any} value
 */
export function sanitizeRenderSettings(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const d=defaultRenderSettings();
 return {version:1,
  sunSourceId:Number.isSafeInteger(value.sunSourceId)&&value.sunSourceId>0?value.sunSourceId:0,
  ambientSource:AMBIENT_SOURCES.includes(value.ambientSource)?value.ambientSource:d.ambientSource,
  ambientIntensity:clamp(value.ambientIntensity,0,8,d.ambientIntensity),
  ambientSkyColor:color(value.ambientSkyColor,d.ambientSkyColor),ambientEquatorColor:color(value.ambientEquatorColor,d.ambientEquatorColor),
  ambientGroundColor:color(value.ambientGroundColor,d.ambientGroundColor),ambientColor:color(value.ambientColor,d.ambientColor),
  fog:value.fog===true,fogMode:FOG_MODES.includes(value.fogMode)?value.fogMode:d.fogMode,fogColor:color(value.fogColor,d.fogColor),
  fogDensity:clamp(value.fogDensity,0,1,d.fogDensity),fogStart:clamp(value.fogStart,0,5000,d.fogStart),
  fogEnd:Math.max(clamp(value.fogStart,0,5000,d.fogStart)+.01,clamp(value.fogEnd,0,10000,d.fogEnd)),
  shadowDistance:clamp(value.shadowDistance,5,500,d.shadowDistance),
  global2dColor:color(value.global2dColor,d.global2dColor),global2dIntensity:clamp(value.global2dIntensity,0,10,d.global2dIntensity)};
}
const rgb=(/** @type {string} */hex)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
/**
 * Ambient light of the 3D shader: sky and ground colours (the shader blends them by the normal) and the
 * intensity multiplier. Without settings: the historical colours, multiplier 1.
 * @param {any} settings
 */
export function ambientColors3d(settings){
 const s=sanitizeRenderSettings(settings);
 if(!s||s.ambientSource==='skybox')return {sky:[.60,.73,.91],ground:[.24,.27,.32],intensity:s?s.ambientIntensity:1};
 if(s.ambientSource==='color'){const c=rgb(s.ambientColor);return {sky:c,ground:c,intensity:s.ambientIntensity}}
 // Gradient: Unity's sky / equator / ground; the equator lifts both ends a little.
 const sky=rgb(s.ambientSkyColor),eq=rgb(s.ambientEquatorColor),ground=rgb(s.ambientGroundColor);
 return {sky:sky.map((v,i)=>v*.8+eq[i]*.2),ground:ground.map((v,i)=>v*.8+eq[i]*.2),intensity:s.ambientIntensity};
}
/**
 * Scene fog of the Lighting window, in the shape the 3D renderer reads (volume.js), or null.
 * @param {any} settings
 */
export function renderSettingsFog(settings){
 const s=sanitizeRenderSettings(settings);if(!s||!s.fog)return null;
 return {blend:1,mode:1+FOG_MODES.indexOf(s.fogMode),color:rgb(s.fogColor),density:s.fogDensity,start:s.fogStart,end:s.fogEnd,base:0,falloff:0,sky:1,sun:0};
}
/** The sun of the scene: the chosen Sun Source if it is still a directional light, else null (first one). */
/** @param {any} settings */
export function sunSourceId(settings){const s=sanitizeRenderSettings(settings);return s?.sunSourceId||0}

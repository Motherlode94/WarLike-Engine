// @ts-check
// FP.04 parity — the mouse for the isolated JavaScript (Worker). The Worker cannot read the page nor cast rays, so
// each frame the main thread gives it a read-only snapshot: Input.mousePosition (Unity screen pixels, bottom-left
// origin), the buttons held / pressed / released this frame (Unity numbers: 0 left, 1 right, 2 middle), where each
// button was pressed, and the point of the world under the mouse and under each press point (3D: the game camera's
// ray against colliders — Camera.ScreenPointToRay + Physics.Raycast in C#; 2D: the game camera). It also gives the
// screen position of tagged objects (a rectangle selection). Coordinates of world points follow the JavaScript API:
// metres, 3D x / height / z, 2D x / y.
import {createUnityApi} from './script-api-unity.js';
import {spritePivot2d} from './sprite-pivot-2d.js';
import {instantiateObject} from './script-api-prefab.js';

const n=(/** @type {any} */v,d=0)=>Number.isFinite(Number(v))?Number(v):d;

/** @param {any} ctx */
export function pointerSnapshot(ctx){
 const p=ctx?.pointer;if(!p)return null;
 const h=n(p.screenHeight),three=ctx.mode==='3d';
 const unity=(/** @type {number} */x,/** @type {number} */y)=>({x:n(x),y:h-n(y),z:0});
 const camera=three?(ctx.entities||[]).find((/** @type {any} */o)=>o.id===ctx.activeCamera3dId):null;
 const api=camera?createUnityApi({entity:camera,ctx,component:{unityAxes:true},clock:{delta:0,elapsed:0},scripts:null}):null;
 /** The world point under a screen point (top-left pixels), or null. */
 const ground=(/** @type {number} */sx,/** @type {number} */sy)=>{
  if(three){
   const ray=ctx.screenPointToRay3d?.(ctx.activeCamera3dId,n(sx),h-n(sy));if(!ray||!api)return null;
   const outs=/** @type {any[]} */([null,{value:null}]);
   try{
    const hit=api.call('Physics.Raycast',[{$native:'Ray',origin:{x:ray.origin[0],y:ray.origin[1],z:ray.origin[2]},direction:{x:ray.direction[0],y:ray.direction[1],z:ray.direction[2]}},{$out:true},1000],undefined,outs);
    const q=hit?outs[1]?.value?.point:null;return q?{x:n(q.x),y:n(q.y),z:n(q.z)}:null;
   }catch{return null}
  }
  const cam=ctx.camera2d;if(!cam)return null;const z=n(cam.zoom,1)||1;
  return {x:(n(sx)-n(cam.x))/z/64,y:(n(sy)-n(cam.y))/z/64,z:0};
 };
 const at=[...(p.pressedAt||new Map())].slice(0,8);
 return {
  position:unity(p.screenX,p.screenY),buttons:[...(p.buttons||[])].slice(0,8),pressed:[...(p.pressed||[])].slice(0,8),released:[...(p.released||[])].slice(0,8),
  pressedAt:Object.fromEntries(at.map(([b,q])=>[b,unity(q.x,q.y)])),
  ground:ground(p.screenX,p.screenY),groundAt:Object.fromEntries(at.map(([b,q])=>[b,ground(q.x,q.y)]))
 };
}

/** Screen position (Unity pixels, z = depth in 3D) of an object's ground point, or null (behind or no camera). @param {any} ctx @param {any} o */
export function screenPositionOf(ctx,o){
 const p=ctx?.pointer;if(!p||!o)return null;const h=n(p.screenHeight);
 if(ctx.mode==='3d'){
  const r=ctx.worldToScreenPoint3d?.(ctx.activeCamera3dId,{x:(n(o.x)+n(o.w,32)/2)/64,y:n(o.elevation3d),z:(n(o.y)+n(o.depth3d,n(o.h,32))/2)/64});
  return r&&Number.isFinite(r.x)&&r.z>0?{x:r.x,y:r.y,z:r.z}:null;
 }
 const cam=ctx.camera2d;if(!cam)return null;const z=n(cam.zoom,1)||1,q=spritePivot2d(o);
 return {x:n(q.x)*z+n(cam.x),y:h-(n(q.y)*z+n(cam.y)),z:0};
}

/**
 * FP.04 parity: Navigation and Markers calls from the isolated JavaScript and WarNode, run by the same Unity-axes API as
 * C# and WarScript (one preview per script object). JavaScript coordinates are metres: 3D x / height / z (Unity's), 2D
 * x / y with y down — turned to Unity's y up here. Arguments: ids of objects, then a plain options object.
 * @param {any} entity @param {any} ctx @param {string} name @param {any[]} args
 */
export function callPreviewFromJs(entity,ctx,name,args){
 // Placement.Confirm creates its copy as Instantiate does (script-api-prefab.js).
 const scripts={instantiate:(/** @type {any} */src)=>{const id=instantiateObject(ctx,src.id,{});return ctx.entities.find((/** @type {any} */o)=>o.id===id)||null}};
 const api=createUnityApi({entity,ctx,component:{unityAxes:true},clock:{delta:0,elapsed:0},scripts}),two=ctx.mode!=='3d';
 const list=(/** @type {any} */ids)=>{if(!Array.isArray(ids)||ids.length>128)throw Error(name+' : liste d’objets (128 au plus) attendue.');return {$list:'GameObject',items:ids.filter(id=>Number.isSafeInteger(id)&&ctx.entities.some((/** @type {any} */o)=>o.id===id)).map(id=>({$native:'GameObject',id}))}};
 const vec=(/** @type {any} */v)=>{const x=Number(v?.x),y=Number(v?.y),z=Number(v?.z??0);if(![x,y,z].every(Number.isFinite))throw Error(name+' : point fini attendu.');return two?{x,y:-y,z:0}:{x,y,z}};
 if(name==='Navigation.PreviewGroupDestination'){const o=args[1]||{};return api.call(name,[list(args[0]),vec(o.center),String(o.shape??'grid'),Number(o.spacing??1.5),vec(o.forward??{x:0,y:0,z:0})])}
 if(name==='Navigation.ConfirmGroupDestination'||name==='Navigation.CancelGroupDestination'||name==='Markers.Clear')return api.call(name,[]);
 if(name==='Markers.Rings')return api.call(name,[list(args[0]),typeof args[1]==='string'?args[1]:'#f2e3a0']);
 // FP.06: args [source id, {position, rotation (degrees, the JavaScript API's), grid (m), allowed}].
 if(name==='Placement.Preview'){const id=args[0],o=args[1]||{};if(!Number.isSafeInteger(id)||!ctx.entities.some((/** @type {any} */e)=>e.id===id))throw Error(name+' : objet à placer introuvable.');
  const rot=o.rotation==null?undefined:Number(o.rotation);if(rot!==undefined&&!Number.isFinite(rot))throw Error(name+' : rotation finie attendue.');
  return api.call(name,[{$native:'GameObject',id},vec(o.position),rot===undefined?undefined:two?-rot:rot,Number(o.grid??0),o.allowed!==false])}
 if(name==='Placement.Confirm'||name==='Placement.Cancel')return api.call(name,[]);
 throw Error('API inconnue : '+name);
}

/** The live script context (mouse, cameras, entities) for callers that do not receive it — WarNode nodes. Set by
 * runtime-session.js while a game runs. @type {null|(()=>any)} */
let contextProvider=null;
/** @param {null|(()=>any)} provider */
export function setScriptPointerContext(provider){contextProvider=provider}
export function scriptPointerContext(){return contextProvider?.()||null}

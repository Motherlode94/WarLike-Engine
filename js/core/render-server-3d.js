// Render server (Godot-style RenderingServer, adapted — no Godot code):
// one place owns shared GPU resources, the frame budget and the policies
// that decide how much work a frame may submit. Pure data, no WebGL here,
// so every policy is unit-testable without a browser.
//
// Why: at 4-10 FPS the problem is not one slow function, it is thousands of
// unbudgeted submissions (3672 draw calls for 55 objects in Hardi's capture)
// replayed across shadow/colour/secondary passes. The server gives the
// renderer a single contract: resources are shared and refcounted, draws are
// sorted by state, LOD and shadow work follow screen size, and a governor
// trades quality steps to hold the 16.7 ms frame budget instead of letting
// the frame rate collapse.

// ---- Shared resources -------------------------------------------------------
// Refcounted registry keyed by a stable descriptor (URL + sampler state for
// textures, geometry id for meshes). Acquiring an existing key never creates
// a second GPU object; the resource is disposed only when the last lease is
// released. This is the RID idea: scenes hold handles, the server owns data.
export function createResourceRegistry3d({dispose}={}){
 const entries=new Map();let created=0,sharedHits=0;
 return {
  acquire(key,create){
   let entry=entries.get(key);
   if(entry){entry.refs++;sharedHits++;return entry}
   entry={key,refs:1,value:create()};entries.set(key,entry);created++;return entry;
  },
  release(entry){
   if(!entry||entries.get(entry.key)!==entry)return false;
   if(--entry.refs>0)return false;
   entries.delete(entry.key);dispose?.(entry.value,entry.key);return true;
  },
  stats:()=>({resources:entries.size,created,sharedHits,
   leases:[...entries.values()].reduce((n,e)=>n+e.refs,0)})
 };
}

// ---- Screen-space LOD -------------------------------------------------------
// Catalog LOD distances are authored in metres (80 m / 220 m), far beyond an
// RTS camera, so they almost never trigger. Screen radius is what the player
// actually sees: below these radii the lower mesh is indistinguishable.
// Hysteresis (+/-12%) stops popping when a unit sits on a threshold.
export const SCREEN_LOD_RADII_3D=Object.freeze([170,64]);
export function screenLodLevel3d(radiusPixels,previous=0){
 if(!Number.isFinite(radiusPixels)||radiusPixels<0)return 0;
 let level=0;
 if(radiusPixels<SCREEN_LOD_RADII_3D[1])level=2;
 else if(radiusPixels<SCREEN_LOD_RADII_3D[0])level=1;
 if(level>previous){
  const edge=SCREEN_LOD_RADII_3D[level-1];
  if(radiusPixels>edge*.88)return previous;
 }else if(level<previous){
  const edge=SCREEN_LOD_RADII_3D[previous-1];
  if(radiusPixels<edge*1.12)return previous;
 }
 return level;
}

// A caster smaller than this on screen contributes a few shadow texels at
// most; submitting its full part list to every shadow pass costs more than
// the shadow is worth. Large casters always cast.
export function shadowCasterWorth3d(radiusPixels){
 return !Number.isFinite(radiusPixels)||radiusPixels>=7;
}

// ---- Draw sorting -----------------------------------------------------------
// Opaque draws sorted by (mesh, material) state key minimise buffer/texture
// rebinds between submissions. Stable: equal keys keep submission order, so
// depth pre-pass behaviour and picking order do not change.
export function sortDrawEntries3d(entries){
 return entries
  .map((entry,index)=>({entry,index,key:entry.sortKey??''}))
  .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:a.index-b.index)
  .map(({entry})=>entry);
}

// ---- Frame budget governor --------------------------------------------------
// Holds a 60 FPS budget by stepping quality down only while frames are slow
// and back up when there is headroom. Steps are deliberately coarse and
// hysteresis-guarded: quality must never oscillate frame to frame. Step-down
// needs 700 ms of sustained slowness; recovery needs 250 ms of sustained
// headroom per step, so a hitch never leaves quality stuck low for seconds.
//  0 full        : authored quality
//  1 trim        : local (point/spot) shadows off, skin updates halved
//  2 lean        : sun shadow map halved, soft shadows off, LOD one step earlier
//  3 survival    : bloom off, render scale floor, skin updates quartered
export const FRAME_BUDGET_MS_3D=1000/60;
export const GOVERNOR_STEPS_3D=Object.freeze([
 Object.freeze({localShadows:true,shadowScale:1,softShadows:true,bloom:true,skinDivisor:1,lodBias:0}),
 Object.freeze({localShadows:false,shadowScale:1,softShadows:true,bloom:true,skinDivisor:2,lodBias:0}),
 Object.freeze({localShadows:false,shadowScale:.5,softShadows:false,bloom:true,skinDivisor:2,lodBias:1}),
 Object.freeze({localShadows:false,shadowScale:.5,softShadows:false,bloom:false,skinDivisor:4,lodBias:1}),
]);
export function createFrameGovernor3d({budgetMs=FRAME_BUDGET_MS_3D,downAfterMs=700,upAfterMs=250}={}){
 let step=0,ema=null,slowSince=null,fastSince=null,changes=0;
 return {
  get step(){return step},
  get policy(){return GOVERNOR_STEPS_3D[step]},
  // Feed the real frame interval (not clamped simulation dt). Returns policy.
  update(frameMs,now){
   if(!(frameMs>0)||frameMs>500||!Number.isFinite(now))return GOVERNOR_STEPS_3D[step];
   ema=ema===null?frameMs:ema+(frameMs-ema)*.1;
   if(ema>budgetMs*1.25){
    fastSince=null;slowSince??=now;
    if(now-slowSince>=downAfterMs&&step<GOVERNOR_STEPS_3D.length-1){
     step++;changes++;slowSince=null;ema=null;
    }
   }else if(ema<budgetMs*.8){
    slowSince=null;fastSince??=now;
    if(now-fastSince>=upAfterMs&&step>0){step--;changes++;fastSince=null;ema=null}
   }else{slowSince=null;fastSince=null}
   return GOVERNOR_STEPS_3D[step];
  },
  reset(){step=0;ema=null;slowSince=fastSince=null},
  stats:()=>({step,changes,averageMs:ema,budgetMs})
 };
}

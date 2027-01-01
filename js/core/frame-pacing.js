// The editor uses demand rendering. A finite idle interval remains available
// to callers that need periodic refreshes without an explicit invalidation.
// Never used in Play nor in exported games.
export function createFramePacer({activeMs=1500,idleIntervalMs=100,covered=()=>false}={}){
 // Each view (2D canvas, 3D canvas) has its own rhythm; activity is shared.
 let lastActivity=-Infinity,rendered=0,skipped=0;const lastRender=new Map();
 return {
  // Any input or scene change: full rate for the next `activeMs`.
  activity(now){if(Number.isFinite(now)){lastActivity=now;lastRender.clear()}},
  // true = draw this frame. `animating` keeps full rate (previews, drags, navigation).
  shouldRender(now,{animating=false,focused=true,view='main'}={}){
   if(covered()){skipped++;return false}
   if(!Number.isFinite(now))return true;
   const busy=animating||focused&&now-lastActivity<activeMs;
   if(busy||!lastRender.has(view)||now-lastRender.get(view)>=idleIntervalMs){lastRender.set(view,now);rendered++;return true}
   skipped++;return false;
  },
  // true when no input or scene change for `activeMs`: the idle views are throttled.
  quiet:now=>!(now-lastActivity<activeMs),
  stats:()=>({rendered,skipped,idle:Number.isFinite(lastActivity)}),
  reset(){rendered=0;skipped=0}
 };
}
// The Hub is opaque. Keep the editor data and input listeners alive underneath.
export const editorCovered=()=>globalThis.document?.getElementById?.('hubOverlay')?.hidden===false;
export const editorPacer=createFramePacer({activeMs:180,idleIntervalMs:Infinity,covered:editorCovered});
export function invalidateEditorView(){editorPacer.activity(performance.now())}
// Switch: `editorPacing.enabled=false` restores continuous rendering.
export const editorPacing={enabled:true};
export const activityEvents=Object.freeze(['click','pointerdown','pointermove','pointerup','wheel','keydown','keyup','touchstart','touchmove','dragover','drop','focus','resize','input','change','warlike:hdri-ready','warlike:hdri-cleared']);
export const activityDocumentEvents=Object.freeze(['warlike:capture-frame','warlike:change','warlike:scene-navigation','warlike:workspace','warlike:scenechanged','visibilitychange','warlike:project','warlike:play-view']);
export function installEditorActivity(win=globalThis.window,doc=globalThis.document,pacer=editorPacer,now=()=>performance.now()){
 if(!win?.addEventListener||!doc?.addEventListener)return false;
 const mark=()=>pacer.activity(now());
 for(const type of activityEvents)win.addEventListener(type,mark,{passive:true,capture:true});
 for(const type of activityDocumentEvents)doc.addEventListener(type,mark);
 mark();return true;
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installEditorActivity();

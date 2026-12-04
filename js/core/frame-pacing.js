// Frame pacing for the editor views. A game runs at full rate; an editor that
// nobody is touching does not need 60 images per second. When there has been no
// input and no scene change for a moment, the Scene view is redrawn a few times
// per second only, and goes back to full rate on the first input.
// Never used in Play nor in exported games.
export function createFramePacer({activeMs=1500,idleIntervalMs=100}={}){
 // Each view (2D canvas, 3D canvas) has its own rhythm; activity is shared.
 let lastActivity=-Infinity,rendered=0,skipped=0;const lastRender=new Map();
 return {
  // Any input or scene change: full rate for the next `activeMs`.
  activity(now){if(Number.isFinite(now))lastActivity=now},
  // true = draw this frame. `animating` keeps full rate (previews, drags, navigation).
  shouldRender(now,{animating=false,focused=true,view='main'}={}){
   if(!Number.isFinite(now))return true;
   const busy=animating||focused&&now-lastActivity<activeMs;
   if(busy||now-(lastRender.get(view)??-Infinity)>=idleIntervalMs){lastRender.set(view,now);rendered++;return true}
   skipped++;return false;
  },
  // true when no input or scene change for `activeMs`: the idle views are throttled.
  quiet:now=>!(now-lastActivity<activeMs),
  stats:()=>({rendered,skipped,idle:Number.isFinite(lastActivity)}),
  reset(){rendered=0;skipped=0}
 };
}
export const editorPacer=createFramePacer();
// Switch: `editorPacing.enabled=false` restores continuous rendering.
export const editorPacing={enabled:true};
export const activityEvents=Object.freeze(['pointerdown','pointermove','pointerup','wheel','keydown','keyup','touchstart','touchmove','dragover','drop','focus','resize']);
export const activityDocumentEvents=Object.freeze(['warlike:change','warlike:scene-navigation','warlike:workspace','warlike:scenechanged','visibilitychange']);
export function installEditorActivity(win=globalThis.window,doc=globalThis.document,pacer=editorPacer,now=()=>performance.now()){
 if(!win?.addEventListener||!doc?.addEventListener)return false;
 const mark=()=>pacer.activity(now());
 for(const type of activityEvents)win.addEventListener(type,mark,{passive:true,capture:true});
 for(const type of activityDocumentEvents)doc.addEventListener(type,mark);
 mark();return true;
}
if(typeof window!=='undefined'&&typeof document!=='undefined')installEditorActivity();

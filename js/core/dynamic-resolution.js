// Dynamic resolution for 3D Play (Unity: Dynamic Resolution). When the game cannot
// hold its frame time, the 3D image is rendered with fewer pixels and stretched
// to the same size on screen; when there is room again, it goes back up.
// If lowering the resolution does not help (the slowness is not the pixels, or
// the display itself runs at 30 Hz), the change is undone and the scaler stops.
export const resolutionSteps=Object.freeze([1,.85,.7,.55]);
export function createDynamicResolution({slowMs=26,fastMs=18,downAfterMs=1200,upAfterMs=5000,settleMs=1500,minGain=.1}={}){
 let step=0,ema=null,slowSince=null,fastSince=null,settleUntil=-Infinity,locked=false,check=null,upDelay=upAfterMs,changes=0,longFrames=0;
 const api={
  get scale(){return resolutionSteps[step]},
  get locked(){return locked},
  // One call per rendered frame with its duration. Returns the scale to use.
  update(frameMs,now){
   if(locked||!(frameMs>0)||!Number.isFinite(now))return resolutionSteps[step];
   // One long frame is a pause (tab switch, loading) and says nothing about
   // rendering speed; several in a row are a machine that really is that slow.
   if(frameMs>500){if(++longFrames<3){slowSince=fastSince=null;return resolutionSteps[step]}}else longFrames=0;
   ema=ema===null?frameMs:ema+(frameMs-ema)*.12;
   if(now<settleUntil)return resolutionSteps[step];
   if(check){
    // Did the last reduction buy anything?
    if(ema>check.before*(1-minGain)){step=check.previous;locked=true;changes++;check=null;return resolutionSteps[step]}
    check=null;
   }
   if(ema>slowMs){fastSince=null;slowSince??=now;
    // Under sustained GPU pressure, test a larger reduction at once.
    // Keep the gain check and the original scale for a CPU-bound rollback.
    const severe=ema>=55&&ema<=500;
    if(now-slowSince>=downAfterMs&&step<resolutionSteps.length-1){
     check={before:ema,previous:step};
     step=Math.min(resolutionSteps.length-1,step+(severe?2:1));
     changes++;slowSince=null;settleUntil=now+settleMs;ema=null;upDelay=Math.min(upDelay*2,60000)
    }
   }else if(ema<fastMs){slowSince=null;fastSince??=now;
    if(now-fastSince>=upDelay&&step>0){step--;changes++;fastSince=null;settleUntil=now+settleMs;ema=null}
   }else{slowSince=null;fastSince=null}
   return resolutionSteps[step];
  },
  reset(){longFrames=0;step=0;ema=null;slowSince=fastSince=null;settleUntil=-Infinity;locked=false;check=null;upDelay=upAfterMs},
  stats:()=>({scale:resolutionSteps[step],step,locked,changes,averageMs:ema})
 };
 return api;
}

export function stepPossession(state,dt,{enabled=true,exposure=0,resistance=0}={}){
 if(!enabled||!Number.isFinite(dt)||dt<=0)return state;
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const progress=clamp(clamp(state?.progress)+Math.min(dt,.1)*(clamp(exposure)*.4-clamp(resistance)*.7));
 const possessed=progress>=1||(state?.possessed===true&&progress>.25);
 return {progress,possessed,transition:possessed!==Boolean(state?.possessed)?(possessed?'possessed':'released'):null};
}

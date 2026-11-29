export function paranormalAtmosphere(event,{elapsed=0,intensity=1,baseLight=1}={}){
 const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
 const amount=clamp(intensity),base=clamp(baseLight),t=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
 if(event==='flicker')return {light:base*(1-amount*(.5+.5*Math.sin(t*35))),cue:null};
 if(event==='blackout')return {light:base*(1-amount),cue:null};
 const cues={knock:'door',whisper:'distant',apparition:'alert',jumpscare:'jumpscare'};
 return {light:base,cue:Object.hasOwn(cues,event)?cues[event]:null};
}

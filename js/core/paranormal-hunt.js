export function stepHunt(state,dt,config={},observation={}){
 if(config.enabled===false||!Number.isFinite(dt)||dt<=0)return {state,event:null};
 const valid=['idle','warning','hunt','cooldown'],phase=valid.includes(state?.phase)?state.phase:'idle';
 const duration=(v,d)=>Number.isFinite(v)?Math.max(.1,v):d;
 const remaining=Math.max(0,(Number.isFinite(state?.remaining)?state.remaining:0)-Math.min(dt,.1));
 if(phase==='idle'&&observation.trigger===true)return {state:{phase:'warning',remaining:duration(config.warning,3)},event:'huntWarning'};
 if(remaining===0&&phase==='warning')return {state:{phase:'hunt',remaining:duration(config.duration,20)},event:'huntStart'};
 if(remaining===0&&phase==='hunt')return {state:{phase:'cooldown',remaining:duration(config.cooldown,30)},event:'huntEnd'};
 if(remaining===0&&phase==='cooldown')return {state:{phase:'idle',remaining:0},event:null};
 return {state:{phase,remaining},event:null};
}

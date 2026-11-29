export const defaultSanity=()=>({enabled:true,value:100,stress:0,drainRate:8,recoveryRate:2});
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function stepSanity(config,dt,exposure=0){
 if(!config||config.enabled===false||!Number.isFinite(dt)||dt<=0)return config;
 const c={...defaultSanity(),...config},n=(v,d)=>Number.isFinite(v)?v:d;
 const e=clamp(n(exposure,0),0,1),t=Math.min(dt,.1);
 return {...c,value:clamp(n(c.value,100)+t*((1-e)*Math.max(0,n(c.recoveryRate,2))-e*Math.max(0,n(c.drainRate,8))),0,100),stress:clamp(n(c.stress,0)+t*(e*12-(1-e)*4),0,100)};
}

// Shared Video Player frames (runtime only), drawn by the 2D renderer.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>c&&typeof c==='object'&&c.enabled!==false;
export const videos=new Map();
export const videoElementFor=entity=>videos.get(entity?.id)?.video||null;
// 2D: draws the current frame on the object's rectangle (world space).
export function drawVideoPlayers2d(ctx,entities){
 for(const o of entities||[]){
  const c=o?.videoPlayer;if(!on(c)||c.renderMode!=='object2d'||o.enabled===false||o.visible===false)continue;
  const v=videoElementFor(o);if(!v||v.readyState<2)continue;
  ctx.save();ctx.globalAlpha*=clamp(c.alpha??1,0,1);
  const w=n(o.w,32),h=n(o.h,32),vr=(v.videoWidth||16)/(v.videoHeight||9),r=w/h;let dw=w,dh=h;
  if(c.aspectRatio==='fitInside'){if(vr>r)dh=w/vr;else dw=h*vr}else if(c.aspectRatio==='fitOutside'){if(vr>r)dw=h*vr;else dh=w/vr;ctx.beginPath();ctx.rect(o.x,o.y,w,h);ctx.clip()}
  ctx.drawImage(v,n(o.x)+(w-dw)/2,n(o.y)+(h-dh)/2,dw,dh);ctx.restore();
 }
}

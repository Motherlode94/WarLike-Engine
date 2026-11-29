// Unity Particle System (main module, Emission, Shape, Color / Size over Lifetime)
// on top of the engine's FX particles. Pure settings and timing: the particles
// themselves are simulated and drawn by fx-runtime.js.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const colour=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value):fallback;
export const particleShapes=Object.freeze(['cone','sphere']);
export const particleSizeModes=Object.freeze(['shrink','constant','grow']);
export const defaultParticleSystem=()=>({enabled:true,preview:false,playOnAwake:true,duration:5,looping:true,startDelay:0,startLifetime:1.5,startSpeed:60,startSize:8,startColor:'#ffffff',endColor:'#ffffff',gravityModifier:0,maxParticles:200,rateOverTime:10,burstCount:0,shape:'cone',angle:25,direction:-90,sizeOverLifetime:'shrink',fadeOut:true,collision:false});
export const particleSystemLabels=Object.freeze({enabled:'Actif',preview:'Aperçu dans l’éditeur',playOnAwake:'Play On Awake',duration:'Duration (s)',looping:'Looping',startDelay:'Start Delay (s)',startLifetime:'Start Lifetime (s)',startSpeed:'Start Speed (unités/s)',startSize:'Start Size (unités)',startColor:'Start Color',endColor:'Color over Lifetime · couleur finale',gravityModifier:'Gravity Modifier (1 = gravité terrestre)',maxParticles:'Max Particles',rateOverTime:'Emission · Rate over Time (par seconde)',burstCount:'Emission · Burst (au début de chaque cycle)',shape:'Shape',angle:'Shape · Angle du cône (°)',direction:'Shape · Direction (° dans le plan, −90 = vers le haut en 2D)',sizeOverLifetime:'Size over Lifetime',fadeOut:'Color over Lifetime · fondu en fin de vie',collision:'Collision · disparaît sur un collider'});
export const particleSystemOptions=Object.freeze({shape:[['cone','Cone'],['sphere','Sphere']],sizeOverLifetime:[['shrink','Rétrécit'],['constant','Constante'],['grow','Grandit']]});
export const particleSystemActive=o=>!!o?.particleSystem&&typeof o.particleSystem==='object'&&o.particleSystem.enabled!==false&&o.enabled!==false;

// Normalised settings: any stored value is brought into a safe range.
export function particleSystemSettings(c={}){
 return {
  playOnAwake:c.playOnAwake!==false,playing:c.playing,duration:clamp(c.duration??5,.05,600),looping:c.looping!==false,startDelay:clamp(c.startDelay??0,0,600),
  startLifetime:clamp(c.startLifetime??1.5,.05,8),startSpeed:clamp(c.startSpeed??60,0,4000),startSize:clamp(c.startSize??8,.5,512),
  startColor:colour(c.startColor,'#ffffff'),endColor:colour(c.endColor,colour(c.startColor,'#ffffff')),gravityModifier:clamp(c.gravityModifier??0,-10,10),
  maxParticles:Math.round(clamp(c.maxParticles??200,0,1600)),rateOverTime:clamp(c.rateOverTime??10,0,500),burstCount:Math.round(clamp(c.burstCount??0,0,1600)),
  shape:particleShapes.includes(c.shape)?c.shape:'cone',angle:clamp(c.angle??25,0,90),direction:n(c.direction,-90),
  sizeOverLifetime:particleSizeModes.includes(c.sizeOverLifetime)?c.sizeOverLifetime:'shrink',fadeOut:c.fadeOut!==false,collision:c.collision===true
 };
}
// How many particles to emit this frame. `timeline` is the per-object clock
// ({time, accumulator, cycle}); `alive` is how many of its particles still live.
export function particleSystemEmission(settings,timeline,dt,alive=0){
 const s=settings,frame=clamp(dt,0,.1);
 // Play On Awake off: waits until a script sets `playing` to true. `playing:false` stops it.
 if(s.playing===false||!s.playOnAwake&&s.playing!==true){timeline.time=0;timeline.accumulator=0;timeline.cycle=-1;return 0}
 timeline.time=n(timeline.time)+frame;
 const t=timeline.time-s.startDelay;if(t<0)return 0;
 const cycle=Math.floor(t/s.duration);
 if(!s.looping&&cycle>=1)return 0;
 let count=0;
 if(cycle>n(timeline.cycle,-1)){timeline.cycle=cycle;count+=s.burstCount}
 timeline.accumulator=Math.min(s.rateOverTime*.25+1,n(timeline.accumulator)+s.rateOverTime*frame);
 const steady=Math.floor(timeline.accumulator);timeline.accumulator-=steady;count+=steady;
 return Math.max(0,Math.min(count,s.maxParticles-Math.max(0,n(alive))));
}
// Options for emitFx. The FX runtime draws sizes around 6.5 × scale, spreads speed
// over 35–100 % and lifetime over 60–100 %: Start values are therefore averages.
const SIZE_BASE=6.5,GRAVITY=9.81*64;
export function particleSystemFxOptions(settings,mode='2d'){
 const s=settings,scale=clamp(s.startSize/SIZE_BASE,.1,12);
 return {
  color:s.startColor,endColor:s.endColor,scale,speed:s.startSpeed/scale/.675,lifetime:Math.min(8,s.startLifetime/.8),gravity:s.gravityModifier*GRAVITY,
  shape:s.shape==='sphere'?'burst':'cone',direction:s.direction,spread:s.angle*2,drag:0,collision:s.collision,mode,
  sizeCurve:s.sizeOverLifetime==='grow'?[{time:0,value:.2},{time:1,value:1}]:s.sizeOverLifetime==='constant'?[{time:0,value:1},{time:1,value:1}]:[{time:0,value:1},{time:1,value:0}],
  alphaCurve:s.fadeOut?[{time:0,value:1},{time:.6,value:1},{time:1,value:0}]:[{time:0,value:1},{time:1,value:1}]
 };
}

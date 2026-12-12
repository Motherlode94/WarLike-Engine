// Unity Particle System: main module, Emission (rate over time and distance,
// timed bursts), Shape, Color / Size over Lifetime, Simulation Space, Prewarm.
// Pure settings, timing and spawning; fx-runtime.js simulates and draws the particles.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const colour=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value):fallback;
export const particleShapes=Object.freeze(['cone','sphere','circle','box','edge']);
export const particleSizeModes=Object.freeze(['shrink','constant','grow']);
export const particleAxes=Object.freeze(['up','forward','down']);
export const particleSpaces=Object.freeze(['world','local']);
export const defaultParticleSystem=()=>({enabled:true,preview:false,playOnAwake:true,duration:5,looping:true,prewarm:false,startDelay:0,
 startLifetime:1.5,startLifetimeMax:0,startSpeed:60,startSpeedMax:0,startSize:8,startSizeMax:0,startColor:'#ffffff',endColor:'#ffffff',
 gravityModifier:0,drag:0,simulationSpace:'world',maxParticles:200,
 rateOverTime:10,rateOverDistance:0,burstCount:0,bursts:'',
 shape:'cone',angle:25,radius:0,emitFromShell:false,boxWidth:64,boxHeight:64,boxDepth:64,direction:-90,axis:'up',
 sizeOverLifetime:'shrink',fadeOut:true,collision:false});
export const particleSystemLabels=Object.freeze({enabled:'Actif',preview:'Aperçu dans l’éditeur',playOnAwake:'Play On Awake',duration:'Duration (s)',looping:'Looping',prewarm:'Prewarm · déjà en régime au départ (Looping)',startDelay:'Start Delay (s)',
 startLifetime:'Start Lifetime (s)',startLifetimeMax:'Start Lifetime · max aléatoire (0 = constant)',startSpeed:'Start Speed (unités/s)',startSpeedMax:'Start Speed · max aléatoire (0 = constant)',startSize:'Start Size (unités)',startSizeMax:'Start Size · max aléatoire (0 = constant)',startColor:'Start Color',endColor:'Color over Lifetime · couleur finale',
 gravityModifier:'Gravity Modifier (1 = gravité terrestre)',drag:'Limit Velocity · Drag (0–10)',simulationSpace:'Simulation Space',maxParticles:'Max Particles',
 rateOverTime:'Emission · Rate over Time (par seconde)',rateOverDistance:'Emission · Rate over Distance (par unité parcourue)',burstCount:'Emission · Burst au début de chaque cycle',bursts:'Emission · Bursts « temps:nombre ; temps:nombre »',
 shape:'Shape',angle:'Shape · Angle du cône (°)',radius:'Shape · Radius (unités)',emitFromShell:'Shape · Emit from Shell (bord seulement)',boxWidth:'Shape · Box X',boxHeight:'Shape · Box Y (profondeur en 3D)',boxDepth:'Shape · Box Z (hauteur, 3D)',direction:'Shape · Direction 2D (°, −90 = vers le haut) + rotation de l’objet',axis:'Shape · Axe 3D (suit l’orientation de l’objet)',
 sizeOverLifetime:'Size over Lifetime',fadeOut:'Color over Lifetime · fondu en fin de vie',collision:'Collision · disparaît sur un collider'});
export const particleSystemOptions=Object.freeze({shape:[['cone','Cone'],['sphere','Sphere'],['circle','Circle'],['box','Box'],['edge','Edge']],sizeOverLifetime:[['shrink','Rétrécit'],['constant','Constante'],['grow','Grandit']],axis:[['up','Up · vers le haut'],['forward','Forward · devant l’objet'],['down','Down · vers le bas']],simulationSpace:[['world','World'],['local','Local · suit l’objet']]});
export const particleSystemActive=o=>!!o?.particleSystem&&typeof o.particleSystem==='object'&&o.particleSystem.enabled!==false&&o.enabled!==false;

// Unity Bursts: « time:count ; time:count », times in seconds inside one cycle.
export function parseParticleBursts(text){
 return String(text??'').split(';').slice(0,16).map(part=>part.split(':').map(v=>Number(v.trim()))).filter(p=>p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>0).map(([time,count])=>({time,count:Math.min(1600,Math.round(count))})).sort((a,b)=>a.time-b.time);
}
// Normalised settings: any stored value is brought into a safe range. Fields
// missing from older data take the defaults, so those systems behave as before.
export function particleSystemSettings(c={}){
 const range=(value,max,low,high,fallback)=>{const a=clamp(value??fallback,low,high),b=n(max)>0?clamp(max,low,high):a;return [Math.min(a,b),Math.max(a,b)]};
 const bursts=parseParticleBursts(c.bursts),legacy=Math.round(clamp(c.burstCount??0,0,1600));
 return {
  playOnAwake:c.playOnAwake!==false,playing:c.playing,duration:clamp(c.duration??5,.05,600),looping:c.looping!==false,prewarm:c.prewarm===true,startDelay:clamp(c.startDelay??0,0,600),
  lifetime:range(c.startLifetime,c.startLifetimeMax,.05,8,1.5),speed:range(c.startSpeed,c.startSpeedMax,0,4000,60),size:range(c.startSize,c.startSizeMax,.5,512,8),
  startColor:colour(c.startColor,'#ffffff'),endColor:colour(c.endColor,colour(c.startColor,'#ffffff')),gravityModifier:clamp(c.gravityModifier??0,-10,10),drag:clamp(c.drag??0,0,10),
  simulationSpace:particleSpaces.includes(c.simulationSpace)?c.simulationSpace:'world',maxParticles:Math.round(clamp(c.maxParticles??200,0,1600)),
  rateOverTime:clamp(c.rateOverTime??10,0,500),rateOverDistance:clamp(c.rateOverDistance??0,0,10),
  bursts:legacy?[{time:0,count:legacy},...bursts]:bursts,
  shape:particleShapes.includes(c.shape)?c.shape:'cone',angle:clamp(c.angle??25,0,90),radius:clamp(c.radius??0,0,2048),emitFromShell:c.emitFromShell===true,
  box:[clamp(c.boxWidth??64,0,4096),clamp(c.boxHeight??64,0,4096),clamp(c.boxDepth??64,0,4096)],direction:n(c.direction,-90),axis:particleAxes.includes(c.axis)?c.axis:'up',
  sizeOverLifetime:particleSizeModes.includes(c.sizeOverLifetime)?c.sizeOverLifetime:'shrink',fadeOut:c.fadeOut!==false,collision:c.collision===true
 };
}

// Play / Stop / Emit asked by scripts and Blueprints while the game runs. Kept off
// the objects: the authored `particleSystem` data is never modified.
let commands=new WeakMap();
export function resetParticleCommands(){commands=new WeakMap()}
const commandOf=o=>commands.get(o)||commands.set(o,{playing:undefined,emit:0}).get(o);
export function playParticleSystem(o){if(o&&typeof o==='object'){const c=commandOf(o);c.playing=true;c.restart=true}}
export function stopParticleSystem(o){if(o&&typeof o==='object')commandOf(o).playing=false}
export function emitParticles(o,count){if(o&&typeof o==='object')commandOf(o).emit=Math.min(1600,commandOf(o).emit+Math.max(0,Math.round(n(count))))}
export const particleCommand=o=>commands.get(o)||null;

// How many particles to emit this frame. `timeline` is the per-object clock
// ({time, accumulator, cycle, distance}); `alive` counts its living particles;
// `moved` is how far the emitter travelled since the previous frame.
export function particleSystemEmission(settings,timeline,dt,alive=0,moved=0){
 const s=settings,frame=clamp(dt,0,.1);
 if(s.playing===false||!s.playOnAwake&&s.playing!==true){timeline.time=0;timeline.accumulator=0;timeline.cycle=-1;timeline.distance=0;return 0}
 if(frame===0)return 0;
 const previous=n(timeline.time)-s.startDelay;
 timeline.time=n(timeline.time)+frame;
 const t=timeline.time-s.startDelay;
 if(t<0)return 0;
 const from=Math.max(0,previous),to=s.looping?t:Math.min(t,s.duration);
 const elapsed=Math.max(0,to-from),epsilon=1e-9;
 let count=0;
 // Every crossed burst is visited, including the end of the previous cycle.
 // Durations are at least .05s, so a clamped frame crosses at most three boundaries.
 const first=Math.max(0,Math.floor(from/s.duration)),last=s.looping?Math.floor(t/s.duration+epsilon):0;
 for(let cycle=first;cycle<=last;cycle++){
  for(const burst of s.bursts||[]){
   if(burst.time>=s.duration)continue; // half-open cycle [0,duration)
   const at=cycle*s.duration+burst.time;
   if(at<=t+epsilon&&(at>previous+epsilon||(timeline.cycle==null||timeline.cycle<0)&&at===0))count+=burst.count;
  }
 }
 timeline.cycle=s.looping?last:0;
 const steadyTotal=n(timeline.accumulator)+s.rateOverTime*elapsed;
 const steady=Math.floor(steadyTotal+epsilon);timeline.accumulator=Math.max(0,steadyTotal-steady);count+=steady;
 if(s.rateOverDistance>0&&moved>0&&elapsed>0){
  // Only the active fraction of this frame contributes during delay or shutdown.
  timeline.distance=Math.min(64,n(timeline.distance)+Math.min(moved,2048)*s.rateOverDistance*(elapsed/frame));
  const trail=Math.floor(timeline.distance+epsilon);timeline.distance=Math.max(0,timeline.distance-trail);count+=trail;
 }
 return Math.max(0,Math.min(count,s.maxParticles-Math.max(0,n(alive))));
}

const GRAVITY=9.81*64,lerp=(range,t)=>range[0]+(range[1]-range[0])*t;
const curves=s=>({
 sizeCurve:s.sizeOverLifetime==='grow'?[{time:0,value:.2},{time:1,value:1}]:s.sizeOverLifetime==='constant'?[{time:0,value:1},{time:1,value:1}]:[{time:0,value:1},{time:1,value:0}],
 alphaCurve:s.fadeOut?[{time:0,value:1},{time:.6,value:1},{time:1,value:0}]:[{time:0,value:1},{time:1,value:1}]
});
// One particle with exact Start values (or a value between Start and its max).
// Scene coordinates: x, y on the ground (y is the screen axis in 2D), z up (3D).
// `pose` = {x, y, z, rotation (degrees)} of the emitter.
export function spawnParticle(settings,pose,mode,rng=Math.random,ownerId=null){
 const s=settings,is3d=mode==='3d',speed=lerp(s.speed,rng()),turn=n(pose.rotation)*Math.PI/180;
 let px=0,py=0,pz=0,dx=0,dy=0,dz=0;
 if(!is3d){
  const base=(s.direction+n(pose.rotation))*Math.PI/180,ax=Math.cos(base),ay=Math.sin(base),sx=-ay,sy=ax;
  if(s.shape==='sphere'||s.shape==='circle'){const a=rng()*Math.PI*2,r=s.radius*(s.emitFromShell?1:Math.sqrt(rng()));dx=Math.cos(a);dy=Math.sin(a);px=dx*r;py=dy*r}
  else if(s.shape==='box'){const u=(rng()-.5)*s.box[0],v=(rng()-.5)*s.box[1];px=sx*u+ax*v;py=sy*u+ay*v;dx=ax;dy=ay}
  else if(s.shape==='edge'){const u=(rng()*2-1)*s.radius;px=sx*u;py=sy*u;dx=ax;dy=ay}
  else{const a=base+(rng()*2-1)*s.angle*Math.PI/180,u=(rng()*2-1)*s.radius;px=sx*u;py=sy*u;dx=Math.cos(a);dy=Math.sin(a)}
 }else{
  // Axis and two perpendiculars. Forward is where the object faces on the ground.
  const fx=-Math.sin(turn),fy=Math.cos(turn);
  const A=s.axis==='forward'?[fx,fy,0]:s.axis==='down'?[0,0,-1]:[0,0,1],U=s.axis==='forward'?[fy,-fx,0]:[Math.cos(turn),Math.sin(turn),0],V=s.axis==='forward'?[0,0,1]:[-Math.sin(turn),Math.cos(turn),0];
  const on=(a,b,c)=>[A[0]*a+U[0]*b+V[0]*c,A[1]*a+U[1]*b+V[1]*c,A[2]*a+U[2]*b+V[2]*c];
  if(s.shape==='sphere'){const z=rng()*2-1,a=rng()*Math.PI*2,h=Math.sqrt(1-z*z),r=s.radius*(s.emitFromShell?1:Math.cbrt(rng()));[dx,dy,dz]=[h*Math.cos(a),h*Math.sin(a),z];[px,py,pz]=[dx*r,dy*r,dz*r]}
  else if(s.shape==='circle'){const a=rng()*Math.PI*2,r=s.radius*(s.emitFromShell?1:Math.sqrt(rng()));[dx,dy,dz]=on(0,Math.cos(a),Math.sin(a));[px,py,pz]=[dx*r,dy*r,dz*r]}
  else if(s.shape==='box'){[px,py,pz]=[(rng()-.5)*s.box[0],(rng()-.5)*s.box[1],(rng()-.5)*s.box[2]];const c=Math.cos(turn),k=Math.sin(turn);[px,py]=[px*c-py*k,px*k+py*c];[dx,dy,dz]=A}
  else if(s.shape==='edge'){const u=(rng()*2-1)*s.radius;[px,py,pz]=on(0,u,0);[dx,dy,dz]=A}
  else{const tilt=rng()*s.angle*Math.PI/180,a=rng()*Math.PI*2,r=s.radius*Math.sqrt(rng()),b=rng()*Math.PI*2;[dx,dy,dz]=on(Math.cos(tilt),Math.sin(tilt)*Math.cos(a),Math.sin(tilt)*Math.sin(a));[px,py,pz]=on(0,Math.cos(b)*r,Math.sin(b)*r)}
 }
 return {x:n(pose.x)+px,y:n(pose.y)+py,z:Math.max(0,n(pose.z)+pz),vx:dx*speed,vy:dy*speed,vz:dz*speed,gravity:s.gravityModifier*GRAVITY,age:0,life:lerp(s.lifetime,rng()),size:lerp(s.size,rng()),
  color:s.startColor,endColor:s.endColor,...curves(s),trail:null,collision:s.collision,ownerId,drag:s.drag,kind:'energy',mode,anchorId:s.simulationSpace==='local'?ownerId:null};
}
// Prewarm: a particle as it would be `age` seconds after its emission.
export function ageParticle(p,age){
 const t=Math.max(0,Math.min(n(age),p.life*.98)),sign=p.mode==='3d'?-1:1;
 p.x+=p.vx*t;p.y+=p.vy*t+(p.mode==='2d'?.5*p.gravity*t*t:0);p.z=Math.max(0,p.z+p.vz*t+(p.mode==='3d'?-.5*p.gravity*t*t:0));
 if(p.mode==='3d')p.vz+=sign*p.gravity*t;else p.vy+=sign*p.gravity*t;p.age=t;return p;
}

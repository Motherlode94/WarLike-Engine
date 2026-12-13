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
 sizeOverLifetime:'shrink',fadeOut:true,collision:false,
 sizeKeys:'',alphaKeys:'',colorKeys:'',noiseStrength:0,noiseFrequency:1,velocityLimit:0,
 startRotation:0,angularVelocity:0,trails:false,blendMode:'additive',renderShape:'glow'});
export const particleSystemLabels=Object.freeze({enabled:'Actif',preview:'Aperçu dans l’éditeur',playOnAwake:'Play On Awake',duration:'Duration (s)',looping:'Looping',prewarm:'Prewarm · déjà en régime au départ (Looping)',startDelay:'Start Delay (s)',
 startLifetime:'Start Lifetime (s)',startLifetimeMax:'Start Lifetime · max aléatoire (0 = constant)',startSpeed:'Start Speed (unités/s)',startSpeedMax:'Start Speed · max aléatoire (0 = constant)',startSize:'Start Size (unités)',startSizeMax:'Start Size · max aléatoire (0 = constant)',startColor:'Start Color',endColor:'Color over Lifetime · couleur finale',
 gravityModifier:'Gravity Modifier (1 = gravité terrestre)',drag:'Limit Velocity · Drag (0–10)',simulationSpace:'Simulation Space',maxParticles:'Max Particles',
 rateOverTime:'Emission · Rate over Time (par seconde)',rateOverDistance:'Emission · Rate over Distance (par unité parcourue)',burstCount:'Emission · Burst au début de chaque cycle',bursts:'Emission · Bursts « temps:nombre ; temps:nombre »',
 shape:'Shape',angle:'Shape · Angle du cône (°)',radius:'Shape · Radius (unités)',emitFromShell:'Shape · Emit from Shell (bord seulement)',boxWidth:'Shape · Box X',boxHeight:'Shape · Box Y (profondeur en 3D)',boxDepth:'Shape · Box Z (hauteur, 3D)',direction:'Shape · Direction 2D (°, −90 = vers le haut) + rotation de l’objet',axis:'Shape · Axe 3D (suit l’orientation de l’objet)',
 sizeOverLifetime:'Size over Lifetime',fadeOut:'Color over Lifetime · fondu en fin de vie',collision:'Collision · disparaît sur un collider',
 sizeKeys:'Size over Lifetime · clés temps:valeur',alphaKeys:'Alpha over Lifetime · clés temps:valeur',colorKeys:'Color over Lifetime · clés temps:#rrggbb',
 noiseStrength:'Noise · accélération (unités/s²)',noiseFrequency:'Noise · fréquence (Hz)',velocityLimit:'Limit Velocity · vitesse max (0 = illimitée)',
 startRotation:'Start Rotation (°)',angularVelocity:'Rotation over Lifetime (°/s)',trails:'Trails · particules',
 blendMode:'Renderer · Blend Mode',renderShape:'Renderer · forme procédurale'});
export const particleSystemOptions=Object.freeze({shape:[['cone','Cone'],['sphere','Sphere'],['circle','Circle'],['box','Box'],['edge','Edge']],sizeOverLifetime:[['shrink','Rétrécit'],['constant','Constante'],['grow','Grandit']],axis:[['up','Up · vers le haut'],['forward','Forward · devant l’objet'],['down','Down · vers le bas']],simulationSpace:[['world','World'],['local','Local · suit l’objet']],blendMode:[['additive','Additive'],['alpha','Alpha']],renderShape:[['glow','Glow (legacy)'],['soft','Soft'],['disc','Disc'],['square','Square']]});
export const particleSystemActive=o=>!!o?.particleSystem&&typeof o.particleSystem==='object'&&o.particleSystem.enabled!==false&&o.enabled!==false;

// Unity Bursts: « time:count ; time:count », times in seconds inside one cycle.
export function parseParticleBursts(text){
 return String(text??'').split(';').slice(0,16).map(part=>part.split(':').map(v=>Number(v.trim()))).filter(p=>p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>0).map(([time,count])=>({time,count:Math.min(1600,Math.round(count))})).sort((a,b)=>a.time-b.time);
}
// Compact Inspector-editable curves. Times are normalized; the last duplicate wins.
export function parseParticleKeys(value,{color=false,max=3}={}){
 const keys=new Map();
 for(const entry of String(value??'').slice(0,2048).split(';').slice(0,32)){
  const [a,b,...rest]=entry.split(':').map(x=>x.trim());
  if(!a||!b||rest.length||!Number.isFinite(Number(a)))continue;
  const time=Number(a);if(time<0||time>1)continue;
  if(color){if(/^#[0-9a-f]{6}$/i.test(b))keys.set(time,b)}
  else if(Number.isFinite(Number(b)))keys.set(time,clamp(b,0,max));
 }
 return [...keys].sort((a,b)=>a[0]-b[0]).map(([time,value])=>({time,value}));
}
export function sampleParticleKeys(keys,time,fallback){
 if(!keys?.length)return fallback;
 if(time<=keys[0].time)return keys[0].value;
 if(time>=keys.at(-1).time)return keys.at(-1).value;
 const i=keys.findIndex(k=>k.time>=time),a=keys[i-1],b=keys[i],t=(time-a.time)/(b.time-a.time);
 if(typeof a.value==='string')return '#'+[1,3,5].map(i=>Math.round(parseInt(a.value.slice(i,i+2),16)*(1-t)+parseInt(b.value.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
 return a.value+(b.value-a.value)*t;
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
  sizeOverLifetime:particleSizeModes.includes(c.sizeOverLifetime)?c.sizeOverLifetime:'shrink',fadeOut:c.fadeOut!==false,collision:c.collision===true,
  sizeKeys:parseParticleKeys(c.sizeKeys),alphaKeys:parseParticleKeys(c.alphaKeys,{max:1}),colorKeys:parseParticleKeys(c.colorKeys,{color:true}),
  noiseStrength:clamp(c.noiseStrength??0,0,4000),noiseFrequency:clamp(c.noiseFrequency??1,.01,30),velocityLimit:clamp(c.velocityLimit??0,0,8000),
  startRotation:clamp(c.startRotation??0,-36000,36000),angularVelocity:clamp(c.angularVelocity??0,-3600,3600),trails:c.trails===true,
  blendMode:c.blendMode==='alpha'?'alpha':'additive',renderShape:['glow','soft','disc','square'].includes(c.renderShape)?c.renderShape:'glow'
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
// Scene FX axes: x,z(world up),y(world depth). Match the renderer's Y*X*Z
// quaternion (negative yaw) and the existing 2D clockwise canvas rotation.
export function rotateParticleVector(v,pose,mode,inverse=false){
 if(mode!=='3d'){const t=n(pose.rotation)*Math.PI/180*(inverse?-1:1),c=Math.cos(t),s=Math.sin(t);return [v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]]}
 const x=n(pose.rotationX3d)*Math.PI/360,y=-n(pose.rotation)*Math.PI/360,z=n(pose.rotationZ3d)*Math.PI/360;
 const a=Math.sin(x),b=Math.sin(y),c=Math.sin(z),A=Math.cos(x),B=Math.cos(y),C=Math.cos(z);
 let qx=B*a*C+b*A*c,qy=b*A*C-B*a*c,qz=B*A*c-b*a*C;const qw=B*A*C+b*a*c;
 if(inverse){qx=-qx;qy=-qy;qz=-qz}
 const [vx,vy,vz]=v,tx=2*(qy*vy-qz*vz),ty=2*(qz*vx-qx*vy),tz=2*(qx*vz-qy*vx);
 // world vector is [v[0],v[2],v[1]].
 return [vx+qw*tx+qy*tz-qz*ty,vy+qw*tz+qx*ty-qy*tx,vz+qw*ty+qz*tx-qx*tz];
}
export function moveLocalParticle(p,previous,next){
 const vector=v=>rotateParticleVector(rotateParticleVector(v,previous,p.mode,true),next,p.mode);
 const position=at=>{const v=vector([at.x-previous.x,at.y-previous.y,at.z-previous.z]);at.x=next.x+v[0];at.y=next.y+v[1];at.z=Math.max(0,next.z+v[2])};
 position(p);[p.vx,p.vy,p.vz]=vector([p.vx,p.vy,p.vz]);
 for(const at of p.trail||[])position(at);
 return p;
}
export function applyParticleMotionModules(p,dt){
 if(p.noiseStrength>0){const t=p.age*p.noiseFrequency*2*Math.PI+(p.noisePhase||0),a=p.noiseStrength*dt;
  p.vx+=Math.sin(t)*a;p.vy+=Math.sin(t*1.371+2)*a;if(p.mode==='3d')p.vz+=Math.sin(t*.713+4)*a}
 if(p.velocityLimit>0){const speed=Math.hypot(p.vx,p.vy,p.vz);if(speed>p.velocityLimit){const factor=p.velocityLimit/speed;p.vx*=factor;p.vy*=factor;p.vz*=factor}}
}
export function updateParticleAppearance(p){
 const t=clamp(p.age/p.life,0,1);
 p.renderSize=p.size*sampleParticleKeys(p.sizeKeys,t,sampleParticleKeys(p.sizeCurve,t,1));
 p.renderAlpha=clamp(sampleParticleKeys(p.alphaKeys,t,sampleParticleKeys(p.alphaCurve,t,1)),0,1);
 p.renderColor=sampleParticleKeys(p.colorKeys,t,sampleParticleKeys([{time:0,value:p.color},{time:1,value:p.endColor}],t,p.color));
 p.renderRotation=(p.startRotation+p.angularVelocity*p.age)*Math.PI/180;
 return p;
}
// One particle with exact Start values (or a value between Start and its max).
// Scene coordinates: x, y on the ground (y is the screen axis in 2D), z up (3D).
// `pose` = {x, y, z, rotation (degrees)} of the emitter.
export function spawnParticle(settings,pose,mode,rng=Math.random,ownerId=null){
 const s=settings,is3d=mode==='3d',speed=lerp(s.speed,rng()),turn=0;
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
 if(is3d){[px,py,pz]=rotateParticleVector([px,py,pz],pose,mode);[dx,dy,dz]=rotateParticleVector([dx,dy,dz],pose,mode)}
 return updateParticleAppearance({x:n(pose.x)+px,y:n(pose.y)+py,z:Math.max(0,n(pose.z)+pz),vx:dx*speed,vy:dy*speed,vz:dz*speed,gravity:s.gravityModifier*GRAVITY,age:0,life:lerp(s.lifetime,rng()),size:lerp(s.size,rng()),
  color:s.startColor,endColor:s.endColor,...curves(s),sizeKeys:s.sizeKeys,alphaKeys:s.alphaKeys,colorKeys:s.colorKeys,trail:s.trails?[]:null,collision:s.collision,ownerId,drag:s.drag,kind:'energy',mode,anchorId:s.simulationSpace==='local'?ownerId:null,
  particleSystem:true,noiseStrength:s.noiseStrength,noiseFrequency:s.noiseFrequency,noisePhase:s.noiseStrength>0?rng()*Math.PI*2:0,velocityLimit:s.velocityLimit,startRotation:s.startRotation,angularVelocity:s.angularVelocity,blendMode:s.blendMode,renderShape:s.renderShape});
}
// Prewarm: a particle as it would be `age` seconds after its emission.
export function ageParticle(p,age){
 const t=Math.max(0,Math.min(n(age),p.life*.98)),sign=p.mode==='3d'?-1:1;
 p.x+=p.vx*t;p.y+=p.vy*t+(p.mode==='2d'?.5*p.gravity*t*t:0);p.z=Math.max(0,p.z+p.vz*t+(p.mode==='3d'?-.5*p.gravity*t*t:0));
 if(p.mode==='3d')p.vz+=sign*p.gravity*t;else p.vy+=sign*p.gravity*t;p.age=t;return p.particleSystem?updateParticleAppearance(p):p;
}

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
 sizeOverLifetime:'shrink',fadeOut:true,collision:false,collisionMode:'kill',collisionBounce:.5,collisionFriction:.1,collisionLifetimeLoss:0,collisionRadius:0,collisionGround:false,targetId:0,subOnBirth:false,subOnCollision:false,subOnDeath:false,subCount:4,subProbability:1,subInheritVelocity:0,
 sizeKeys:'',alphaKeys:'',colorKeys:'',noiseStrength:0,noiseFrequency:1,velocityLimit:0,velocityXKeys:'',velocityYKeys:'',velocityZKeys:'',forceX:0,forceY:0,forceZ:0,radialForce:0,orbitalForce:0,motionSpace:'world',
 startRotation:0,angularVelocity:0,trails:false,blendMode:'additive',renderShape:'glow',textureDataUrl:'',tilesX:1,tilesY:1,flipbookCycles:1,flipbookStartFrame:0,flipbookMode:'lifetime',flipbookFPS:12,textureTint:true});
// Generic authoring presets: explicit Inspector edits, no gameplay logic.
export const particlePresets=Object.freeze({
 smoke:{label:'Smoke · fumée',values:{shape:'cone',angle:28,radius:12,startLifetime:2,startLifetimeMax:4,startSpeed:18,startSpeedMax:32,startSize:12,startSizeMax:22,startColor:'#777777',endColor:'#b9b9b9',rateOverTime:25,gravityModifier:-.025,drag:.4,noiseStrength:10,noiseFrequency:.6,renderShape:'soft',blendMode:'alpha',sizeKeys:'0:.35;.5:1;1:2',alphaKeys:'0:0;.15:.65;1:0'}},
 fire:{label:'Fire · feu',values:{shape:'cone',angle:20,radius:10,startLifetime:.35,startLifetimeMax:.85,startSpeed:35,startSpeedMax:75,startSize:9,startSizeMax:18,rateOverTime:65,gravityModifier:-.04,noiseStrength:22,renderShape:'glow',blendMode:'additive',colorKeys:'0:#fff4bb;.35:#ffad33;1:#a32b12',sizeKeys:'0:.8;.3:1;1:0',alphaKeys:'0:1;1:0'}},
 dust:{label:'Dust · poussière',values:{shape:'sphere',radius:8,startLifetime:.8,startLifetimeMax:1.6,startSpeed:12,startSpeedMax:35,startSize:9,startSizeMax:20,rateOverTime:0,burstCount:24,looping:false,duration:.3,drag:1.5,gravityModifier:.015,renderShape:'soft',blendMode:'alpha',startColor:'#ba9a73',endColor:'#d8cbb8',sizeKeys:'0:.3;1:2',alphaKeys:'0:.7;1:0'}},
 rain:{label:'Rain · pluie',values:{shape:'box',boxWidth:640,boxHeight:8,boxDepth:8,axis:'down',direction:90,startLifetime:1.2,startSpeed:350,startSpeedMax:450,startSize:1.2,rateOverTime:120,maxParticles:220,renderShape:'disc',blendMode:'alpha',startColor:'#a0c8e8',endColor:'#c9dfef',trails:true,fadeOut:false,sizeOverLifetime:'constant'}},
 snow:{label:'Snow · neige',values:{shape:'box',boxWidth:640,boxHeight:8,boxDepth:8,axis:'down',direction:90,startLifetime:4,startLifetimeMax:6,startSpeed:12,startSpeedMax:28,startSize:2,startSizeMax:5,rateOverTime:28,noiseStrength:6,noiseFrequency:.4,renderShape:'soft',blendMode:'alpha',startColor:'#ffffff',endColor:'#dceeff',sizeOverLifetime:'constant'}},
 sparks:{label:'Sparks · étincelles',values:{shape:'sphere',radius:2,startLifetime:.25,startLifetimeMax:1,startSpeed:65,startSpeedMax:200,startSize:1,startSizeMax:3,rateOverTime:0,burstCount:30,looping:false,duration:.2,gravityModifier:.22,drag:.3,renderShape:'glow',blendMode:'additive',trails:true,colorKeys:'0:#ffffff;.2:#fff098;1:#e45c12',alphaKeys:'0:1;1:0'}},
 magic:{label:'Magic · énergie',values:{shape:'sphere',radius:20,startLifetime:1,startLifetimeMax:2,startSpeed:8,startSpeedMax:24,startSize:3,startSizeMax:6,rateOverTime:32,radialForce:-12,orbitalForce:30,renderShape:'glow',blendMode:'additive',colorKeys:'0:#6ce7ff;.5:#a17aff;1:#4422aa',alphaKeys:'0:0;.15:1;1:0'}},
 ambient:{label:'Ambient · lucioles',values:{shape:'box',boxWidth:256,boxHeight:128,boxDepth:96,startSpeed:0,startSpeedMax:8,startLifetime:4,startLifetimeMax:7,startSize:2,startSizeMax:4,rateOverTime:12,noiseStrength:4,noiseFrequency:.35,renderShape:'glow',blendMode:'additive',startColor:'#e4ffb2',endColor:'#8bd7a4',alphaKeys:'0:0;.3:1;.7:.65;1:0'}}
});
export function particlePresetData(name,current={}){
 if(!Object.hasOwn(particlePresets,name))return null;
 const defaults=defaultParticleSystem();
 // Preserve component enablement, preview, unknown extension data, texture and
 // scene references; reset known effect settings to the selected recipe.
 const out={...current,...defaults,...particlePresets[name].values};
 for(const key of ['enabled','preview','textureDataUrl','tilesX','tilesY','flipbookCycles','flipbookStartFrame','flipbookMode','flipbookFPS','textureTint','targetId','subOnBirth','subOnCollision','subOnDeath','subCount','subProbability','subInheritVelocity'])if(Object.hasOwn(current,key))out[key]=current[key];
 return out;
}
export const particleInspectorModules=Object.freeze([
 ['Main',['enabled','preview','playOnAwake','duration','looping','prewarm','startDelay','startLifetime','startLifetimeMax','startSpeed','startSpeedMax','startSize','startSizeMax','startColor','gravityModifier','simulationSpace','maxParticles','startRotation']],
 ['Emission',['rateOverTime','rateOverDistance','burstCount','bursts']],
 ['Shape',['shape','angle','radius','emitFromShell','boxWidth','boxHeight','boxDepth','direction','axis']],
 ['Color / Size over Lifetime',['endColor','sizeOverLifetime','fadeOut','sizeKeys','alphaKeys','colorKeys']],
 ['Velocity / Force / Noise',['drag','velocityLimit','velocityXKeys','velocityYKeys','velocityZKeys','forceX','forceY','forceZ','radialForce','orbitalForce','motionSpace','noiseStrength','noiseFrequency','angularVelocity']],
 ['Collision',['collision','collisionMode','collisionBounce','collisionFriction','collisionLifetimeLoss','collisionRadius','collisionGround']],
 ['Sub Emitters',['targetId','subOnBirth','subOnCollision','subOnDeath','subCount','subProbability','subInheritVelocity']],
 ['Renderer / Flipbook',['trails','blendMode','renderShape','textureDataUrl','tilesX','tilesY','flipbookCycles','flipbookStartFrame','flipbookMode','flipbookFPS','textureTint']]
]);
export function particleInspectorModule(key){return particleInspectorModules.find(([,keys])=>keys.includes(key))?.[0]||'Other'}

export const particleSystemLabels=Object.freeze({enabled:'Actif',preview:'Aperçu dans l’éditeur',playOnAwake:'Play On Awake',duration:'Duration (s)',looping:'Looping',prewarm:'Prewarm · déjà en régime au départ (Looping)',startDelay:'Start Delay (s)',
 startLifetime:'Start Lifetime (s)',startLifetimeMax:'Start Lifetime · max aléatoire (0 = constant)',startSpeed:'Start Speed (unités/s)',startSpeedMax:'Start Speed · max aléatoire (0 = constant)',startSize:'Start Size (unités)',startSizeMax:'Start Size · max aléatoire (0 = constant)',startColor:'Start Color',endColor:'Color over Lifetime · couleur finale',
 gravityModifier:'Gravity Modifier (1 = gravité terrestre)',drag:'Limit Velocity · Drag (0–10)',simulationSpace:'Simulation Space',maxParticles:'Max Particles',
 rateOverTime:'Emission · Rate over Time (par seconde)',rateOverDistance:'Emission · Rate over Distance (par unité parcourue)',burstCount:'Emission · Burst au début de chaque cycle',bursts:'Emission · Bursts « temps:nombre ; temps:nombre »',
 shape:'Shape',angle:'Shape · Angle du cône (°)',radius:'Shape · Radius (unités)',emitFromShell:'Shape · Emit from Shell (bord seulement)',boxWidth:'Shape · Box X',boxHeight:'Shape · Box Y (profondeur en 3D)',boxDepth:'Shape · Box Z (hauteur, 3D)',direction:'Shape · Direction 2D (°, −90 = vers le haut) + rotation de l’objet',axis:'Shape · Axe 3D (suit l’orientation de l’objet)',
 sizeOverLifetime:'Size over Lifetime',fadeOut:'Color over Lifetime · fondu en fin de vie',collision:'Collision · active',collisionMode:'Collision · réponse',collisionBounce:'Collision · restitution (0–1)',collisionFriction:'Collision · friction (0–1)',collisionLifetimeLoss:'Collision · perte de vie (0–1)',collisionRadius:'Collision · rayon (unités scène)',collisionGround:'Collision · plan horizontal Z FX = 0 (3D)',targetId:'Sub Emitter · système cible',subOnBirth:'Sub Emitter · naissance',subOnCollision:'Sub Emitter · collision',subOnDeath:'Sub Emitter · fin de vie',subCount:'Sub Emitter · quantité',subProbability:'Sub Emitter · probabilité (0–1)',subInheritVelocity:'Sub Emitter · héritage vitesse (0–1)',
 sizeKeys:'Size over Lifetime · clés temps:valeur',alphaKeys:'Alpha over Lifetime · clés temps:valeur',colorKeys:'Color over Lifetime · clés temps:#rrggbb',
 noiseStrength:'Noise · accélération (unités/s²)',noiseFrequency:'Noise · fréquence (Hz)',velocityLimit:'Limit Velocity · vitesse max (0 = illimitée)',velocityXKeys:'Velocity over Lifetime · X temps:vitesse',velocityYKeys:'Velocity over Lifetime · Y temps:vitesse',velocityZKeys:'Velocity over Lifetime · Z hauteur (3D)',forceX:'Force over Lifetime · X (unités/s²)',forceY:'Force over Lifetime · Y (unités/s²)',forceZ:'Force over Lifetime · Z hauteur (3D)',radialForce:'Force radiale · négatif = attraction',orbitalForce:'Force tangentielle · autour de la hauteur',motionSpace:'Velocity / Force · espace',
 startRotation:'Start Rotation (°)',angularVelocity:'Rotation over Lifetime (°/s)',trails:'Trails · particules',
 blendMode:'Renderer · Blend Mode',renderShape:'Renderer · forme procédurale',textureDataUrl:'Renderer · Texture PNG',tilesX:'Flipbook · colonnes',tilesY:'Flipbook · lignes',flipbookCycles:'Flipbook · cycles par durée de vie',flipbookStartFrame:'Flipbook · image de départ',flipbookMode:'Flipbook · mode',flipbookFPS:'Flipbook · images/s',textureTint:'Renderer · teinter la texture'});
export const particleSystemOptions=Object.freeze({shape:[['cone','Cone'],['sphere','Sphere'],['circle','Circle'],['box','Box'],['edge','Edge']],sizeOverLifetime:[['shrink','Rétrécit'],['constant','Constante'],['grow','Grandit']],axis:[['up','Up · vers le haut'],['forward','Forward · devant l’objet'],['down','Down · vers le bas']],simulationSpace:[['world','World'],['local','Local · suit l’objet']],blendMode:[['additive','Additive'],['alpha','Alpha']],renderShape:[['glow','Glow (legacy)'],['soft','Soft'],['disc','Disc'],['square','Square']],flipbookMode:[['lifetime','Lifetime'],['fps','FPS']],collisionMode:[['kill','Kill · comportement historique'],['bounce','Bounce'],['slide','Slide']],motionSpace:[['world','World'],['local','Local']]});
export const particleSystemActive=o=>!!o?.particleSystem&&typeof o.particleSystem==='object'&&o.particleSystem.enabled!==false&&o.enabled!==false;

// Unity Bursts: « time:count ; time:count », times in seconds inside one cycle.
export function parseParticleBursts(text){
 return String(text??'').split(';').slice(0,16).map(part=>part.split(':').map(v=>Number(v.trim()))).filter(p=>p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[1]>0).map(([time,count])=>({time,count:Math.min(1600,Math.round(count))})).sort((a,b)=>a.time-b.time);
}
// Compact Inspector-editable curves. Times are normalized; the last duplicate wins.
export function parseParticleKeys(value,{color=false,min=0,max=3}={}){
 const keys=new Map();
 for(const entry of String(value??'').slice(0,2048).split(';').slice(0,32)){
  const [a,b,...rest]=entry.split(':').map(x=>x.trim());
  if(!a||!b||rest.length||!Number.isFinite(Number(a)))continue;
  const time=Number(a);if(time<0||time>1)continue;
  if(color){if(/^#[0-9a-f]{6}$/i.test(b))keys.set(time,b)}
  else if(Number.isFinite(Number(b)))keys.set(time,clamp(b,min,max));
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
// Self-contained PNG only; inspect the IHDR before allocating a decoded image.
export const MAX_PARTICLE_TEXTURE_BYTES=1024*1024;
export const MAX_PARTICLE_TEXTURE_SIZE=1024;
const base64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const validatedTextures=new Map();
export function validParticleTexture(value){
 if(typeof value!=='string'||value.length>Math.ceil(MAX_PARTICLE_TEXTURE_BYTES/3)*4+22||!value.startsWith('data:image/png;base64,'))return '';
 if(validatedTextures.has(value))return validatedTextures.get(value)?value:'';
 const payload=value.slice(22);let valid=false;
 if(payload.length>=44&&payload.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(payload)&&payload.length/4*3-(payload.endsWith('==')?2:payload.endsWith('=')?1:0)<=MAX_PARTICLE_TEXTURE_BYTES){
  const header=[];for(let i=0;i<32;i+=4){const a=base64.indexOf(payload[i]),b=base64.indexOf(payload[i+1]),c=base64.indexOf(payload[i+2]),d=base64.indexOf(payload[i+3]);header.push((a<<2)|(b>>4),((b&15)<<4)|(c>>2),((c&3)<<6)|d)}
  const read=i=>header[i]*16777216+header[i+1]*65536+header[i+2]*256+header[i+3],w=read(16),h=read(20);
  valid=[137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v)&&read(8)===13&&read(12)===1229472850&&w>0&&h>0&&w<=MAX_PARTICLE_TEXTURE_SIZE&&h<=MAX_PARTICLE_TEXTURE_SIZE;
 }
 if(validatedTextures.size>=8)validatedTextures.delete(validatedTextures.keys().next().value);validatedTextures.set(value,valid);return valid?value:'';
}
export function particleFlipbookFrame(settings,age,life){
 const x=settings.tilesX||1,y=settings.tilesY||1,total=x*y;
 const phase=settings.flipbookMode==='fps'?Math.max(0,age)*(settings.flipbookFPS||12):Math.max(0,Math.min(1,age/Math.max(.000001,life)))*(settings.flipbookCycles||1)*total;
 const frame=Math.floor(phase-(settings.flipbookMode!=='fps'&&age>=life&&phase>0?1e-8:0));
 return ((settings.flipbookStartFrame||0)+frame)%total;
}
export function particleTile(frame,columns,rows,width,height){
 const col=frame%columns,row=Math.floor(frame/columns)%rows,x=Math.floor(col*width/columns),y=Math.floor(row*height/rows);
 const w=Math.floor((col+1)*width/columns)-x,h=Math.floor((row+1)*height/rows)-y;
 return {x,y,w,h,uv:[(x+.5)/width,(y+.5)/height,Math.max(0,w-1)/width,Math.max(0,h-1)/height]};
}
// Normalised settings: any stored value is brought into a safe range. Fields
// missing from older data take the defaults, so those systems behave as before.
export function particleSystemSettings(c={}){
 const range=(value,max,low,high,fallback)=>{const a=clamp(value??fallback,low,high),b=n(max)>0?clamp(max,low,high):a;return [Math.min(a,b),Math.max(a,b)]};
 const bursts=parseParticleBursts(c.bursts),legacy=Math.round(clamp(c.burstCount??0,0,1600));
 const tilesX=Math.round(clamp(c.tilesX??1,1,16)),tilesY=Math.round(clamp(c.tilesY??1,1,16));
 return {
  playOnAwake:c.playOnAwake!==false,playing:c.playing,duration:clamp(c.duration??5,.05,600),looping:c.looping!==false,prewarm:c.prewarm===true,startDelay:clamp(c.startDelay??0,0,600),
  lifetime:range(c.startLifetime,c.startLifetimeMax,.05,8,1.5),speed:range(c.startSpeed,c.startSpeedMax,0,4000,60),size:range(c.startSize,c.startSizeMax,.5,512,8),
  startColor:colour(c.startColor,'#ffffff'),endColor:colour(c.endColor,colour(c.startColor,'#ffffff')),gravityModifier:clamp(c.gravityModifier??0,-10,10),drag:clamp(c.drag??0,0,10),
  simulationSpace:particleSpaces.includes(c.simulationSpace)?c.simulationSpace:'world',maxParticles:Math.round(clamp(c.maxParticles??200,0,1600)),
  rateOverTime:clamp(c.rateOverTime??10,0,500),rateOverDistance:clamp(c.rateOverDistance??0,0,10),
  bursts:legacy?[{time:0,count:legacy},...bursts]:bursts,
  shape:particleShapes.includes(c.shape)?c.shape:'cone',angle:clamp(c.angle??25,0,90),radius:clamp(c.radius??0,0,2048),emitFromShell:c.emitFromShell===true,
  box:[clamp(c.boxWidth??64,0,4096),clamp(c.boxHeight??64,0,4096),clamp(c.boxDepth??64,0,4096)],direction:n(c.direction,-90),axis:particleAxes.includes(c.axis)?c.axis:'up',
  sizeOverLifetime:particleSizeModes.includes(c.sizeOverLifetime)?c.sizeOverLifetime:'shrink',fadeOut:c.fadeOut!==false,collision:c.collision===true,collisionMode:['bounce','slide'].includes(c.collisionMode)?c.collisionMode:'kill',collisionBounce:clamp(c.collisionBounce??.5,0,1),collisionFriction:clamp(c.collisionFriction??.1,0,1),collisionLifetimeLoss:clamp(c.collisionLifetimeLoss??0,0,1),collisionRadius:clamp(c.collisionRadius??0,0,128),collisionGround:c.collisionGround===true,targetId:Number.isSafeInteger(c.targetId)&&c.targetId>0?c.targetId:0,subOnBirth:c.subOnBirth===true,subOnCollision:c.subOnCollision===true,subOnDeath:c.subOnDeath===true,subCount:Math.round(clamp(c.subCount??4,0,64)),subProbability:clamp(c.subProbability??1,0,1),subInheritVelocity:clamp(c.subInheritVelocity??0,0,1),
  sizeKeys:parseParticleKeys(c.sizeKeys),alphaKeys:parseParticleKeys(c.alphaKeys,{max:1}),colorKeys:parseParticleKeys(c.colorKeys,{color:true}),
  noiseStrength:clamp(c.noiseStrength??0,0,4000),noiseFrequency:clamp(c.noiseFrequency??1,.01,30),velocityLimit:clamp(c.velocityLimit??0,0,8000),velocityKeys:[c.velocityXKeys,c.velocityYKeys,c.velocityZKeys].map(v=>parseParticleKeys(v,{min:-4000,max:4000})),force:[c.forceX,c.forceY,c.forceZ].map(v=>clamp(v??0,-4000,4000)),radialForce:clamp(c.radialForce??0,-4000,4000),orbitalForce:clamp(c.orbitalForce??0,-4000,4000),motionSpace:c.motionSpace==='local'?'local':'world',
  startRotation:clamp(c.startRotation??0,-36000,36000),angularVelocity:clamp(c.angularVelocity??0,-3600,3600),trails:c.trails===true,
  blendMode:c.blendMode==='alpha'?'alpha':'additive',renderShape:['glow','soft','disc','square'].includes(c.renderShape)?c.renderShape:'glow',
  textureDataUrl:validParticleTexture(c.textureDataUrl),tilesX,tilesY,flipbookCycles:clamp(c.flipbookCycles??1,.01,100),flipbookStartFrame:Math.round(clamp(c.flipbookStartFrame??0,0,tilesX*tilesY-1)),flipbookMode:c.flipbookMode==='fps'?'fps':'lifetime',flipbookFPS:clamp(c.flipbookFPS??12,.1,120),textureTint:c.textureTint!==false
 };
}

// Play / Stop / Emit asked by scripts and Blueprints while the game runs. Kept off
// the objects: the authored `particleSystem` data is never modified.
let commands=new WeakMap(),particleStatus=new WeakMap();
export function resetParticleCommands(){commands=new WeakMap();particleStatus=new WeakMap()}
const commandOf=o=>commands.get(o)||commands.set(o,{playing:undefined,emit:0}).get(o);
export function playParticleSystem(o){if(o&&typeof o==='object'){const c=commandOf(o);c.playing=true;c.restart=!c.paused;c.paused=false}}
export function stopParticleSystem(o){if(o&&typeof o==='object'){const c=commandOf(o);c.playing=false;c.paused=false;c.restart=false}}
export function pauseParticleSystem(o){if(o&&typeof o==='object'){const c=commandOf(o);c.paused=true}}
export function clearParticleSystem(o){if(o&&typeof o==='object'){const c=commandOf(o);c.clear=true;c.emit=0}}
export function emitParticles(o,count){if(o&&typeof o==='object')commandOf(o).emit=Math.min(1600,commandOf(o).emit+Math.max(0,Math.round(n(count))))}
export const particleCommand=o=>commands.get(o)||null;
export function updateParticleStatus(o,count,finished){particleStatus.set(o,{count,finished})}
export function particleSystemStatus(o){const c=particleCommand(o),s=particleStatus.get(o),paused=!!c?.paused,playing=particleSystemActive(o)&&!paused&&(c?.playing??o.particleSystem.playing??o.particleSystem.playOnAwake!==false)&&(!s?.finished||!!c?.restart);return {isPlaying:!!playing,isPaused:paused,isStopped:!playing&&!paused,particleCount:c?.clear?0:s?.count??0}}
export function callParticleSystem(o,method,args=[]){if(!o?.particleSystem)throw Error('Composant Particle System absent.');if(method==='Emit'){if(args.length!==1||!Number.isFinite(args[0])||args[0]<1||args[0]>1600)throw Error('Particles.Emit attend un nombre de 1 à 1600.');emitParticles(o,args[0]);return null}if(args.length)throw Error('Particles.'+method+' n’attend aucun argument.');switch(method){case 'Play':playParticleSystem(o);break;case 'Pause':pauseParticleSystem(o);break;case 'Stop':stopParticleSystem(o);break;case 'Clear':clearParticleSystem(o);break;case 'IsPlaying':return particleSystemStatus(o).isPlaying;case 'IsPaused':return particleSystemStatus(o).isPaused;case 'IsStopped':return particleSystemStatus(o).isStopped;case 'GetParticleCount':return particleSystemStatus(o).particleCount;default:throw Error('Méthode Particles inconnue : '+method)}return null}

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
 if(p.motionCenter)position(p.motionCenter);
 if(p.motionOffset)p.motionOffset=vector(p.motionOffset);
 if(p.motionSpace==='local')p.motionPose=next;
 return p;
}
// Signed velocity curves represent a changing velocity contribution, not
// acceleration. Apply their difference so collision/gravity remain meaningful.
// Forces are acceleration; radial is measured from the emission origin, and
// orbital is tangential in the ground plane (XY in 2D and FX coordinates).
function applyParticleVelocityCurve(p){
 if(!p.velocityKeys?.some(k=>k.length))return;
 const t=clamp(p.age/p.life,0,1);
 let desired=p.velocityKeys.map(k=>sampleParticleKeys(k,t,0));
 if(p.mode!=='3d')desired[2]=0;
 if(p.motionSpace==='local')desired=rotateParticleVector(desired,p.motionPose||{},p.mode);
 const previous=p.motionOffset||[0,0,0];
 p.vx+=desired[0]-previous[0];p.vy+=desired[1]-previous[1];p.vz+=desired[2]-previous[2];
 p.motionOffset=desired;
}
export function applyParticleMotionModules(p,dt){
 applyParticleVelocityCurve(p);
 if(p.force?.some(v=>v!==0)){
  let force=[...p.force];if(p.mode!=='3d')force[2]=0;
  if(p.motionSpace==='local')force=rotateParticleVector(force,p.motionPose||{},p.mode);
  p.vx+=force[0]*dt;p.vy+=force[1]*dt;p.vz+=force[2]*dt;
 }
 if(p.motionCenter&&(p.radialForce||p.orbitalForce)){
  const dx=p.x-p.motionCenter.x,dy=p.y-p.motionCenter.y,dz=p.mode==='3d'?p.z-p.motionCenter.z:0;
  const r=Math.hypot(dx,dy,dz),flat=Math.hypot(dx,dy);
  if(r>1e-8&&p.radialForce){const a=p.radialForce*dt/r;p.vx+=dx*a;p.vy+=dy*a;p.vz+=dz*a}
  if(flat>1e-8&&p.orbitalForce){const a=p.orbitalForce*dt/flat;p.vx-=dy*a;p.vy+=dx*a}
 }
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
 if(p.textureDataUrl)p.renderFrame=particleFlipbookFrame(p,p.age,p.life);
 return p;
}
// Continuous point / expanded AABB sweep in scene units. 2D uses XY;
// 3D uses X,Y (ground) and Z (height). Exact mesh contacts are not claimed.
export function sweepParticleBox(from,to,box,mode='3d',radius=0){
 const axes=mode==='3d'?[['x','w'],['y','d'],['z','h']]:[['x','w'],['y','h']];
 let enter=0,exit=1,axis=null,sign=0,inside=true,closest=null;
 for(const [a,s] of axes){
  const lo=box[a]-radius,hi=box[a]+box[s]+radius,start=from[a],delta=to[a]-start;
  if(![lo,hi,start,delta].every(Number.isFinite)||hi<lo)return null;
  if(start<lo||start>hi)inside=false;
  for(const [edge,dir] of [[lo,-1],[hi,1]]){const distance=Math.abs(start-edge);if(!closest||distance<closest.distance)closest={axis:a,sign:dir,distance,edge}}
  if(Math.abs(delta)<1e-10){if(start<lo||start>hi)return null;continue}
  const low=(lo-start)/delta,high=(hi-start)/delta,near=Math.min(low,high),far=Math.max(low,high);
  if(near>=enter){enter=near;axis=a;sign=delta>0?-1:1}exit=Math.min(exit,far);if(enter>exit)return null;
 }
 if(inside){
  const {axis:a,sign:dir,distance,edge}=closest;
  // A point touching a face and moving out must not hit that face again.
  if(distance<=1e-7&&(to[a]-from[a])*dir>0)return null;
  const point={...from,[a]:edge};return {fraction:0,axis:a,sign:dir,point,inside:distance>1e-7};
 }
 if(axis===null||enter<0||enter>1)return null;
 const point={x:from.x+(to.x-from.x)*enter,y:from.y+(to.y-from.y)*enter,z:from.z+(to.z-from.z)*enter};
 return {fraction:enter,axis,sign,point,inside:false};
}
export function advanceParticleCollision(p,dt,colliders){
 const hits=[];let remaining=dt;const radius=p.collisionRadius||0,mode=p.mode;
 for(let i=0;i<3&&remaining>1e-8;i++){
  const from={x:p.x,y:p.y,z:p.z},to={x:p.x+p.vx*remaining,y:p.y+p.vy*remaining,z:p.z+p.vz*remaining};let nearest=null;
  for(const {id,box,terrain} of colliders){
   if(id!=null&&id===p.ownerId||terrain)continue;
   const hit=sweepParticleBox(from,to,box,mode,radius);
   if(hit&&(!nearest||hit.fraction<nearest.fraction))nearest={...hit,colliderId:id};
  }
  if(mode==='3d'&&p.collisionGround&&p.vz<0&&to.z<=radius){
   const fraction=clamp((from.z-radius)/(from.z-to.z),0,1);
   if(!nearest||fraction<nearest.fraction)nearest={fraction,axis:'z',sign:1,point:{x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction,z:radius},colliderId:null};
  }
  if(!nearest){Object.assign(p,to);break}
  hits.push(nearest);Object.assign(p,nearest.point);
  if(p.collisionMode==='kill'){p.age=p.life;break}
  const axis=nearest.axis,vkey='v'+axis;
  // Reflect only inward velocity. Recover overlap by moving outside the face.
  if(p[vkey]*nearest.sign<0){
   p[vkey]*=p.collisionMode==='slide'?0:-(p.collisionBounce??.5);
   for(const a of ['x','y','z'])if(a!==axis)p['v'+a]*=1-(p.collisionFriction??.1);
  }
  p[axis]+=nearest.sign*.0001;
  p.age+=p.life*(p.collisionLifetimeLoss||0);
  if(p.age>=p.life)break;
  remaining*=1-nearest.fraction;
 }
 return hits;
}
// Sub-emission is deliberately one generation deep. No recursive or cyclic
// effect can amplify beyond the shared frame and per-emitter budgets.
export function queueParticleSubEmission(queue,p,event,point=p,rng=Math.random){
 const key=event==='birth'?'subOnBirth':event==='collision'?'subOnCollision':event==='death'?'subOnDeath':null;
 if(!key||!p.particleSystem||p.subGenerated||!p[key]||!p.targetId||p.targetId===p.ownerId||!p.subCount||p.subProbability<=0||queue.length>=256)return false;
 if(p.subProbability<1&&rng()>=p.subProbability)return false;
 queue.push({sourceId:p.ownerId,targetId:p.targetId,count:p.subCount,point:{x:point.x,y:point.y,z:point.z},velocity:[p.vx,p.vy,p.vz].map(v=>v*p.subInheritVelocity)});
 return true;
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
 const particle={x:n(pose.x)+px,y:n(pose.y)+py,z:Math.max(0,n(pose.z)+pz),vx:dx*speed,vy:dy*speed,vz:dz*speed,gravity:s.gravityModifier*GRAVITY,age:0,life:lerp(s.lifetime,rng()),size:lerp(s.size,rng()),
  color:s.startColor,endColor:s.endColor,...curves(s),sizeKeys:s.sizeKeys,alphaKeys:s.alphaKeys,colorKeys:s.colorKeys,trail:s.trails?[]:null,collision:s.collision,collisionMode:s.collisionMode,collisionBounce:s.collisionBounce,collisionFriction:s.collisionFriction,collisionLifetimeLoss:s.collisionLifetimeLoss,collisionRadius:s.collisionRadius,collisionGround:s.collisionGround,targetId:s.targetId,subOnBirth:s.subOnBirth,subOnCollision:s.subOnCollision,subOnDeath:s.subOnDeath,subCount:s.subCount,subProbability:s.subProbability,subInheritVelocity:s.subInheritVelocity,ownerId,drag:s.drag,kind:'energy',mode,anchorId:s.simulationSpace==='local'?ownerId:null,
  particleSystem:true,noiseStrength:s.noiseStrength,noiseFrequency:s.noiseFrequency,noisePhase:s.noiseStrength>0?rng()*Math.PI*2:0,velocityLimit:s.velocityLimit,startRotation:s.startRotation,angularVelocity:s.angularVelocity,blendMode:s.blendMode,renderShape:s.renderShape,textureDataUrl:s.textureDataUrl,tilesX:s.tilesX,tilesY:s.tilesY,flipbookCycles:s.flipbookCycles,flipbookStartFrame:s.flipbookStartFrame,flipbookMode:s.flipbookMode,flipbookFPS:s.flipbookFPS,textureTint:s.textureTint,velocityKeys:s.velocityKeys,force:s.force,radialForce:s.radialForce,orbitalForce:s.orbitalForce,motionSpace:s.motionSpace,motionPose:{rotation:n(pose.rotation),rotationX3d:n(pose.rotationX3d),rotationZ3d:n(pose.rotationZ3d)},motionCenter:{x:n(pose.x),y:n(pose.y),z:n(pose.z)},motionOffset:[0,0,0]};
 applyParticleVelocityCurve(particle);return updateParticleAppearance(particle);
}
// Prewarm: a particle as it would be `age` seconds after its emission.
export function ageParticle(p,age){
 const t=Math.max(0,Math.min(n(age),p.life*.98)),sign=p.mode==='3d'?-1:1;
 p.x+=p.vx*t;p.y+=p.vy*t+(p.mode==='2d'?.5*p.gravity*t*t:0);p.z=Math.max(0,p.z+p.vz*t+(p.mode==='3d'?-.5*p.gravity*t*t:0));
 if(p.mode==='3d')p.vz+=sign*p.gravity*t;else p.vy+=sign*p.gravity*t;p.age=t;if(p.particleSystem){applyParticleVelocityCurve(p);return updateParticleAppearance(p)}return p;
}

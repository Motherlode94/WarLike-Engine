import {solidBody3d,collisionBox3d,segmentBox3d} from './collision-3d.js';
import {applyWindZones} from './unity-misc-components.js';
import {applyParticleForceFields} from './effect-renderers.js';
import {solidCollider2d,colliderRect2d} from './physics-2d.js';
// Bounded scene-space FX shared by Canvas 2D and the batched WebGL particle renderer.
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
import {particleSystemActive,particleSystemSettings,particleSystemEmission,spawnParticle,ageParticle,particleCommand,resetParticleCommands,moveLocalParticle,applyParticleMotionModules,updateParticleAppearance,particleTile,MAX_PARTICLE_TEXTURE_SIZE,advanceParticleCollision,queueParticleSubEmission,updateParticleStatus} from './particle-system.js';
export const fxPresets={energy:{color:'#64e9ff',gravity:0,speed:45},fire:{color:'#ff9b42',gravity:-35,speed:35},electric:{color:'#9acbff',gravity:0,speed:75},smoke:{color:'#a8b6c5',gravity:-15,speed:20},heal:{color:'#75ffc4',gravity:-18,speed:30},portal:{color:'#b995ff',gravity:0,speed:20}};
export const defaultFxEmitter=()=>({enabled:true,preview:false,kind:'energy',color:'#64e9ff',rate:14,scale:1,lifetime:.8,speed:45,gravity:0,endColor:'#ffffff',sizeCurve:[{time:0,value:.4},{time:.2,value:1},{time:1,value:0}],alphaCurve:[{time:0,value:1},{time:1,value:0}],trail:false,collision:false,shape:'burst',direction:0,spread:360,drag:0});
// Per-object Particle System clocks: kept off the objects so scene data is never touched.
let particleTimelines=new WeakMap();
export const fxRuntime={particles:[],rings:[],clock:0,quality:'standard',shake:0,sequence:1};
const limits=()=>({low:280,standard:800,high:1600}[fxRuntime.quality]||800);
export function setFxQuality(value){fxRuntime.quality=['low','standard','high'].includes(value)?value:'standard';if(fxRuntime.particles.length>limits())fxRuntime.particles.splice(0,fxRuntime.particles.length-limits())}
export function resetFxRuntime(){fxRuntime.particles.length=0;fxRuntime.rings.length=0;fxRuntime.clock=0;fxRuntime.shake=0;fxRuntime.sequence=1;particleTimelines=new WeakMap();resetParticleCommands();particleImages.clear();tintCanvas=null}
// Shared bounded decode cache. Only validated embedded PNGs are requested.
const particleImages=new Map();let tintCanvas=null;
export const particleTextureBudget=8;
export function activeParticleTextures(particles,mode){
 const active=new Set();for(const p of particles){if(p.mode===mode&&p.textureDataUrl&&active.size<particleTextureBudget)active.add(p.textureDataUrl)}return active;
}
export function particleTextureImage(source){
 if(!source||typeof Image==='undefined')return null;
 let entry=particleImages.get(source);
 if(!entry){if(particleImages.size>=particleTextureBudget)particleImages.delete(particleImages.keys().next().value);
  const image=new Image();entry={image,ready:false};particleImages.set(source,entry);
  image.onload=()=>{entry.ready=image.naturalWidth>0&&image.naturalHeight>0&&image.naturalWidth<=MAX_PARTICLE_TEXTURE_SIZE&&image.naturalHeight<=MAX_PARTICLE_TEXTURE_SIZE};
  image.onerror=()=>{entry.ready=false};image.src=source;
 }else{particleImages.delete(source);particleImages.set(source,entry)}
 return entry.ready?entry.image:null;
}
export const fxColor=value=>/^#[0-9a-f]{6}$/i.test(String(value))?value:'#64e9ff';
const random=seed=>{let x=seed|0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}};
/**
 * @param {string} kind
 * @param {any} position
 * @param {{color?:string,scale?:number,count?:number,lifetime?:number,speed?:number,gravity?:number,mode?:string,ring?:boolean,shake?:number,endColor?:string,sizeCurve?:any,alphaCurve?:any,trail?:boolean,collision?:boolean,ownerId?:string|null,shape?:string,direction?:number,spread?:number,drag?:number}} [options]
 */
export function emitFx(kind,position,{color,scale=1,count=18,lifetime=.65,speed,gravity,mode='2d',ring=false,shake=0,endColor,sizeCurve,alphaCurve,trail=false,collision=false,ownerId=null,shape='burst',direction=0,spread=360,drag=0}={}){
 const preset=Object.hasOwn(fxPresets,kind)?fxPresets[kind]:fxPresets.energy,tint=fxColor(color||preset.color),factor=clamp(n(scale,1),.1,12),rng=random(fxRuntime.sequence++*17923),amount=Math.min(Math.max(0,Math.floor(n(count))),limits()-fxRuntime.particles.length);
 for(let i=0;i<amount;i++){const angle=shape==='cone'?(n(direction)-clamp(n(spread,45),0,360)/2+rng()*clamp(n(spread,45),0,360))*Math.PI/180:rng()*Math.PI*2,velocity=Math.max(0,n(speed,preset.speed))*factor*(.35+rng()*.65),life=clamp(n(lifetime,.65),.06,8)*(.6+rng()*.4);fxRuntime.particles.push({x:n(position.x),y:n(position.y),z:n(position.z),vx:Math.cos(angle)*velocity,vy:Math.sin(angle)*velocity,vz:mode==='3d'?(rng()-.3)*velocity:0,gravity:n(gravity,preset.gravity),age:0,life,size:(kind==='smoke'?14:4+rng()*5)*factor,color:tint,endColor:fxColor(endColor||tint),sizeCurve,alphaCurve,trail:trail?[]:null,collision:!!collision,ownerId,drag:clamp(n(drag),0,10),kind,mode})}
 if((ring||kind==='portal')&&fxRuntime.rings.length<64)fxRuntime.rings.push({x:n(position.x),y:n(position.y),z:n(position.z),radius:Math.max(8,n(scale,1)*64),plane:kind==='portal'?'vertical':'ground',color:tint,age:0,life:clamp(n(lifetime,.65),.1,4),mode});
 fxRuntime.shake=Math.max(fxRuntime.shake,clamp(n(shake),0,1));return amount;
}
const particlePose=(o,mode)=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(mode==='3d'?o.depth3d??o.h:o.h,32)/2,z:mode==='3d'?n(o.elevation3d)*64+n(o.h,32)*.5:0,rotation:n(o.rotation),rotationX3d:n(o.rotationX3d),rotationZ3d:n(o.rotationZ3d)});
export function tickFxRuntime(entities,dt,mode='2d'){
 const frame=clamp(n(dt),0,.1);if(!frame)return;fxRuntime.clock+=frame;fxRuntime.shake=Math.max(0,fxRuntime.shake-frame*2.8);
 // Rebase existing local particles before simulation; newly spawned particles
 // already use the current pose and must never be translated a second time.
 const moves=new Map(),paused=new Set(),cleared=new Set();
 for(const o of entities){const c=particleCommand(o);if(c?.paused)paused.add(o.id);if(c?.clear){cleared.add(o.id);c.clear=false}}
 if(cleared.size)fxRuntime.particles=fxRuntime.particles.filter(p=>!p.particleSystem||!cleared.has(p.ownerId));
 for(const o of entities){const last=particleTimelines.get(o)?.last;if(last&&!paused.has(o.id)&&particleSystemActive(o)&&o.particleSystem.simulationSpace==='local'){
  const pose=particlePose(o,mode);if(Object.keys(pose).some(k=>pose[k]!==last[k]))moves.set(o.id,[last,pose]);
 }}
 if(moves.size)for(const p of fxRuntime.particles){const move=p.anchorId!=null&&moves.get(p.anchorId);if(move)moveLocalParticle(p,...move)}
 const subEvents=[];
 const solids=entities.filter(o=>mode==='3d'?solidBody3d(o):solidCollider2d(o));
 const colliders=fxRuntime.particles.some(p=>p.particleSystem&&p.collision&&p.collisionMode!=='kill'||p.particleSystem&&p.collision&&(p.collisionRadius>0||p.collisionGround))?solids.map(o=>({id:o.id,terrain:!!o.terrainHeightfield,box:mode==='3d'?collisionBox3d(o):colliderRect2d(o)})):[];
 const moving=paused.size?fxRuntime.particles.filter(p=>!p.particleSystem||!paused.has(p.ownerId)):fxRuntime.particles;
 applyParticleForceFields(moving,entities,frame,mode);applyWindZones(moving,entities,frame,mode);
 for(const p of moving){const previous={x:p.x,y:p.y,z:p.z};p.age+=frame;const drag=Math.exp(-n(p.drag)*frame);p.vx*=drag;p.vy*=drag;p.vz*=drag;p.vz-=p.mode==='3d'?p.gravity*frame:0;p.vy+=p.mode==='2d'?p.gravity*frame:0;if(p.particleSystem)applyParticleMotionModules(p,frame);
  if(p.particleSystem&&p.collision&&(p.collisionMode!=='kill'||p.collisionRadius>0||p.collisionGround)){
   const contacts=advanceParticleCollision(p,frame,colliders);for(const contact of contacts)queueParticleSubEmission(subEvents,p,'collision',contact.point);
   if(p.mode==='3d'&&!p.collisionGround)p.z=Math.max(0,p.z);
  }else{
   p.x+=p.vx*frame;p.y+=p.vy*frame;p.z=Math.max(0,p.z+p.vz*frame);
   if(p.collision){
    const to={x:p.x,y:p.y,z:p.z};let nearest=null;
    for(const o of solids){if(o.id===p.ownerId)continue;const rect=p.mode==='3d'?null:colliderRect2d(o),b=p.mode==='3d'?collisionBox3d(o):{...rect,d:rect.h,z:-100000,h:200000};
     const t=segmentBox3d(previous,to,b);if(t!==null&&(nearest===null||t<nearest))nearest=t;
     if(nearest!==null&&!p.subOnCollision)break;
    }
    if(nearest!==null){queueParticleSubEmission(subEvents,p,'collision',{x:previous.x+(to.x-previous.x)*nearest,y:previous.y+(to.y-previous.y)*nearest,z:previous.z+(to.z-previous.z)*nearest});p.age=p.life}
   }
  }
  if(p.age>=p.life)queueParticleSubEmission(subEvents,p,'death');
  if(p.trail){p.trail.push(previous);if(p.trail.length>10)p.trail.shift()}
  if(p.particleSystem)updateParticleAppearance(p);else{const t=clamp(p.age/p.life,0,1);p.renderSize=p.size*sampleFxCurve(p.sizeCurve,t,.65+(1-t)*.6);p.renderAlpha=clamp(sampleFxCurve(p.alphaCurve,t,1-t),0,1);p.renderColor=mixFxColor(p.color,p.endColor||p.color,t)}
 }
 fxRuntime.particles=fxRuntime.particles.filter(p=>p.age<p.life);for(const ring of fxRuntime.rings)ring.age+=frame;fxRuntime.rings=fxRuntime.rings.filter(r=>r.age<r.life);
 for(const o of entities){const cfg=o.fxEmitter;if(!cfg?.enabled||o.sequenceEnabled===false||o._sequenceDestroyed||o.simulationNode?.health<=0||o.simulationNode?.kind==='consumer'&&!o.simulationNode.powered)continue;
  o._fxAccumulator=Math.min(8,n(o._fxAccumulator)+clamp(n(cfg.rate,14),0,120)*frame*(fxRuntime.quality==='low'?.5:1));const count=Math.floor(o._fxAccumulator);if(!count)continue;o._fxAccumulator-=count;
  emitFx(cfg.kind,{x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(mode==='3d'?o.depth3d??o.h:o.h,32)/2,z:mode==='3d'?n(o.elevation3d)*64+n(o.h,32)*.6:0},{...cfg,count,mode,ownerId:o.id});
 }
 // Unity Particle System: the timeline decides how many particles each system
 // emits; they are spawned with exact Start values and then live as FX particles.
 let alive=null;
 for(const o of entities){
  if(!particleSystemActive(o)||o.sequenceEnabled===false||o._sequenceDestroyed)continue;
  if(!alive){alive=new Map();for(const p of fxRuntime.particles)if(p.ownerId!=null)alive.set(p.ownerId,(alive.get(p.ownerId)||0)+1)}
  const command=particleCommand(o),settings=particleSystemSettings(command&&command.playing!==undefined?{...o.particleSystem,playing:command.playing}:o.particleSystem);
  const pose=particlePose(o,mode);
  let timeline=particleTimelines.get(o);const fresh=!timeline||command?.restart;
  if(command?.paused){if(timeline)timeline.last=pose;continue}
  if(fresh){timeline={time:0,accumulator:0,cycle:-1,distance:0,last:pose};particleTimelines.set(o,timeline);if(command)command.restart=false}
  const dx=pose.x-timeline.last.x,dy=pose.y-timeline.last.y,dz=pose.z-timeline.last.z,moved=Math.hypot(dx,dy,dz);timeline.last=pose;
  const room=()=>Math.min(limits()-fxRuntime.particles.length,settings.maxParticles-(alive.get(o.id)||0));
  const spawn=(count,age=null)=>{const amount=Math.max(0,Math.min(count,room()));for(let i=0;i<amount;i++){const particle=spawnParticle(settings,pose,mode,Math.random,o.id);fxRuntime.particles.push(age?ageParticle(particle,age(particle)):particle);if(!age)queueParticleSubEmission(subEvents,particle,'birth')}alive.set(o.id,(alive.get(o.id)||0)+amount);return amount};
  // Prewarm: a looping system starts as if it had already run for one cycle.
  if(fresh&&settings.prewarm&&settings.looping&&settings.startDelay===0&&(settings.playOnAwake||settings.playing===true)&&settings.playing!==false)spawn(Math.round(settings.rateOverTime*Math.min(settings.duration,settings.lifetime[1])),p=>Math.random()*p.life);
  let count=particleSystemEmission(settings,timeline,frame*(fxRuntime.quality==='low'?.5:1),alive.get(o.id)||0,moved);
  if(command?.emit){count+=command.emit;command.emit=0}
  if(count)spawn(count);
 }
 // Resolve live IDs only. Sub-emitted particles use the target's settings but
 // spawn at the source event in world space. They never trigger another generation.
 if(subEvents.length){
  const byId=new Map(entities.map(o=>[o.id,o])),counts=alive||new Map();let budget=256;
  if(!alive)for(const p of fxRuntime.particles)counts.set(p.ownerId,(counts.get(p.ownerId)||0)+1);
  for(const event of subEvents){if(budget<=0||fxRuntime.particles.length>=limits())break;
   const source=byId.get(event.sourceId),target=byId.get(event.targetId);
   if(!particleSystemActive(source)||!particleSystemActive(target)||source===target||paused.has(target.id)||target.sequenceEnabled===false||target._sequenceDestroyed||source._sceneKey!==target._sceneKey)continue;
   const settings=particleSystemSettings(target.particleSystem),pose={...particlePose(target,mode),...event.point};
   const count=Math.max(0,Math.min(event.count,budget,limits()-fxRuntime.particles.length,settings.maxParticles-(counts.get(target.id)||0)));
   for(let i=0;i<count;i++){const child=spawnParticle(settings,pose,mode,Math.random,target.id);child.subGenerated=true;child.anchorId=null;child.vx+=event.velocity[0];child.vy+=event.velocity[1];child.vz+=event.velocity[2];fxRuntime.particles.push(child)}
   budget-=count;counts.set(target.id,(counts.get(target.id)||0)+count);
  }
 }
 const finalCounts=new Map();for(const p of fxRuntime.particles)if(p.particleSystem)finalCounts.set(p.ownerId,(finalCounts.get(p.ownerId)||0)+1);
 for(const o of entities)if(o.particleSystem){const cfg=particleSystemSettings(o.particleSystem),timeline=particleTimelines.get(o);updateParticleStatus(o,finalCounts.get(o.id)||0,!cfg.looping&&!!timeline&&timeline.time>=cfg.startDelay+cfg.duration)}
}
/**
 * `only` (selective 2D lighting): draw the particles that pass `only.particle(p)`, and the rings, shields and
 * screen shake only when `only.extras` is true. Without it everything is drawn, as before.
 */
export function drawFx2d(ctx,camera,width,height,entities=[],only=null){
 ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(camera.zoom,camera.zoom);
 const extras=!only||only.extras!==false,activeTextures=activeParticleTextures(fxRuntime.particles,'2d');
 for(const p of fxRuntime.particles){if(p.mode!=='2d'||only?.particle&&!only.particle(p))continue;const fade=p.renderAlpha??1-p.age/p.life,r=Math.max(.01,p.renderSize??p.size*(.65+fade*.6)),color=p.renderColor||p.color;ctx.globalCompositeOperation=p.blendMode==='alpha'||p.kind==='smoke'?'source-over':'lighter';ctx.globalAlpha=fade*.8;
  const image=activeTextures.has(p.textureDataUrl)?particleTextureImage(p.textureDataUrl):null;
  const tile=image?particleTile(p.renderFrame||0,p.tilesX||1,p.tilesY||1,image.naturalWidth,image.naturalHeight):null;
  if(tile&&tile.w>0&&tile.h>0){
   let source=image,sx=tile.x,sy=tile.y;
   if(p.textureTint!==false&&color.toLowerCase()!=='#ffffff'&&typeof document!=='undefined'){
    tintCanvas=tintCanvas||document.createElement('canvas');const w=Math.min(tile.w,128),h=Math.min(tile.h,128);
    if(tintCanvas.width!==w||tintCanvas.height!==h){tintCanvas.width=w;tintCanvas.height=h}
    const tc=tintCanvas.getContext('2d');if(tc){tc.globalCompositeOperation='source-over';tc.clearRect(0,0,w,h);tc.drawImage(image,tile.x,tile.y,tile.w,tile.h,0,0,w,h);tc.globalCompositeOperation='multiply';tc.fillStyle=color;tc.fillRect(0,0,w,h);tc.globalCompositeOperation='destination-in';tc.drawImage(image,tile.x,tile.y,tile.w,tile.h,0,0,w,h);source=tintCanvas;sx=sy=0;}
   }
   const scale=r*5/Math.max(tile.w,tile.h),w=tile.w*scale,h=tile.h*scale;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.renderRotation||0);ctx.drawImage(source,sx,sy,source===tintCanvas?tintCanvas.width:tile.w,source===tintCanvas?tintCanvas.height:tile.h,-w/2,-h/2,w,h);ctx.restore();
  }else if(p.renderShape==='square'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.renderRotation||0);ctx.fillStyle=color;ctx.fillRect(-r*1.75,-r*1.75,r*3.5,r*3.5);ctx.restore()}
  else if(p.renderShape==='disc'){ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r*2.5,0,Math.PI*2);ctx.fill()}
  else{const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r*2.5);glow.addColorStop(0,color);glow.addColorStop(.25,color+(p.renderShape==='soft'?'aa':'bb'));glow.addColorStop(1,color+'00');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(p.x,p.y,r*2.5,0,Math.PI*2);ctx.fill()}
  if(p.trail?.length){ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,r*.4);ctx.beginPath();ctx.moveTo(p.trail[0].x,p.trail[0].y);for(const point of p.trail)ctx.lineTo(point.x,point.y);ctx.lineTo(p.x,p.y);ctx.stroke()}
  if(p.kind==='electric'){ctx.strokeStyle='#e2f8ff';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(p.x-p.vx*.025,p.y-p.vy*.025);ctx.lineTo(p.x,p.y);ctx.stroke()}
 }
 ctx.globalCompositeOperation='lighter';for(const ring of extras?fxRuntime.rings:[]){if(ring.mode!=='2d')continue;const t=ring.age/ring.life;ctx.globalAlpha=(1-t)*.8;ctx.strokeStyle=ring.color;ctx.shadowColor=ring.color;ctx.shadowBlur=12;ctx.lineWidth=2+3*(1-t);ctx.beginPath();ctx.arc(ring.x,ring.y,Math.max(1,ring.radius*t),0,Math.PI*2);ctx.stroke()}
 for(const o of extras?entities:[]){if(!(o.heroState?.shield>0)||o.visible===false)continue;ctx.globalAlpha=.5;ctx.strokeStyle=fxColor(o.superhero?.color);ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=12;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(o.x+o.w/2,o.y+o.h/2,o.w*.72,o.h*.66,0,0,Math.PI*2);ctx.stroke()}
 ctx.restore();
 if(extras&&fxRuntime.shake>0){ctx.save();ctx.globalAlpha=fxRuntime.shake*.075;ctx.fillStyle='#b3efff';ctx.fillRect(0,0,width,height);ctx.restore()}
}

export function sampleFxCurve(points,time,fallback=1){
 const sorted=(Array.isArray(points)?points:[]).filter(p=>p&&Number.isFinite(Number(p.time))&&Number.isFinite(Number(p.value))).map(p=>({time:clamp(n(p.time),0,1),value:clamp(n(p.value),0,3)})).sort((a,b)=>a.time-b.time).slice(0,8);if(!sorted.length)return fallback;if(time<=sorted[0].time)return sorted[0].value;if(time>=sorted.at(-1).time)return sorted.at(-1).value;const i=sorted.findIndex(p=>p.time>=time),a=sorted[i-1],b=sorted[i];return a.value+(b.value-a.value)*(time-a.time)/Math.max(.00001,b.time-a.time);
}
export function mixFxColor(a,b,t){const first=fxColor(a),second=fxColor(b);return '#'+[1,3,5].map(i=>Math.round(parseInt(first.slice(i,i+2),16)+(parseInt(second.slice(i,i+2),16)-parseInt(first.slice(i,i+2),16))*t).toString(16).padStart(2,'0')).join('')}

// Where an object's FX appears: its middle (2D) or the upper middle of its body (3D).
export const fxCenter=(o,mode='2d')=>{const n=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;return {x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(mode==='3d'?o.depth3d??o.h:o.h,32)/2,z:mode==='3d'?n(o.elevation3d)*64+n(o.h,64)*.55:0}};

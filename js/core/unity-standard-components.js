import {applySpringJoints3d,resetUnityMisc} from './unity-misc-components.js';
import {updateCinematics,resetCinematics,parseCameraTrack} from './cinematics.js';
import {parseKeyTrack,applyDirectorKeys,inspectDirectorTracks} from './director-tracks.js';
// Unity standard components with a real WarLike runtime (Play Web and export).
// Constraints · Position / Rotation / Scale / Look At / Aim / Parent
// Physics     · Constant Force (3D) and Constant Force 2D
// Playables   · Playable Director (signal and activation tracks)
// Data stays plain JSON on the entity; runtime state lives in a WeakMap and is
// never serialized, so saved projects are unchanged until a component is added.
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const bool=(value,fallback=false)=>value===true||value===false?value:fallback;
const RAD=Math.PI/180;

export const constraintComponentIds=Object.freeze(['positionConstraint','rotationConstraint','scaleConstraint','lookAtConstraint','aimConstraint','parentConstraint']);
export const standardComponentIds=Object.freeze([...constraintComponentIds,'constantForce','constantForce2d','playableDirector']);

// Source 0 = the player actor, like Game Creator's "Player" target.
export const defaultPositionConstraint=()=>({enabled:true,sourceId:0,weight:1,maintainOffset:true,offsetX:0,offsetY:0,offsetElevation:0,affectX:true,affectY:true,affectElevation:true});
export const defaultRotationConstraint=()=>({enabled:true,sourceId:0,weight:1,maintainOffset:true,rotationOffset:0});
export const defaultScaleConstraint=()=>({enabled:true,sourceId:0,weight:1,affectWidth:true,affectHeight:true,affectDepth:true});
export const defaultLookAtConstraint=()=>({enabled:true,sourceId:0,weight:1,rotationOffset:0,maxDegreesPerSecond:0});
// Unity Aim Constraint: a chosen local axis points at the source; rotation axes can be frozen.
export const defaultAimConstraint=()=>({enabled:true,sourceId:0,weight:1,aimAxis:'forward',rotationOffset:0,affectYaw:true,affectPitch:true,maxDegreesPerSecond:0});
export const aimAxisOptions=Object.freeze([['forward','Avant (Forward)'],['back','Arrière (Back)'],['right','Droite (Right)'],['left','Gauche (Left)']]);
export const defaultParentConstraint=()=>({enabled:true,sourceId:0,weight:1,maintainOffset:true,offsetX:0,offsetY:0,offsetElevation:0,rotationOffset:0,affectPosition:true,affectRotation:true});
export const defaultConstantForce=()=>({enabled:true,forceX:0,forceY:0,forceZ:0,relativeForward:0,relativeRight:0,ignoreMass:false});
export const defaultConstantForce2d=()=>({enabled:true,forceX:0,forceY:0,relativeForward:0,relativeRight:0,ignoreMass:false});
export const defaultPlayableDirector=()=>({enabled:true,playOnAwake:true,duration:5,speed:1,wrapMode:'hold',signals:'0:timeline:start',activation:'',cameras:'',letterbox:false,lockInput:false,skippable:false,fadeIn:0,fadeOut:0,subtitles:'',keys:'',shake:''});

export const standardComponentLabels=Object.freeze({
 positionConstraint:{enabled:'Actif',sourceId:'Source · ID objet (0 = joueur)',weight:'Poids · 0 à 1',maintainOffset:'Conserver le décalage au démarrage',offsetX:'Décalage X',offsetY:'Décalage Y / Z au sol',offsetElevation:'Décalage hauteur · m (3D)',affectX:'Contraindre X',affectY:'Contraindre Y / Z au sol',affectElevation:'Contraindre la hauteur (3D)'},
 rotationConstraint:{enabled:'Actif',sourceId:'Source · ID objet (0 = joueur)',weight:'Poids · 0 à 1',maintainOffset:'Conserver le décalage au démarrage',rotationOffset:'Décalage de rotation · degrés'},
 scaleConstraint:{enabled:'Actif',sourceId:'Source · ID objet (0 = joueur)',weight:'Poids · 0 à 1',affectWidth:'Contraindre la largeur',affectHeight:'Contraindre la hauteur',affectDepth:'Contraindre la profondeur (3D)'},
 lookAtConstraint:{enabled:'Actif',sourceId:'Cible · ID objet (0 = joueur)',weight:'Poids · 0 à 1',rotationOffset:'Décalage de rotation · degrés (-90 si le sprite regarde à droite)',maxDegreesPerSecond:'Vitesse max · degrés/s (0 = instantané)'},
 aimConstraint:{enabled:'Actif',sourceId:'Cible · ID objet (0 = joueur)',weight:'Poids · 0 à 1',aimAxis:'Aim Vector · axe local pointé vers la cible',rotationOffset:'Décalage de rotation · degrés',affectYaw:'Rotation Axes · lacet (Y)',affectPitch:'Rotation Axes · tangage (X, 3D)',maxDegreesPerSecond:'Vitesse max · degrés/s (0 = instantané)'},
 parentConstraint:{enabled:'Actif',sourceId:'Parent · ID objet (0 = joueur)',weight:'Poids · 0 à 1',maintainOffset:'Conserver le décalage au démarrage',offsetX:'Décalage local X',offsetY:'Décalage local Y / Z au sol',offsetElevation:'Décalage hauteur · m (3D)',rotationOffset:'Décalage de rotation · degrés',affectPosition:'Suivre la position',affectRotation:'Suivre la rotation'},
 constantForce:{enabled:'Actif',forceX:'Force X · N',forceY:'Force Y (vers le haut) · N',forceZ:'Force Z · N',relativeForward:'Force relative avant · N',relativeRight:'Force relative droite · N',ignoreMass:'Accélération (ignorer la masse)'},
 constantForce2d:{enabled:'Actif',forceX:'Force X',forceY:'Force Y (vers le haut)',relativeForward:'Force relative avant',relativeRight:'Force relative droite',ignoreMass:'Accélération (ignorer la masse)'},
 playableDirector:{enabled:'Actif',playOnAwake:'Lecture au démarrage (Play On Awake)',duration:'Durée · s',speed:'Vitesse de lecture',wrapMode:'Fin : hold, loop ou none',signals:'Piste de signaux · « temps:signal ; … »',cameras:'Piste caméra (Cinemachine) · « début-fin:ID caméra[~fondu en s] ; … »',letterbox:'Cinématique · bandes noires',lockInput:'Cinématique · bloquer les commandes du joueur',skippable:'Cinématique · passable (Espace, manette ou bouton à l’écran)',fadeIn:'Cinématique · fondu d’ouverture depuis le noir · s',fadeOut:'Cinématique · fondu de fermeture au noir · s',activation:'Piste d’activation · « début-fin:ID ; … »',subtitles:'Piste de sous-titres · « début-fin:Qui|Texte ; … »',keys:'Piste de clés · « ID@temps:x=…,y=…,ease=inOut ; … » (fenêtre Timeline)',shake:'Tremblement caméra · « début-fin:amplitude en m ; … »'}
});

// A new Play session (resetSequences) bumps the generation: rest poses,
// captured offsets and director clocks are recomputed from the scene.
let state=new WeakMap();
const stateOf=(entity,id)=>{let all=state.get(entity);if(!all){all={};state.set(entity,all)}return all[id]??={}};
export function resetStandardComponents(){state=new WeakMap();resetUnityMisc();resetCinematics()}

const modeOf=(entity,ctx)=>ctx?.mode==='3d'||entity?.type==='mesh3d'?'3d':'2d';
// Ground centre: X and Y (Y is the ground Z axis in 3D). Elevation is metres.
const depthOf=(o,mode)=>mode==='3d'?n(o.depth3d,n(o.h,32)):n(o.h,32);
const centerOf=(o,mode)=>({x:n(o.x)+n(o.w,32)/2,y:n(o.y)+depthOf(o,mode)/2,z:n(o.elevation3d)});
const placeCenter=(o,mode,c)=>{o.x=c.x-n(o.w,32)/2;o.y=c.y-depthOf(o,mode)/2;if(mode==='3d')o.elevation3d=c.z};
// 2D: rotation 0 faces -Y (up on screen), positive is clockwise. 3D: models
// face local +Z and the renderer turns yaw clockwise (rotation 90 faces -X),
// so a 3D heading along (dx, dy=ground Z) is atan2(-dx, dy) — the old
// atan2(dx, -dy) assumed a -Z forward and aimed +Z models backwards
// (REALISTIC.FIX.FACING). The 2D formulas below are unchanged.
const rotate=(x,y,deg)=>{const c=Math.cos(deg*RAD),s=Math.sin(deg*RAD);return {x:x*c-y*s,y:x*s+y*c}};
const wrapAngle=deg=>((n(deg)+180)%360+360)%360-180;
const lerpAngle=(a,b,t)=>a+wrapAngle(b-a)*t;
const lerp=(a,b,t)=>a+(b-a)*t;

export function constraintSource(entity,config,ctx){
 const entities=Array.isArray(ctx?.entities)?ctx.entities:[];
 const id=Math.trunc(n(config?.sourceId));
 const source=id>0?entities.find(o=>o?.id===id):ctx?.player;
 return source&&source!==entity&&source.enabled!==false&&!source._sequenceDestroyed?source:null;
}

function positionConstraint(o,c,source,mode){
 const s=stateOf(o,'positionConstraint'),src=centerOf(source,mode),self=centerOf(o,mode);
 if(!s.rest){s.rest=self;s.offset=c.maintainOffset===false?{x:0,y:0,z:0}:{x:self.x-src.x,y:self.y-src.y,z:self.z-src.z}}
 const w=clamp(c.weight,0,1),next={...self};
 const goal={x:src.x+s.offset.x+n(c.offsetX),y:src.y+s.offset.y+n(c.offsetY),z:src.z+s.offset.z+n(c.offsetElevation)};
 if(c.affectX!==false)next.x=lerp(s.rest.x,goal.x,w);
 if(c.affectY!==false)next.y=lerp(s.rest.y,goal.y,w);
 if(mode==='3d'&&c.affectElevation!==false)next.z=lerp(s.rest.z,goal.z,w);
 placeCenter(o,mode,next);
}
function rotationConstraint(o,c,source){
 const s=stateOf(o,'rotationConstraint');
 if(s.rest==null){s.rest=n(o.rotation);s.offset=c.maintainOffset===false?0:wrapAngle(n(o.rotation)-n(source.rotation))}
 o.rotation=lerpAngle(s.rest,n(source.rotation)+s.offset+n(c.rotationOffset),clamp(c.weight,0,1));
}
function scaleConstraint(o,c,source,mode){
 const s=stateOf(o,'scaleConstraint');
 if(!s.rest){s.rest={w:n(o.w,32),h:n(o.h,32),d:n(o.depth3d,n(o.h,32))};s.source={w:Math.max(1e-3,n(source.w,32)),h:Math.max(1e-3,n(source.h,32)),d:Math.max(1e-3,n(source.depth3d,n(source.h,32)))}}
 const w=clamp(c.weight,0,1),center=centerOf(o,mode),ratio=key=>({w:n(source.w,32),h:n(source.h,32),d:n(source.depth3d,n(source.h,32))}[key])/s.source[key];
 if(c.affectWidth!==false)o.w=Math.max(1,lerp(s.rest.w,s.rest.w*ratio('w'),w));
 if(c.affectHeight!==false)o.h=Math.max(1,lerp(s.rest.h,s.rest.h*ratio('h'),w));
 if(mode==='3d'&&c.affectDepth!==false&&o.depth3d!=null)o.depth3d=Math.max(1,lerp(s.rest.d,s.rest.d*ratio('d'),w));
 placeCenter(o,mode,center);
}
function lookAtConstraint(o,c,source,mode,dt){
 const s=stateOf(o,'lookAtConstraint'),from=centerOf(o,mode),to=centerOf(source,mode),dx=to.x-from.x,dy=to.y-from.y;
 if(Math.hypot(dx,dy)<1e-6)return;
 if(s.rest==null)s.rest=n(o.rotation);
 const weight=clamp(c.weight,0,1),limit=Math.max(0,n(c.maxDegreesPerSecond));
 const step=(current,goal)=>{const delta=wrapAngle(goal-current);return limit>0?current+Math.sign(delta)*Math.min(Math.abs(delta),limit*dt):goal};
 // A 3D Camera uses Unity's orientation (local +Z forward, positive pitch looks
 // down): aim yaw and pitch so the view centres on the target.
 if(mode==='3d'&&o.sceneCamera3d){
  if(s.restPitch==null)s.restPitch=n(o.rotationX3d);
  const yaw=Math.atan2(-dx,dy)/RAD+n(c.rotationOffset),pitch=Math.atan2(-(to.z-from.z)*64,Math.hypot(dx,dy))/RAD;
  o.rotation=step(n(o.rotation),lerpAngle(s.rest,yaw,weight));
  o.rotationX3d=step(n(o.rotationX3d),lerpAngle(s.restPitch,pitch,weight));
  return;
 }
 const yaw=mode==='3d'?Math.atan2(-dx,dy)/RAD:Math.atan2(dx,-dy)/RAD;
 o.rotation=step(n(o.rotation),lerpAngle(s.rest,yaw+n(c.rotationOffset),weight));
}
// Stateless Look At pose (Timeline preview in Edit mode): rest = current pose.
export function lookAtPose(o,c,source,{mode='3d'}={}){
 const from=centerOf(o,mode),to=centerOf(source,mode),dx=to.x-from.x,dy=to.y-from.y;
 if(Math.hypot(dx,dy)<1e-6)return null;
 const weight=clamp(c?.weight??1,0,1);
 if(mode==='3d'&&o.sceneCamera3d){
  const yaw=Math.atan2(-dx,dy)/RAD+n(c?.rotationOffset),pitch=Math.atan2(-(to.z-from.z)*64,Math.hypot(dx,dy))/RAD;
  return {rotation:lerpAngle(n(o.rotation),yaw,weight),rotationX3d:lerpAngle(n(o.rotationX3d),pitch,weight)};
 }
 const yaw=mode==='3d'?Math.atan2(-dx,dy)/RAD:Math.atan2(dx,-dy)/RAD;
 return {rotation:lerpAngle(n(o.rotation),yaw+n(c?.rotationOffset),weight)};
}
const AIM_YAW={forward:0,right:-90,back:180,left:90};
// In 3D the rendered local axes are forward +Z / right +X under a clockwise
// yaw, so aiming the right axis adds +90 (not -90) to the forward heading.
const AIM_YAW_3D={forward:0,right:90,back:180,left:-90};
// Aim Constraint: unlike Look At, any horizontal local axis can be aimed, yaw
// and pitch can be frozen separately, and 3D objects pitch toward the target
// (rotationX3d). Objects face local +Z, so a positive pitch lowers their
// Forward axis; aiming up needs a negative rotationX3d.
function aimConstraint(o,c,source,mode,dt){
 const s=stateOf(o,'aimConstraint'),from=centerOf(o,mode),to=centerOf(source,mode),dx=to.x-from.x,dy=to.y-from.y,flat=Math.hypot(dx,dy);
 if(s.rest==null){s.rest=n(o.rotation);s.restPitch=n(o.rotationX3d)}
 const weight=clamp(c.weight,0,1),limit=Math.max(0,n(c.maxDegreesPerSecond));
 const step=(current,goal)=>{const delta=wrapAngle(goal-current);return limit>0?current+Math.sign(delta)*Math.min(Math.abs(delta),limit*dt):goal};
 const axis=Object.hasOwn(AIM_YAW,c.aimAxis)?c.aimAxis:'forward';
 if(c.affectYaw!==false&&flat>=1e-6){
  const facing=mode==='3d'?Math.atan2(-dx,dy)/RAD:Math.atan2(dx,-dy)/RAD;
  const axisYaw=mode==='3d'?AIM_YAW_3D[axis]:AIM_YAW[axis];
  o.rotation=step(n(o.rotation),lerpAngle(s.rest,facing+axisYaw+n(c.rotationOffset),weight));
 }
 if(mode==='3d'&&c.affectPitch!==false&&(axis==='forward'||axis==='back')){
  const dz=(to.z-from.z)*64;if(flat<1e-6&&Math.abs(dz)<1e-6)return;
  const pitch=Math.atan2(dz,flat)/RAD*(axis==='back'?1:-1);
  o.rotationX3d=step(n(o.rotationX3d),lerpAngle(s.restPitch,pitch,weight));
 }
}
function parentConstraint(o,c,source,mode){
 const s=stateOf(o,'parentConstraint'),src=centerOf(source,mode),self=centerOf(o,mode),srcRot=n(source.rotation);
 if(!s.rest){
  s.rest={...self,rotation:n(o.rotation)};
  const local=rotate(self.x-src.x,self.y-src.y,-srcRot);
  s.local=c.maintainOffset===false?{x:0,y:0,z:0,rotation:0}:{x:local.x,y:local.y,z:self.z-src.z,rotation:wrapAngle(n(o.rotation)-srcRot)};
 }
 const w=clamp(c.weight,0,1);
 if(c.affectPosition!==false){
  const off=rotate(s.local.x+n(c.offsetX),s.local.y+n(c.offsetY),srcRot);
  const next={x:lerp(s.rest.x,src.x+off.x,w),y:lerp(s.rest.y,src.y+off.y,w),z:mode==='3d'?lerp(s.rest.z,src.z+s.local.z+n(c.offsetElevation),w):self.z};
  placeCenter(o,mode,next);
 }
 if(c.affectRotation!==false)o.rotation=lerpAngle(s.rest.rotation,srcRot+s.local.rotation+n(c.rotationOffset),w);
}

function relativeVector(o,forward,right,mode='2d'){
 // 3D rendered axes: forward (+Z local) is (-sin, cos), right (+X local) is
 // (cos, sin) in (x, ground Z). 2D keeps its sprite convention (-Y up).
 const th=n(o.rotation)*RAD;
 const f=mode==='3d'?{x:-Math.sin(th),y:Math.cos(th)}:rotate(0,-1,n(o.rotation));
 const r=mode==='3d'?{x:Math.cos(th),y:Math.sin(th)}:rotate(1,0,n(o.rotation));
 return {x:f.x*forward+r.x*right,y:f.y*forward+r.y*right};
}
// 3D rigidbody: vx/vz are scene units per second (64 = 1 m), vy is m/s.
function constantForce3d(o,c,dt){
 const rb=o.rigidbody3d;if(!rb||rb.enabled===false||rb.kinematic)return false;
 const mass=c.ignoreMass?1:Math.max(.001,n(rb.mass,1)),rel=relativeVector(o,n(c.relativeForward),n(c.relativeRight),'3d');
 rb.vx=n(rb.vx)+(n(c.forceX)+rel.x)/mass*64*dt;
 rb.vz=n(rb.vz)+(n(c.forceZ)+rel.y)/mass*64*dt;
 rb.vy=n(rb.vy)+n(c.forceY)/mass*dt;
 return true;
}
// 2D rigidbody: pixels per second; positive Force Y pushes up (screen -Y), as in Unity.
function constantForce2d(o,c,dt){
 const rb=o.rigidbody2d;if(!rb||rb.enabled===false||(rb.bodyType&&rb.bodyType!=='dynamic'))return false;
 const mass=c.ignoreMass?1:Math.max(.001,n(rb.mass,1)),rel=relativeVector(o,n(c.relativeForward),n(c.relativeRight));
 rb.vx=n(rb.vx)+(n(c.forceX)+rel.x)/mass*dt;
 rb.vy=n(rb.vy)+(-n(c.forceY)+rel.y)/mass*dt;
 return true;
}

// "1.5:door:open ; 3:alarm" → [{time:1.5,signal:'door:open'},…]
export function parseDirectorSignals(text){
 return String(text??'').split(';').slice(0,64).map(part=>{
  const match=/^\s*(\d+(?:\.\d+)?)\s*:\s*(.+?)\s*$/.exec(part);
  return match?{time:Number(match[1]),signal:match[2].slice(0,60)}:null;
 }).filter(Boolean).sort((a,b)=>a.time-b.time);
}
// "0-2.5:12 ; 3-4:7" → [{start:0,end:2.5,id:12},…]
export function parseDirectorActivation(text){
 return String(text??'').split(';').slice(0,64).map(part=>{
  const match=/^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*:\s*(\d+)\s*$/.exec(part);
  return match&&Number(match[2])>=Number(match[1])?{start:Number(match[1]),end:Number(match[2]),id:Number(match[3])}:null;
 }).filter(Boolean);
}
export function inspectPlayableDirector(config){
 const errors=[];
 if(!['hold','loop','none'].includes(config?.wrapMode))errors.push('Fin de lecture : hold, loop ou none.');
 const signals=String(config?.signals??'').split(';').filter(part=>part.trim());
 if(signals.length!==parseDirectorSignals(config?.signals).length)errors.push('Piste de signaux : format « temps:signal », séparés par « ; ».');
 const clips=String(config?.activation??'').split(';').filter(part=>part.trim());
 if(clips.length!==parseDirectorActivation(config?.activation).length)errors.push('Piste d’activation : format « début-fin:ID », séparés par « ; ».');
 const shots=String(config?.cameras??'').split(';').filter(part=>part.trim());
 if(shots.length!==parseCameraTrack(config?.cameras).length)errors.push('Piste caméra : format « début-fin:ID caméra » ou « début-fin:ID caméra~fondu », séparés par « ; ».');
 errors.push(...inspectDirectorTracks(config));
 if(!(n(config?.duration)>0))errors.push('Durée strictement positive requise.');
 if(['fadeIn','fadeOut'].some(key=>config?.[key]!=null&&!(n(config[key],-1)>=0&&n(config[key])<=30)))errors.push('Fondus : de 0 à 30 s.');
 return errors;
}
export function directorState(entity){return stateOf(entity,'playableDirector')}
export function playDirector(entity,{restart=false}={}){if(!entity?.playableDirector)return false;const s=directorState(entity);if(restart||s.finished){s.time=0;s.finished=false;s.fired=-1}s.playing=true;s.started=true;return true}
export function pauseDirector(entity){if(!entity?.playableDirector)return false;directorState(entity).playing=false;directorState(entity).started=true;return true}
// Skip a cinematic: fire every signal not yet reached, then end like a normal finish.
export function skipDirector(entity,emit=()=>{}){
 const c=entity?.playableDirector;if(!c)return false;const s=directorState(entity);if(!s.playing)return false;
 const duration=Math.max(.01,n(c.duration,5));
 for(const marker of parseDirectorSignals(c.signals))if(marker.time>(s.fired<0?-1:s.time)&&marker.time<=duration)emit(marker.signal,entity.id);
 s.time=c.wrapMode==='none'?0:duration;s.playing=false;s.finished=true;s.fired=1;s.poseKeys=true;emit('director:'+entity.id+':stopped',entity.id);return true;
}
export function stopDirector(entity){if(!entity?.playableDirector)return false;const s=directorState(entity);Object.assign(s,{time:0,playing:false,started:true,finished:false,fired:-1});return true}

function updateDirector(o,c,dt,ctx,emit){
 const s=directorState(o);
 if(!s.started){s.started=true;s.time=0;s.fired=-1;s.playing=c.playOnAwake!==false}
 const duration=Math.max(.01,n(c.duration,5)),signals=parseDirectorSignals(c.signals);
 // Keys pose their objects while the Director plays, and once more on its last frame (end or skip):
 // afterwards the objects are free again (gameplay, physics, scripts).
 const posing=s.playing||s.poseKeys===true;s.poseKeys=false;
 const fire=(from,to)=>{for(const marker of signals)if(marker.time>from&&marker.time<=to)emit(marker.signal,o.id)};
 if(s.playing){
  const before=s.time,after=before+dt*Math.max(0,n(c.speed,1));
  // A marker at t=0 fires on the first frame of playback.
  const from=s.fired<0?-1:before;
  if(after>=duration){
   fire(from,duration);
   if(c.wrapMode==='loop'){let t=after%duration;fire(-1,t);s.time=t}
   else{s.time=c.wrapMode==='none'?0:duration;s.playing=false;s.finished=true;emit('director:'+o.id+':stopped',o.id)}
  }else{fire(from,after);s.time=after}
  s.fired=1;
 }
 const entities=Array.isArray(ctx?.entities)?ctx.entities:[];
 if(posing&&c.keys)applyDirectorKeys(entities,parseKeyTrack(c.keys),s.time);
 const clips=parseDirectorActivation(c.activation);
 if(s.playing)s.everPlayed=true;
 if(!s.everPlayed)return;
 for(const target of new Set(clips.map(clip=>clip.id))){
  const object=entities.find(entity=>entity.id===target);if(!object||object===o)continue;
  object.visible=clips.some(clip=>clip.id===target&&s.time>=clip.start&&s.time<=clip.end);
 }
}

// Called once per gameplay frame, before Blueprint triggers, in 2D and 3D Play
// and in the exported game. dt is 0 while the game is paused.
export function updateStandardComponents(dt,ctx,{emitSignal=()=>{},vehicleOf=null}={}){
 if(!ctx?.playing)return;
 const entities=Array.isArray(ctx.entities)?ctx.entities:[];
 dt=Math.min(.1,Math.max(0,n(dt)));
 applySpringJoints3d(entities,dt);
 for(const o of entities){
  if(!o||typeof o!=='object'||o.enabled===false||o._sequenceDestroyed)continue;
  if(dt>0&&o.constantForce?.enabled!==false&&o.constantForce)constantForce3d(o,o.constantForce,dt);
  if(dt>0&&o.constantForce2d?.enabled!==false&&o.constantForce2d)constantForce2d(o,o.constantForce2d,dt);
  if(o.playableDirector&&o.playableDirector.enabled!==false)updateDirector(o,o.playableDirector,dt,ctx,emitSignal);
 }
 // Spline Animate, Timeline Trigger, camera shots and cinematic presentation.
 updateCinematics(dt,ctx,{emit:emitSignal,playDirector,vehicleOf,directors:entities.filter(o=>o?.playableDirector).map(o=>({entity:o,state:directorState(o)}))});
 // Constraints evaluate after movement, like Unity's late constraint pass.
 for(const o of entities){
  if(!o||typeof o!=='object'||o.enabled===false||o._sequenceDestroyed)continue;
  const mode=modeOf(o,ctx);
  for(const id of constraintComponentIds){
   const c=o[id];if(!c||typeof c!=='object'||c.enabled===false||clamp(c.weight,0,1)<=0)continue;
   const source=constraintSource(o,c,ctx);if(!source)continue;
   if(id==='positionConstraint')positionConstraint(o,c,source,mode);
   else if(id==='rotationConstraint')rotationConstraint(o,c,source);
   else if(id==='scaleConstraint')scaleConstraint(o,c,source,mode);
   else if(id==='lookAtConstraint')lookAtConstraint(o,c,source,mode,dt);
   else if(id==='aimConstraint')aimConstraint(o,c,source,mode,dt);
   else parentConstraint(o,c,source,mode);
  }
 }
}

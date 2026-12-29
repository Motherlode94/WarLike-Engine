// WarLike cinematics, Unity-style building blocks (Play Web and exported games):
//  · Spline Animate   — moves an object along a path (vehicles, aircraft, dolly cameras)
//  · Timeline Trigger — plays a Playable Director when the player (or their vehicle) arrives
//  · Cinematic state  — letterbox, input lock and skip, driven by playing Directors
//  · Timeline camera shots (Cinemachine Track) — `_timelineShot` overrides the live camera
// Authoring data is plain JSON on the entity. Runtime state lives in WeakMaps or
// underscore fields that Play/Stop restores, so saved projects are unchanged.
import {parseShakeTrack,shakeAt,parseSubtitleTrack,subtitleAt} from './director-tracks.js';
const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const DEG=180/Math.PI;
// Nose-up for a +Z-forward object is a negative X rotation (positive X
// lowers the +Z axis in the renderer).
const PITCH_SIGN=-1;

export const defaultSplineAnimate=()=>({enabled:true,points:'0,0 ; 10,0 ; 10,10',speed:8,loopMode:'once',alignToPath:true,headingOffset:0,bank:0,playOnAwake:true,startSignal:'',completeSignal:'',smooth:true,startAtNearest:false,yieldDistance:0,yieldSignal:'',acceleration:0});
export const defaultTimelineTrigger=()=>({enabled:true,directorId:0,radius:6,target:'playerOrVehicle',once:true,signal:''});
export const defaultVehiclePursuit=()=>({enabled:true,targetId:0,startSignal:'',stopSignal:'',maxSpeed:18,acceleration:9,turnRate:110,followDistance:6,altitude:0,avoidObstacles:true,contactDistance:3,contactSignal:'',headingOffset:0});

export const cinematicComponentLabels=Object.freeze({
 splineAnimate:{enabled:'Actif',points:'Points · « x,z[,hauteur] ; … » en mètres',speed:'Vitesse · m/s',loopMode:'Fin : once, loop ou pingPong',alignToPath:'Orienter selon le chemin',headingOffset:'Décalage de cap · degrés (180 si le modèle regarde vers -Z)',bank:'Inclinaison en virage · degrés (avions)',playOnAwake:'Lecture au démarrage (Play On Awake)',startSignal:'Démarrer au signal (vide = au démarrage)',completeSignal:'Signal envoyé à l’arrivée',smooth:'Courbe lissée (Catmull-Rom)',startAtNearest:'Démarrer au point du chemin le plus proche de l’objet',yieldDistance:'Céder le passage · distance de freinage en m (0 = jamais)',yieldSignal:'Signal envoyé en freinant devant le joueur (klaxon)',acceleration:'Accélération et freinage · m/s² (0 = vitesse constante)'},
 timelineTrigger:{enabled:'Actif',directorId:'Playable Director · ID objet',radius:'Rayon · m',target:'Déclencheur : player, vehicle ou playerOrVehicle',once:'Une seule fois',signal:'Signal envoyé à l’entrée'},
 vehiclePursuit:{enabled:'Actif',targetId:'Cible · ID objet (0 = joueur ou son véhicule)',startSignal:'Démarrer au signal (vide = au démarrage)',stopSignal:'Abandonner au signal',maxSpeed:'Vitesse max · m/s',acceleration:'Accélération · m/s²',turnRate:'Braquage · degrés/s',followDistance:'Distance de poursuite · m',altitude:'Altitude au-dessus de la cible · m (0 = au sol)',avoidObstacles:'Contourner les obstacles',contactDistance:'Distance de contact · m',contactSignal:'Signal envoyé au contact',headingOffset:'Décalage de cap · degrés (180 si le modèle regarde vers -Z)'}
});
export const cinematicComponentOptions=Object.freeze({
 splineAnimate:{loopMode:[['once','Once · s’arrête à la fin'],['loop','Loop · recommence'],['pingPong','Ping-pong · aller-retour']]},
 timelineTrigger:{target:[['playerOrVehicle','Joueur à pied ou en véhicule'],['player','Joueur à pied'],['vehicle','Véhicule du joueur']]}
});

// "x,z[,h] ; …" in metres → [[x,h,z],…] (world axes, h = elevation).
export function parseSplinePoints(text){
 return String(text??'').split(';').slice(0,256).map(part=>{
  const values=part.split(',').map(v=>v.trim()).filter(Boolean).map(Number);
  return values.length>=2&&values.length<=3&&values.every(Number.isFinite)?[values[0],values[2]??0,values[1]]:null;
 }).filter(Boolean);
}
export function inspectSplineAnimate(config){
 const errors=[];const raw=String(config?.points??'').split(';').filter(p=>p.trim());
 if(raw.length!==parseSplinePoints(config?.points).length)errors.push('Points : format « x,z » ou « x,z,hauteur », séparés par « ; ».');
 if(parseSplinePoints(config?.points).length<2)errors.push('Au moins deux points.');
 if(!(n(config?.speed)>0))errors.push('Vitesse strictement positive requise.');
 if(config?.yieldDistance!=null&&!(n(config.yieldDistance,-1)>=0&&n(config.yieldDistance)<=100))errors.push('Céder le passage : distance de 0 à 100 m.');
 if(config?.acceleration!=null&&!(n(config.acceleration,-1)>=0&&n(config.acceleration)<=200))errors.push('Accélération : de 0 à 200 m/s².');
 if(!['once','loop','pingPong'].includes(config?.loopMode))errors.push('Fin : once, loop ou pingPong.');
 return errors;
}

// Centripetal-free uniform Catmull-Rom, sampled into a polyline with arc lengths.
function samplePath(points,smooth,closed){
 if(points.length<2)return null;
 const pts=closed?[...points,points[0]]:points,out=[];
 const at=i=>closed?points[((i%points.length)+points.length)%points.length]:points[Math.max(0,Math.min(points.length-1,i))];
 for(let i=0;i<pts.length-1;i++){
  const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2),steps=smooth?12:1;
  for(let s=0;s<steps;s++){
   const t=s/steps,t2=t*t,t3=t2*t;
   out.push(smooth?[0,1,2].map(k=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3)):[...p1]);
  }
 }
 out.push([...pts.at(-1)]);
 const lengths=[0];for(let i=1;i<out.length;i++)lengths.push(lengths[i-1]+Math.hypot(...out[i].map((v,k)=>v-out[i-1][k])));
 return {points:out,lengths,total:lengths.at(-1)};
}
function pointAt(path,distance){
 const d=clamp(distance,0,path.total);let lo=0,hi=path.lengths.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(path.lengths[mid]<=d)lo=mid;else hi=mid}
 const span=path.lengths[hi]-path.lengths[lo]||1,t=(d-path.lengths[lo])/span;
 return path.points[lo].map((v,k)=>v+(path.points[hi][k]-v)*t);
}

// Entity pivot in metres. A Camera's pivot is its eye; other objects their ground centre.
const isCamera=o=>!!o?.sceneCamera3d;
export function setEntityPivot3d(o,p){
 if(isCamera(o)){o.x=p[0]*64;o.elevation3d=p[1];o.y=p[2]*64;return}
 o.x=p[0]*64-n(o.w)/2;o.elevation3d=p[1];o.y=p[2]*64-n(o.depth3d,n(o.h))/2;
}
export function entityPivot3d(o){
 if(isCamera(o))return [n(o.x)/64,n(o.elevation3d),n(o.y)/64];
 return [(n(o.x)+n(o.w)/2)/64,n(o.elevation3d),(n(o.y)+n(o.depth3d,n(o.h))/2)/64];
}
// One convention for cameras and gameplay objects alike: models face local
// +Z and the renderer turns yaw clockwise (rotation 90 faces -X), so the
// heading along (dx, dz) is Y = atan2(-dx, dz). The old gameplay formula
// atan2(dx, -dz) assumed a -Z forward and drove +Z models backwards
// (REALISTIC.FIX.FACING). The camera option is kept for API compatibility.
export function headingFromDirection(dx,dz,{camera=false}={}){const yaw=Math.atan2(-dx,dz)*DEG;return yaw===0?0:yaw<=-180?yaw+360:yaw}

// Acceleration (optional): the object pulls away from rest and, on a one-shot
// path, brakes to stop at the last point. Shared by Play and the Timeline preview.
export function rampSpeed(config,current,distance,total,dt){
 const cruise=Math.max(0,n(config?.speed,8)),accel=Math.max(0,n(config?.acceleration));
 if(!(accel>0))return cruise;
 let v=Math.min(cruise,Math.max(0,n(current))+accel*Math.max(0,dt));
 if(config.loopMode==='once')v=Math.min(v,Math.sqrt(2*accel*Math.max(0,total-distance))+Math.min(cruise,.25));
 return v;
}
const RAMP_STEP=1/60,RAMP_MAX_TIME=600;
// Distance travelled after `time` seconds of playback (no yielding).
export function splineDistanceAtTime(config,time,total=splinePathLength(config)){
 const cruise=Math.max(0,n(config?.speed,8)),accel=Math.max(0,n(config?.acceleration)),t=Math.max(0,n(time));
 if(!(accel>0))return config?.loopMode==='once'?Math.min(total,cruise*t):cruise*t;
 if(config.loopMode!=='once'){const tr=cruise/accel;return t<tr?.5*accel*t*t:.5*accel*tr*tr+cruise*(t-tr)}
 let d=0,v=0;
 for(let clock=0;clock<Math.min(t,RAMP_MAX_TIME)&&d<total;clock+=RAMP_STEP){const dt=Math.min(RAMP_STEP,t-clock);v=rampSpeed(config,v,d,total,dt);d+=v*dt}
 return Math.min(total,d);
}
// Seconds a one-shot path takes from its first to its last point.
export function splineTravelTime(config,total=splinePathLength(config)){
 const cruise=Math.max(1e-3,n(config?.speed,8)),accel=Math.max(0,n(config?.acceleration));
 if(!(accel>0))return total/cruise;
 let d=0,v=0,clock=0;
 while(d<total&&clock<RAMP_MAX_TIME){v=rampSpeed(config,v,d,total,RAMP_STEP);d+=v*RAMP_STEP;clock+=RAMP_STEP}
 return clock;
}

let runtime=new WeakMap();
const stateFor=o=>{let s=runtime.get(o);if(!s){s={};runtime.set(o,s)}return s};
export const cinematic={active:false,letterbox:false,lockInput:false,skippable:false,directorId:0,title:'',fade:0,shake:0,subtitle:'',speaker:''};
export function resetCinematics(){runtime=new WeakMap();Object.assign(cinematic,{active:false,letterbox:false,lockInput:false,skippable:false,directorId:0,title:'',fade:0,shake:0,subtitle:'',speaker:''})}
export const splineState=o=>runtime.get(o)||null;

// Distance along the path of the point closest to a position (metres).
function nearestDistance(path,p){
 let best=0,gap=Infinity;
 for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[2]-a[2],len2=dx*dx+dz*dz||1e-9;
  const t=clamp(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/len2,0,1),d=Math.hypot(p[0]-(a[0]+dx*t),p[2]-(a[2]+dz*t));
  if(d<gap){gap=d;best=path.lengths[i-1]+(path.lengths[i]-path.lengths[i-1])*t}
 }
 return best;
}
// Yield (traffic): target speed factor 0 when the player stands ahead within the
// braking distance, or when another object on the same loop is just ahead.
function yieldBlock(o,c,s,ctx){
 const reach=n(c.yieldDistance);if(!(reach>0))return null;
 const here=pointAt(s.path,s.distance),ahead=pointAt(s.path,c.loopMode==='loop'?(s.distance+1)%s.path.total:Math.min(s.path.total,s.distance+1));
 const fx=(ahead[0]-here[0])*(s.direction||1),fz=(ahead[2]-here[2])*(s.direction||1),fl=Math.hypot(fx,fz)||1;
 const player=ctx?.player&&ctx.player!==o&&ctx.player.enabled!==false?entityPivot3d(ctx.player):null;
 if(player){
  const dx=player[0]-here[0],dz=player[2]-here[2],along=(dx*fx+dz*fz)/fl,side=Math.abs(dx*fz-dz*fx)/fl;
  if(along>0&&along<reach&&side<Math.max(1.2,reach*.45)&&Math.abs(player[1]-here[1])<3)return 'player';
 }
 if(c.loopMode==='loop')for(const other of ctx?.entities||[]){
  if(other===o||!other?.splineAnimate||other.splineAnimate.points!==c.points||other.enabled===false)continue;
  const os=runtime.get(other);if(!os?.path||os.distance==null)continue;
  const gap=((os.distance-s.distance)%s.path.total+s.path.total)%s.path.total;
  if(gap>0&&gap<reach*1.4)return 'traffic';
 }
 return null;
}
function updateSpline(o,c,dt,signals,emit,ctx){
 const s=stateFor(o);
 if(!s.path||s.source!==c.points||s.smoothSource!==c.smooth||s.loopSource!==c.loopMode){
  s.path=samplePath(parseSplinePoints(c.points),c.smooth!==false,c.loopMode==='loop');s.source=c.points;s.smoothSource=c.smooth;s.loopSource=c.loopMode;
  if(s.distance==null){s.distance=s.path&&c.startAtNearest===true?nearestDistance(s.path,entityPivot3d(o)):0;s.direction=1;s.done=false}
 }
 if(!s.path||s.path.total<=0)return;
 if(s.playing==null)s.playing=c.playOnAwake!==false&&!String(c.startSignal||'').trim();
 if(!s.playing&&!s.done&&String(c.startSignal||'').trim()&&signals.includes(String(c.startSignal).trim()))s.playing=true;
 if(!s.playing){if(!s.placed){s.placed=true;place(o,c,s,0)}return}
 // Yield: brake hard, pull away gently (traffic that lets the player cross).
 let speed=Math.max(0,n(c.speed,8));
 if(n(c.acceleration)>0){s.ramp=rampSpeed(c,s.ramp,s.distance,s.path.total,dt);speed=s.ramp}
 if(n(c.yieldDistance)>0){
  const blocked=yieldBlock(o,c,s,ctx),target=blocked?0:speed;
  s.speed=n(s.speed,speed);s.speed+=(target-s.speed)*Math.min(1,dt*(target<s.speed?6:1.2));if(s.speed<.02&&blocked)s.speed=0;speed=s.speed;
  s.hornCooldown=Math.max(0,n(s.hornCooldown)-dt);
  const horn=String(c.yieldSignal||'').trim();
  if(blocked==='player'&&horn&&s.hornCooldown<=0){emit(horn,o.id);s.hornCooldown=4}
  s.yielding=blocked;
 }
 const step=speed*dt*s.direction;let next=s.distance+step;
 if(c.loopMode==='loop')next=((next%s.path.total)+s.path.total)%s.path.total;
 else if(c.loopMode==='pingPong'){if(next>=s.path.total){next=s.path.total-(next-s.path.total);s.direction=-1}else if(next<=0){next=-next;s.direction=1}}
 else if(next>=s.path.total){next=s.path.total;s.playing=false;s.done=true;const signal=String(c.completeSignal||'').trim();if(signal)emit(signal,o.id)}
 const previous=s.distance;s.distance=next;
 place(o,c,s,dt,previous);
}
function place(o,c,s,dt,previous=s.distance){
 const p=pointAt(s.path,s.distance);setEntityPivot3d(o,p);
 if(c.alignToPath===false)return;
 const ahead=pointAt(s.path,Math.min(s.path.total,s.distance+.75*(s.direction||1))),behind=pointAt(s.path,Math.max(0,s.distance-.75*(s.direction||1)));
 const dx=(ahead[0]-behind[0])*(s.direction||1),dz=(ahead[2]-behind[2])*(s.direction||1),dy=(ahead[1]-behind[1])*(s.direction||1);
 // Vertical segments (take-off, landing): keep the heading and fly level.
 if(Math.hypot(dx,dz)<Math.max(1e-6,Math.abs(dy)*.5)){if(!isCamera(o))o.rotationX3d=0;return}
 const heading=headingFromDirection(dx,dz,{camera:isCamera(o)}),pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz))*DEG*PITCH_SIGN,-15,15);
 s.heading=heading;o.rotation=heading+n(c.headingOffset);
 if(!isCamera(o))o.rotationX3d=pitch;
 // Bank into turns: compare the heading here with the heading ~0.8 s ahead
 // (the sampled path is a polyline, so per-frame deltas are not curvature).
 const bank=clamp(c.bank,0,80);
 if(bank>0){
  const lead=Math.max(4,n(c.speed,8)*.8)*(s.direction||1),d2=Math.min(s.path.total,Math.max(0,s.distance+lead));
  const p2=pointAt(s.path,d2),p3=pointAt(s.path,Math.min(s.path.total,Math.max(0,d2+.75*(s.direction||1))));
  const future=headingFromDirection((p3[0]-p2[0])*(s.direction||1),(p3[2]-p2[2])*(s.direction||1));
  const turn=Math.hypot(p3[0]-p2[0],p3[2]-p2[2])<1e-6?0:((future-heading+540)%360-180);
  const target=clamp(-turn*1.2,-bank,bank);s.bank=n(s.bank)+(target-n(s.bank))*Math.min(1,(dt||0)*2.5);
  o.rotationZ3d=s.bank;
 }
}

// Edit-mode pose at a given distance along the path (Timeline scrubbing):
// no runtime state is read or written.
export function splinePathLength(config){const path=samplePath(parseSplinePoints(config?.points),config?.smooth!==false,config?.loopMode==='loop');return path?path.total:0}
export function poseSplineAt(o,config,distance){
 const path=samplePath(parseSplinePoints(config?.points),config?.smooth!==false,config?.loopMode==='loop');if(!path||path.total<=0)return false;
 let d=n(distance),direction=1;const total=path.total;
 if(config.loopMode==='loop')d=((d%total)+total)%total;
 else if(config.loopMode==='pingPong'){const k=((d%(2*total))+2*total)%(2*total);if(k>total){d=2*total-k;direction=-1}else d=k}
 else d=clamp(d,0,total);
 place(o,config,{path,distance:d,direction,bank:0},10);return true;
}

// Vehicle Pursuit: kinematic chase of the player (or their vehicle) for chase
// scenes: steering with a turn-rate limit, braking at the follow distance,
// simple obstacle avoidance, optional altitude for helicopters.
const wrap=deg=>((n(deg)+180)%360+360)%360-180;
const solidObstacle=o=>o&&o.visible!==false&&o.enabled!==false&&!o._sequenceDestroyed&&(o.collision3d===true||o.solid3d===true||o.collider3d?.enabled===true)&&o.solid3d!==false;
function pursuitTarget(c,ctx,vehicleOf){
 const id=Math.trunc(n(c.targetId));
 if(id>0)return (ctx.entities||[]).find(e=>e?.id===id&&e.enabled!==false)||null;
 const player=ctx?.player;if(!player)return null;
 return vehicleOf?.(player)||player;
}
export const pursuitState=o=>runtime.get(o)?.pursuit||null;
function updatePursuit(o,c,dt,ctx,signals,emit,vehicleOf){
 const s=stateFor(o);s.pursuit??={active:null,speed:0,cooldown:0,stopped:false};const st=s.pursuit;
 if(st.active==null)st.active=!String(c.startSignal||'').trim();
 const start=String(c.startSignal||'').trim(),stop=String(c.stopSignal||'').trim();
 if(!st.active&&!st.stopped&&start&&signals.includes(start))st.active=true;
 if(st.active&&stop&&signals.includes(stop)){st.active=false;st.stopped=true}
 st.cooldown=Math.max(0,st.cooldown-dt);
 const target=st.active?pursuitTarget(c,ctx,vehicleOf):null;
 const self=entityPivot3d(o);let desired=n(o.rotation),goalSpeed=0,dist=Infinity;
 if(target&&target!==o){
  const t=entityPivot3d(target);let dx=t[0]-self[0],dz=t[2]-self[2];dist=Math.hypot(dx,dz);
  if(dist>1e-3){
   dx/=dist;dz/=dist;
   if(c.avoidObstacles!==false&&n(c.altitude)<=0){
    const look=6+st.speed*.6,travel=(n(o.rotation)-n(c.headingOffset))*Math.PI/180,fx=-Math.sin(travel),fz=Math.cos(travel);
    for(const e of ctx.entities||[]){
     if(e===o||e===target||e===ctx.player||!solidObstacle(e))continue;
     const r=Math.max(n(e.w),n(e.depth3d,n(e.h)))/128;if(r<=0||r>14)continue;
     const p=entityPivot3d(e),ox=p[0]-self[0],oz=p[2]-self[2],ahead=ox*fx+oz*fz;if(ahead<=0||ahead>look+r)continue;
     const side=ox*fz-oz*fx,clear=r+1.6;if(Math.abs(side)>=clear)continue;
     // Steer away from the obstacle's side, harder when it is close.
     const push=(clear-Math.abs(side))/clear*(1-ahead/(look+r))*2.2,sign=side>=0?1:-1;
     dx+=fz*sign*push*-1;dz+=-fx*sign*push*-1;
    }
   }
   desired=headingFromDirection(dx,dz)+n(c.headingOffset);
  }
  const follow=Math.max(0,n(c.followDistance,6));
  // Arrive at the follow distance: the fastest speed that can still brake in time.
  const brake=2*Math.max(.1,n(c.acceleration,9));
  goalSpeed=Math.min(Math.max(0,n(c.maxSpeed,18)),Math.sqrt(2*brake*Math.max(0,dist-follow)));
  if(st.cooldown<=0&&dist<=Math.max(.2,n(c.contactDistance,3))){const signal=String(c.contactSignal||'').trim();if(signal)emit(signal,o.id);st.cooldown=1.5}
  if(n(c.altitude)>0)o.elevation3d=n(o.elevation3d)+((t[1]+n(c.altitude))-n(o.elevation3d))*Math.min(1,dt*1.5);
 }
 const delta=wrap(desired-n(o.rotation)),turn=Math.max(1,n(c.turnRate,110))*dt;
 o.rotation=n(o.rotation)+clamp(delta,-turn,turn);
 goalSpeed*=1-Math.min(.6,Math.abs(delta)/180);
 const accel=Math.max(.1,n(c.acceleration,9))*(goalSpeed<st.speed?2:1)*dt;
 st.speed+=clamp(goalSpeed-st.speed,-accel,accel);
 if(st.speed<=1e-3){st.speed=0;return}
 const r=(n(o.rotation)-n(c.headingOffset))*Math.PI/180;
 setEntityPivot3d(o,[self[0]-Math.sin(r)*st.speed*dt,n(o.elevation3d),self[2]+Math.cos(r)*st.speed*dt]);
 if(n(c.altitude)>0){o.rotationZ3d=clamp(-delta*.5,-25,25);o.rotationX3d=clamp(-st.speed*.4,-12,0)}
}

// Skipping a cinematic jumps one-shot paths to their end pose, like scrubbing a
// Timeline to its last frame; their arrival signals still fire.
export function completeSplines(entities,emit=()=>{}){
 for(const o of entities||[]){
  const c=o?.splineAnimate,s=o&&runtime.get(o);if(!c||c.enabled===false||!s?.path||!s.playing||c.loopMode!=='once')continue;
  s.distance=s.path.total;s.playing=false;s.done=true;place(o,c,s,0);const signal=String(c.completeSignal||'').trim();if(signal)emit(signal,o.id);
 }
}
function triggerTarget(c,ctx,vehicleOf){
 const player=ctx?.player;if(!player)return null;
 const vehicle=vehicleOf?.(player)||null;
 if(c.target==='vehicle')return vehicle;
 if(c.target==='player')return vehicle?null:player;
 return vehicle||player;
}
function updateTrigger(o,c,ctx,emit,{playDirector,vehicleOf}){
 const s=stateFor(o);if(s.fired&&c.once!==false)return;
 const target=triggerTarget(c,ctx,vehicleOf);if(!target){s.inside=false;return}
 const a=entityPivot3d(o),b=entityPivot3d(target),inside=Math.hypot(a[0]-b[0],a[2]-b[2])<=Math.max(.1,n(c.radius,6));
 if(inside&&!s.inside){
  s.fired=true;
  const director=(ctx.entities||[]).find(e=>e.id===Math.trunc(n(c.directorId)));
  if(director?.playableDirector)playDirector(director,{restart:true});
  const signal=String(c.signal||'').trim();if(signal)emit(signal,o.id);
 }
 s.inside=inside;
}

// Cinemachine Track: "début-fin:cameraID ; …". The camera of the current clip
// is live while the Director plays (it overrides camera priorities).
export function parseCameraTrack(text){
 return String(text??'').split(';').slice(0,64).map(part=>{
  // « ~1.5 » after the camera ID: blend into this shot over 1.5 s (0 = hard cut;
  // nothing = the camera's own « transition » setting, as before).
  const match=/^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*:\s*(\d+)\s*(?:~\s*(\d+(?:\.\d+)?)\s*)?$/.exec(part);
  if(!match||Number(match[2])<Number(match[1]))return null;
  const clip={start:Number(match[1]),end:Number(match[2]),id:Number(match[3])};
  if(match[4]!==undefined)clip.blend=Math.min(5,Number(match[4]));
  return clip;
 }).filter(Boolean);
}

// Fade from black at the start and to black at the end of a Director
// (0 = picture, 1 = black). A looping Director never fades.
export function directorFade(config,time){
 if(!config||config.wrapMode==='loop')return 0;
 const duration=Math.max(.01,n(config.duration,5)),t=clamp(time,0,duration);
 const fadeIn=clamp(config.fadeIn,0,duration),fadeOut=clamp(config.fadeOut,0,duration);
 let fade=0;
 if(fadeIn>0&&t<fadeIn)fade=1-t/fadeIn;
 if(fadeOut>0&&t>duration-fadeOut)fade=Math.max(fade,(t-(duration-fadeOut))/fadeOut);
 return clamp(fade,0,1);
}

/**
 * One pass per gameplay frame, after Playable Directors.
 * directors: [{entity,state}] for every Director with a playableDirector.
 */
export function updateCinematics(dt,ctx,{emit=()=>{},directors=[],playDirector,vehicleOf}={}){
 const entities=Array.isArray(ctx?.entities)?ctx.entities:[];
 const signals=Array.isArray(ctx?.signals)?ctx.signals:[];
 for(const o of entities){
  if(!o||o.enabled===false||o._sequenceDestroyed)continue;
  if(o.splineAnimate&&o.splineAnimate.enabled!==false)updateSpline(o,o.splineAnimate,dt,signals,emit,ctx);
  if(o.timelineTrigger&&o.timelineTrigger.enabled!==false)updateTrigger(o,o.timelineTrigger,ctx,emit,{playDirector,vehicleOf});
  if(o.vehiclePursuit&&o.vehiclePursuit.enabled!==false&&dt>0)updatePursuit(o,o.vehiclePursuit,dt,ctx,signals,emit,vehicleOf);
 }
 // Camera shots and cinematic presentation from the Directors currently playing.
 for(const o of entities)if(o?._timelineShot){o._timelineShot=false;delete o._timelineBlend}
 Object.assign(cinematic,{active:false,letterbox:false,lockInput:false,skippable:false,directorId:0,title:'',fade:0,shake:0,subtitle:'',speaker:''});
 for(const {entity,state} of directors){
  const c=entity.playableDirector;if(!c||c.enabled===false||!state?.playing)continue;
  cinematic.fade=Math.max(cinematic.fade,directorFade(c,state.time));
  for(const clip of parseCameraTrack(c.cameras)){
   if(state.time>=clip.start&&state.time<=clip.end){const camera=entities.find(e=>e.id===clip.id);if(camera?.sceneCamera3d){camera._timelineShot=true;if(clip.blend!==undefined)camera._timelineBlend=clip.blend;else delete camera._timelineBlend}}
  }
  cinematic.shake=Math.max(cinematic.shake,shakeAt(parseShakeTrack(c.shake),state.time));
  const line=subtitleAt(parseSubtitleTrack(c.subtitles),state.time);if(line){cinematic.subtitle=line.text;cinematic.speaker=line.speaker}
  if(c.letterbox||c.lockInput){
   cinematic.active=true;cinematic.directorId=entity.id;cinematic.title=String(entity.name||'');
   cinematic.letterbox||=c.letterbox===true;cinematic.lockInput||=c.lockInput===true;cinematic.skippable||=c.skippable===true;
  }
 }
}

import {recordEngineEvent} from './engine-diagnostics.js';
import {vehicleTuning} from './vehicle-controller.js';
import {resolveInputKeys,inputActionHint} from './input-actions.js';
import {stepArcadeVehicle,moveVehicleWithCollision} from './arcade-driving.js';
import {playSound} from './audio.js';
import {housingActive,housing} from './housing.js';
import {solidCollider2d,colliderRect2d} from './physics-2d.js';
import {sanitizeVehicle,collisionCircleRect} from '../typed/systems.js';
import {state} from './state.js';
import {getAsset} from '../assets/catalog.js';
export const driving={vehicleId:null,speed:0,steer:0,grip:1,enterHeld:false,collisionFlash:0,transition:null};
const vehicle=o=>o?.vehicleController?.enabled!==false&&(o?.vehicleController?.enabled===true||!!o&&['maxSpeed','acceleration','turnRate'].every(k=>Number.isFinite(o[k])));
const center=o=>({x:o.x+o.w/2,y:o.y+o.h/2});
export function vehicleDefaults(o){
 const config=vehicleTuning(o);
 // Preserve the native driving parameters when feeding the shared 2D/3D solver.
 // Previously reverseRatio, traction and steeringResponse were silently dropped.
 return {...sanitizeVehicle({maxSpeed:config.maxSpeed,acceleration:config.acceleration,brakeForce:config.brakeForce,turnRate:config.turnRate,drag:config.drag,collisionRadius:config.collisionRadius}),
  reverseRatio:config.reverseRatio,traction:config.traction,steeringResponse:config.steeringResponse};
}
export function resetDriving(){Object.assign(driving,{vehicleId:null,speed:0,steer:0,grip:1,enterHeld:false,collisionFlash:0,transition:null})}
export function currentVehicle(){return state.entities.find(o=>o.id===driving.vehicleId&&vehicle(o))||null}
const solid=solidCollider2d;
const overlapCircleRect=collisionCircleRect;
// Blueprint / cinematic commands: seat the player in a vehicle, or step out,
// with the same state as the E key (no transition delay, for cut scenes).
export function seatPlayerInVehicle(player,car,{speed=0}={}){
 if(!player||!car||!vehicle(car))return false;
 Object.assign(driving,{vehicleId:car.id,speed:Number.isFinite(speed)?speed:0,steer:0,transition:null});
 player._hiddenInVehicle=true;player._vehicleTransition=false;player.animation='drive';
 player.x=car.x+(car.w-player.w)/2;player.y=car.y+(car.h-player.h)/2;recordEngineEvent('vehicle-enter',String(car.id));return true;
}
export function exitPlayerFromVehicle(player){
 const car=currentVehicle();if(!player||!car)return false;
 const c=center(car),a=(car.rotation||0)*Math.PI/180;
 const candidates=[{x:c.x-Math.cos(a)*((car.w+player.w)*.6),y:c.y-Math.sin(a)*((car.w+player.w)*.6)},{x:c.x+Math.cos(a)*((car.w+player.w)*.6),y:c.y+Math.sin(a)*((car.w+player.w)*.6)},{x:c.x-Math.sin(a)*((car.h+player.h)*.6),y:c.y+Math.cos(a)*((car.h+player.h)*.6)}];
 const exit=candidates.find(p=>!state.entities.some(o=>o!==player&&o!==car&&solid(o)&&overlapCircleRect(p.x,p.y,player.w*.4,colliderRect2d(o))))||candidates[0];
 player.x=exit.x-player.w/2;player.y=exit.y-player.h/2;player._hiddenInVehicle=false;player._vehicleTransition=false;player.animation='idle';
 recordEngineEvent('vehicle-exit',String(car.id));Object.assign(driving,{vehicleId:null,speed:0,steer:0,transition:null});return true;
}
export function updateVehicles(dt,player,keys=state.keys){
 driving.collisionFlash=Math.max(0,driving.collisionFlash-dt);
 const controlled=currentVehicle();
 const inputOwner=controlled?.inputActions?controlled:player,context=controlled?'vehicle':'player';
 const k=resolveInputKeys(inputOwner,keys,{context}),edges=resolveInputKeys(inputOwner,state.keyPresses||new Set(),{context});
 const pressed=(k.has('e')||edges.has('e'))&&!housingActive()&&housing.transition===0;
 if(driving.transition){const action=driving.transition;action.remaining-=dt;if(action.remaining<=0){if(action.type==='enter'){playSound('vehicle');recordEngineEvent('vehicle-enter',String(action.carId));driving.vehicleId=action.carId;driving.speed=0;driving.steer=0;player._hiddenInVehicle=true;player.animation='drive';}else{playSound('door');player.x=action.x;player.y=action.y;recordEngineEvent('vehicle-exit',String(driving.vehicleId));player._hiddenInVehicle=false;driving.vehicleId=null;driving.speed=0;driving.steer=0;player.animation='exit_vehicle';player._actionAnimationUntil=performance.now()/1000+.45}driving.transition=null;player._vehicleTransition=false}else{player._vehicleTransition=true;player.animation=action.type==='enter'?'enter_vehicle':'exit_vehicle';driving.enterHeld=pressed;return}}

 if(pressed&&!driving.enterHeld&&player){
  if(currentVehicle()){
   const car=currentVehicle(),c=center(car),a=(car.rotation||0)*Math.PI/180;const candidate=[{x:c.x-Math.sin(a)*((car.w+player.w)*.55),y:c.y+Math.cos(a)*((car.h+player.h)*.55)},{x:c.x+Math.sin(a)*((car.w+player.w)*.55),y:c.y-Math.cos(a)*((car.h+player.h)*.55)}];
   const exit=candidate.find(p=>!state.entities.some(o=>o!==player&&o!==car&&solid(o)&&overlapCircleRect(p.x,p.y,player.w*.4,colliderRect2d(o))));
   if(exit){playSound('door');player._vehicleInputConsumed=true;driving.transition={type:'exit',x:exit.x-player.w/2,y:exit.y-player.h/2,remaining:.38};player.animation='exit_vehicle';player._vehicleTransition=true;driving.enterHeld=pressed;return}
  }else{
   const pc=center(player);const nearest=state.entities.filter(vehicle).map(o=>({o,d:Math.hypot(center(o).x-pc.x,center(o).y-pc.y)})).sort((a,b)=>a.d-b.d)[0];
   if(nearest&&nearest.d<Math.max(115,(nearest.o.w+player.w)*.7)){playSound('door');player._vehicleInputConsumed=true;driving.transition={type:'enter',carId:nearest.o.id,remaining:.42};player.animation='enter_vehicle';player._vehicleTransition=true;driving.enterHeld=pressed;return}
  }
 }
 driving.enterHeld=pressed;
 const car=currentVehicle();if(!car||!player)return;
 const conf=vehicleDefaults(car),throttle=Number(k.has('w')||k.has('z')||k.has('arrowup'))-Number(k.has('s')||k.has('arrowdown')),turn=Number(k.has('d')||k.has('arrowright'))-Number(k.has('q')||k.has('a')||k.has('arrowleft')),handbrake=k.has(' ');
 const result=stepArcadeVehicle(
  {speed:driving.speed,steer:driving.steer,rotation:car.rotation||0},
  {throttle,steer:turn,handbrake},dt,conf);
 driving.speed=result.speed;driving.steer=result.steer;car.rotation=result.rotation;
 driving.grip+=( (handbrake?.4:1)-driving.grip)*Math.min(1,(handbrake?7:4)*dt);
 const collision=moveVehicleWithCollision(car,result,(x,y)=>{
  const radius=conf.collisionRadius;
  return state.entities.some(o=>o!==car&&o!==player&&solid(o)&&overlapCircleRect(x+car.w/2,y+car.h/2,radius,colliderRect2d(o)));
 },{maxStep:Math.max(4,conf.collisionRadius*.35)});
 if(collision.collision){recordEngineEvent('collision',car.name);driving.speed=-driving.speed*.12;driving.collisionFlash=.24;playSound('impact',{cooldown:.22,gain:.38})}
 car.animation=handbrake&&Math.abs(driving.speed)>8?'brake':Math.abs(driving.speed)<3?'idle':driving.speed<0?'reverse':turn>0?'turn_right':turn<0?'turn_left':'drive';
 car.animationSpeed=Math.max(.6,Math.min(2.5,Math.abs(driving.speed)/140));
 player.x=car.x+(car.w-player.w)/2;player.y=car.y+(car.h-player.h)/2;player._hiddenInVehicle=true;player.animation='drive';
}
export function drawDrivingHud(ctx,w,h,player){
 if(!state.playing||!player)return;const car=currentVehicle(),inputOwner=car?.inputActions?car:player;
 ctx.save();ctx.font='12px system-ui';ctx.fillStyle='#ddf3fb';
 if(car){
  ctx.fillStyle='#101b28e9';ctx.fillRect(w-200,16,184,99);
  ctx.fillStyle='#61e3c3';ctx.font='bold 13px system-ui';ctx.fillText('VEHICLE CONTROLLER',w-190,36);
  ctx.font='12px system-ui';ctx.fillStyle='#dce9f4';ctx.fillText(car.name,w-190,55);
  ctx.font='bold 20px system-ui';ctx.fillText(Math.round(Math.abs(driving.speed)*.36)+' km/h',w-190,83);
  ctx.font='10px system-ui';ctx.fillText(inputActionHint(inputOwner,'forward')+'/'+inputActionHint(inputOwner,'backward')+' conduire · '+inputActionHint(inputOwner,'interact')+' sortir · '+inputActionHint(inputOwner,'handbrake')+' frein',w-190,103);
  if(driving.collisionFlash>0){ctx.strokeStyle='#ef7d5c';ctx.lineWidth=3;ctx.strokeRect(w-200,16,184,99)}
 }else{
  const pc=center(player),nearest=state.entities.filter(vehicle).map(o=>({o,d:Math.hypot(center(o).x-pc.x,center(o).y-pc.y)})).sort((a,b)=>a.d-b.d)[0];
  if(nearest&&nearest.d<Math.max(115,(nearest.o.w+player.w)*.7)){ctx.fillStyle='#172d37e8';ctx.fillRect(w/2-115,h-88,230,28);ctx.fillStyle='#acfce0';ctx.textAlign='center';ctx.fillText(inputActionHint(player,'interact')+' — Entrer dans '+nearest.o.name,w/2,h-69)}
 }
 ctx.restore();
}

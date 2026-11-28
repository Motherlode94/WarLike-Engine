import {resolveInputKeys} from './input-actions.js';
import {decideCreatureAction,horrorCreatureProfiles} from './horror-creatures.js';
import {damage,findPlayerActor} from './gameplay-components.js';
import {healthOf,actorDistance,hasLineOfSight,spatialActor3d,isAiObstacle} from './ai-perception.js';
import {activeBody3d,moveBody3d} from './collision-3d.js';
// Shared optional survival-horror state for both original WarLike workspaces.
export const horror={enabled:false,flashlight:true,battery:100,fear:0,threat:0,toggleHeld:false,noise:0,alerts:[],jumpscare:0};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function resetHorror(){Object.assign(horror,{enabled:false,flashlight:true,battery:100,fear:0,threat:0,toggleHeld:false,noise:0,alerts:[],jumpscare:0})}
// Authored components are the source of truth in Editor Play and the exported player.
export const defaultHorrorSettings=()=>({enabled:true,flashlightOn:true,battery:100});
export const horrorPlayerFor=(entities=[])=>findPlayerActor(entities)||entities.find(e=>e?.enabled!==false&&e.horrorSettings)||null;
export function horrorEnabledForScene(entities=[],{genre='sandbox'}={}){
 const player=horrorPlayerFor(entities);
 if(player?.horrorSettings?.enabled===false)return false;
 return genre==='horror'||entities.some(e=>e?.enabled!==false&&['horrorSettings','horrorAiConfig','horrorHideConfig','horrorFearConfig'].some(key=>e[key]&&e[key].enabled!==false));
}
export function beginHorrorSession(entities=[],options={}){
 resetHorror();horror.enabled=horrorEnabledForScene(entities,options);
 const player=horrorPlayerFor(entities);
 const config=player?.horrorSettings;
 horror.battery=clamp(Number.isFinite(config?.battery)?config.battery:100,0,100);
 horror.flashlight=(config?.flashlightOn??config?.flashlight)!==false&&horror.battery>0;
 return horror;
}
export function updateHorror(dt,player,entities,keys=new Set(),options={}){
 if(!horror.enabled||!activeBody3d(player))return horror;
 keys=resolveInputKeys(player,keys);
 dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const toggle=keys.has('l'),pressed=options.pressedKeys&&resolveInputKeys(player,options.pressedKeys).has('l');
 if((pressed||toggle&&!horror.toggleHeld)&&horror.battery>0)horror.flashlight=!horror.flashlight;
 horror.toggleHeld=toggle;
 if(horror.flashlight){horror.battery=clamp(horror.battery-dt*1.8,0,100);if(horror.battery<=0)horror.flashlight=false}
 else horror.battery=clamp(horror.battery+dt*.35,0,100);
 const cx=Number(player.x||0)+Number(player.w||0)/2,cy=Number(player.y||0)+Number(player.h||0)/2;
 let threat=0;
 for(const o of entities||[]){
  if(!activeBody3d(o)||o===player||!['chase','guard','patrol'].includes(o.behavior))continue;
  const dist=actorDistance({...o,x:Number(o.x||0)+Number(o.w||0)/2,y:Number(o.y||0)+Number(o.h||0)/2},{...player,x:cx,y:cy},options);
  threat=Math.max(threat,clamp(1-dist/330,0,1));
 }
 for(const zone of entities||[]){if(activeBody3d(zone)&&zone.horrorFearConfig?.enabled!==false&&zone.horrorFearConfig){const dist=actorDistance(zone,{...player,x:cx,y:cy},options);if(dist<Number(zone.horrorFearConfig.radius||170))threat=Math.max(threat,clamp(Number(zone.horrorFearConfig.strength||12)/30,0,1))}}
 horror.threat=threat;
 horror.fear=clamp(horror.fear+dt*(threat*16-(horror.flashlight?3:0)-(!threat?5:0)),0,100);
 return horror;
}
// Lightweight hearing/vision and search memory, shared between 2D and 3D.
export function updateHorrorPerception(dt,player,entities,keys=new Set(),options={}){
 if(!horror.enabled||!activeBody3d(player))return;
 keys=resolveInputKeys(player,keys);
 dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
 const running=keys.has('shift'),crouched=keys.has('control')||keys.has('c');
 const hidden=(entities||[]).some(o=>activeBody3d(o)&&o.horrorHideConfig?.enabled!==false&&o.horrorHideConfig&&actorDistance(o,player,options)<=Number(o.horrorHideConfig.radius||90)&&crouched);
 horror.noise=hidden?.01:crouched?.08:running?1:.38;
 const px=Number(player.x||0),py=Number(player.y||0);
 for(const enemy of entities||[]){
  if(!enemy||enemy===player)continue;
  const cfg=enemy.horrorAiConfig;
  if(!activeBody3d(enemy)||cfg?.enabled===false){if(enemy.horrorAI){enemy.horrorAI.pendingAttack=false;enemy.horrorAI.attackTimer=0;}continue;}
  if(!cfg&&!['chase','guard','patrol','search'].includes(enemy.behavior))continue;
  const distance=actorDistance(enemy,player,options);
  const vision=(crouched?.55:1)*clamp(Number(cfg?.visionRange??230),10,1000);
  const hearing=70+clamp(Number(cfg?.hearingRange??220),0,1000)*horror.noise;
  // Use the same geometry and active-body filtering as the other AI systems.
  const blockedSight=!hasLineOfSight(enemy,player,entities||[],options);
  const spotted=!hidden&&!blockedSight&&distance<vision,heard=!hidden&&distance<hearing&&horror.noise>.25;
  const ai=enemy.horrorAI??={awareness:0,searchTimer:0,lastKnown:null};
  if(spotted||heard){ai.awareness=clamp(ai.awareness+dt*(spotted?1.1:.55),0,1);ai.lastKnown={x:px,y:py};if(options.mode==='3d'||options.mode!=='2d'&&spatialActor3d(player))ai.lastKnown.elevation3d=Number(player.elevation3d)||0;ai.searchTimer=clamp(Number(cfg?.memorySeconds??5),.1,60)}
  else{ai.awareness=clamp(ai.awareness-dt*.18,0,1);ai.searchTimer=Math.max(0,ai.searchTimer-dt)}
  if(enemy.horrorCreature){
   const combat={...horrorCreatureProfiles[enemy.horrorCreature.kind||'walker'],...enemy.horrorCombat},dead=healthOf(enemy)<=0;
   const attackRange=Math.max(0,Number(combat.attackRange)||0);
   const remaining=Math.max(0,Number(ai.attackTimer)||0),cooldown=Math.max(0,Number(ai.cooldownRemaining)||0);
   ai.attackTimer=Math.max(0,remaining-dt);
   ai.cooldownRemaining=Math.max(0,cooldown-dt);
   if(remaining>0&&ai.attackTimer===0&&ai.pendingAttack===true){
    if(!dead&&!hidden&&!blockedSight&&attackRange>0&&distance<=attackRange&&healthOf(player)>0){
     damage(player,Math.max(0,Number(combat.damage)||0));
     ai.lastAttackResult='hit';
    }else ai.lastAttackResult='miss';
    ai.pendingAttack=false;
   }
   const action=decideCreatureAction(enemy.horrorCreature,{visible:spotted,heard,distance},
    {...ai,dead},combat);
   ai.state=action.state;
   // Animation names are a contract; actual skeleton clips are supplied by Library.
   ai.animationIntent=action.animation;
   if(action.intent==='attack'){
    ai.attackTimer=Math.max(.01,Number.isFinite(Number(combat.windup))?Number(combat.windup):.5);
    ai.cooldownRemaining=ai.attackTimer+Math.max(.1,Number.isFinite(Number(combat.cooldown))?Number(combat.cooldown):2);
    ai.pendingAttack=true;
    continue;
   }
   if(action.state==='dead'||action.state==='attack')continue;
  }else{
  if(healthOf(enemy)<=0)continue;
  ai.state=ai.awareness>.65?'chase':ai.searchTimer>0?'search':'patrol';
  }
  if(ai.state==='chase'||ai.state==='search'){
   const target=ai.state==='chase'?{x:px,y:py}:ai.lastKnown;
   if(target&&distance>25){const dx2=target.x-Number(enemy.x||0),dy2=target.y-Number(enemy.y||0),len=Math.hypot(dx2,dy2)||1,speed=ai.state==='chase'?Number(cfg?.chaseSpeed??75):Number(cfg?.searchSpeed??33);
    const nx=Number(enemy.x||0)+dx2/len*speed*dt,ny=Number(enemy.y||0)+dy2/len*speed*dt;
    if(options.mode==='3d'||options.mode!=='2d'&&(spatialActor3d(enemy)||spatialActor3d(player))){
     moveBody3d(enemy,nx-Number(enemy.x||0),ny-Number(enemy.y||0),0,entities||[],{ignore:player,recover:false});
    }else{
     const collided=(entities||[]).some(o=>isAiObstacle(o,enemy,player)&&nx<Number(o.x||0)+Number(o.w||0)&&nx+Number(enemy.w||0)>Number(o.x||0)&&ny<Number(o.y||0)+Number(o.h||0)&&ny+Number(enemy.h||0)>Number(o.y||0));
     if(!collided){enemy.x=nx;enemy.y=ny}
    }
   }
  }
 }
}
export function playHorrorSting(){
 try{
  const AudioContextClass=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!AudioContextClass)return false;
  const audio=new AudioContextClass(),osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  osc.type='sawtooth';osc.frequency.setValueAtTime(130,now);osc.frequency.exponentialRampToValueAtTime(45,now+.4);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.1,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.45);
  osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+.46);
  osc.onended=()=>audio.close();
  return true;
 }catch{return false}
}
export function triggerHorrorJumpscare(message='DANGER !'){
 horror.jumpscare=1.1;playHorrorSting();horror.alerts.push(String(message).slice(0,100));if(horror.alerts.length>5)horror.alerts.shift();
}
export function drawHorrorHud(ctx,w,h,player,camera){
 if(!horror.enabled||!activeBody3d(player))return;
 ctx.save();ctx.fillStyle='#100d18dc';ctx.fillRect(14,15,182,68);
 ctx.font='bold 12px system-ui';ctx.fillStyle='#e7dfce';ctx.fillText('SURVIVAL HORROR · L : lampe',22,32);
 for(const [label,value,y,color] of [['BATTERIE',horror.battery,42,'#d1b65c'],['PEUR',horror.fear,63,'#ae6074']]){
  ctx.fillStyle='#b4afac';ctx.font='10px system-ui';ctx.fillText(label,22,y+5);
  ctx.fillStyle='#34303b';ctx.fillRect(82,y-3,100,9);
  ctx.fillStyle=color;ctx.fillRect(82,y-3,value,9);
 }
 if(horror.flashlight&&horror.battery>0&&camera){
  const x=(Number(player.x||0)+Number(player.w||0)/2)*camera.zoom+camera.x;
  const y=(Number(player.y||0)+Number(player.h||0)/2)*camera.zoom+camera.y;
  const light=ctx.createRadialGradient(x,y,8,x,y,180*camera.zoom);
  light.addColorStop(0,'rgba(255,244,194,.19)');light.addColorStop(1,'rgba(255,244,194,0)');
  ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
 }
 if(horror.jumpscare>0){ctx.fillStyle='rgba(139,14,35,'+Math.min(.32,horror.jumpscare*.24)+')';ctx.fillRect(0,0,w,h)}
 ctx.restore();
}

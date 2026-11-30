import {combatAttack,combatReload,usesCombatRuntime} from './combat-runtime.js';
import {heroCenter} from './hero-movement.js';
import {noteAnimatorAction} from './animator-graph.js';
import {navBlockers,navLinks,routeThroughLinks} from './unity-misc-components.js';
import {resolveInputKeys} from './input-actions.js';
import {targetInFacingArc3d} from './look-direction.js';
import {moveBody3d,solidBody3d,supportBody3d,activeBody3d} from './collision-3d.js';
import {damageSimulationNode} from './simulation-nodes.js';
import {skillRank,progressionDamageScale,awardExperience} from './rpg-progression.js';
import {stepHeroFlight} from './hero-movement.js';
import {playerFacing3d} from './player-look-rotation.js';
import {findEnginePath as findPath} from './native-3d.js';
import {healthOf,actorDistance,isHostileTo,isAiObstacle,hasLineOfSight,perceiveTarget,selectHostileTarget,spatialActor3d} from './ai-perception.js';
import {collisionBackend3d} from './collision-backend-3d.js';
// Configurable gameplay components. Positions use WarLike's existing 2D ground coordinates.
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const defaultStats=()=>({maxHealth:100,health:100,maxStamina:100,stamina:100,staminaRegen:14});
export const defaultInventory=()=>({capacity:16,items:[],equipment:{weapon:null,armor:null}});
export const defaultAi=()=>({enabled:true,state:'idle',detection:450,attackRange:65,attackDamage:8,attackCooldown:1.2,speed:75,homeX:null,homeY:null,patrolRadius:130,pathfinding:true,requireLineOfSight:false,fieldOfView:360,memoryDuration:4,searchDuration:2,pathCellSize:48,repathInterval:.75});
export const defaultController=()=>({walkSpeed:4.2,sprintSpeed:7,jumpForce:5.6,gravity:15,dodgeDistance:1.8,dodgeCooldown:.8,staminaCost:20,stepHeight:.28,coyoteTime:.1,jumpBuffer:.12,slopeLimit:45,slideAngle:50,facingMode:'camera',turnSpeed:0,snapToGround:.2,stepMinWidth:.12,skinWidth:.01,mass:70,pushBodies:true});
// Only an authored player role or controller grants player input. A model is appearance.
// Keep a dead or vehicle-hidden player selected so death/driving cannot transfer control to an NPC.
export function findPlayerActor(entities,{mode='3d',isCharacter=()=>false}={}){
 const available=entities.filter(o=>o&&o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed);
 return available.find(o=>o.playable3d===true)||available.find(o=>o.type==='player')||
  available.find(o=>!o.ai?.enabled&&(mode==='2d'?o.controller2d&&o.controller2d.enabled!==false:o.controller3d&&o.controller3d.enabled!==false))||null;
}
export function ensureStats(o){o.stats??={...defaultStats(),maxHealth:Math.max(100,healthOf(o)),health:Math.max(0,healthOf(o))};return o.stats}
export function ensureAi(o){o.ai={...defaultAi(),...o.ai};return o.ai}
export function setHealth(o,value){const s=ensureStats(o);s.health=clamp(n(value),0,Math.max(1,n(s.maxHealth,100)));o.hp=s.health;return s.health}
// Inventories exist in three stored shapes: the current {items:[{id,count}]},
// and two older maps kept as authored ({items:{potion:2}} and {ammo:35}). Every
// operation writes back in the shape it found (WL-COMPAT-001) instead of throwing.
const inventoryReserved=new Set(['capacity','items','equipment','__proto__','prototype','constructor']);
const inventoryStore=inv=>{
 if(Array.isArray(inv.items))return {list:inv.items};
 if(inv.items&&typeof inv.items==='object')return {map:inv.items};
 if(Object.keys(inv).some(key=>!inventoryReserved.has(key)&&typeof inv[key]==='number'))return {map:inv,reserved:true};
 inv.items=[];return {list:inv.items};
};
const inventoryEntry=(list,id)=>list.find(item=>item&&item.id===id);
const mapKey=(store,id)=>typeof id==='string'&&!['__proto__','prototype','constructor'].includes(id)&&!(store.reserved&&inventoryReserved.has(id));
export function inventoryCount(o,id){const inv=o?.inventory;if(!inv||typeof inv!=='object'||!id)return 0;if(Array.isArray(inv.items))return Math.max(0,n(inventoryEntry(inv.items,id)?.count));return Math.max(0,n(Object.hasOwn(inv,id)&&!inventoryReserved.has(id)?inv[id]:inv.items&&typeof inv.items==='object'&&Object.hasOwn(inv.items,id)?inv.items[id]:0))}
export function inventoryAdd(o,id,count=1){if(!o.inventory||typeof o.inventory!=='object')o.inventory=defaultInventory();const inv=o.inventory;count=Math.floor(n(count));if(!id||count<=0)return false;const store=inventoryStore(inv);
 if(store.map){if(!mapKey(store,id))return false;store.map[id]=Math.max(0,n(Object.hasOwn(store.map,id)?store.map[id]:0))+count;return true}
 const existing=inventoryEntry(store.list,id);if(!existing&&store.list.filter(Boolean).length>=Math.max(1,n(inv.capacity,16)))return false;if(existing)existing.count=Math.max(0,n(existing.count))+count;else store.list.push({id,count});return true}
export function inventoryRemove(o,id,count=1){const inv=o?.inventory;count=Math.floor(n(count));if(!inv||typeof inv!=='object'||!id||count<=0)return false;
 if(!Array.isArray(inv.items)){const store=inventoryStore(inv);if(!store.map||!mapKey(store,id)||!Object.hasOwn(store.map,id)||n(store.map[id])<count)return false;store.map[id]=n(store.map[id])-count;return true}
 const item=inventoryEntry(inv.items,id);if(!item||n(item.count)<count)return false;item.count=n(item.count)-count;if(item.count===0){inv.items=inv.items.filter(i=>i!==item);for(const slot of Object.keys(inv.equipment||{}))if(inv.equipment[slot]===id)inv.equipment[slot]=null}return true}
export function equipItem(o,id,slot='weapon'){if(!id||inventoryCount(o,id)<=0||!['weapon','armor'].includes(slot))return false;if(!o.inventory.equipment||typeof o.inventory.equipment!=='object')o.inventory.equipment={weapon:null,armor:null};o.inventory.equipment[slot]=id;return true}
export function damage(o,amount,{kind='physical'}={}){let hit=Math.max(0,n(amount));const defense=o.combatDefense;if(defense?.enabled!==false&&defense)hit*=1-clamp(n(defense[kind==='magic'?'magicResistance':'physicalResistance']),0,100)/100;const hero=o.heroState;if(hero?.invulnerable>0)return healthOf(o);if(hero?.shield>0){const absorbed=Math.min(hit,Math.max(0,n(hero.shield)));hero.shield-=absorbed;hit-=absorbed;o._heroShieldImpact=absorbed>0}hit*=1-skillRank(o,'guard')*.04;return setHealth(o,healthOf(o)-hit)}
export function updateStats(entities,dt){for(const o of entities){if(!o.stats)continue;const s=o.stats;s.stamina=clamp(n(s.stamina)+Math.max(0,n(s.staminaRegen,14))*dt,0,Math.max(1,n(s.maxStamina,100)));}}
export function updateAi(entities,player,dt,{mode}={}){
 const frame=Math.max(0,Math.min(.5,n(dt)));
 for(const e of entities){
  const ai=e.ai;
  if(!ai?.enabled||e===player)continue;
  ai.visible=false;ai.detected=false;
  ai.cooldown=Math.max(0,n(ai.cooldown)-frame);
  if(healthOf(e)<=0){ai.state='dead';ai.targetId=null;ai.awareness=0;e.animation='dead';continue}
  if(!activeBody3d(e)){ai.targetId=null;ai._candidateId=null;ai.memoryRemaining=0;ai.searchRemaining=0;ai.awareness=0;continue}
  ai.homeX??=e.x;ai.homeY??=e.y;
  ai.clock=n(ai.clock)+frame;
  // Gravity only for bodies that can touch the ground (characters have an
  // implicit capsule; a mesh without collider would fall forever).
  const rapier=mode!=='2d'&&collisionBackend3d()?.owns(e)===true&&(e.type==='character'||e.type==='player'||!!e.collider3d&&e.collider3d.enabled!==false&&e.collision3d!==false);
  const spatial=mode==='3d'||mode!=='2d'&&spatialActor3d(e);
  if(rapier)e._aiVerticalVelocity3d=n(e._aiVerticalVelocity3d)-Math.max(0,n(ai.gravity,15))*frame;
  // A Blueprint target is authoritative; a missing/dead target must never
  // silently redirect attacks to the player. Null restores automatic targeting.
  const behavior=ai.behavior||'autonomous',passive=['idle','patrol','follow'].includes(behavior)||ai.relation==='neutral';
  const explicit=e.aiTargetId!=null&&n(e.aiTargetId)>0;
  const valid=target=>target!==e&&activeBody3d(target)&&healthOf(target)>0&&isHostileTo(e,target,player);
  const previousTarget=entities.find(target=>target.id===ai._candidateId);
  const candidate=passive?null:explicit?entities.find(target=>target.id===n(e.aiTargetId)):
   selectHostileTarget(e,entities,player,{mode,preferredId:ai.targetId})||
   (valid(previousTarget)&&(n(ai.memoryRemaining)>0||n(ai.searchRemaining)>0)?previousTarget:null);
  const target=valid(candidate)?candidate:null;
  if(ai._candidateId!==(target?.id??null)){ai.path=null;ai.repathTimer=0;ai.memoryRemaining=0;ai.searchRemaining=0}
  ai._candidateId=target?.id??null;
  const perception=perceiveTarget(e,target,entities,{mode});
  ai.visible=!!target&&perception.visible;
  ai.detected=!!target&&perception.detected;
  const attackRange=e.combat?(e.combat.enabled===false?0:Math.max(0,n(e.combat.mode==='magic'&&e.combat.spell==='nova'?e.combat.blastRadius:e.combat.range,110))):Math.max(0,n(ai.attackRange,65));
  const previous=ai.state;
  let tx=null,ty=null;
  if(ai.detected){
   ai.lastKnownX=target.x;ai.lastKnownY=target.y;
   ai.memoryRemaining=Math.max(0,n(ai.memoryDuration,4));
   ai.searchRemaining=Math.max(0,n(ai.searchDuration,2));
   ai.awareness=1;
   ai.state=attackRange>0&&perception.distance<=attackRange?'attack':'chase';
   tx=target.x;ty=target.y;
  }else if(target&&(n(ai.memoryRemaining)>0||n(ai.searchRemaining)>0)){
   ai.memoryRemaining=Math.max(0,n(ai.memoryRemaining)-frame);
   ai.awareness=clamp(n(ai.memoryRemaining)/Math.max(.001,n(ai.memoryDuration,4)),0,1);
   tx=ai.lastKnownX;ty=ai.lastKnownY;
   const reached=Math.hypot(n(tx)-e.x,n(ty)-e.y)<=Math.max(8,n(ai.speed,75)*frame);
   if(!reached&&ai.memoryRemaining>0)ai.state='investigate';
   else{
    ai.state='search';tx=null;ty=null;
    ai.searchRemaining=Math.max(0,n(ai.searchRemaining)-frame);
    if(ai.searchRemaining===0){ai.memoryRemaining=0;ai.awareness=0;ai.state='return'}
   }
  }else{
   ai.awareness=0;
   const away=Math.hypot(ai.homeX-e.x,ai.homeY-e.y)>8;
   ai.state=away&&['chase','attack','investigate','search','return'].includes(previous)?'return':'patrol';
  }
  ai.targetId=ai.detected||n(ai.memoryRemaining)>0||n(ai.searchRemaining)>0?target?.id??null:null;
  if(ai.state==='return'){tx=ai.homeX;ty=ai.homeY}
  let followRemaining=Infinity;
  if(behavior==='idle'){ai.state='idle';ai.targetId=null;tx=null;ty=null;}
  if(behavior==='follow'){
   const followed=entities.find(o=>o.id===ai.followTargetId&&o!==e&&activeBody3d(o)&&healthOf(o)>0);
   followRemaining=followed?Math.max(0,Math.hypot(followed.x-e.x,followed.y-e.y)-Math.max(0,n(ai.stoppingDistance,48))):0;
   const moving=followed&&followRemaining>0;
   ai.state=moving?'follow':'idle';ai.targetId=null;tx=moving?followed.x:null;ty=moving?followed.y:null;
  }
  if(behavior==='guard'&&ai.state==='patrol'){ai.state='idle';tx=null;ty=null;}
  if(ai.state==='patrol'){
   const radius=Math.max(0,n(ai.patrolRadius,130)),phase=ai.clock*.65+n(e.id);
   tx=ai.homeX+Math.sin(phase)*radius;ty=ai.homeY+Math.cos(phase)*radius;
  }
  const step=Math.min(Math.min(2000,Math.max(0,n(ai.speed,75)))*frame,followRemaining);
  if(tx!=null&&ty!=null&&ai.state!=='attack'){
   const obstacles=entities.filter(other=>isAiObstacle(other,e,target));
   if(ai.pathfinding!==false&&ai.state!=='patrol'){
    ai.repathTimer=n(ai.repathTimer)-frame;
    if(ai.repathTimer<=0||!Array.isArray(ai.path)||previous!==ai.state){
     // Navigation takes body origins; perception uses ground footprints.
     // Unity Nav Mesh Obstacle (carve) / Surface bounds join the static obstacles;
     // Nav Mesh Link is used when no ground route exists.
     const navRects=[...obstacles.map(o=>({...o,h:o.depth3d??o.h})),...navBlockers(entities)],navOptions={cellSize:Math.max(24,n(ai.pathCellSize,48)),padding:Math.max(n(e.w),n(e.depth3d,e.h))*.35,maxNodes:1200};
     ai.path=findPath({x:e.x,y:e.y},{x:tx,y:ty},navRects,navOptions);
     if(!ai.path?.length&&Math.hypot(tx-e.x,ty-e.y)>8){const links=navLinks(entities);if(links.length)ai.path=routeThroughLinks({x:e.x,y:e.y},{x:tx,y:ty},links,(a,b)=>findPath(a,b,navRects,navOptions))||ai.path}
     ai.repathTimer=Math.max(.2,n(ai.repathInterval,.75));
    }
    while(ai.path?.length&&Math.hypot(ai.path[0].x-e.x,ai.path[0].y-e.y)<Math.max(8,step*1.5))ai.path.shift();
    if(ai.path?.length){tx=ai.path[0].x;ty=ai.path[0].y}
   }
   const dx=tx-e.x,dy=ty-e.y,length=Math.hypot(dx,dy);
   if(length>2){
    const ux=dx/length,uy=dy/length,distanceStep=Math.min(step,length);
    // Substeps prevent fast AI tunnelling through thin walls.
    if(spatial||rapier){
     const before={x:e.x,y:e.y};
     moveBody3d(e,ux*distanceStep,uy*distanceStep,0,entities);
     if(Math.hypot(e.x-before.x,e.y-before.y)>1e-5)e.rotation=Math.atan2(uy,ux)*180/Math.PI;
    }else{
    const count=Math.max(1,Math.ceil(distanceStep/Math.max(4,Math.min(n(e.w,32),n(e.depth3d,e.h||32))*.3)));
    for(let i=0;i<count;i++)for(const [cx,cy] of [[ux,uy],[ux,0],[0,uy],[-uy,ux],[uy,-ux]]){
     if(!cx&&!cy)continue;
     const x=e.x+cx*distanceStep/count,y=e.y+cy*distanceStep/count;
     if(!obstacles.some(o=>x<o.x+o.w&&x+n(e.w,32)>o.x&&y<o.y+n(o.depth3d,o.h)&&y+n(e.depth3d,e.h||32)>o.y)){
      e.x=x;e.y=y;e.rotation=Math.atan2(cy,cx)*180/Math.PI;break;
     }
    }
    }
   }
   e.animation=ai.state==='chase'?'run':'walk';
  }else e.animation=ai.state==='attack'?'attack':'idle';
  if(rapier){
   const contact=moveBody3d(e,0,0,e._aiVerticalVelocity3d*frame*64,entities);
   if(contact.grounded||contact.ceiling)e._aiVerticalVelocity3d=0;
  }
  if(ai.state==='attack'&&target&&ai.cooldown===0&&activeBody3d(target)&&hasLineOfSight(e,target,entities,{mode})){
   if(e.combat){const result=combatAttack(e,{entities,mode:mode||'3d',targetId:target.id,aim:heroCenter(target,mode||'3d')});if(!result.ok&&result.reason==='empty')combatReload(e,{entities,mode:mode||'3d'});}else if(!usesCombatRuntime(e)){damage(target,n(ai.attackDamage,8));noteAnimatorAction(e,'attack',.4);ai.cooldown=Math.max(.1,n(ai.attackCooldown,1.2));}
  }
 }
}
export function attack3d(attacker,entities,{range=120,damageAmount=20,arc=1.2}={}){
 if(!activeBody3d(attacker)||healthOf(attacker)<=0)return null;
 const target=entities.filter(e=>e!==attacker&&(e.simulationNode?.enabled&&e.simulationNode.kind==='destructible'&&e.simulationNode.health>0||e.ai?.enabled&&isHostileTo(e,attacker,attacker)&&healthOf(e)>0)&&
  activeBody3d(e)&&hasLineOfSight(attacker,e,entities)&&targetInFacingArc3d(attacker,e,arc))
  .sort((a,b)=>actorDistance(a,attacker)-actorDistance(b,attacker))[0];
 if(!target||actorDistance(target,attacker)>Math.max(0,n(range,120)))return null;
 const before=healthOf(target),amount=Math.max(0,n(damageAmount,20))*progressionDamageScale(attacker);if(target.simulationNode?.kind==='destructible')damageSimulationNode(target,amount,attacker,{mode:'3d'});else{damage(target,amount);if(before>0&&healthOf(target)<=0)awardExperience(attacker,40)}target.animation='hurt';noteAnimatorAction(attacker,'attack',.45);return target;
}
// 3D movement is camera-relative: forward must point where the camera looks,
// not toward the orbit camera position. x/y here are WarLike's ground X/Z.
export function cameraRelativeWalk3d(right,forward,yaw){
 const length=Math.hypot(right,forward);
 if(!length)return {x:0,z:0,length:0};
 const x=(right*Math.cos(yaw)-forward*Math.sin(yaw))/length;
 const z=(-right*Math.sin(yaw)-forward*Math.cos(yaw))/length;
 return {x,z,length};
}
export function updateController3d(p,keys,dt,yaw,entities,{pressedKeys=new Set(),moveCharacter=null}={}){
 keys=resolveInputKeys(p,keys);pressedKeys=resolveInputKeys(p,pressedKeys);
 const cfg=p.controller3d||defaultController(),stats=ensureStats(p),frame=clamp(n(dt),0,.1);if(!frame)return;
 if(p.superhero?.enabled!==false&&p.heroState?.flight){delete p._support3d;stepHeroFlight(p,keys,frame,entities,'3d',yaw);return}
 // A moving support carries its passenger, while walls and ceilings still block it.
 const prior=p._support3d,support=prior&&entities.find(o=>o.id===prior.id&&solidBody3d(o));
 if(support&&p.grounded3d&&n(p._verticalVelocity)<=0){const dx=n(support.x)-prior.x,dy=n(support.y)-prior.y,dz=(n(support.elevation3d)-prior.z)*64;if(Math.hypot(dx,dy,dz)>1e-7&&Math.hypot(dx,dy,dz)<256){if(moveCharacter)moveCharacter(p,dx,dy,dz,{ignore:support});else moveBody3d(p,dx,dy,dz,entities,{ignore:support,recover:false})}}
 if(!moveCharacter)moveBody3d(p,0,0,0,entities);
 const ax=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('q')||keys.has('arrowleft'));
 const az=Number(keys.has('w')||keys.has('z')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'));
 const len=Math.hypot(ax,az),sprint=keys.has('shift')&&stats.stamina>0,jump=keys.has(' ')||keys.has('space');
 p._verticalVelocity=n(p._verticalVelocity);p._dodgeTimer=Math.max(0,n(p._dodgeTimer)-frame);
 const dodgeDown=keys.has('control');
 if(dodgeDown&&!p._dodgeHeld&&p._dodgeTimer<=0&&len&&stats.stamina>=n(cfg.staminaCost,20)){p._dodgeTimer=Math.max(.1,n(cfg.dodgeCooldown,.8));p._dodgeBoost=Math.max(0,n(cfg.dodgeDistance,1.8))*64/.18;stats.stamina=Math.max(0,stats.stamina-n(cfg.staminaCost,20))}
 p._dodgeHeld=dodgeDown;
 const dodge=p._dodgeBoost&&p._dodgeTimer>Math.max(0,n(cfg.dodgeCooldown,.8))-.18?p._dodgeBoost:0,movement=cameraRelativeWalk3d(ax,az,yaw),speed=Math.max(0,n(sprint?cfg.sprintSpeed:cfg.walkSpeed,4.2))*64*(p.survival?.enabled!==false&&p.survival&&p.survivalState?.rest<15?.6:1)+dodge;
 if(Number.isFinite(yaw))p.rotation=playerFacing3d({yaw,current:n(p.rotation),right:movement.x,forward:movement.z,mode:cfg.facingMode||'camera',turnSpeed:n(cfg.turnSpeed),dt:frame});if(len&&sprint)stats.stamina=clamp(stats.stamina-18*frame,0,n(stats.maxStamina,100));
 const grounded=(moveCharacter?p.grounded3d===true||!!supportBody3d(p,entities):!!supportBody3d(p,entities))&&p._verticalVelocity<=0;
 p._coyote3d=grounded?clamp(n(cfg.coyoteTime,.1),0,.3):Math.max(0,n(p._coyote3d)-frame);
 p._jumpBuffer3d=Math.max(0,n(p._jumpBuffer3d)-frame);
 if(jump&&!p._jumpHeld||pressedKeys.has(' ')||pressedKeys.has('space'))p._jumpBuffer3d=Math.max(.001,clamp(n(cfg.jumpBuffer,.12),0,.3));p._jumpHeld=jump;
 if(p._jumpBuffer3d>0&&(grounded||p._coyote3d>0)){p._verticalVelocity=Math.max(0,n(cfg.jumpForce,5.6));p._jumpBuffer3d=0;p._coyote3d=0;p.grounded3d=false;delete p._support3d}
 const steps=Math.max(1,Math.ceil(frame/(1/90))),t=frame/steps,stepHeight=clamp(n(cfg.stepHeight,.28),0,.6),gravity=Math.max(0,n(cfg.gravity,15));
 for(let i=0;i<steps;i++){
  if(moveCharacter){p._verticalVelocity-=gravity*t;const hit=moveCharacter(p,movement.x*speed*t,movement.z*speed*t,p._verticalVelocity*t*64);if(hit){if(hit.grounded&&p._verticalVelocity<0||hit.ceiling)p._verticalVelocity=0;continue}}
  const supported=!!supportBody3d(p,entities)&&p._verticalVelocity<=0;
  for(const [axis,delta] of [['x',movement.x*speed*t],['y',movement.z*speed*t]]){
   if(!delta)continue;const before={x:p.x,y:p.y,z:p.elevation3d},result=moveBody3d(p,axis==='x'?delta:0,axis==='y'?delta:0,0,entities,{recover:false});
   if(supported&&stepHeight>0&&result[axis==='x'?'blockedX':'blockedY']){
    // Try the whole step from the original position; check headroom on ascent.
    p.x=before.x;p.y=before.y;p.elevation3d=before.z;const rise=moveBody3d(p,0,0,stepHeight*64,entities,{recover:false}),attempt=rise.blockedZ?null:moveBody3d(p,axis==='x'?delta:0,axis==='y'?delta:0,0,entities,{recover:false});
    if(attempt&&!attempt.blockedX&&!attempt.blockedY)moveBody3d(p,0,0,-stepHeight*64,entities,{recover:false});
    else{p.x=before.x;p.y=before.y;p.elevation3d=before.z;moveBody3d(p,axis==='x'?delta:0,axis==='y'?delta:0,0,entities,{recover:false})}
   }
  }
  p._verticalVelocity-=gravity*t;const contact=moveBody3d(p,0,0,p._verticalVelocity*t*64,entities,{recover:false});if(contact.blockedZ)p._verticalVelocity=0;
 }
 const standing=supportBody3d(p,entities);
 // The Rapier capsule may temporarily report airborne after being carried by a
 // moving support. Reconcile its contact flag with the actual nearby surface.
 // Do not invent ground when no collider is underneath the character.
 p.grounded3d=(moveCharacter?(p.grounded3d===true||!!standing):!!standing)&&p._verticalVelocity<=0;
 p._support3d=p.grounded3d&&standing?{id:standing.id,x:n(standing.x),y:n(standing.y),z:n(standing.elevation3d)}:null;
 p.animation=p.grounded3d?(len?(sprint?'run':'walk'):'idle'):(p._verticalVelocity>0?'jump':'fall');
}

// Recover through the native health contract, respecting max health.
export function healPlayer(actor,amount){
 if(!actor||!Number.isFinite(amount)||amount<=0)return false;
 const before=healthOf(actor),maximum=Math.max(1,n(actor.stats?.maxHealth,Math.max(100,before)));
 if(before<=0||before>=maximum)return false;
 return setHealth(actor,before+amount)>before;
}

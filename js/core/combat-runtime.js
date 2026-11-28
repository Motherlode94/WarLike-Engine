// One combat execution contract. Component, Blueprint and script authoring
// supply profiles to these same functions; none requires another authoring method.
import {damage,ensureStats} from './gameplay-components.js';
import {healthOf,sameFaction} from './ai-perception.js';
import {activeBody3d,raycastScene3d} from './collision-3d.js';
import {solidCollider2d,colliderRect2d} from './physics-2d.js';
import {tilemapColliders2d} from './tilemap-2d.js';
import {heroCenter,segmentBoxFraction} from './hero-movement.js';
import {facingVector2d,facingVector3d} from './look-direction.js';
import {inputActionPressed} from './input-actions.js';
import {noteAnimatorAction} from './animator-graph.js';
import {damageSimulationNode} from './simulation-nodes.js';
import {emitFx} from './fx-runtime.js';
const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const combatModes=['melee'];
export const defaultCombat=()=>({enabled:true,mode:'melee',inputEnabled:true,attackKey:'f',attackAction:'attack',damage:25,range:110,cooldown:.45,windup:.15,arc:100,staminaCost:10});
export const combatFieldLabels={enabled:'Combat activé',mode:'Type d’attaque',inputEnabled:'Commandes automatiques',attackKey:'Touche d’attaque',attackAction:'Action Input · attaque',damage:'Dégâts',range:'Portée · unités de scène',cooldown:'Récupération · s',windup:'Préparation · s',arc:'Angle de mêlée · degrés',staminaCost:'Coût en endurance'};
const bounds={damage:[0,100000],range:[0,10000],cooldown:[.01,60],windup:[0,10],arc:[0,360],staminaCost:[0,100000]};
export function inspectCombat(profile){
 if(!profile||typeof profile!=='object'||Array.isArray(profile))return ['Combat : configuration invalide.'];
 const p={...defaultCombat(),...profile},errors=[];
 if(!combatModes.includes(p.mode))errors.push('Combat : type d’attaque inconnu.');
 for(const key of ['enabled','inputEnabled'])if(typeof p[key]!=='boolean')errors.push('Combat : '+key+' doit être booléen.');
 for(const [key,[min,max]] of Object.entries(bounds))if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)errors.push('Combat : '+key+' hors limites.');
 if(typeof p.attackKey!=='string'||!/^[a-z0-9]$/.test(p.attackKey)||typeof p.attackAction!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(p.attackAction))errors.push('Combat : commande invalide.');
 return errors;
}
export function combatState(actor){
 const state=actor.combatState??={version:1,cooldown:0,lastAttack:'',lastHitId:0,lastDamage:0};
 state.cooldown=Math.max(0,finite(state.cooldown));return state;
}
let pending=new WeakMap(),previousInput=new WeakMap();
export function resetCombatRuntime(){pending=new WeakMap();previousInput=new WeakMap()}
const alive=actor=>activeBody3d(actor)&&healthOf(actor)>0&&actor.adventure?.combatEnabled!==false;
export const combatTarget=actor=>activeBody3d(actor)&&(actor.simulationNode?.enabled&&actor.simulationNode.kind==='destructible'?finite(actor.simulationNode.health,100)>0:healthOf(actor)>0&&(actor.stats||Number.isFinite(actor.hp)||actor.ai?.enabled||actor.tags?.includes('enemy')));
export function combatTrace(from,to,entities,{mode='2d',source=null}={}){
 if(mode==='3d'){
  const direction=[to.x-from.x,to.z-from.z,to.y-from.y],length=Math.hypot(...direction);
  return raycastScene3d([from.x/64,from.z/64,from.y/64],direction,entities,{exclude:source,maxDistance:length/64,target:combatTarget});
 }
 let first=null,fraction=Infinity;
 for(const actor of [...entities,...tilemapColliders2d(entities)]){
  if(actor===source||!activeBody3d(actor)||!combatTarget(actor)&&!solidCollider2d(actor))continue;
  const b=colliderRect2d(actor),t=segmentBoxFraction(from,to,{...b,d:b.h},'2d');
  if(t!==null&&t<fraction){first=actor;fraction=t}
 }
 return first?{entity:first,point:{x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction,z:0},distance:Math.hypot(to.x-from.x,to.y-from.y)*fraction}:null;
}
function eligible(source,target){return target!==source&&combatTarget(target)&&!sameFaction(source,target)}
function direction(source,ctx){
 const from=heroCenter(source,ctx.mode),fallback=ctx.mode==='3d'?facingVector3d(source):facingVector2d(source);
 const desired=ctx.aim&&Number.isFinite(ctx.aim.x)&&Number.isFinite(ctx.aim.y)?{x:ctx.aim.x-from.x,y:ctx.aim.y-from.y,z:ctx.mode==='3d'?finite(ctx.aim.z)-from.z:0}:{...fallback,z:0};
 const length=Math.hypot(desired.x,desired.y,desired.z);return length?{x:desired.x/length,y:desired.y/length,z:desired.z/length}:{...fallback,z:0};
}
function meleeTarget(source,entities,p,ctx,targetId=null){
 const from=heroCenter(source,ctx.mode),forward=direction(source,ctx);
 return entities.filter(target=>eligible(source,target)&&(targetId===null||target.id===targetId)).map(target=>{
  const to=heroCenter(target,ctx.mode),dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,distance=Math.hypot(dx,dy,dz),horizontal=Math.hypot(dx,dy);
  return {target,to,distance,inArc:horizontal<1e-7||(dx*forward.x+dy*forward.y)/horizontal>=Math.cos(p.arc*Math.PI/360)-1e-7};
 }).filter(({target,to,distance,inArc})=>distance<=p.range&&inArc&&combatTrace(from,to,entities,{mode:ctx.mode,source})?.entity===target).sort((a,b)=>a.distance-b.distance)[0]?.target||null;
}
function applyHit(source,target,amount,ctx){
 if(!eligible(source,target)||!alive(source))return 0;
 const before=target.simulationNode?.kind==='destructible'?finite(target.simulationNode.health,100):healthOf(target);
 if(target.simulationNode?.kind==='destructible')damageSimulationNode(target,amount,source,ctx);else damage(target,amount);
 const after=target.simulationNode?.kind==='destructible'?finite(target.simulationNode.health):healthOf(target),dealt=Math.max(0,before-after),s=combatState(source);
 s.lastHitId=target.id;s.lastDamage=dealt;
 if(dealt){target.animation=after>0?'hurt':'death';emitFx('electric',heroCenter(target,ctx.mode),{mode:ctx.mode,color:'#ffd899',count:10,lifetime:.25});}
 return dealt;
}
export function combatAttack(source,context={},profile=source?.combat){
 const ctx={entities:[],mode:'2d',...context},p={...defaultCombat(),...profile};
 if(!source||!profile||inspectCombat(profile).length)return {ok:false,reason:'invalid-profile'};
 if(!p.enabled||!alive(source)||ctx.playing===false||ctx.blocked)return {ok:false,reason:'unavailable'};
 const s=combatState(source);if(s.cooldown>0)return {ok:false,reason:'cooldown'};
 const stats=ensureStats(source);if(stats.stamina<p.staminaCost)return {ok:false,reason:'stamina'};
 stats.stamina-=p.staminaCost;s.cooldown=p.windup+p.cooldown;s.lastAttack=p.mode;s.lastHitId=0;s.lastDamage=0;
 const target=meleeTarget(source,ctx.entities,p,ctx),job={profile:structuredClone(p),mode:ctx.mode,targetId:target?.id??0,remaining:p.windup,aim:ctx.aim,component:profile===source.combat};
 noteAnimatorAction(source,'attack',Math.max(.2,p.windup+p.cooldown));
 if(p.windup>0)pending.set(source,job);else if(target)applyHit(source,target,p.damage,ctx);
 return {ok:true,pending:p.windup>0,hit:s.lastDamage>0};
}
export function tickCombat(entities,player,dt,context={}){
 const ctx={mode:'2d',keys:new Set(),pressedKeys:new Set(),...context,entities},frame=clamp(finite(dt),0,.1);if(!frame||ctx.playing===false)return;
 for(const actor of entities){
  if(actor.combatState)actor.combatState.cooldown=Math.max(0,finite(actor.combatState.cooldown)-frame);
  const job=pending.get(actor);
  if(job){
   if(!alive(actor)||job.component&&actor.combat?.enabled===false)pending.delete(actor);
   else if((job.remaining-=frame)<=0){pending.delete(actor);const target=meleeTarget(actor,entities,job.profile,{...ctx,mode:job.mode,aim:job.aim},job.targetId);if(target)applyHit(actor,target,job.profile.damage,{...ctx,mode:job.mode});}
  }
 }
 for(const player of entities.filter(actor=>actor.combat)){
  const p={...defaultCombat(),...player.combat},named=Object.hasOwn(player.inputActions?.customActions||{},p.attackAction),held=named?inputActionPressed(player,p.attackAction,ctx.keys):ctx.keys.has(p.attackKey),edge=named?inputActionPressed(player,p.attackAction,ctx.pressedKeys):ctx.pressedKeys.has(p.attackKey),was=previousInput.get(player)||false;
  previousInput.set(player,held);
  if(p.inputEnabled&&!ctx.blocked&&(edge||held&&!was))combatAttack(player,ctx);
 }
}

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
export const combatModes=['melee','firearm','magic'];
export const defaultCombat=(mode='melee')=>({enabled:true,mode,inputEnabled:true,attackKey:'f',attackAction:'attack',damage:mode==='magic'?36:25,range:mode==='firearm'?900:mode==='magic'?640:110,cooldown:mode==='firearm'?.18:mode==='magic'?.65:.45,windup:mode==='firearm'?0:mode==='magic'?.2:.15,arc:100,staminaCost:mode==='melee'?10:0,automatic:false,magazineSize:12,initialAmmo:12,initialReserve:48,reloadDuration:1.2,reloadKey:'r',reloadAction:'reload',spell:'bolt',maxMana:100,initialMana:100,manaCost:15,manaRegen:8,projectileSpeed:600,blastRadius:160});
export const defaultCombatDefense=()=>({enabled:true,physicalResistance:0,magicResistance:0});
export function inspectCombatDefense(p){return !p||typeof p.enabled!=='boolean'||['physicalResistance','magicResistance'].some(k=>!Number.isFinite(p[k])||p[k]<0||p[k]>100)?['Combat : résistances attendues entre 0 et 100 %.']:[]}
export const combatFieldLabels={enabled:'Combat activé',mode:'Type d’attaque',inputEnabled:'Commandes automatiques',attackKey:'Touche d’attaque',attackAction:'Action Input · attaque',damage:'Dégâts',range:'Portée · unités de scène',cooldown:'Récupération · s',windup:'Préparation · s',arc:'Angle de mêlée · degrés',staminaCost:'Coût en endurance'};
const bounds={damage:[0,100000],range:[0,10000],cooldown:[.01,60],windup:[0,10],arc:[0,360],staminaCost:[0,100000]};
Object.assign(bounds,{magazineSize:[1,1000],initialAmmo:[0,1000],initialReserve:[0,100000],reloadDuration:[.01,60]});
Object.assign(bounds,{maxMana:[1,100000],initialMana:[0,100000],manaCost:[0,100000],manaRegen:[0,10000],projectileSpeed:[1,10000],blastRadius:[0,2000]});
Object.assign(combatFieldLabels,{automatic:'Tir automatique',magazineSize:'Capacité du chargeur',initialAmmo:'Munitions initiales',initialReserve:'Réserve initiale',reloadDuration:'Rechargement · s',reloadKey:'Touche de rechargement',reloadAction:'Action Input · recharger'});
Object.assign(combatFieldLabels,{spell:'Sort',maxMana:'Mana maximum',initialMana:'Mana initial',manaCost:'Coût en mana',manaRegen:'Régénération mana / s',projectileSpeed:'Vitesse du projectile magique',blastRadius:'Rayon du sort de zone'});
export function inspectCombat(profile){
 if(!profile||typeof profile!=='object'||Array.isArray(profile))return ['Combat : configuration invalide.'];
 const p={...defaultCombat(),...profile},errors=[];
 if(!combatModes.includes(p.mode))errors.push('Combat : type d’attaque inconnu.');
 for(const key of ['enabled','inputEnabled','automatic'])if(typeof p[key]!=='boolean')errors.push('Combat : '+key+' doit être booléen.');
 for(const [key,[min,max]] of Object.entries(bounds))if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)errors.push('Combat : '+key+' hors limites.');
 if(typeof p.attackKey!=='string'||!/^[a-z0-9]$/.test(p.attackKey)||typeof p.attackAction!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(p.attackAction))errors.push('Combat : commande invalide.');
 if(p.initialAmmo>p.magazineSize||['magazineSize','initialAmmo','initialReserve'].some(key=>!Number.isInteger(p[key])))errors.push('Combat : chargeur ou réserve invalides.');
 if(!['bolt','nova'].includes(p.spell)||p.initialMana>p.maxMana)errors.push('Combat : sort ou mana initial invalides.');
 if(typeof p.reloadKey!=='string'||!/^[a-z0-9]$/.test(p.reloadKey)||typeof p.reloadAction!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(p.reloadAction))errors.push('Combat : commande de rechargement invalide.');
 return errors;
}
export function combatState(actor,profile=actor.combat){
 const state=actor.combatState??={version:1,cooldown:0,lastAttack:'',lastHitId:0,lastDamage:0};
 const p={...defaultCombat(),...profile};state.ammo=clamp(finite(state.ammo,p.initialAmmo),0,p.magazineSize);state.reserve=clamp(finite(state.reserve,p.initialReserve),0,100000);state.reloadRemaining=Math.max(0,finite(state.reloadRemaining));
 state.maxMana=p.maxMana;state.manaRegen=p.manaRegen;state.mana=clamp(finite(state.mana,p.initialMana),0,p.maxMana);
 state.cooldown=Math.max(0,finite(state.cooldown));return state;
}
let pending=new WeakMap(),previousInput=new WeakMap(),aims=new WeakMap(),pointers=new WeakMap(),authored=new WeakSet();
export function claimCombatActor(actor){if(actor)authored.add(actor)}
export const usesCombatRuntime=actor=>!!actor&&(actor.combat!=null||authored.has(actor));
export const combatProjectiles=[];
export function setCombatPointer(actor,down){if(actor)pointers.set(actor,!!down)}
export function setCombatAim(actor,aim){if(actor)aims.set(actor,aim)}
export function resetCombatRuntime(){pending=new WeakMap();previousInput=new WeakMap();aims=new WeakMap();pointers=new WeakMap();authored=new WeakSet();combatProjectiles.length=0}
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
 if(target.simulationNode?.kind==='destructible')damageSimulationNode(target,amount,source,ctx);else damage(target,amount,{kind:ctx.damageKind||'physical'});
 const after=target.simulationNode?.kind==='destructible'?finite(target.simulationNode.health):healthOf(target),dealt=Math.max(0,before-after),s=source.combatState||combatState(source);
 s.lastHitId=target.id;s.lastDamage=dealt;
 if(dealt){target.animation=after>0?'hurt':'death';emitFx('electric',heroCenter(target,ctx.mode),{mode:ctx.mode,color:'#ffd899',count:10,lifetime:.25});}
 return dealt;
}
function castMagic(source,p,ctx){
 const from=heroCenter(source,ctx.mode);
 if(p.spell==='nova'){
  emitFx('energy',from,{mode:ctx.mode,color:'#c396ff',ring:true,count:28,scale:p.blastRadius/64,lifetime:.5});
  for(const target of ctx.entities){if(!eligible(source,target))continue;const to=heroCenter(target,ctx.mode);if(Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z)<=p.blastRadius&&combatTrace(from,to,ctx.entities,{mode:ctx.mode,source})?.entity===target)applyHit(source,target,p.damage,{...ctx,damageKind:'magic'});}
 }else{
  if(combatProjectiles.length>=128)combatProjectiles.shift();
  combatProjectiles.push({owner:source,mode:ctx.mode,position:from,direction:direction(source,ctx),remaining:p.range,speed:p.projectileSpeed,damage:p.damage});
  emitFx('energy',from,{mode:ctx.mode,color:'#c396ff',count:8,lifetime:.2});
 }
}
export function combatReload(source,context={},profile=source?.combatState?.profile||source?.combat){
 const p={...defaultCombat(),...profile};
 if(!source||!profile||inspectCombat(profile).length||!p.enabled||p.mode!=='firearm'||!alive(source)||context.playing===false||context.blocked)return {ok:false,reason:'unavailable'};
 claimCombatActor(source);
 const s=combatState(source,p);if(s.reloadRemaining>0||s.ammo>=p.magazineSize||s.reserve<=0)return {ok:false,reason:'reload-unavailable'};
 s.reloadRemaining=p.reloadDuration;s.reloadCapacity=p.magazineSize;s.reloadComponent=profile===source.combat;return {ok:true};
}
export function combatAttack(source,context={},profile=source?.combat){
 const ctx={entities:[],mode:'2d',...context},p={...defaultCombat(),...profile};
 if(!source||!profile||inspectCombat(profile).length)return {ok:false,reason:'invalid-profile'};
 claimCombatActor(source);
 if(!p.enabled||!alive(source)||ctx.playing===false||ctx.blocked)return {ok:false,reason:'unavailable'};
 const s=combatState(source,p);s.profile=structuredClone(p);if(s.cooldown>0)return {ok:false,reason:'cooldown'};
 if(s.reloadRemaining>0)return {ok:false,reason:'reloading'};
 if(p.mode==='firearm'&&s.ammo<=0)return {ok:false,reason:'empty'};
 if(p.mode==='magic'&&s.mana<p.manaCost)return {ok:false,reason:'mana'};
 const stats=ensureStats(source);if(stats.stamina<p.staminaCost)return {ok:false,reason:'stamina'};
 s.profile=structuredClone(p);stats.stamina-=p.staminaCost;if(p.mode==='magic')s.mana-=p.manaCost;s.cooldown=(p.mode!=='firearm'?p.windup:0)+p.cooldown;s.lastAttack=p.mode;s.attackRemaining=Math.max(.2,p.windup+p.cooldown);source.animation='attack';s.lastHitId=0;s.lastDamage=0;
 if(p.mode==='firearm'){
  s.ammo--;const from=heroCenter(source,ctx.mode),forward=direction(source,ctx),to={x:from.x+forward.x*p.range,y:from.y+forward.y*p.range,z:from.z+forward.z*p.range},hit=combatTrace(from,to,ctx.entities,{mode:ctx.mode,source});
  noteAnimatorAction(source,'attack',Math.max(.15,p.cooldown));
  emitFx('electric',hit?.point||to,{mode:ctx.mode,color:'#ffe58d',count:6,lifetime:.2});
  if(hit)applyHit(source,hit.entity,p.damage,ctx);return {ok:true,hit:s.lastDamage>0,targetId:s.lastHitId};
 }
 const target=p.mode==='melee'?meleeTarget(source,ctx.entities,p,ctx,ctx.targetId??null):null,job={profile:structuredClone(p),mode:ctx.mode,targetId:target?.id??0,remaining:p.windup,aim:ctx.aim,component:profile===source.combat};
 noteAnimatorAction(source,p.mode==='magic'?'cast':'attack',Math.max(.2,p.windup+p.cooldown));
 if(p.windup>0)pending.set(source,job);else if(p.mode==='magic')castMagic(source,p,ctx);else if(target)applyHit(source,target,p.damage,ctx);
 return {ok:true,pending:p.windup>0,hit:s.lastDamage>0};
}
export function tickCombat(entities,player,dt,context={}){
 const ctx={mode:'2d',keys:new Set(),pressedKeys:new Set(),...context,entities},frame=clamp(finite(dt),0,.1);if(!frame||ctx.playing===false)return;
 for(const actor of entities){
  if(actor.combatState)actor.combatState.cooldown=Math.max(0,finite(actor.combatState.cooldown)-frame);
  const state=actor.combatState;
  if(state){state.attackRemaining=Math.max(0,finite(state.attackRemaining)-frame);if(state.attackRemaining>0&&alive(actor))actor.animation='attack';}
  if(state&&alive(actor))state.mana=clamp(finite(state.mana)+Math.max(0,finite(state.manaRegen))*frame,0,Math.max(1,finite(state.maxMana,100)));
  if(state?.reloadRemaining>0){if(!alive(actor)||state.reloadComponent&&actor.combat?.enabled===false)state.reloadRemaining=0;else if((state.reloadRemaining=Math.max(0,state.reloadRemaining-frame))===0){const count=Math.max(0,Math.min(finite(state.reloadCapacity,12)-finite(state.ammo),finite(state.reserve)));state.ammo+=count;state.reserve-=count;}}
  const job=pending.get(actor);
  if(job){
   if(!alive(actor)||job.component&&actor.combat?.enabled===false)pending.delete(actor);
   else if((job.remaining-=frame)<=0){pending.delete(actor);if(job.profile.mode==='magic')castMagic(actor,job.profile,{...ctx,mode:job.mode,aim:job.aim});else{const target=meleeTarget(actor,entities,job.profile,{...ctx,mode:job.mode,aim:job.aim},job.targetId);if(target)applyHit(actor,target,job.profile.damage,{...ctx,mode:job.mode});}}
  }
 }
 for(let i=combatProjectiles.length-1;i>=0;i--){
  const b=combatProjectiles[i];if(b.mode!==ctx.mode||!entities.includes(b.owner)||!alive(b.owner)){combatProjectiles.splice(i,1);continue;}
  const distance=Math.min(b.remaining,b.speed*frame),from=b.position,to={x:from.x+b.direction.x*distance,y:from.y+b.direction.y*distance,z:from.z+b.direction.z*distance},hit=combatTrace(from,to,entities,{mode:ctx.mode,source:b.owner});
  if(hit){applyHit(b.owner,hit.entity,b.damage,{...ctx,damageKind:'magic'});combatProjectiles.splice(i,1);}
  else{b.position=to;b.remaining-=distance;emitFx('energy',to,{mode:ctx.mode,color:'#c396ff',count:2,lifetime:.15});if(b.remaining<=0)combatProjectiles.splice(i,1);}
 }
 for(const player of entities.filter(actor=>actor.combat)){
  const p={...defaultCombat(),...player.combat},named=Object.hasOwn(player.inputActions?.customActions||{},p.attackAction),held=(named?inputActionPressed(player,p.attackAction,ctx.keys):ctx.keys.has(p.attackKey))||pointers.get(player)===true,edge=named?inputActionPressed(player,p.attackAction,ctx.pressedKeys):ctx.pressedKeys.has(p.attackKey),was=previousInput.get(player)||false;
  previousInput.set(player,held);
  if(p.inputEnabled&&!ctx.blocked){
   const namedReload=Object.hasOwn(player.inputActions?.customActions||{},p.reloadAction),reload=namedReload?inputActionPressed(player,p.reloadAction,ctx.pressedKeys):ctx.pressedKeys.has(p.reloadKey);
   if(reload)combatReload(player,ctx);
   if(edge||held&&(!was||p.automatic&&p.mode==='firearm'))combatAttack(player,p.mode==='melee'?ctx:{...ctx,...aims.get(player)});
  }
 }
}

// Host-side script capability. JS/TS workers queue these commands in order;
// WarScript calls it directly. Both reach the same validated attack functions.
export function readCombatScript(actor,key){
 const p=actor.combatScriptProfiles?.[actor.combatScriptMode]||actor.combat||defaultCombat(),s=actor.combatState||{};
 const values={ammo:s.ammo??p.initialAmmo??12,reserve:s.reserve??p.initialReserve??48,mana:s.mana??p.initialMana??100,cooldown:s.cooldown??0,reloadRemaining:s.reloadRemaining??0,lastDamage:s.lastDamage??0,lastHitId:s.lastHitId??0,accepted:s.lastAccepted===true?1:0};
 if(!Object.hasOwn(values,key))throw Error('Combat.Get : état inconnu.');return values[key];
}
export function callCombatScript(actor,ctx,method,args){
 if(method==='Get'){if(args.length!==1||typeof args[0]!=='string')throw Error('Combat.Get attend un nom.');return readCombatScript(actor,args[0]);}
 if(ctx.playing===false)return null;
 claimCombatActor(actor);
 if(method==='AimAt'){
  if(args.length!==1||!Number.isSafeInteger(args[0])||args[0]<0)throw Error('Combat.AimAt attend un ID positif, ou 0 pour l’orientation.');
  actor.combatScriptAimId=args[0];return null;
 }
 if(method==='Set'){
  const [mode,key,value]=args;
  if(args.length!==3||!combatModes.includes(mode)||typeof key!=='string'||!Object.hasOwn(defaultCombat(mode),key)||['mode','inputEnabled','attackKey','attackAction','reloadKey','reloadAction','automatic'].includes(key))throw Error('Combat.Set attend un mode, un réglage et une valeur.');
  const p={...defaultCombat(mode),...actor.combatScriptProfiles?.[mode],[key]:value};if(inspectCombat(p).length)throw Error('Réglage Combat invalide.');
  actor.combatScriptProfiles??={};actor.combatScriptProfiles[mode]=p;actor.combatScriptMode=mode;return null;
 }
 const mode=method==='Melee'?'melee':method==='Fire'?'firearm':method==='Cast'?'magic':method==='Reload'?'firearm':null;
 if(!mode)throw Error('Méthode Combat inconnue.');
 if(method==='Reload'){
  if(args.length)throw Error('Combat.Reload ne prend pas d’argument.');
  const result=combatReload(actor,ctx,actor.combatScriptProfiles?.firearm||actor.combatState?.profile||defaultCombat('firearm'));if(actor.combatState)actor.combatState.lastAccepted=result.ok;return null;
 }
 const p={...defaultCombat(mode),...actor.combatScriptProfiles?.[mode]};
 if(method==='Cast'){if(args.length>3||typeof args[0]!=='string'||!['bolt','nova'].includes(args[0]))throw Error('Combat.Cast attend bolt ou nova, puis dégâts et portée facultatifs.');p.spell=args[0];}
 const numbers=method==='Cast'?args.slice(1):args;if(numbers.length>2||numbers.some(n=>typeof n!=='number'||!Number.isFinite(n)))throw Error('Dégâts et portée doivent être des nombres finis.');
 if(numbers.length)p.damage=numbers[0];if(numbers.length>1)p.range=numbers[1];
 if(inspectCombat(p).length)throw Error('Profil Combat invalide.');
 const target=actor.combatScriptAimId?ctx.entities.find(e=>e.id===actor.combatScriptAimId):null;
 if(actor.combatScriptAimId&&!target){combatState(actor,p).lastAccepted=false;return null;}
 const result=combatAttack(actor,{...ctx,aim:target?heroCenter(target,ctx.mode):null,targetId:target?.id},p);
 if(actor.combatState)actor.combatState.lastAccepted=result.ok;return null;
}

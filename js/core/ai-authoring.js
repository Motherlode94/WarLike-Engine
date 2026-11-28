// Explicit AI authoring. Models never call this module by being inserted or selected.
import {defaultAi} from './gameplay-components.js';
export const aiBehaviors=['idle','patrol','follow','guard','autonomous'];
export const aiRelations=['neutral','friendly','hostile'];
export const authoredAiDefaults=()=>({...defaultAi(),behavior:'idle',relation:'neutral',followTargetId:0,stoppingDistance:48});
const ranges={detection:[0,100000],attackRange:[0,100000],attackDamage:[0,100000],attackCooldown:[.1,3600],speed:[0,2000],patrolRadius:[0,100000],fieldOfView:[0,360],memoryDuration:[0,120],searchDuration:[0,120],pathCellSize:[4,2048],repathInterval:[.05,120],stoppingDistance:[0,100000]};
const flags=['enabled','pathfinding','requireLineOfSight'];
export const aiReadableKeys=[...Object.keys(ranges),...flags,'behavior','relation','faction','state','targetId','followTargetId','visible','detected','awareness'];
export function inspectAi(ai){
 if(!ai||typeof ai!=='object'||Array.isArray(ai))return ['IA : configuration invalide.'];
 const errors=[];for(const [key,[min,max]] of Object.entries(ranges))if(ai[key]!=null&&(typeof ai[key]!=='number'||!Number.isFinite(ai[key])||ai[key]<min||ai[key]>max))errors.push('IA : '+key+' hors limites.');
 for(const key of flags)if(ai[key]!=null&&typeof ai[key]!=='boolean')errors.push('IA : '+key+' doit être booléen.');
 if(ai.behavior!=null&&!aiBehaviors.includes(ai.behavior))errors.push('IA : comportement inconnu.');if(ai.relation!=null&&!aiRelations.includes(ai.relation))errors.push('IA : relation inconnue.');
 if(ai.followTargetId!=null&&(!Number.isSafeInteger(ai.followTargetId)||ai.followTargetId<0))errors.push('IA : cible de suivi invalide.');return errors;
}
export function configureAi(actor,key,value){
 const valid=Object.hasOwn(ranges,key)?typeof value==='number'&&Number.isFinite(value)&&value>=ranges[key][0]&&value<=ranges[key][1]:flags.includes(key)?typeof value==='boolean':key==='behavior'?aiBehaviors.includes(value):key==='relation'?aiRelations.includes(value):false;
 if(!valid)throw Error('Réglage IA invalide : '+String(key));
 const ai=actor.ai?{...actor.ai}:{...authoredAiDefaults()};ai[key]=value;ai.path=null;actor.ai=ai;return ai;
}
export function readAi(actor,key){
 const ai=actor.ai||{};
 if(key==='enabled')return actor.ai?.enabled===true;
 if(key==='faction')return String(actor.aiFaction??actor.team??actor.threatIntel?.faction??'neutral').slice(0,40);
 if(key==='behavior')return String(ai.behavior??(actor.ai?'autonomous':'idle')).slice(0,40);
 if(key==='relation')return String(ai.relation??actor.threatIntel?.relation??(actor.ai?'hostile':'neutral')).slice(0,40);
 if(Object.hasOwn(ranges,key))return Number.isFinite(ai[key])?ai[key]:authoredAiDefaults()[key];
 if(flags.includes(key))return typeof ai[key]==='boolean'?ai[key]:authoredAiDefaults()[key];
 const values={state:String(ai.state||'idle').slice(0,40),targetId:Number.isSafeInteger(ai.targetId)&&ai.targetId>0?ai.targetId:0,followTargetId:Number.isSafeInteger(ai.followTargetId)&&ai.followTargetId>0?ai.followTargetId:0,visible:ai.visible===true,detected:ai.detected===true,awareness:Number.isFinite(ai.awareness)?Math.max(0,Math.min(1,ai.awareness)):0};
 if(!Object.hasOwn(values,key))throw Error('AI.Get : état inconnu.');return values[key];
}
export function callAi(actor,ctx,method,args){
 if(method==='Get'){if(args.length!==1||typeof args[0]!=='string')throw Error('AI.Get attend un nom.');return readAi(actor,args[0]);}
 if(ctx.playing===false)return null;
 if(method==='Faction'){if(args.length!==1||typeof args[0]!=='string'||!args[0].trim()||args[0].length>40)throw Error('AI.Faction attend un nom de 1 à 40 caractères.');if(!actor.ai)actor.ai=authoredAiDefaults();actor.aiFaction=args[0];return null;}
 if(method==='Set'){if(args.length!==2||typeof args[0]!=='string')throw Error('AI.Set attend un réglage et une valeur.');configureAi(actor,args[0],args[1]);return null;}
 if(method==='Stop'){if(args.length)throw Error('AI.Stop ne prend pas d’argument.');configureAi(actor,'behavior','idle');return null;}
 if(method==='Target'||method==='Follow'){
  const [id,distance=48]=args;
  if(args.length<1||args.length>(method==='Follow'?2:1)||!Number.isSafeInteger(id)||id<0||id===actor.id||id>0&&!ctx.entities.some(e=>e.id===id)||method==='Follow'&&id===0)throw Error('Cible IA absente ou invalide.');
  if(method==='Follow')configureAi(actor,'stoppingDistance',distance);
  if(!actor.ai)actor.ai=authoredAiDefaults();
  actor.ai.path=null;
  if(method==='Target'){actor.aiTargetId=id||null;actor.ai.targetId=null;actor.ai.memoryRemaining=0;actor.ai.searchRemaining=0;}
  else{actor.ai.followTargetId=id;actor.ai.behavior='follow';}
  return null;
 }
 if(method==='Patrol'){
  if(args.length!==3||args.some(n=>typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e7))throw Error('AI.Patrol attend X, Y et rayon finis.');
  configureAi(actor,'patrolRadius',args[2]);Object.assign(actor.ai,{behavior:'patrol',homeX:args[0],homeY:args[1],path:null});return null;
 }
 throw Error('Méthode IA inconnue.');
}

// RTS extension · technologies (tech tree).
//   One object = one technology (component « RTS · Technologie »): price, duration,
//   requirement (another technology), effect on the units and buildings of its team.
//   It is researched at a building (its ID, or the headquarters when 0), one at a time
//   per building. Once done: `rts_<team>_tech_<name>` = 1, the effect is applied to the
//   team — present units, unit models, and every unit produced later.
// The state (available / researching / done, progress) lives in the component and the
// upgrades received are listed on each object (`rtsUpgrades`), so a saved game restores
// exactly and nothing is applied twice.
import {rtsTeamOf,rtsStock,rtsGain,rtsPay,rtsAlive,rtsBuilt,rtsHasTech,rtsTechKey,rtsTechVariable,isRtsBuilding,rtsCommanderSaving} from './rts-economy.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,n(value,min)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const round=value=>Math.round(value*100)/100;

export const rtsTechEffects=Object.freeze(['damage','range','speed','health','buildingHealth','harvest','production','supply','none']);
export const defaultRtsTech=()=>({enabled:true,name:'Technologie',buildingId:0,costResource:'gold',cost:150,researchTime:20,requires:'',effect:'damage',amount:25,status:'available',progress:0,eventName:''});
export const rtsTechLabels=Object.freeze({rtsTech:{enabled:'Actif',name:'Nom (unique dans l’équipe)',buildingId:'Bâtiment de recherche · ID (0 = quartier général)',costResource:'Coût · ressource',cost:'Coût · quantité',researchTime:'Durée de recherche (s)',requires:'Technologie requise avant (nom, vide = aucune)',effect:'Effet sur l’équipe',amount:'Valeur de l’effet (% ; nombre pour la population)',status:'État',progress:'Avancement de la recherche (0–1, en jeu)',eventName:'Signal émis quand la recherche est terminée'}});
export const rtsTechOptions=Object.freeze({rtsTech:{
 effect:[['damage','Dégâts des unités +%'],['range','Portée des unités +%'],['speed','Vitesse des unités +%'],['health','Points de vie des unités +%'],['buildingHealth','Points de vie des bâtiments +%'],['harvest','Capacité des récolteurs +%'],['production','Vitesse de production +%'],['supply','Population maximale + (par quartier général)'],['none','Aucun · débloque seulement']],
 status:[['available','Disponible'],['researching','En cours de recherche'],['done','Acquise']]
}});

const statusOf=c=>['researching','done'].includes(c?.status)?c.status:'available';
export const rtsTechsOf=(entities,team)=>entities.filter(o=>on(o.rtsTech)&&o.enabled!==false&&!o._sequenceDestroyed&&rtsTeamOf(o)===team);
export const rtsFindTech=(entities,team,name)=>rtsTechsOf(entities,team).find(o=>rtsTechKey(o.rtsTech.name)===rtsTechKey(name))||null;
// The building where a technology is researched: the one named by its ID, else a headquarters of the team.
export function rtsTechHost(tech,entities){
 const team=rtsTeamOf(tech),id=Math.trunc(n(tech.rtsTech?.buildingId));
 const usable=t=>rtsAlive(t)&&rtsBuilt(t)&&rtsTeamOf(t)===team;
 return id>0?entities.find(t=>t.id===id&&usable(t))||null:entities.find(t=>on(t.rtsHeadquarters)&&usable(t))||null;
}
// Technologies shown on a building: those attached to it, plus the unattached ones on a headquarters.
export const rtsTechsAt=(entities,building)=>rtsTechsOf(entities,rtsTeamOf(building)).filter(o=>{const id=Math.trunc(n(o.rtsTech.buildingId));return id>0?id===building.id:on(building.rtsHeadquarters)});
// Where a technology stands for the HUD, the commander and the scripts.
export function rtsTechState(tech,entities,globals={}){
 const c=tech.rtsTech,team=rtsTeamOf(tech),status=statusOf(c),resource=String(c.costResource||'gold'),cost=Math.max(0,n(c.cost,150)),host=rtsTechHost(tech,entities);
 let locked='';
 if(status==='available'){
  if(!host)locked='Bâtiment de recherche absent';
  else if(!rtsHasTech(globals,team,c.requires))locked='Technologie requise : '+String(c.requires).trim();
  else if(rtsTechsOf(entities,team).some(o=>o!==tech&&statusOf(o.rtsTech)==='researching'&&rtsTechHost(o,entities)===host))locked='Une recherche est déjà en cours dans ce bâtiment';
 }
 return {status,name:String(c.name||'Technologie').slice(0,60),resource,cost,locked,affordable:rtsStock(globals,team,resource)>=cost,progress:status==='done'?1:clamp(c.progress,0,1),host};
}
// Pays and starts. Returns {ok, reason}.
export function rtsStartResearch(tech,entities,globals={}){
 if(!on(tech?.rtsTech))return {ok:false,reason:'Technologie introuvable'};
 const state=rtsTechState(tech,entities,globals);
 if(state.status!=='available')return {ok:false,reason:state.status==='done'?'Déjà acquise':'Déjà en cours'};
 if(state.locked)return {ok:false,reason:state.locked};
 if(!rtsPay(globals,rtsTeamOf(tech),state.resource,state.cost))return {ok:false,reason:'Pas assez de '+state.resource};
 tech.rtsTech.status='researching';tech.rtsTech.progress=0;return {ok:true,reason:''};
}
// Stops a research in progress: the price comes back.
export function rtsCancelResearch(tech,globals={}){
 const c=tech?.rtsTech;if(!c||statusOf(c)!=='researching')return false;
 rtsGain(globals,rtsTeamOf(tech),c.costResource||'gold',Math.max(0,n(c.cost,150)));c.status='available';c.progress=0;return true;
}

const isUnit=o=>!!(o.tacticalUnit||o.rtsHarvester||o.rtsBuilder);
// Applies one technology to one object of the team, once (the object remembers it).
export function applyRtsTechTo(o,tech){
 const c=tech.rtsTech,key=rtsTechKey(c.name),effect=rtsTechEffects.includes(c.effect)?c.effect:'none',amount=clamp(c.amount,-90,1000),factor=1+amount/100;
 if(effect==='none'||Array.isArray(o.rtsUpgrades)&&o.rtsUpgrades.includes(key))return false;
 const health=()=>{if(!o.stats||!(n(o.stats.maxHealth)>0))return false;const before=n(o.stats.maxHealth),after=Math.max(1,Math.round(before*factor));o.stats.maxHealth=after;if(n(o.stats.health)>0)o.stats.health=Math.max(1,Math.min(after,round(n(o.stats.health)+after-before)));return true};
 let changed=false;
 if(effect==='damage'&&o.tacticalUnit){o.tacticalUnit.damage=round(Math.max(0,n(o.tacticalUnit.damage,9))*factor);changed=true}
 else if(effect==='range'&&o.tacticalUnit){o.tacticalUnit.attackRange=round(Math.max(1,n(o.tacticalUnit.attackRange,190))*factor);changed=true}
 else if(effect==='speed'&&isUnit(o)){for(const part of [o.tacticalUnit,o.rtsHarvester])if(part){part.speed=round(Math.max(1,n(part.speed,part===o.tacticalUnit?100:90))*factor);changed=true}}
 else if(effect==='health'&&isUnit(o))changed=health();
 else if(effect==='buildingHealth'&&!isUnit(o)&&isRtsBuilding(o))changed=health();
 else if(effect==='harvest'&&o.rtsHarvester){o.rtsHarvester.capacity=Math.max(1,Math.round(Math.max(1,n(o.rtsHarvester.capacity,10))*factor));changed=true}
 else if(effect==='production'&&o.rtsProduction){o.rtsProduction.buildTime=round(Math.max(.05,n(o.rtsProduction.buildTime,5)/Math.max(.1,factor)));changed=true}
 else if(effect==='supply'&&o.rtsHeadquarters){o.rtsHeadquarters.supplyCap=Math.max(0,Math.round(n(o.rtsHeadquarters.supplyCap,20)+n(c.amount)));changed=true}
 if(changed)o.rtsUpgrades=[...(Array.isArray(o.rtsUpgrades)?o.rtsUpgrades:[]),key].slice(-64);
 return changed;
}
// Every object of the team that has not received a finished technology yet gets it:
// units alive now, inactive unit models, and units that entered the scene since.
export function applyRtsTechs(entities,globals={}){
 const done=entities.filter(o=>on(o.rtsTech)&&statusOf(o.rtsTech)==='done'&&!o._sequenceDestroyed);let count=0;
 for(const tech of done){const team=rtsTeamOf(tech);globals[rtsTechVariable(team,tech.rtsTech.name)]=1;for(const o of entities)if(o!==tech&&!o._sequenceDestroyed&&rtsTeamOf(o)===team&&applyRtsTechTo(o,tech))count++}
 return count;
}

// A commander with « Rechercher » on keeps its gold for the next technology it may start.
rtsCommanderSaving.push((o,entities,globals)=>o.rtsCommander?.research===true&&rtsTechsOf(entities,rtsTeamOf(o)).some(tech=>{const state=rtsTechState(tech,entities,globals);return state.status==='available'&&!state.locked&&!state.affordable}));
let clocks=new WeakMap(),sweep=0;
export function resetRtsTech(){clocks=new WeakMap();sweep=0}
// One frame of research. Does nothing in a scene without technologies.
export function updateRtsTech(dt,ctx,{globals={},emitSignal=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities))return false;
 let any=false;for(const o of entities)if(o.rtsTech){any=true;break}
 if(!any)return false;
 const frame=clamp(dt,0,.1);if(!(frame>0))return true;
 let finished=false;
 for(const tech of entities){
  if(!on(tech.rtsTech)||tech.enabled===false||tech._sequenceDestroyed||statusOf(tech.rtsTech)!=='researching')continue;
  const c=tech.rtsTech;
  // The building was destroyed during the research: it is lost and can be started again elsewhere.
  if(!rtsTechHost(tech,entities)){c.status='available';c.progress=0;continue}
  const next=clamp(c.progress,0,1)+frame/Math.max(.05,n(c.researchTime,20));
  if(next<1){c.progress=Math.round(next*1e5)/1e5;continue}
  c.progress=1;c.status='done';finished=true;
  if(c.eventName)try{emitSignal(String(c.eventName),tech.id)}catch{}
 }
 // Commanders with « Rechercher » on start what their team can afford.
 for(const o of entities){
  if(!on(o.rtsCommander)||o.rtsCommander.research!==true||!rtsAlive(o))continue;
  let clock=clocks.get(o);if(!clock){clock={think:3};clocks.set(o,clock)}
  clock.think-=frame;if(clock.think>0)continue;clock.think=3;
  for(const tech of rtsTechsOf(entities,rtsTeamOf(o)))if(rtsStartResearch(tech,entities,globals).ok)break;
 }
 sweep-=frame;if(finished||sweep<=0){sweep=.25;applyRtsTechs(entities,globals)}
 return true;
}

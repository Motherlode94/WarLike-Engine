// @ts-check
/**
 * WarAI in Play: the WarAI Agent component gives an object a rhythm of thought, and the scheduler
 * (cognitive-core.js) calls OnThink() on its WarScripts at that rhythm. What the object thinks is the script's.
 *
 *   WarAI.CreateAgent (id) · WarAI.CreateAgent (id, frequency)   gives an object an agent during Play
 *   WarAI.RemoveAgent (id) · WarAI.HasAgent (id)
 *   WarAI.SetPaused (id, bool) · WarAI.IsPaused (id)
 *   WarAI.SetFrequency (id, hertz) · WarAI.SetPriority (id, number)
 *   WarAI.ThinkNow (id)                                          thinks at the next turn, without waiting
 *
 * The calls write the component of the object, as the Inspector does: Stop restores the scene.
 */
import {createCognitiveCore,COGNITIVE_PHASES} from './cognitive-core.js';
import {entityById} from './entity-lookup.js';

export const WARAI_SCRIPT_CALLS=Object.freeze(['WarAI.CreateAgent','WarAI.RemoveAgent','WarAI.HasAgent','WarAI.SetPaused','WarAI.IsPaused','WarAI.SetFrequency','WarAI.SetPriority','WarAI.ThinkNow']);
export const WARAI_BUDGET_MS=4,WARAI_FREQUENCY=Object.freeze([.05,60]);
export const defaultWaraiAgent=()=>({enabled:true,frequencyHz:10,priority:0,phase:'decision',budgetMs:2});
export const waraiAgentLabels=Object.freeze({enabled:'Actif',frequencyHz:'Réflexions par seconde (Hz)',priority:'Priorité (le plus grand d’abord)',phase:'Étape',budgetMs:'Durée conseillée (ms)'});
export const waraiAgentOptions=Object.freeze({phase:[['perception','Perception'],['memory','Mémoire'],['interpretation','Interprétation'],['decision','Décision'],['action','Action']]});

const number=(/** @type {any} */v,/** @type {number} */fallback)=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v):fallback;
/** The settings of a component, always usable: an old or hand-written value falls back to its default. @param {any} c */
export function waraiSettings(c){const d=defaultWaraiAgent();return {
 frequencyHz:Math.min(WARAI_FREQUENCY[1],Math.max(WARAI_FREQUENCY[0],number(c?.frequencyHz,d.frequencyHz))),priority:number(c?.priority,0),
 phase:COGNITIVE_PHASES.includes(c?.phase)?c.phase:d.phase,budgetMs:Math.max(0,number(c?.budgetMs,d.budgetMs))}}
const present=(/** @type {any} */o)=>!!o?.waraiAgent&&typeof o.waraiAgent==='object'&&!o._sequenceDestroyed;
const awake=(/** @type {any} */o)=>o.waraiAgent.enabled!==false&&o.enabled!==false;
const keyOf=(/** @type {any} */o)=>'object:'+o.id;
// A hundred agents placed together must not all think in the same frame: each starts at its own point of the interval.
const offset=(/** @type {number} */id)=>(id*.6180339887)%1;

/** @param {{now?:()=>number,budgetMs?:number}} [options] */
export function createWaraiRuntime({now,budgetMs=WARAI_BUDGET_MS}={}){
 /** @type {((entity:any,seconds:number)=>void)|null} */let think=null;
 const core=createCognitiveCore({budgetMs,...(now?{now}:{})});
 /** @type {Map<string,{entity:any,signature:string}>} */const known=new Map();
 const signature=(/** @type {any} */s)=>s.frequencyHz+'|'+s.priority+'|'+s.phase+'|'+s.budgetMs;
 /** The scene is the reference: components added, changed or removed by anybody are followed. @param {any[]} entities */
 function sync(entities){
  const live=new Set();
  for(const o of entities){if(!present(o))continue;const key=keyOf(o);live.add(key);
   let k=known.get(key);if(k&&k.entity!==o){core.unregister(key);known.delete(key);k=undefined}
   const settings=waraiSettings(o.waraiAgent),sign=signature(settings);
   if(!k){const interval=1000/settings.frequencyHz;try{core.register({id:key,...settings,delayMs:interval*offset(o.id),enabled:awake(o),tick:({sinceLastMs})=>think?.(o,sinceLastMs/1000)})}catch{continue}known.set(key,{entity:o,signature:sign});continue}
   if(k.signature!==sign){core.update(key,settings);k.signature=sign}
   core.setEnabled(key,awake(o));}
  for(const key of known.keys())if(!live.has(key)){core.unregister(key);known.delete(key)}
 }
 return Object.freeze({
  /** One frame of Play. @param {number} seconds game time (0 when the game is frozen) @param {any[]} entities @param {(entity:any,seconds:number)=>void} run */
  tick(seconds,entities,run){
   if(!known.size&&!entities.some(present))return null;
   sync(entities);think=run;try{return core.tick(seconds*1000)}finally{think=null}},
  wake:(/** @type {any} */o)=>{const key=keyOf(o);return known.get(key)?.entity===o&&core.wake(key)},
  stop(){core.clear();known.clear();think=null},
  snapshot:()=>core.snapshot(),
 });
}
export const waraiRuntime=createWaraiRuntime();

/** @param {{entities:any[]}} ctx @param {string} name @param {any[]} args @param {ReturnType<typeof createWaraiRuntime>} [runtime] */
export function callWaraiScript(ctx,name,args,runtime=waraiRuntime){
 const need=(/** @type {number} */min,/** @type {number} */max,/** @type {string} */usage)=>{if(args.length<min||args.length>max)throw Error(name+' attend '+usage+'.')};
 const target=()=>{const id=args[0];if(!Number.isSafeInteger(id)||id<1)throw Error(name+' : identifiant d’objet attendu (gameObject.id, Find("Nom")…).');const o=entityById(ctx.entities,id);if(!o||o._sequenceDestroyed)throw Error(name+' : objet '+id+' introuvable ou détruit.');return o};
 const agent=()=>{const o=target();if(!present(o))throw Error(name+' : '+(o.name||'l’objet '+o.id)+' n’a pas de composant WarAI Agent (WarAI.CreateAgent l’ajoute).');return o};
 const frequency=(/** @type {any} */v)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<WARAI_FREQUENCY[0]||v>WARAI_FREQUENCY[1])throw Error(name+' : fréquence entre '+WARAI_FREQUENCY[0]+' et '+WARAI_FREQUENCY[1]+' par seconde.');return v};
 switch(name){
  case 'WarAI.CreateAgent':{need(1,2,'(id) ou (id, fréquence)');const o=target(),hz=args.length>1?frequency(args[1]):null;if(!present(o))o.waraiAgent=defaultWaraiAgent();else o.waraiAgent.enabled=true;if(hz!==null)o.waraiAgent.frequencyHz=hz;return null}
  case 'WarAI.RemoveAgent':need(1,1,'(id)');delete target().waraiAgent;return null;
  case 'WarAI.HasAgent':need(1,1,'(id)');return present(target());
  case 'WarAI.SetPaused':need(2,2,'(id, vrai ou faux)');if(typeof args[1]!=='boolean')throw Error(name+' : true ou false attendu.');agent().waraiAgent.enabled=!args[1];return null;
  case 'WarAI.IsPaused':need(1,1,'(id)');return agent().waraiAgent.enabled===false;
  case 'WarAI.SetFrequency':need(2,2,'(id, fréquence)');agent().waraiAgent.frequencyHz=frequency(args[1]);return null;
  case 'WarAI.SetPriority':need(2,2,'(id, priorité)');if(typeof args[1]!=='number'||!Number.isFinite(args[1]))throw Error(name+' : nombre attendu.');agent().waraiAgent.priority=args[1];return null;
  case 'WarAI.ThinkNow':need(1,1,'(id)');runtime.wake(agent());return null;
 }
 throw Error('Méthode WarAI inconnue : '+name);
}

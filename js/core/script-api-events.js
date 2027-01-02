// @ts-check
// WS.24 — Events System for WarScript: scripts talk to each other without knowing each other.
//
//   Events.Emit (name) · Events.Emit (name, value)       broadcast to every subscribed script
//   Events.SendTo (id, name) · Events.SendTo (id, name, value)   only to the scripts of one object
//   Events.On (name, "Method") · Events.Once (name, "Method") · Events.Off (name) · Events.Off (name, "Method")
//   Events.Value () · Events.Name () · Events.Sender ()  the event being handled (value, its name, sender id)
//   SendMessage (id, "Method") · SendMessage (id, "Method", value)   call a method on another object's scripts
//
// A handler method takes no parameter or one (it receives the value). Events are delivered after
// the scripts' Update, in emission order; an event emitted by a handler is delivered in the same
// frame (up to 8 rounds, 1024 events per frame) and never recursively. Subscriptions are kept in
// the script's saved state, so they survive saving and loading a game.
// Bridge with Blueprints: Events.Emit("door") also emits the Blueprint signal « door », and a
// Blueprint signal « door » reaches the scripts subscribed to "door" (Events.Sender() = its actor).

import {entitiesWithTag,cleanTag,MAX_TAG_TARGETS} from './object-tags.js';
import {snapshotScriptValue} from './script-api-oop.js';

export const EVENT_SCRIPT_CALLS=Object.freeze(['Events.Emit','Events.SendTo','Events.SendToGroup','Events.On','Events.Once','Events.Off','Events.Value','Events.Name','Events.Sender','SendMessage']);
export const MAX_EVENTS_PER_FRAME=1024,MAX_EVENT_ROUNDS=8,MAX_SUBSCRIPTIONS=32;
const namePattern=/^[A-Za-z0-9_.:-]{1,60}$/;
const methodPattern=/^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

/** @typedef {{name:string,value:any,sender:number,target:number,method?:string}} ScriptEvent */
/** @typedef {{event:string,method:string,once?:boolean}} Subscription */
/** @typedef {{entity:{id:number},component:any,active:boolean,parameters:(method:string)=>number|null}} EventListener */

/** @typedef {{queue:ScriptEvent[],current:ScriptEvent|null,echo:boolean,delivered:number}} EventBus */
/** A bus per world: the game has one, each editor preview has its own. @returns {EventBus} */
export const createEventBus=()=>({queue:[],current:null,echo:false,delivered:0});
export const scriptEvents=createEventBus();
/** @param {EventBus} [bus] */
export function resetScriptEvents(bus=scriptEvents){bus.queue=[];bus.current=null;bus.echo=false;bus.delivered=0}

/** @param {unknown} name */
function eventName(name){if(typeof name!=='string'||!namePattern.test(name))throw Error('Nom d’événement invalide (lettres, chiffres, _ . : -, 60 caractères).');return name}
/** @param {unknown} method */
function methodName(method){if(typeof method!=='string'||!methodPattern.test(method))throw Error('Nom de méthode attendu, par exemple "OuvrirPorte".');return method}
/** Event values are plain data, copied (a handler never changes the sender's value). @param {any} value */
function eventValue(value){if(value===undefined)return null;const text=JSON.stringify(snapshotScriptValue(value??null));if(text===undefined||text.length>16384)throw Error('Valeur d’événement trop volumineuse (16 Ko).');return structuredClone(value)}
/** @param {EventBus} bus @param {ScriptEvent} event */
function enqueue(bus,event){if(bus.queue.length>=MAX_EVENTS_PER_FRAME)throw Error(MAX_EVENTS_PER_FRAME+' événements en attente maximum.');bus.queue.push(event)}

/** A Blueprint signal becomes a script event (unless it is the echo of a script's own Emit). @param {string} name @param {number|null} [actorId] @param {EventBus} [bus] */
export function queueSignalEvent(name,actorId=null,bus=scriptEvents){
 if(bus.echo||!namePattern.test(String(name)))return;
 if(bus.queue.length<MAX_EVENTS_PER_FRAME)bus.queue.push({name:String(name),value:null,sender:Number.isSafeInteger(actorId)?/** @type {number} */(actorId):0,target:0});
}

/** @param {any} component @returns {Subscription[]} */
const subscriptionsOf=component=>{component.runtime??={started:false,fields:{},error:''};if(!Array.isArray(component.runtime.subscriptions))component.runtime.subscriptions=[];return component.runtime.subscriptions};

/**
 * Runs one WS.24 call for a script.
 * @param {{id:number}} entity @param {any} ctx @param {any} component the script component (holds its subscriptions)
 * @param {string} name @param {any[]} args @param {EventBus} [bus]
 */
export function callEventsScript(entity,ctx,component,name,args,bus=scriptEvents){
 switch(name){
  case 'Events.Emit':{
   if(args.length<1||args.length>2)throw Error('Events.Emit(nom, valeur) : 1 ou 2 arguments.');
   const event=eventName(args[0]);enqueue(bus,{name:event,value:eventValue(args[1]),sender:entity.id,target:0});
   // Blueprints listening to the signal of the same name react too.
   if(typeof ctx.signal==='function'){bus.echo=true;try{ctx.signal(event,entity.id)}finally{bus.echo=false}}
   return null;
  }
  case 'Events.SendToGroup':{
   if(args.length<2||args.length>3||!cleanTag(args[0]))throw Error('Events.SendToGroup(tag, nom, valeur) attendu.');
   const event=eventName(args[1]),value=eventValue(args[2]);
   const ids=[...new Set(entitiesWithTag(ctx.entities,args[0],{activeOnly:true}).map(o=>o.id).filter(id=>Number.isSafeInteger(id)&&id>0))];
   if(ids.length>MAX_TAG_TARGETS||bus.queue.length+ids.length>MAX_EVENTS_PER_FRAME)throw Error('Limite d’événements de groupe dépassée.');
   for(const target of ids)enqueue(bus,{name:event,value:structuredClone(value),sender:entity.id,target});
   return null;
  }
  case 'Events.SendTo':{
   if(args.length<2||args.length>3)throw Error('Events.SendTo(id, nom, valeur) : 2 ou 3 arguments.');
   if(!Number.isSafeInteger(args[0])||args[0]<1)throw Error('Identifiant d’objet attendu.');
   enqueue(bus,{name:eventName(args[1]),value:eventValue(args[2]),sender:entity.id,target:args[0]});return null;
  }
  case 'SendMessage':{
   if(args.length<2||args.length>3)throw Error('SendMessage(id, "Méthode", valeur) : 2 ou 3 arguments.');
   if(!Number.isSafeInteger(args[0])||args[0]<1)throw Error('Identifiant d’objet attendu.');
   enqueue(bus,{name:'message:'+methodName(args[1]),method:args[1],value:eventValue(args[2]),sender:entity.id,target:args[0]});return null;
  }
  case 'Events.On':case 'Events.Once':{
   if(args.length!==2)throw Error(name+'(nom, "Méthode") attendu.');
   const event=eventName(args[0]),method=methodName(args[1]),list=subscriptionsOf(component);
   const existing=list.find(s=>s.event===event&&s.method===method);
   if(existing){existing.once=name==='Events.Once';return null}
   if(list.length>=MAX_SUBSCRIPTIONS)throw Error(MAX_SUBSCRIPTIONS+' abonnements maximum par script.');
   list.push({event,method,...(name==='Events.Once'?{once:true}:{})});return null;
  }
  case 'Events.Off':{
   if(args.length<1||args.length>2)throw Error('Events.Off(nom) ou Events.Off(nom, "Méthode").');
   const event=eventName(args[0]),method=args.length===2?methodName(args[1]):null,list=subscriptionsOf(component);
   component.runtime.subscriptions=list.filter(s=>s.event!==event||method!==null&&s.method!==method);return null;
  }
  case 'Events.Value':if(args.length)throw Error('Aucun argument attendu.');return bus.current?structuredClone(bus.current.value):null;
  case 'Events.Name':if(args.length)throw Error('Aucun argument attendu.');return bus.current?.method?'':bus.current?.name??'';
  case 'Events.Sender':if(args.length)throw Error('Aucun argument attendu.');return bus.current?.sender??0;
 }
 throw Error('Méthode d’événement inconnue : '+name);
}

/**
 * Delivers queued events to the listeners, round after round, without recursion.
 * @param {EventListener[]} listeners scripts in their update order
 * @param {(listener:EventListener,method:string,args:any[])=>void} invoke runs one handler (it reports its own errors)
 * @param {(listener:EventListener,message:string)=>void} missing a subscribed method does not exist
 * @param {EventBus} [bus]
 * @returns {number} handlers called
 */
export function deliverScriptEvents(listeners,invoke,missing,bus=scriptEvents){
 let calls=0;
 for(let round=0;round<MAX_EVENT_ROUNDS&&bus.queue.length;round++){
  const batch=bus.queue;bus.queue=[];
  for(let i=0;i<batch.length;i++){
   const event=batch[i];
   // Over the frame budget: the rest waits for the next frame, in order.
   if(bus.delivered>=MAX_EVENTS_PER_FRAME){bus.queue=batch.slice(i).concat(bus.queue);return calls}
   bus.delivered++;
   for(const listener of listeners){
    if(!listener.active||event.target&&listener.entity.id!==event.target)continue;
    /** @type {string[]} */let methods=[];
    if(event.method)methods=listener.parameters(event.method)===null?[]:[event.method];
    else{const list=listener.component.runtime?.subscriptions;if(!Array.isArray(list))continue;
     const matched=list.filter((/** @type {Subscription} */s)=>s.event===event.name);if(!matched.length)continue;
     methods=matched.map((/** @type {Subscription} */s)=>s.method);
     if(matched.some((/** @type {Subscription} */s)=>s.once))listener.component.runtime.subscriptions=list.filter((/** @type {Subscription} */s)=>!(s.event===event.name&&s.once))}
    for(const method of methods){
     const count=listener.parameters(method);
     if(count===null){missing(listener,'Méthode d’événement introuvable : '+method);continue}
     if(count>1){missing(listener,'Un gestionnaire d’événement prend 0 ou 1 paramètre : '+method);continue}
     bus.current=event;
     try{invoke(listener,method,count===1?[event.value]:[]);calls++}finally{bus.current=null}
    }
   }
  }
 }
 // Events left over (too many rounds) wait for the next frame.
 return calls;
}
/** Opens a new frame for the per-frame event budget. @param {EventBus} [bus] */
export function beginEventFrame(bus=scriptEvents){bus.delivered=0}
/** Events still waiting for delivery: deliverScriptEvents walks an empty queue without
 * touching a single listener, so callers can skip building the listener list entirely.
 * @param {EventBus} [bus] @returns {number} */
export function pendingScriptEvents(bus=scriptEvents){return bus.queue.length}

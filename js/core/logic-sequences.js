import {pointerState} from './pointer-state.js';
import {bumpSceneVersion} from './entity-lookup.js';
import {pointerSnapshot,screenPositionOf,callPreviewFromJs,scriptPointerContext} from './script-pointer-snapshot.js';
import {callSocket2dScript,socketPose2d} from './script-api-sockets-2d.js';
import {applyGripCommand} from './skeletal-animation.js';
import {setProceduralValue} from './procedural-runtime.js';
import {playSound,knownSound} from './audio.js';
import {playParticleSystem,stopParticleSystem,emitParticles} from './particle-system.js';
import {fadeVolume,updateVolumeFades} from './volume.js';
import {updateWeather,publishSky,resetAtmosphere,setWeather,weatherOwner,weatherTypes,syncSkyClock} from './atmosphere.js';
import {lighting,periodAt} from './lighting.js';
import {setEnvironment,setEnvironmentSwitch,setHazeColor} from './environment-controls.js';
import {raycastScene3d} from './collision-3d.js';
import {offerLink,resetLinkOffers} from './link-offers.js';
import {syncActiveHierarchy} from './active-hierarchy.js';
import {inputActionPressed} from './input-actions.js';
import {resolveObjectReference} from './blueprint-ports.js';
import {compileGraph} from './blueprint-graph.js';
import {initializeBlueprintVariables} from './blueprint-variables.js';
import {typedValue,resolveBlueprintValue,resolveBlueprintAction} from './blueprint-data.js';
import {entitiesWithTag,countTag,MAX_TAG_TARGETS,hasTag} from './object-tags.js';
import {blueprintDebugger,resetBlueprintDebugger,beforeBlueprintAction,afterBlueprintAction} from './blueprint-debugger.js';
import {playAnimatorState,setAnimatorParameter} from './animator-graph.js';
import {emitFx,fxRuntime} from './fx-runtime.js';
import {gameProject,safeKey} from './game-project.js';
import {resolveInputKeys} from './input-actions.js';
import {removedBlueprintNode,removedBlueprintMessage} from './removed-blueprint-nodes.js';
import {FLOW_TYPES,startFlow,loopNext} from './blueprint-flow.js';
import {withScripts,scriptIdentifier,toWarScript,fromWarScript,blueprintScripts} from './blueprint-script-bridge.js';
import {MAX_ARRAY_ITEMS} from './blueprint-types.js';
import {gameSession,resetGameSession,chooseGameDialogue,gameIsRunning,setGamePhase,startTimer,tickGameSession,saveGameSlot,queueLoadGame,hasGameSlot,queueScene,queueUnloadScene,applySessionChange,ensureSceneSet,loadedScenes} from './game-session.js';
import {recordEngineEvent} from './engine-diagnostics.js';
import {coerceVariable} from './blueprint-graph.js';
import {updateEffectRenderers,resetEffectRenderers} from './effect-renderers.js';
import {resetPhysics2dUnity} from './physics-2d-unity.js';
import {updateStandardComponents,resetStandardComponents,playDirector,pauseDirector,stopDirector,directorState,skipDirector} from './unity-standard-components.js';
import {applyImpulse3d} from './physics-3d.js';
// WarLike Sequences — no-code event, branch, instruction and signal runtime.
// Independent of the legacy 2D Visual Logic component; works in either workspace.
export const sequenceEvents=['start','interact','enter','exit','keyDown','actionDown','actionHeld','actionUp','mouseDown','mouseHeld','mouseUp','interval','signal','variableChanged','timerExpired','triggerEnter2d','triggerStay2d','triggerExit2d','collisionEnter2d','collisionStay2d','collisionExit2d'];
// Game Creator–style triggers: On Update, On Key Up, On Become Visible / Invisible, On Director Stopped.
sequenceEvents.push("update","keyUp","becameVisible","becameInvisible","directorStopped");
export const sequenceConditions=['dataBoolean','animatorStateIs','always','variable','localVariable','distanceLess','distanceGreater','objectEnabled','hasTag','tagCountAtLeast','tagNoneLeft','randomChance','tagMissing','distanceToPointLess','distanceToPointGreater','gameTimeAbove','objectType','entityExists','timerRunning','timerExpired','saveExists'];
// Game Creator–style conditions (Has Component, Is Player, Is Key Pressed, Compare Distance…).
sequenceConditions.push('hasComponent','isVisible','isPlayer','keyHeld','distanceToObjectLess','distanceToObjectGreater','directorPlaying','aboveElevation');
// WARAI.06 conditions: read the WarAI Agent state of the target object.
sequenceConditions.push('waraiActionIs','waraiSuppressed','waraiHasTarget','waraiLineOfSightClear','waraiFiringLaneBlocked','waraiRescuing');
export const sequenceInstructions=['skipDirector','callFunction','returnFunction','playAnimatorState','setAnimatorParameter','gripEnabled','gripOffset','gripRotation','gripWeight','gripRotationWeight','emitOwnedFx','emitFx','message','setVariable','addVariable','setLocal','addLocal','wait','moveObject','teleportObject','setColor','enableObject','setAnimation','emitSignal','destroyObject','setTag','removeTag','setPosition','setRotation','setScale','setVisibility','setCollision','setLight','setAudio','branch','startTimer','stopTimer','saveGame','loadGame','loadScene','unloadScene','pauseGame','resumeGame','spawnObject'];
// Game Creator–style instructions (Transform, Physics, Debug, Flow) and Timeline control.
sequenceInstructions.push('environmentSet','environmentSwitch','hazeColorSet','proceduralSet');
// WARAI.06 instructions: drive the WarAI Agent of the target object.
sequenceInstructions.push('waraiSetSquad','waraiSetRole','waraiSetFormation','waraiSetEnabled','waraiSuppress','waraiClearSuppression','waraiSetPatrol');
sequenceInstructions.push('previewPlacementAtPointer','confirmPlacement','cancelPlacement','selectInDragRect','previewGroupAtPointer','confirmGroupDestination','cancelGroupDestination','socketAttach','socketDetach','socketRead','openLink','playSound','playVideo','pauseVideo','stopVideo','lookAtObject','rotateBy','translateBy','toggleVisibility','toggleActive','addForce','setVelocity','debugLog','waitRandom','restartSequence','stopSequence','playDirector','pauseDirector','stopDirector','playParticles','stopParticles','emitParticles','volumeWeight','weatherSet','timeSet');
// Unreal-style flow control (blueprint-flow.js) and the bridge to WarScript (blueprint-script-bridge.js).
sequenceInstructions.push(...FLOW_TYPES,'setScriptField','callScriptMethod','callCustomEvent','arrayAdd','arrayRemoveAt','arraySetAt','arrayClear');
// Compiled forms of Gate Open / Close / Toggle and Do Once Reset (never placed by hand).
export const internalInstructions=['gateControl','doOnceReset'];
// A Custom Event of this object, called by « Appeler un événement » (Unreal Custom Event / Event Dispatcher).
sequenceEvents.push('customEvent');
export const newSequence=()=>({enabled:true,event:'interact',key:'e',radius:96,interval:2,signal:'',once:false,conditions:[],instructions:[{type:'message',value:'Bienvenue !'}]});
export const sequenceRuntime={globals:{},messages:[],time:0,pressed:new Set(),inside:new Set(),fired:new Set(),cooldowns:new Map(),jobs:[],signals:[],trace:[],errors:[],observed:new Map(),interactions:[],signalActors:new Map(),customPayloads:new Map()};
const number=(n,def=0)=>Number.isFinite(Number(n))?Number(n):def;
const MAX_ACTIONS=256,MAX_SIGNALS=64,MAX_JOBS=100;
// Where an FX appears: the middle of the object.
const fxCenter=(o,mode='2d')=>({x:number(o.x)+number(o.w,32)/2,y:number(o.y)+number(mode==='3d'?o.depth3d??o.h:o.h,32)/2,z:mode==='3d'?number(o.elevation3d)*64+number(o.h,64)*.55:0});
const distance=(a,b)=>Math.hypot((number(a.x)+number(a.w)/2)-(number(b.x)+number(b.w)/2),(number(a.y)+number(a.h)/2)-(number(b.y)+number(b.h)/2));
const safeSteps=steps=>Array.isArray(steps)?steps.slice(0,MAX_ACTIONS):[];
const safeConditions=conditions=>Array.isArray(conditions)?conditions.slice(0,MAX_ACTIONS):[];
let initializedBlueprints=new WeakSet();
export function resetSequences(){resetAtmosphere();resetLinkOffers();initializedBlueprints=new WeakSet();resetStandardComponents();resetEffectRenderers();resetPhysics2dUnity();resetBlueprintDebugger();sequenceRuntime.globals={};sequenceRuntime.messages=[];sequenceRuntime.time=0;sequenceRuntime.pressed.clear();sequenceRuntime.inside.clear();sequenceRuntime.fired.clear();sequenceRuntime.cooldowns.clear();sequenceRuntime.jobs=[];sequenceRuntime.signals=[];sequenceRuntime.trace=[];sequenceRuntime.errors=[];sequenceRuntime.observed.clear();sequenceRuntime.interactions=[];sequenceRuntime.signalActors.clear();sequenceRuntime.customPayloads.clear();resetGameSession();for(const v of gameProject.variables)if(safeKey(v.name))sequenceRuntime.globals[v.name]=coerceVariable(v.type,v.value)}
const signalListeners=new Set();
/** Observes every signal emitted (WarScript events, tools); returns the function that stops observing. */
export const addSequenceSignalListener=listener=>{signalListeners.add(listener);return ()=>signalListeners.delete(listener)};
export const emitSequenceSignal=(name,actorId=null)=>{const key=String(name||'').slice(0,60);if(sequenceRuntime.signals.length<MAX_SIGNALS){sequenceRuntime.signals.push(key);if(Number.isSafeInteger(actorId))sequenceRuntime.signalActors.set(key,actorId)}for(const listener of signalListeners)try{listener(key,actorId)}catch(error){console.warn('[WarLike] signal',error)}};
export function queueSequenceInteraction(actorId,targetId){if(![actorId,targetId].every(id=>Number.isSafeInteger(id)&&id>0)||sequenceRuntime.interactions.length>=8)return false;sequenceRuntime.interactions.push({actorId,targetId});return true}
export function chooseSequenceDialogue(index,options={}){if(!gameIsRunning())return false;const owner=gameSession.dialogue?.actorId,signals=chooseGameDialogue(index,options);if(!signals)return false;for(const signal of signals)emitSequenceSignal(signal,owner);return true}
/** The object id a runtime key belongs to: keys are « <id> », « <id>:extra:<n> », « <id>:blueprint:<component> », optionally
 *  behind a prefix (start:, busy:, inside-ok:, visible:…). @param {unknown} key */
const keyOwner=key=>Number(String(key).replace(/^[a-zA-Z-]+:/,'').split(':')[0]);
/** Forgets everything the sequence runtime keeps for objects that no longer exist (an unloaded scene).
 *  @param {number[]} ids */
export function purgeSequenceState(ids){
 const rt=sequenceRuntime,gone=new Set(ids);if(!gone.size)return 0;let purged=0;
 const before=rt.jobs.length;rt.jobs=rt.jobs.filter(job=>!gone.has(job.objectId));purged+=before-rt.jobs.length;
 for(const set of [rt.inside,rt.fired])for(const key of [...set])if(gone.has(keyOwner(key))){set.delete(key);purged++}
 for(const map of [rt.cooldowns,rt.observed,rt.customPayloads])for(const key of [...map.keys()])if(gone.has(keyOwner(key))){map.delete(key);purged++}
 for(const [signal,actor] of [...rt.signalActors])if(gone.has(actor)){rt.signalActors.delete(signal);purged++}
 const interactions=rt.interactions.length;rt.interactions=rt.interactions.filter(entry=>!(entry&&(gone.has(entry.objectId)||gone.has(entry.actorId))));purged+=interactions-rt.interactions.length;
 return purged;
}
export function sequenceEntries(owner){
 const entries=owner.sequence&&typeof owner.sequence==='object'?[{key:owner.id,sequence:owner.sequence}]:[];
 if(Array.isArray(owner.sequences))owner.sequences.slice(0,32).forEach((sequence,i)=>{if(sequence&&typeof sequence==='object')entries.push({key:owner.id+':extra:'+i,sequence})});
 // A component owns a serializable copy of an existing WarNode sequence.
 // Stable instance IDs keep pending jobs separate when attachments are reordered.
 const seen=new Set();
 if(Array.isArray(owner.blueprintComponents))for(const component of owner.blueprintComponents.slice(0,32)){
  if(!component||typeof component.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(component.id)||seen.has(component.id))continue;
  seen.add(component.id);
  if(component.enabled===false||!component.sequence||typeof component.sequence!=='object')continue;
  entries.push({key:owner.id+':blueprint:'+component.id,sequence:component.sequence});
 }
 return entries;
}
const jobSequence=(owner,job)=>sequenceEntries(owner).find(entry=>entry.key===(job.sequenceKey??owner.id))?.sequence;
export const conditionsPass=(conditions,owner,ctx,mode='all')=>mode==='any'?safeConditions(conditions).some(c=>c&&conditionPass(c,owner,ctx)):safeConditions(conditions).every(c=>c&&conditionPass(c,owner,ctx));
function traceAction(job,action,status='ok',message=''){
 const rt=sequenceRuntime;rt.trace.push({time:rt.time,objectId:job.objectId,sequenceKey:job.sequenceKey,functionId:job.frames?.at(-1)?.id||null,type:action.type,nodeId:action._nodeId||null,status,message});
 if(rt.trace.length>160)rt.trace.shift();
 if(status==='error'){rt.errors.push(rt.trace.at(-1));if(rt.errors.length>40)rt.errors.shift();gameSession.notice=message;gameSession.revision++}
}
// Vehicle commands act on the player, even when a Timeline signal (whose actor
// is the Director) started the sequence.
const isPlayerActor=o=>!!o&&(hasTag(o,'Player')||o.type==='player'||o.playable3d===true||!!o.controller3d||!!o.controller2d);
function drivingActor(ctx){return isPlayerActor(ctx.player)?ctx.player:(ctx.entities||[]).find(o=>isPlayerActor(o)&&o.enabled!==false)||null}
export function resolveSequenceTarget(step,owner,ctx){
 if(step.targetRef){try{return resolveObjectReference(step.targetRef,ctx)}catch{return null}}
 if(step.targetRole==='player')return ctx.player||null;
 // A group as the subject of a condition: its first member still in play. Actions reach every member (see execute).
 if(step.targetRole==='tag')return entitiesWithTag(ctx.entities,step.targetTag,{activeOnly:true})[0]||null;
 if(step.targetId!=null&&step.targetId!==''&&number(step.targetId)>0)return (ctx.entities||[]).find(entity=>entity.id===number(step.targetId))||null;
 return owner;
}
export function conditionPass(c,o,ctx){
 try{c=resolveBlueprintAction(c,{globals:sequenceRuntime.globals,locals:o.sequenceLocal||{},parameters:ctx.parameters||{},entities:ctx.entities,owner:o,player:ctx.player})}catch(error){if(!sequenceRuntime.errors.some(e=>e.objectId===o.id&&e.message===error.message))traceAction({objectId:o.id,sequenceKey:o.id},c,'error',error.message);return false}
 const target=resolveSequenceTarget(c,o,ctx);
 const inventoryTarget=c.targetRole||c.targetId?target:ctx.player;
 const compare=(a,b,op)=>op==='>'?number(a)>number(b):op==='<'?number(a)<number(b):op==='>='?number(a)>=number(b):op==='<='?number(a)<=number(b):op==='!='?String(a)!==String(b):String(a)===String(b);
 let pass=false;
 switch(c.type){
 case 'dataBoolean':pass=typedValue('boolean',c.value);break;
 case 'animatorStateIs':pass=target?._animatorFrame?.stateId===String(c.value);break;
 case 'always':pass=true;break;
 case 'timerRunning':pass=!!gameSession.timers[c.key]&&!gameSession.timers[c.key].expired;break;
 case 'timerExpired':pass=gameSession.timers[c.key]?.expired===true;break;
 case 'saveExists':pass=hasGameSlot(ctx,c.key||'quick');break;
 case 'variable':pass=compare(sequenceRuntime.globals[c.key],c.value,c.operator||'==');break;
 // RTS extension: stock and population of the team of the tested object.
 case 'localVariable':pass=compare(o.sequenceLocal?.[c.key],c.value,c.operator||'==');break;
 case 'distanceLess':pass=!!ctx.player&&distance(o,ctx.player)<Math.max(0,number(c.value,96));break;
 case 'distanceGreater':pass=!!ctx.player&&distance(o,ctx.player)>Math.max(0,number(c.value,96));break;
 case 'tagCountAtLeast':pass=countTag(ctx.entities,String(c.key??''))>=number(c.value,1);break;
 case 'tagNoneLeft':pass=countTag(ctx.entities,String(c.key??''))===0;break;
 case 'hasTag':pass=Array.isArray(o.tags)&&o.tags.includes(String(c.value??''));break;
 case 'randomChance':pass=Math.random()<Math.max(0,Math.min(1,number(c.value,.5)));break;
 case 'objectEnabled':pass=o.sequenceEnabled!==false;break;
 case 'tagMissing':pass=!Array.isArray(o.tags)||!o.tags.includes(String(c.value??''));break;
 case 'distanceToPointLess':pass=Math.hypot(number(o.x)-number(c.x),number(o.y)-number(c.y))<number(c.value,100);break;
 case 'distanceToPointGreater':pass=Math.hypot(number(o.x)-number(c.x),number(o.y)-number(c.y))>number(c.value,100);break;
 case 'gameTimeAbove':pass=number(sequenceRuntime.time)>number(c.value,10);break;
 case 'objectType':pass=String(o.type)===String(c.value);break;
 case 'hasComponent':pass=!!target&&safeKey(String(c.value||''))&&(c.value==='sequence'?!!target.sequence:target[String(c.value)]!=null&&target[String(c.value)]!==false);break;
 case 'isVisible':pass=!!target&&target.visible!==false&&target.sequenceEnabled!==false&&!target._sequenceDestroyed;break;
 case 'isPlayer':pass=!!target&&target===ctx.player;break;
 case 'keyHeld':pass=(ctx.keys instanceof Set)&&ctx.keys.has(String(c.key||'space').toLowerCase()==='space'?' ':String(c.key||'').toLowerCase());break;
 case 'distanceToObjectLess':case 'distanceToObjectGreater':{const other=c.otherRole==='player'||!(number(c.otherId)>0)?ctx.player:(ctx.entities||[]).find(e=>e.id===number(c.otherId));const d=other&&target?distance(target,other):Infinity;pass=!!other&&!!target&&(c.type==='distanceToObjectLess'?d<number(c.value,96):d>number(c.value,96));break}
 case 'directorPlaying':pass=!!target?.playableDirector&&directorState(target).playing===true;break;
 case 'aboveElevation':pass=!!target&&number(target.elevation3d)>number(c.value,0);break;
 case 'waraiActionIs':pass=!!target&&String(target._waraiAction||'')===String(c.value||'engage');break;
 case 'waraiSuppressed':pass=!!target&&target._waraiSuppressed===true;break;
 case 'waraiHasTarget':pass=!!target&&target._waraiTargetId!==null&&target._waraiTargetId!==undefined;break;
 case 'waraiLineOfSightClear':pass=!!target&&target._waraiLineOfSightClear===true;break;
 case 'waraiFiringLaneBlocked':pass=!!target&&target._waraiFiringLaneBlocked===true;break;
 case 'waraiRescuing':pass=!!target&&target._waraiRescuing===true;break;
 case 'entityExists':pass=(ctx.entities||[]).some(entity=>entity.id===number(c.value)||entity.name===String(c.value));break;
 default:pass=false;
 }
 return c.negate?!pass:pass;
}
export function chooseSequenceBranch(sequence,obj,ctx){
 if(!Array.isArray(sequence.branches)||!sequence.branches.length)return safeSteps(sequence.instructions);
 for(const branch of sequence.branches.slice(0,MAX_ACTIONS)){if(!branch||typeof branch!=='object')continue;if(conditionsPass(branch.conditions,obj,ctx,branch.conditionMode))return safeSteps(branch.instructions)}
 return safeSteps(sequence.elseInstructions);
}
const scopeFor=(job,owner,ctx={})=>({entities:ctx.entities,mode:ctx.mode,owner,player:ctx.player,globals:sequenceRuntime.globals,locals:job.frames?.at(-1)?.locals||owner.sequenceLocal||{},parameters:job.frames?.at(-1)?.parameters||{}});
function writeVariable(store,key,value,definitions,add=false){
 const type=definitions?.find(v=>v.name===key)?.type;
 if(add){if(type&&type!=='number')throw Error(key+' : addition réservée aux nombres.');value=number(store[key])+number(type?typedValue('number',value,key):value)}
 store[key]=type?typedValue(type,value,key):structuredClone(value);
}
function finishFunction(job,value,owner){
 const frame=job.frames?.at(-1);if(!frame)throw Error('Retour en dehors d’une fonction.');
 const result=frame.returnType==='void'?undefined:typedValue(frame.returnType,value,'Retour de '+frame.id);
 job.frames.pop();job.steps=frame.steps;job.index=frame.index;
 if(frame.resultKey&&frame.returnType!=='void'){if(!safeKey(frame.resultKey))throw Error('Nom de résultat invalide.');const local=job.frames?.at(-1)?.locals||(owner.sequenceLocal??={});const types=job.frames?.at(-1)?.localTypes||(owner.sequenceLocalTypes??={});writeVariable(local,frame.resultKey,result,types[frame.resultKey]?[{name:frame.resultKey,type:types[frame.resultKey]}]:[]);types[frame.resultKey]=frame.returnType}
}
// What a flow node needs at run time: insert steps next (consumed steps are dropped so that a loop keeps a short
// list), the locals that carry Index / Element / Is A, and the object's memory for Do Once / Flip Flop.
// Sequence: a Wait inside Then N (not the last) moves the rest of Then N to its own job, so that Then N+1 starts
// at once as in Unreal. Inside a function call the outputs stay one after the other.
// A value typed in a text field (not wired): « 12 » is a number, « true » / « false » booleans, the rest text.
const literalValue=(value,stored)=>stored?.$expr||stored?.$ref||typeof value!=='string'?value:value.trim()==='true'?true:value.trim()==='false'?false:value.trim()!==''&&Number.isFinite(Number(value))?Number(value):value;
function detachSequenceOutput(job){
 if(job.frames?.length||!(job.wait>0))return false;
 const end=job.steps.findIndex((step,i)=>i>=job.index&&step?.type==='_sequenceEnd');if(end<0)return false;
 const rt=sequenceRuntime;if(rt.jobs.length>=MAX_JOBS)return false;
 const rest=job.steps.slice(job.index,end);job.steps.splice(job.index,end-job.index+1);
 rt.jobs.push({objectId:job.objectId,playerId:job.playerId,sequenceKey:job.sequenceKey,runWhenPaused:job.runWhenPaused,steps:rest,origin:job.origin,index:0,wait:job.wait});
 job.wait=0;return true;
}
function flowEnv(job,entity,ctx){
 const insert=steps=>{job.steps.splice(0,job.index);job.index=0;if(job.steps.length+steps.length>1024)throw Error('Boucle trop volumineuse (1024 étapes en attente).');job.steps.splice(0,0,...steps)};
 return {insert,locals:job.frames?.at(-1)?.locals||(entity.sequenceLocal??={}),memory:(entity.sequenceLocal??={}),
  taggedIds:tag=>entitiesWithTag(ctx.entities,tag,{activeOnly:true}).slice(0,MAX_TAG_TARGETS).map(o=>o.id),truthy:v=>v===true,
  // Cast To: the object has the tag, carries the WarScript class, or has the component.
  cast:a=>{const id=a.object?.entityId,o=Number.isSafeInteger(id)?ctx.entities.find(e=>e.id===id&&!e._sequenceDestroyed):null;if(!o)return false;const name=String(a.value??'').trim();if(!name)return false;
   if(a.castKind==='script')return !!blueprintScripts.api?.find(o.id,name);if(a.castKind==='component')return safeKey(name)&&(o[name]!=null&&o[name]!==false||!!o.csharpComponents?.some(c=>c.kind===name));return hasTag(o,name)},
  test:condition=>resolveBlueprintValue(condition,scopeFor(job,entity,ctx))===true};
}
function execute(job,ctx,actionsLeft){
 if(job.playerId!=null){const player=ctx.entities.find(o=>o.id===job.playerId);if(!player){job.index=job.steps.length;return 0}ctx={...ctx,player}}
 const rt=sequenceRuntime,entity=ctx.entities.find(o=>o.id===job.objectId);
 if(!entity||!jobSequence(entity,job)||jobSequence(entity,job)?.enabled===false||entity.enabled===false||entity.sequenceEnabled===false||entity._sequenceDestroyed){job.index=job.steps.length;return 0}
 let count=0;
 while(job.index<job.steps.length&&count<actionsLeft){
  if(gameSession.phase!=='playing'&&!job.runWhenPaused)return count;
  const raw=job.steps[job.index];
  if(raw?.type==='_functionEnd'){job.index++;try{finishFunction(job,undefined,entity)}catch(error){traceAction(job,raw,'error',error.message);job.steps=[];job.index=0}continue}
  // Next turn of a For Loop / While Loop / For Each: counts in the budget, so a long loop goes on next frame.
  if(raw?.type==='_sequenceEnd'){job.index++;continue}
  if(raw?.type==='_loopNext'){job.index++;count++;try{loopNext(raw,flowEnv(job,entity,ctx))}catch(error){traceAction(job,raw,'error',error.message)}continue}
  const debugGraph=job.frames?.length?gameProject.functions.find(f=>f.id===job.frames.at(-1).id)?.graph:jobSequence(entity,job)?.graph;
  if(beforeBlueprintAction(job,raw,entity,{graph:debugGraph}))return count;
  job.index++;count++;let a;try{a=resolveBlueprintAction(raw,scopeFor(job,entity,ctx))}catch(error){traceAction(job,raw,'error',error.message);if(afterBlueprintAction(job,entity))return count;continue}
  if(!a||a.disabled||typeof a.type!=='string')continue;
  recordEngineEvent('blueprint',String(a.type)+' · '+String(entity.name||entity.id));
  const key=String(a.key||'score').slice(0,60),val=a.value;
  if(!safeKey(key)){traceAction(job,a,'error','Nom de variable réservé ou invalide');continue}
  // Target « every object with a tag »: the action is replaced by one copy per member, each aimed at
  // that member by ID, and they run next in scene order. An empty group is not an error: nothing to do.
  if(a.targetRole==='tag'){
   const members=entitiesWithTag(ctx.entities,a.targetTag,{activeOnly:true}).slice(0,MAX_TAG_TARGETS);
   traceAction(job,a);
   job.steps.splice(job.index,0,...members.map(member=>{const copy=structuredClone(raw);delete copy.targetRole;delete copy.targetTag;delete copy.targetRef;copy.targetId=member.id;return copy}));
   continue;
  }
  // A node removed from WarLike stays in the saved graph and is skipped (Play and export warn).
  if(removedBlueprintNode(a.type,'action')){traceAction(job,a,'skipped',removedBlueprintMessage(a.type,'action'));continue}
  const targetObject=resolveSequenceTarget(a,entity,ctx);
  if(!targetObject){traceAction(job,a,'error','Objet cible introuvable');continue}
  traceAction(job,a);
  try{switch(a.type){
  case 'callFunction':{
   const f=gameProject.functions?.find(f=>f.id===a.functionId);if(!f)throw Error('Fonction introuvable : '+String(a.functionId));
   job.frames??=[];if(job.frames.length>=16)throw Error('16 appels imbriqués maximum.');
   if(job.frames.some(frame=>frame.id===f.id))throw Error('Appel récursif interdit : '+f.id);
   const parameters={},scope=scopeFor(job,entity,ctx);for(const p of f.parameters||[]){if(!safeKey(p.name))throw Error('Paramètre invalide.');parameters[p.name]=typedValue(p.type,resolveBlueprintValue(Object.hasOwn(a.arguments||{},p.name)?a.arguments[p.name]:p.value,scope),p.name)}
   const steps=f.graph?compileGraph(f.graph,{nodeIds:true}).instructions:structuredClone(f.instructions||[]);if(steps.length>256)throw Error('Fonction trop longue.');
   job.frames.push({id:f.id,parameters,locals:{},localTypes:{},returnType:f.returnType||'void',resultKey:a.resultKey,steps:job.steps,index:job.index});job.steps=[...steps,{type:'_functionEnd'}];job.index=0;break;
  }
  case 'returnFunction':finishFunction(job,val,entity);break;
  case 'sequenceFlow':case 'forLoop':case 'whileLoop':case 'forEachWithTag':case 'doOnce':case 'flipFlop':case 'gate':case 'gateControl':case 'doOnceReset':case 'forEachArray':case 'castTo':startFlow(a,raw,flowEnv(job,entity,ctx));break;
  case 'callCustomEvent':{
   const name=String(val??'').trim();if(!name||name.length>40||!safeKey(name))throw Error('Nom d’événement invalide (40 caractères max).');
   const signal='custom:'+targetObject.id+':'+name,payload=literalValue(a.payload,raw.payload);if(payload!==''&&payload!==undefined&&payload!==null)rt.customPayloads.set(signal,structuredClone(payload));else rt.customPayloads.delete(signal);emitSequenceSignal(signal,ctx.player?.id);break;
  }
  case 'arrayAdd':case 'arrayRemoveAt':case 'arraySetAt':case 'arrayClear':{
   const store=a.scope==='global'?rt.globals:(job.frames?.at(-1)?.locals||(entity.sequenceLocal??={}));
   const list=Object.hasOwn(store,key)?store[key]:[];if(!Array.isArray(list))throw Error(key+' n’est pas un array.');
   const next=list.slice(),index=Math.trunc(number(a.index,0));
   const item=literalValue(val,raw.value);
   if(a.type==='arrayAdd'){if(next.length>=MAX_ARRAY_ITEMS)throw Error('Array limité à '+MAX_ARRAY_ITEMS+' éléments.');next.push(structuredClone(item))}
   if(a.type==='arrayRemoveAt'||a.type==='arraySetAt'){if(index<0||index>=next.length)throw Error('Index '+index+' hors de l’array ('+next.length+' éléments).');if(a.type==='arrayRemoveAt')next.splice(index,1);else next[index]=structuredClone(item)}
   if(a.type==='arrayClear')next.length=0;
   store[key]=typedValue('array',next,key);break;
  }
  case 'setScriptField':{const v=a.valueType==='number'&&typeof val==='string'?Number(val):a.valueType==='boolean'&&typeof val==='string'?val==='true':val;const script=scriptIdentifier(a.script,'Script'),name=scriptIdentifier(a.field,'Champ');withScripts(api=>api.setField(targetObject.id,script,name,toWarScript(v)));break}
  case 'callScriptMethod':{
   const args=val===undefined||val===null||val===''?[]:[toWarScript(val)];
   const script=scriptIdentifier(a.script,'Script'),method=scriptIdentifier(a.method,'Méthode'),result=withScripts(api=>api.call(targetObject.id,script,method,args));
   if(String(a.resultKey||'').trim()){const name=String(a.resultKey).trim();if(!safeKey(name))throw Error('Nom de résultat invalide.');const frame=job.frames?.at(-1),locals=frame?.locals||(entity.sequenceLocal??={});locals[name]=result===undefined||result===null?null:fromWarScript(result)}
   break;
  }
  case 'playAnimatorState':playAnimatorState(targetObject,String(val||'motion'),number(a.duration,1));break;
  case 'setAnimatorParameter':setAnimatorParameter(targetObject,String(a.key||''),a.valueType==='boolean'?val===true||val==='true':a.valueType==='string'?String(val):number(val));break;
  case 'gripEnabled':{if(![true,false,'true','false'].includes(val))throw Error('Booléen de prise requis.');applyGripCommand(targetObject,'SetGripEnabled',val===true||val==='true');break}
  case 'gripOffset':case 'gripRotation':{const values=[a.x,a.y,a.z].map(v=>typeof v==='number'||typeof v==='string'&&v.trim()?Number(v):NaN);applyGripCommand(targetObject,a.type==='gripOffset'?'SetGripOffset':'SetGripRotation',values);break}
  case 'gripWeight':case 'gripRotationWeight':{const value=typeof val==='number'||typeof val==='string'&&val.trim()?Number(val):NaN;applyGripCommand(targetObject,a.type==='gripWeight'?'SetGripWeight':'SetGripRotationWeight',value);break}
  case 'emitOwnedFx':if(targetObject.fxEmitter)emitFx(targetObject.fxEmitter.kind,fxCenter(targetObject,ctx.mode||'2d'),{...targetObject.fxEmitter,mode:ctx.mode||'2d',count:Math.max(1,Math.min(120,number(val,24))),ownerId:targetObject.id});break;
  case 'emitFx':emitFx(String(val||'energy'),fxCenter(targetObject,ctx.mode|| (targetObject.type==='mesh3d'?'3d':'2d')),{mode:ctx.mode|| (targetObject.type==='mesh3d'?'3d':'2d'),color:a.color,scale:Math.max(.1,Math.min(8,number(a.scale,1))),count:24,ring:true});break;
  case 'message':rt.messages.push({text:String(val||'Action exécutée').slice(0,160),ttl:3});break;
  // Plays a one-shot sound (synthesized tone or recorded asset). Silent until the player has interacted (browser rule).
  case 'playSound':{const name=String(val||'').trim();if(!knownSound(name))throw Error('Son inconnu : '+(name||'(vide)'));playSound(name,{gain:Number.isFinite(Number(a.gain))?Math.max(0,Math.min(2,Number(a.gain))):1});rt.sounds=(rt.sounds||0)+1;break}
  // Offers a web link: the player opens it (click or O). https only; the host is shown.
  case 'openLink':{const offer=offerLink(val,{label:a.label});if(!offer)throw Error('Lien web invalide : adresse https requise');rt.messages.push({text:('Lien · '+offer.host+' — touche O pour ouvrir').slice(0,160),ttl:4});break}
  case 'setVariable':writeVariable(rt.globals,key,val??0,[...gameProject.variables,...(jobSequence(entity,job)?.graph?.variables||[])]);break;
  case 'addVariable':writeVariable(rt.globals,key,val,[...gameProject.variables,...(jobSequence(entity,job)?.graph?.variables||[])],true);break;
  case 'setLocal':{const frame=job.frames?.at(-1),locals=frame?.locals||(entity.sequenceLocal??={}),types=frame?.localTypes||(entity.sequenceLocalTypes??={});const type=types[key]||a.valueType;writeVariable(locals,key,val??0,type?[{name:key,type}]:[]);if(type)types[key]=type;break}
  case 'addLocal':{const frame=job.frames?.at(-1),locals=frame?.locals||(entity.sequenceLocal??={}),types=frame?.localTypes||entity.sequenceLocalTypes||{};writeVariable(locals,key,val,types[key]?[{name:key,type:types[key]}]:[],true);break}
  case 'moveObject':{const target=targetObject;target.x+=number(a.x);target.y+=number(a.y);break}
  case 'teleportObject':{const target=targetObject;target.x=number(a.x,target.x);target.y=number(a.y,target.y);break}
  case 'setAnimation':{const target=targetObject;target.animation=String(val||'idle').slice(0,64);break}
  case 'setColor':if(/^#[a-f0-9]{6}$/i.test(String(val))){entity.color=val;entity.colorCustomized=true}break;
  case 'enableObject':{const target=targetObject;target.sequenceEnabled=val!==false&&String(val)!=='false';break}
  case 'emitSignal':emitSequenceSignal(val||key,ctx.player?.id);break;
  case 'destroyObject':targetObject._sequenceDestroyed=true;bumpSceneVersion();break;
  case 'setTag':targetObject.tags=Array.from(new Set([...(Array.isArray(targetObject.tags)?targetObject.tags:[]),String(val??key).slice(0,60)]));bumpSceneVersion();break;
  case 'removeTag':targetObject.tags=(targetObject.tags||[]).filter(tag=>tag!==String(val??key));bumpSceneVersion();break;
  case 'setPosition':targetObject.x=number(a.x,targetObject.x);targetObject.y=number(a.y,targetObject.y);break;
  case 'setRotation':targetObject.rotation=number(val);break;
  case 'setScale':targetObject.scale=Math.max(.01,number(val,1));break;
  case 'setVisibility':targetObject.visible=val!==false&&String(val)!=='false';break;
  case 'setCollision':targetObject.collision3d=val!==false&&String(val)!=='false';for(const key of ['collider2d','boxCollider2d','circleCollider2d','capsuleCollider2d','compositeCollider2d','customCollider2d','tilemapCollider2d'])if(targetObject[key]&&typeof targetObject[key]==='object')targetObject[key].enabled=targetObject.collision3d;break;
  case 'setLight':targetObject.lightEnabled=val!==false&&String(val)!=='false';break;
  case 'setAudio':targetObject.audioEnabled=val!==false&&String(val)!=='false';break;
  case 'branch':{const yes=conditionsPass((a.conditions||[]).map(c=>resolveBlueprintAction(c,scopeFor(job,entity,ctx))),{...entity,sequenceLocal:scopeFor(job,entity,ctx).locals},ctx,a.conditionMode);const steps=safeSteps(yes?a.thenInstructions:a.elseInstructions);if(job.steps.length+steps.length>1024)throw Error('Branche trop volumineuse');job.steps.splice(job.index,0,...structuredClone(steps));break}
  case 'startTimer':startTimer(key,number(val,10));break;
  case 'stopTimer':delete gameSession.timers[key];break;
  case 'saveGame':saveGameSlot({...ctx,globals:rt.globals,fired:rt.fired},a.key?key:'quick');emitSequenceSignal('game:saved');break;
  case 'loadGame':queueLoadGame(ctx,a.key?key:'quick');return count;
  case 'unloadScene':{ensureSceneSet(ctx.entities);const hit=loadedScenes().reverse().find(i=>i.sceneId===String(val||key));if(!hit)throw Error('Scène non chargée : '+String(val||key));queueUnloadScene(hit.key,ctx.entities);return count}
  case 'loadScene':queueScene(String(val||key),{...a,mode:a.mode==='additive'?'additive':'single'});return count;
  case 'pauseGame':setGamePhase('paused');return count;
  case 'resumeGame':setGamePhase('playing');break;
  case 'spawnObject':{const template=ctx.entities.find(o=>o.id===number(val));if(!template)throw Error('Objet modèle introuvable');if(ctx.entities.length>=10000)throw Error('Limite de 10000 objets atteinte');const copy=structuredClone(template);copy.id=ctx.allocateId?ctx.allocateId():Math.max(0,...ctx.entities.map(o=>o.id))+1;copy.name=String(a.name||template.name+' · instance');copy.x=number(a.x,template.x+40);copy.y=number(a.y,template.y);copy.playable3d=false;delete copy._sequenceDestroyed;delete copy.sequenceLocal;delete copy.sequenceLocalTypes;ctx.entities.push(copy);break}
 case 'socketAttach':callSocket2dScript(entity,ctx,'Socket.Attach',[targetObject.id,number(a.otherId)>0?number(a.otherId):entity.id,String(val??''),...(a.rotationOffset===undefined||a.rotationOffset===''?[]:[number(a.rotationOffset)])]);break;
 case 'socketDetach':callSocket2dScript(entity,ctx,'Socket.Detach',[targetObject.id]);break;
 // FP.04 Destination Ghost Preview (WarNode): the same tools as C#, WarScript and JavaScript, on the live mouse.
 // FP.06 Placement Ghost Preview (WarNode): a ghost of an object under the mouse, placed on Confirm.
 case 'previewPlacementAtPointer':case 'confirmPlacement':case 'cancelPlacement':{
  const live=scriptPointerContext();if(!live)throw Error('Souris et caméra du jeu disponibles en Play seulement.');
  if(a.type==='confirmPlacement'){callPreviewFromJs(entity,live,'Placement.Confirm',[]);break}
  if(a.type==='cancelPlacement'){callPreviewFromJs(entity,live,'Placement.Cancel',[]);break}
  const hit=pointerSnapshot(live)?.ground;if(!hit)break;
  // Height: empty = on whatever is under the mouse (stacking is then the game's choice); a number = on that height.
  const fixed=String(a.height??'').trim()!==''&&Number.isFinite(Number(a.height)),ground=fixed&&ctx.mode==='3d'?{...hit,y:Number(a.height)}:hit;
  callPreviewFromJs(entity,live,'Placement.Preview',[Math.trunc(Number(a.otherId)||0),{position:ground,rotation:Number(a.rotation)||0,grid:Math.max(0,Number(a.grid)||0)}]);break;
 }
 case 'selectInDragRect':case 'previewGroupAtPointer':case 'confirmGroupDestination':case 'cancelGroupDestination':{
  const live=scriptPointerContext();if(!live)throw Error('Souris et caméra du jeu disponibles en Play seulement.');
  if(a.type==='confirmGroupDestination'){callPreviewFromJs(entity,live,'Navigation.ConfirmGroupDestination',[]);break}
  if(a.type==='cancelGroupDestination'){callPreviewFromJs(entity,live,'Navigation.CancelGroupDestination',[]);break}
  const snap=pointerSnapshot(live),button=Math.max(0,Math.min(2,Math.trunc(Number(a.button??(a.type==='selectInDragRect'?0:1)))||0));if(!snap)break;
  const tagged=(/** @type {string} */tag)=>ctx.entities.filter((/** @type {any} */o)=>Array.isArray(o.tags)&&o.tags.includes(tag)&&o.enabled!==false&&!o._sequenceDestroyed);
  if(a.type==='selectInDragRect'){
   const from=snap.pressedAt[button]||snap.position,to=snap.position,mark=String(a.selectTag||'Selected').slice(0,60),inside=[];
   for(const o of tagged(String(a.value||'Unit'))){const q=screenPositionOf(live,o),hit=!!q&&q.x>=Math.min(from.x,to.x)&&q.x<=Math.max(from.x,to.x)&&q.y>=Math.min(from.y,to.y)&&q.y<=Math.max(from.y,to.y);
    o.tags=hit?[...new Set([...(o.tags||[]),mark])]:(o.tags||[]).filter((/** @type {string} */t)=>t!==mark);if(hit)inside.push(o.id)}
   callPreviewFromJs(entity,live,'Markers.Rings',[inside,String(a.color||'#f2e3a0')]);break;
  }
  const anchor=snap.groundAt[button],now=snap.ground,group=tagged(String(a.value||'Selected')).map((/** @type {any} */o)=>o.id);
  if(!anchor||!group.length)break;
  const three=ctx.mode==='3d',dx=now?now.x-anchor.x:0,dz=now?(three?now.z-anchor.z:now.y-anchor.y):0,drag=Math.hypot(dx,dz)>=Math.max(0,Number(a.dragMin??.75));
  const forward=drag?(three?{x:dx,y:0,z:dz}:{x:dx,y:dz,z:0}):{x:0,y:0,z:0};
  callPreviewFromJs(entity,live,'Navigation.PreviewGroupDestination',[group,{center:anchor,shape:String(a.shape||'line'),spacing:Number(a.spacing??1.4),forward}]);break;
 }
 case 'socketRead':{const prefix=String(a.resultKey||'socket').trim();if(!safeKey(prefix))throw Error('Nom de résultat invalide.');const pose=socketPose2d(ctx.entities,number(a.otherId)>0?number(a.otherId):targetObject.id,String(val??''));const locals=job.frames?.at(-1)?.locals||(entity.sequenceLocal??={});locals[prefix+'_exists']=!!pose;locals[prefix+'_x']=pose?pose.x/64:0;locals[prefix+'_y']=pose?pose.y/64:0;locals[prefix+'_rotation']=pose?pose.angle:0;break}
 case 'lookAtObject':{const other=a.otherRole==='player'||!(number(a.otherId)>0)?ctx.player:ctx.entities.find(o=>o.id===number(a.otherId));if(!other||other===targetObject)throw Error('Cible du regard introuvable');const dx=(number(other.x)+number(other.w)/2)-(number(targetObject.x)+number(targetObject.w)/2),dy=(number(other.y)+number(other.h)/2)-(number(targetObject.y)+number(targetObject.h)/2);if(Math.hypot(dx,dy)>1e-6)targetObject.rotation=Math.atan2(dx,-dy)*180/Math.PI+number(val);break}
 case 'rotateBy':targetObject.rotation=number(targetObject.rotation)+number(val,90);break;
 case 'translateBy':{const r=number(targetObject.rotation)*Math.PI/180,forward=number(a.y),right=number(a.x);targetObject.x=number(targetObject.x)+Math.sin(r)*forward+Math.cos(r)*right;targetObject.y=number(targetObject.y)-Math.cos(r)*forward+Math.sin(r)*right;break}
 case 'toggleVisibility':targetObject.visible=targetObject.visible===false;break;
 case 'toggleActive':targetObject.sequenceEnabled=targetObject.sequenceEnabled===false;break;
 case 'addForce':case 'setVelocity':{
  const is3d=ctx.mode==='3d'||targetObject.type==='mesh3d',set=a.type==='setVelocity',change=set||a.forceMode==='velocityChange';
  if(is3d){const rb=targetObject.rigidbody3d;if(!rb||rb.enabled===false||rb.kinematic)throw Error('Rigidbody 3D dynamique requis');if(set){rb.vx=number(a.x)*64;rb.vz=number(a.y)*64;rb.vy=number(a.up)}else if(change){rb.vx=number(rb.vx)+number(a.x)*64;rb.vz=number(rb.vz)+number(a.y)*64;rb.vy=number(rb.vy)+number(a.up)}else applyImpulse3d(targetObject,number(a.x)*64,number(a.up),number(a.y)*64)}
  else{const rb=targetObject.rigidbody2d;if(!rb||rb.enabled===false||(rb.bodyType&&rb.bodyType!=='dynamic'))throw Error('Rigidbody 2D dynamique requis');const mass=change?1:Math.max(.001,number(rb.mass,1));if(set){rb.vx=number(a.x);rb.vy=number(a.y)}else{rb.vx=number(rb.vx)+number(a.x)/mass;rb.vy=number(rb.vy)+number(a.y)/mass}}
  break;
 }
 case 'debugLog':{const text=String(val??'').slice(0,240);globalThis.console?.info?.('[WarLike Blueprint]',entity.name||entity.id,text);rt.trace.at(-1).message=text;break}
 case 'waitRandom':{const lo=Math.max(0,number(a.min,.5)),hi=Math.max(lo,number(a.max,2));job.wait=Math.min(120,lo+Math.random()*(hi-lo));if(detachSequenceOutput(job))continue;afterBlueprintAction(job,entity);return count}
 case 'restartSequence':if(!Array.isArray(job.origin))throw Error('Redémarrage indisponible pour cette séquence');job.steps=structuredClone(job.origin);job.index=0;job.frames=[];job.wait=0;return count;
 case 'stopSequence':job.steps=[];job.index=0;job.frames=[];return count;
 // RTS extension: production queue of a building, stock of the target's team.
 case 'volumeWeight':if(!targetObject.volume)throw Error('Volume requis sur la cible');fadeVolume(targetObject,number(val),number(a.duration));break;
 // Weather: on the target if it carries the component, else on the scene's weather.
 case 'weatherSet':{const owner=targetObject.weather?targetObject:weatherOwner(ctx.entities);if(!owner)throw Error('Aucun composant Weather dans la scène');if(!weatherTypes.includes(String(a.key)))throw Error('Temps inconnu : '+String(a.key));setWeather(owner,String(a.key),a.value===undefined||a.value===''?null:number(val),a.duration===undefined||a.duration===''||number(a.duration)<0?null:number(a.duration));break}
 case 'timeSet':lighting.hour=((number(val)%24)+24)%24;break;
 case 'environmentSet':setEnvironment(ctx.entities,String(a.key),number(val),{clock:lighting,playing:!!ctx.playing});break;
 case 'environmentSwitch':setEnvironmentSwitch(ctx.entities,String(a.key),val===true||val==='true'||number(val)===1);break;
 case 'hazeColorSet':setHazeColor(ctx.entities,String(val));break;
 case 'proceduralSet':setProceduralValue(targetObject,String(a.key),number(val));break;
 case 'waraiSetSquad':case 'waraiSetRole':case 'waraiSetFormation':case 'waraiSetEnabled':case 'waraiSuppress':case 'waraiClearSuppression':case 'waraiSetPatrol':{
  const cfg=targetObject.waraiAgent;
  if(!cfg||typeof cfg!=='object')throw Error('Composant WarAI Agent requis sur la cible');
  const roles=['auto','leader','assault','support','marksman'],formations=['none','line','column','wedge','grid'];
  if(a.type==='waraiSetSquad'){cfg.squadId=String(val??'').trim();const role=String(a.role||'auto');if(!roles.includes(role))throw Error('Rôle WarAI invalide : '+role);cfg.squadRole=role}
  if(a.type==='waraiSetRole'){const role=String(val||'auto');if(!roles.includes(role))throw Error('Rôle WarAI invalide : '+role);cfg.squadRole=role}
  if(a.type==='waraiSetFormation'){const formation=String(val||'none');if(!formations.includes(formation))throw Error('Formation WarAI invalide : '+formation);cfg.squadFormation=formation}
  if(a.type==='waraiSetEnabled')cfg.enabled=val!==false&&String(val)!=='false';
  if(a.type==='waraiSuppress'){targetObject._waraiSuppression=Math.max(0,Math.min(1,number(targetObject._waraiSuppression)+Math.max(0,Math.min(1,number(val,.5)))));targetObject._waraiSuppressed=targetObject._waraiSuppression>=number(cfg.suppressionThreshold,.6)}
  if(a.type==='waraiClearSuppression'){targetObject._waraiSuppression=0;targetObject._waraiSuppressed=false}
  if(a.type==='waraiSetPatrol'){cfg.patrolPoints=String(val??'');cfg.patrolEnabled=cfg.patrolPoints.trim()!==''}
  break;
 }
 case 'playParticles':case 'stopParticles':case 'emitParticles':if(!targetObject.particleSystem)throw Error('Particle System requis sur la cible');if(a.type==='playParticles')playParticleSystem(targetObject);else if(a.type==='stopParticles')stopParticleSystem(targetObject);else emitParticles(targetObject,Math.max(1,Math.min(1600,Math.round(Number.isFinite(Number(val))?Number(val):10))));break;
 case 'playVideo':case 'pauseVideo':case 'stopVideo':if(!targetObject.videoPlayer)throw Error('Video Player requis sur la cible');targetObject._videoCommand=a.type==='playVideo'?'play':a.type==='pauseVideo'?'pause':'stop';break;
 case 'skipDirector':if(!skipDirector(targetObject,emitSequenceSignal))break;break;
 case 'playDirector':if(!playDirector(targetObject,{restart:val===true||String(val)==='true'}))throw Error('Playable Director requis sur la cible');break;
 case 'pauseDirector':if(!pauseDirector(targetObject))throw Error('Playable Director requis sur la cible');break;
 case 'stopDirector':if(!stopDirector(targetObject))throw Error('Playable Director requis sur la cible');break;
  case 'wait':job.wait=Math.min(120,Math.max(0,number(val,.5)));if(detachSequenceOutput(job))continue;afterBlueprintAction(job,entity);return count;
  default:traceAction(job,a,'error','Instruction inconnue : '+a.type);
  }}catch(error){traceAction(job,a,'error',String(error.message||error))}
  if(afterBlueprintAction(job,entity)||blueprintDebugger.paused)return count;
 }
 return count;
}
export function updateSequences(dt,ctx){
 if(!ctx?.playing)return;
 const rt=sequenceRuntime;
 if(blueprintDebugger.paused){
  if(blueprintDebugger.step){const job=blueprintDebugger.current?.job||rt.jobs[0];if(job&&rt.jobs.includes(job)){execute(job,ctx,1);if(blueprintDebugger.step)afterBlueprintAction(job,ctx.entities.find(o=>o.id===job.objectId));rt.jobs=rt.jobs.filter(j=>j.index<j.steps.length)}else{blueprintDebugger.paused=false;updateSequences(0,ctx);blueprintDebugger.paused=true;blueprintDebugger.step=false}}
  return;
 }
 ctx={...ctx,globals:rt.globals,fired:rt.fired,signals:rt.signals,signalActors:rt.signalActors};
 const change=applySessionChange(ctx);
 if(change?.kind==='unload'){
  // Objects left through the destroy path. What the scene owned in the sequence runtime goes with it: no job, cooldown,
  // trigger or signal state is kept for an id that no longer exists (nothing leaks, nothing retargets a later object).
  purgeSequenceState(change.removed);
  // Cosmetic particles owned by an unloaded object would otherwise keep drawing until they expire (read-only use of the FX runtime).
  {const gone=new Set(change.removed);fxRuntime.particles=fxRuntime.particles.filter(p=>p.ownerId==null||!gone.has(p.ownerId))}
  for(const hit of change.dangling||[])ctx.log?.('Référence retirée : l’objet '+hit.ownerId+' visait l’objet '+hit.targetId+' d’une scène déchargée ('+hit.path+').','warning',ctx.entities.find((/** @type {any} */o)=>o.id===hit.ownerId)||{});
  emitSequenceSignal('scene:unloaded');ctx.onSceneChange?.(change);return;
 }
 if(change?.kind==='additive'){
  // Another scene joins the running ones: nothing of theirs is reset (jobs, signals, triggers, cooldowns, camera).
  // The new objects have new ids, so their « start » Blueprints run on their own; the scene announces itself.
  emitSequenceSignal('scene:loaded');ctx.onSceneChange?.(change);return;
 }
 if(change){
  rt.interactions=[];rt.signals=change.sequenceSignals?.queue||[];rt.signalActors=new Map(change.sequenceSignals?.actors||[]);
  rt.time=gameSession.elapsed;rt.jobs=[];rt.inside.clear();rt.cooldowns.clear();rt.observed.clear();rt.fired=new Set(change.fired||[]);
  if(change.kind==='restore')for(const o of ctx.entities)for(const entry of sequenceEntries(o))if(entry.sequence.event==='start')rt.cooldowns.set('start:'+entry.key,Infinity);
  // A persistent object has already started: its « start » Blueprints do not run again in each new scene.
  if(change.persistent?.length){const carried=new Set(change.persistent);for(const o of ctx.entities)if(carried.has(o.id))for(const entry of sequenceEntries(o))if(entry.sequence.event==='start')rt.cooldowns.set('start:'+entry.key,Infinity)}
  emitSequenceSignal(change.kind==='restore'?'game:loaded':'scene:loaded');
  // The load boundary is observable before the next gameplay/physics frame.
  // This allows editor tooling and export tests to inspect the exact restored
  // state rather than measuring it after a variable amount of simulation.
  if(change.kind==='restore')globalThis.document?.dispatchEvent(new Event('warlike:save-restored'));
  ctx.onSceneChange?.(change);ctx.pressedKeys?.clear();return;
 }
 const running=gameIsRunning();dt=running?Math.min(.1,Math.max(0,number(dt))):0;rt.time+=dt;
 for(const signal of tickGameSession(dt))emitSequenceSignal(signal);
 // activeInHierarchy: children of an inactive GameObject are inactive too.
 if(ctx?.playing)syncActiveHierarchy(ctx.entities);
 // Unity standard components (Constraints, Constant Force, Playable Director)
 // run before triggers so Timeline signals are observed in the same frame.
 updateStandardComponents(dt,ctx,{emitSignal:emitSequenceSignal});
 updateEffectRenderers(dt,ctx);
 updateVolumeFades(ctx.entities,dt);
 updateWeather(dt,ctx,{globals:rt.globals,emitSignal:emitSequenceSignal});if(ctx.playing)syncSkyClock(ctx.entities,lighting,true,dt);publishSky(ctx,lighting.hour,periodAt(lighting.hour),{globals:rt.globals,emitSignal:emitSequenceSignal});
 const keys=ctx.keys instanceof Set?ctx.keys:new Set(),player=ctx.player||null,objects=Array.isArray(ctx.entities)?ctx.entities:[];
 const signals=rt.signals.splice(0,MAX_SIGNALS),signalActors=new Map(rt.signalActors),interactions=rt.interactions.splice(0,8);rt.signalActors.clear();let budget=MAX_ACTIONS;
 // Values sent with this frame's Custom Events (a call made during this frame waits for the next one).
 const payloads=new Map();for(const signal of signals)if(signal.startsWith('custom:')&&rt.customPayloads.has(signal)){payloads.set(signal,rt.customPayloads.get(signal));rt.customPayloads.delete(signal)}
 for(const owner of objects)if(!initializedBlueprints.has(owner)){initializeBlueprintVariables(owner,{preserveRuntime:true});initializedBlueprints.add(owner)}
 // Only jobs suspended before this frame spend dt. Newly started Wait actions
 // must receive their full requested delay, even on the first frame.
 // A trailing Wait keeps an On Update sequence busy until it elapses.
 const holdTrailingWait=job=>{if(job.wait>1e-9)rt.cooldowns.set('busy:'+job.sequenceKey,rt.time+job.wait)};
 const pendingJobs=running?rt.jobs.splice(0):[];
 for(const job of pendingJobs){
  const owner=objects.find(o=>o.id===job.objectId);
  if(!owner||!jobSequence(owner,job)||jobSequence(owner,job)?.enabled===false||owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  job.wait=Math.max(0,job.wait-dt);
  if(!blueprintDebugger.paused&&job.wait<=1e-9&&budget>0)budget-=execute(job,ctx,budget)||0;
  if(job.index<job.steps.length)rt.jobs.push(job);else holdTrailingWait(job);
 }
 const start=(o,s,id,actor=player)=>{
  const eventCtx={...ctx,player:actor};
  if(gameSession.phase!=='playing'&&!s.runWhenPaused)return;
  if(rt.jobs.length>=MAX_JOBS||budget<=0)return;
  if(s.once&&rt.fired.has(id))return;
  if(Array.isArray(s.graph?.variables))for(const v of s.graph.variables.slice(0,128)){if(v&&safeKey(v.name)&&!(v.name in rt.globals))rt.globals[v.name]=coerceVariable(v.type,v.value)}
  const basePassed=conditionsPass(s.conditions,o,eventCtx,s.conditionMode);
  if(!basePassed&&!Array.isArray(s.elseInstructions)){if(o.adventureInteractable?.lockedHint)rt.messages.push({text:String(o.adventureInteractable.lockedHint).slice(0,160),ttl:3});return;}
  rt.fired.add(id);const steps=safeSteps(basePassed?chooseSequenceBranch(s,o,eventCtx):s.elseInstructions);
  const job={objectId:o.id,playerId:objects.some(o=>o===actor)?actor.id:undefined,sequenceKey:id,runWhenPaused:s.runWhenPaused===true,steps:structuredClone(steps),origin:structuredClone(steps),index:0,wait:0};
  if(!blueprintDebugger.paused)budget-=execute(job,ctx,budget)||0;
  if(job.index<job.steps.length)rt.jobs.push(job);else holdTrailingWait(job);
 };
 for(const o of objects){
  if(!o||typeof o!=='object')continue;
  for(const {sequence:s,key:sequenceKey} of sequenceEntries(o)){if(o.enabled===false||s.enabled===false||o.sequenceEnabled===false||o._sequenceDestroyed)continue;
  const isInside=!!player&&distance(o,player)<=Math.max(0,number(s.radius,96));
  const wasInside=rt.inside.has(sequenceKey);if(isInside)rt.inside.add(sequenceKey);else rt.inside.delete(sequenceKey);
  if(!running&&!s.runWhenPaused)continue;
  const k=String(s.key||'e').toLowerCase();let newKey=ctx.pressedKeys?.has(k)||(keys.has(k)&&!rt.pressed.has(k));
  if(s.event==='interact'&&k==='e'){
   const current=resolveInputKeys(player,keys),previous=resolveInputKeys(player,rt.pressed),pressed=resolveInputKeys(player,ctx.pressedKeys||new Set());
   newKey=pressed.has('e')||(current.has('e')&&!previous.has('e'));
  }
  let trigger=false,eventPlayer=player;
  switch(s.event){
  case 'start':trigger=!rt.cooldowns.has('start:'+sequenceKey);rt.cooldowns.set('start:'+sequenceKey,Infinity);break;
  // An explicit request (touch button, co-op partner) fires the interaction of that object for that actor.
  case 'interact':{const request=interactions.find(r=>r.targetId===o.id);if(request)eventPlayer=objects.find(p=>p.id===request.actorId)||player;trigger=!!request||isInside&&newKey;break}
  case 'keyDown':trigger=newKey;break;
  // Mouse buttons in the game view (Unity numbers: 0 left, 1 right, 2 middle), as Input.GetMouseButtonDown / … / Up.
  case 'mouseDown':case 'mouseHeld':case 'mouseUp':{
   const b=Math.max(0,Math.min(4,Math.trunc(Number(s.key)||0)));
   trigger=s.event==='mouseHeld'?pointerState.buttons.has(b):s.event==='mouseDown'?pointerState.pressed.has(b):pointerState.released.has(b);break;
  }
  case 'actionDown':case 'actionHeld':case 'actionUp':{
   const name=String(s.key||''),held=inputActionPressed(o,name,keys),before=inputActionPressed(o,name,rt.pressed),edge=inputActionPressed(o,name,ctx.pressedKeys);
   trigger=s.event==='actionHeld'?held:s.event==='actionDown'?!before&&(held||edge):!held&&(before||edge);break;
  }
  case 'enter':{
   // A gate can become valid while the player remains inside (e.g. mounting
   // a car). Retry until it succeeds; rejected conditions never consume 'once'.
   const conditions=safeConditions(s.conditions);
   const allowed=conditionsPass(conditions,o,ctx,s.conditionMode);
   const key='inside-ok:'+sequenceKey;
   const already=rt.cooldowns.get(key)===true;
   trigger=isInside&&allowed&&!already&&(!wasInside||conditions.length>0);
   if(!isInside||!allowed)rt.cooldowns.delete(key);
   else if(trigger)rt.cooldowns.set(key,true);
   break;
  }
  case 'exit':trigger=!isInside&&wasInside;break;
  case 'triggerEnter2d':case 'triggerStay2d':case 'triggerExit2d':
  case 'collisionEnter2d':case 'collisionStay2d':case 'collisionExit2d':{
   const triggerType=s.event.startsWith('trigger')?'trigger':'collision';
   const stage=s.event.endsWith('Enter2d')?'enter':s.event.endsWith('Stay2d')?'stay':'exit';
   const signal='physics2d:'+triggerType+':'+stage+':'+o.id;
   trigger=signals.includes(signal);
   if(trigger&&signalActors.has(signal))eventPlayer=objects.find(p=>p.id===signalActors.get(signal))||player;
   break;
  }
  case 'update':trigger=!rt.jobs.some(job=>job.objectId===o.id&&job.sequenceKey===sequenceKey)&&!(rt.time<(rt.cooldowns.get('busy:'+sequenceKey)??-Infinity));break;
  case 'keyUp':{const name=k==='space'?' ':k;trigger=rt.pressed.has(name)&&!keys.has(name);break}
  case 'becameVisible':case 'becameInvisible':{const visible=o.visible!==false,key='visible:'+sequenceKey,previous=rt.observed.get(key);trigger=previous!==undefined&&previous!==visible&&visible===(s.event==='becameVisible');rt.observed.set(key,visible);break}
  case 'directorStopped':trigger=signals.includes('director:'+(number(s.signal)>0?number(s.signal):o.id)+':stopped');break;
  case 'customEvent':{const name='custom:'+o.id+':'+String(s.signal||'');trigger=signals.includes(name);
   // Its value (« Valeur de l’événement ») goes to the object's locals before the event runs.
   if(trigger)(o.sequenceLocal??={})['flow:event:payload']=payloads.has(name)?structuredClone(payloads.get(name)):null;
   if(trigger&&signalActors.has(name))eventPlayer=objects.find(p=>p.id===signalActors.get(name))||player;break}
  case 'signal':trigger=signals.includes(String(s.signal||''));if(trigger&&signalActors.has(String(s.signal||'')))eventPlayer=objects.find(p=>p.id===signalActors.get(String(s.signal||'')))||player;break;
  case 'variableChanged':{const value=rt.globals[s.variable||'score'],previous=rt.observed.get(sequenceKey);trigger=rt.observed.has(sequenceKey)&&previous!==value;rt.observed.set(sequenceKey,value);break}
  case 'timerExpired':trigger=signals.includes('timer:'+String(s.signal||s.variable||''));break;
  case 'interval':{const key='interval:'+sequenceKey,next=rt.cooldowns.get(key)??(rt.time+Math.max(.1,number(s.interval,2)));trigger=rt.time>=next;if(trigger||!rt.cooldowns.has(key))rt.cooldowns.set(key,rt.time+Math.max(.1,number(s.interval,2)));break}
  }
  if(trigger)start(o,s,sequenceKey,eventPlayer);
 }
 }
 for(const k of Array.from(rt.pressed))if(!keys.has(k))rt.pressed.delete(k);
 for(const k of keys)rt.pressed.add(k);
 ctx.pressedKeys?.clear();
 rt.jobs=rt.jobs.filter(j=>j.index<j.steps.length);
 rt.messages=rt.messages.filter(m=>(m.ttl-=dt)>0);
 // Remove objects only after action execution, never while iterating triggers.
 for(let i=objects.length-1;i>=0;i--)if(objects[i]._sequenceDestroyed)objects.splice(i,1);
}

export function drawSequenceMessages(ctx,width,height){
 if(!sequenceRuntime.messages.length||gameSession.dialogue)return;
 // Objectives already have a HUD. Keep one readable toast at the edge of the
 // playfield instead of stacking stretched text across the character.
 const labels=new Set(Object.values(gameSession.objectives).map(o=>o.label));
 const message=sequenceRuntime.messages.filter(m=>!labels.has(m.text)).at(-1);if(!message)return;
 ctx.save();ctx.font='12px system-ui';ctx.textAlign='left';
 const boxWidth=Math.max(40,Math.min(560,width-24)),lines=[];let line='';
 for(const word of message.text.split(/\s+/)){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>boxWidth-24){lines.push(line);line=word}else line=next}if(line)lines.push(line);
 const visible=lines.slice(0,3),boxHeight=visible.length*17+16,x=(width-boxWidth)/2,y=height-boxHeight-12;
 ctx.fillStyle='#162c3bf2';ctx.fillRect(x,y,boxWidth,boxHeight);ctx.fillStyle='#e0ffef';visible.forEach((text,i)=>ctx.fillText(text,x+12,y+20+i*17));
 ctx.restore();
}


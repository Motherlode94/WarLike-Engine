import {queueScene as queueWarScriptScene,saveGameSlot,queueLoadGame,hasGameSlot} from './game-session.js';
import {tickScriptAutoSave,resetScriptSaves} from './script-api-save.js';
import {tickPrefabRuntime,purgeDestroyedCopies,resetPrefabRuntime} from './script-api-prefab.js';
import {queueSignalEvent,resetScriptEvents} from './script-api-events.js';
import {stepHunt} from './paranormal-hunt.js';
import {hauntObject} from './paranormal-haunted-object.js';
import {recordEvidence,evidenceProgress} from './paranormal-evidence.js';
import {paranormalAtmosphere} from './paranormal-atmosphere.js';
import {stepPossession} from './paranormal-possession.js';
import {readDetector} from './paranormal-detector.js';
import {inputActionPressed} from './input-actions.js';
import {stepManifestation} from './paranormal-manifestation.js';
import {stepSanity} from './paranormal-sanity.js';
import {spiritIntent} from './paranormal-spirit.js';
import {actorDistance,hasLineOfSight,healthOf} from './ai-perception.js';
import {findPlayerActor} from './gameplay-components.js';
import {tickCombat,resetCombatRuntime} from './combat-runtime.js';
import {pollGamepadInput,resetGamepadInput} from './input-actions.js';
import {updateMovingPlatforms} from './physics-2d.js';
import {beginHorrorSession,resetHorror} from './horror-survival.js';
import {profileScope} from './runtime-profiler.js';
import {cleanupPlay} from './play-cleanup.js';
import {nativeBridgeRequest} from './native-bridge-client.js';
import {authorizeScripts} from './script-trust.js';
import {prepareSkeletalAssets} from './skeletal-animation.js';
import {stepEntityAnimations,resetAnimationRuntime} from './animation-runtime.js';
import {stepAnimalControllers} from './animal-controller.js';
import {stepNavigationAgents} from './navigation-agent.js';
import {emitFx} from './fx-runtime.js';
import {playSound} from './audio.js';
import {heroCenter} from './hero-movement.js';
import {webScriptRuntime} from './web-script-runtime.js';
import {nativeScriptEntities,nativeScriptSources} from './csharp-sources.js';
import {warScriptRuntime} from './war-script-runtime.js';
import {physicsContactEvents2d} from './physics-contact-events-2d.js';
import {workspace} from './workspaces.js';
import {gameplayKeys,gameplayInputBlocked} from './gameplay-input.js';
import {isLanGuest} from './lan-state.js';
import {sequenceRuntime,emitSequenceSignal,prepareCombatBlueprints,addSequenceSignalListener} from './logic-sequences.js';
import {state,keepEntities} from './state.js';
import {gameProject} from './game-project.js';
import {gameIsRunning} from './game-session.js';
import {startComponentRuntime,resetComponentRuntime,updateComponentRuntime} from './component-runtime.js';
import {bridgeScene,runtimeFrame} from './scene-contract.js';
import {applyCsharpFrame} from './csharp-frame.js';
import {nativePlayEntities,initializeWebComponents,captureWebComponents} from './runtime-capabilities.js';

export const runtimeSession={generation:0,phase:'stopped',backend:'web',frame:0,error:'',busy:false};
let scriptPreviousKeys=new Set(),scriptFrameInput=null;
let requestNative=nativeBridgeRequest,revision=null,initializedScene=null,pending=null,elapsed=0,nativeCanStop=false,webScene=null,webLoading=false,webElapsed=0;
const defaultRequest=nativeBridgeRequest;
export function setRuntimeTransport(transport=defaultRequest){requestNative=transport}
const sameEntities=(snapshot,entities)=>snapshot?.length===entities.length&&entities.every((entity,index)=>entity===snapshot[index]);
// Filtering a collection does not replace its surviving objects or their scripts.
const sameWebScene=entities=>webScene!==null&&entities.filter(entity=>entity.webScripts?.length||entity.animationRig).every(entity=>webScene.includes(entity));
const announce=()=>globalThis.document?.dispatchEvent(new Event('warlike:runtime'));
export function startRuntimeSession(){
 stopRuntimeSession();Object.assign(runtimeSession,{backend:gameProject.runtimeBackend||'web',phase:'ready',error:'',frame:0});
 startComponentRuntime();beginHorrorSession(state.entities,{genre:gameProject.genre});initializeWebComponents(state.entities,sequenceRuntime.globals);announce();
}
export function stopRuntimeSession(){
 const stopNative=runtimeSession.backend==='native'&&nativeCanStop&&revision!==null,stoppedRevision=revision;
 // Invalidate pending responses before any script OnDestroy/cleanup can throw.
 runtimeSession.generation++;runtimeSession.phase='stopped';runtimeSession.busy=false;
 revision=null;initializedScene=null;pending=null;elapsed=0;nativeCanStop=false;
 webScene=null;webLoading=false;webElapsed=0;scriptPreviousKeys=new Set();scriptFrameInput=null;
 const errors=cleanupPlay([
  ()=>physicsContactEvents2d.reset(),resetAnimationRuntime,()=>webScriptRuntime.stop(),
  ()=>{if(stopNative)Promise.resolve(requestNative('/stop',{revision:stoppedRevision})).catch(()=>{})},
  ()=>warScriptRuntime.stop(),resetScriptSaves,resetPrefabRuntime,()=>resetScriptEvents(),resetCombatRuntime,resetComponentRuntime,resetHorror,resetParanormalActors,announce
 ]);
 resetGamepadInput(state);
 if(errors.length)throw new AggregateError(errors,'Nettoyage du runtime incomplet');
}
// A frame has one writer. Native callbacks finish before browser components,
// gameplay and Blueprint actions run against the same state.entities objects.
// Late responses are never applied after Stop, scene replacement or reconnect.
// WS.22: Save.Game saves like the « Sauvegarder la partie » Blueprint action (same slot, same data).
// WS.24: a Blueprint signal reaches the scripts subscribed to the event of the same name.
addSequenceSignalListener((name,actorId)=>{if(state.playing)queueSignalEvent(name,actorId)});
const saveScriptGame=slot=>{saveGameSlot({entities:state.entities,globals:sequenceRuntime.globals,fired:sequenceRuntime.fired,signals:sequenceRuntime.signals,signalActors:sequenceRuntime.signalActors},slot);emitSequenceSignal('game:saved');return true};
const scriptContext=()=>({canCombat:()=>state.playing&&gameIsRunning()&&runtimeSession.phase!=='stopped',entities:state.entities,project:gameProject,mode:workspace.mode,globals:sequenceRuntime.globals,keys:scriptFrameInput?.keys??new Set(gameplayKeys(state.keys)),pressedKeys:scriptFrameInput?.pressedKeys??new Set(gameplayInputBlocked()?[]:state.keyPresses),previousKeys:scriptFrameInput?.previousKeys??scriptPreviousKeys,signal:emitSequenceSignal,requestScene:queueWarScriptScene,saveGame:saveScriptGame,loadGame:slot=>queueLoadGame({},slot),hasSave:slot=>hasGameSlot({},slot),log:(message,level,entity)=>globalThis.document?.dispatchEvent(new CustomEvent('warlike:script-log',{detail:{message:(entity.name||'GameObject')+' · '+message,level}}))});
const animationEvent=(event,owner)=>{if(event.type==='signal')emitSequenceSignal(String(event.value||'animation:event').slice(0,100),owner.id);else if(event.type==='fx')emitFx(event.value||'energy',heroCenter(owner,workspace.mode),{...event.options,color:event.color||event.options?.color,mode:workspace.mode,ownerId:owner.id});else if(event.type==='sound')playSound(String(event.value||'impact'),{gain:.5,cooldown:.08});};
function browserFrame(dt,update,run,canRun=gameIsRunning){if(run)scriptFrameInput=webScriptRuntime.sandbox?.held?.type==='update'&&webScriptRuntime.sandbox.held.input||{keys:new Set(gameplayKeys(state.keys)),pressedKeys:new Set(gameplayInputBlocked()?[]:state.keyPresses),previousKeys:new Set(scriptPreviousKeys)};if(run&&!isLanGuest()&&webScriptRuntime.isolated)return isolatedBrowserFrame(dt,update,canRun);return finishBrowserFrame(dt,update,run)}
async function isolatedBrowserFrame(dt,update,canRun){
 const generation=runtimeSession.generation,entities=state.entities;
 const canApply=()=>generation===runtimeSession.generation&&state.entities===entities&&canRun();
 const ready=await webScriptRuntime.update(dt,scriptContext(),{canApply});if(!ready||!canApply())return;
 if(ready.reused&&runtimeSession.backend==='web')webElapsed=Math.min(.1,webElapsed+dt);
 finishBrowserFrame(ready.dt,update,true,true);if(generation===runtimeSession.generation)await webScriptRuntime.late({canApply});
}

// Scripts and gameplay consume the same accepted input sample. Keys arriving
// while the Worker is busy remain in the live buffer for the next frame.
function finishBrowserFrame(dt,update,run,isolated=false){
 if(!run||!scriptFrameInput)return finishSampledBrowserFrame(dt,update,run,isolated);
 const liveKeys=state.keys,livePresses=state.keyPresses,actor=findPlayerActor(state.entities,{mode:workspace.mode});
 for(const key of scriptFrameInput.pressedKeys)livePresses.delete(key);
 state.keys=new Set(scriptFrameInput.keys);state.keyPresses=new Set(scriptFrameInput.pressedKeys);
 try{return finishSampledBrowserFrame(dt,update,run,isolated)}
 finally{state.keys=liveKeys;state.keyPresses=livePresses;if(!state.playing||!gameIsRunning()||gameplayInputBlocked()||actor&&!state.entities.includes(actor)){liveKeys.clear();livePresses.clear();}}
}
function finishSampledBrowserFrame(dt,update,run,isolated=false){if(run&&!isLanGuest())prepareCombatBlueprints(scriptContext());if(run){if(!isLanGuest()){if(!isolated)profileScope('javascript',()=>webScriptRuntime.update(dt,scriptContext()));profileScope('warscript',()=>warScriptRuntime.update(dt,scriptContext()));if(gameIsRunning()){tickPrefabRuntime(dt,state.entities);purgeDestroyedCopies(state.entities,keepEntities)}if(gameIsRunning())try{tickScriptAutoSave(dt,saveScriptGame,{project:gameProject})}catch(error){console.warn('[WarLike] Sauvegarde automatique impossible :',error instanceof Error?error.message:error)}}profileScope('components',()=>updateComponentRuntime(dt))}if(run&&!isLanGuest()){profileScope('moving-platforms',()=>updateMovingPlatforms(state.entities,dt,{mode:workspace.mode}));profileScope('navigation',()=>stepNavigationAgents(state.entities,dt,{mode:workspace.mode}));profileScope('animals',()=>stepAnimalControllers(state.entities,dt,{mode:workspace.mode}))}profileScope('gameplay',()=>update?.(dt));
 if(run&&!isLanGuest()&&gameIsRunning())profileScope('paranormal',()=>tickParanormalActors(state.entities,dt,{mode:workspace.mode,signal:emitSequenceSignal,inputOwner:findPlayerActor(state.entities,{mode:workspace.mode}),pressedKeys:gameplayInputBlocked()?new Set():state.keyPresses,heldKeys:gameplayInputBlocked()?new Set():state.keys}));
 if(run&&!isLanGuest()&&gameIsRunning())tickCombat(state.entities,findPlayerActor(state.entities,{mode:workspace.mode}),dt,{...scriptContext(),playing:true,blocked:gameplayInputBlocked()});
 if(run&&!isLanGuest()&&workspace.mode==='2d'&&gameIsRunning()){
  for(const event of physicsContactEvents2d.update(state.entities)){
   warScriptRuntime.contact(event);
   emitSequenceSignal('physics2d:'+event.kind+':'+event.stage+':'+event.ownerId,event.otherId);
  }
 }
 if(run&&!isLanGuest()){profileScope('animation',()=>stepEntityAnimations(state.entities,dt,{mode:workspace.mode,onEvent:animationEvent}));profileScope('warscript',()=>warScriptRuntime.late());if(!isolated)webScriptRuntime.late();}captureWebComponents(state.entities,sequenceRuntime.globals);if(run&&scriptFrameInput){scriptPreviousKeys=new Set(scriptFrameInput.keys);}}
export function runRuntimeFrame(dt,{update,canRun=gameIsRunning}={}){
 if(!state.playing||runtimeSession.phase==='error')return false;
 pollGamepadInput(state,{enabled:gameIsRunning()&&!gameplayInputBlocked()});
 if(runtimeSession.phase==='stopped'){update?.(dt);return true} // standalone tools/tests
 if((!sameWebScene(state.entities)||webScriptRuntime.needsPrepare(scriptContext()))&&!isLanGuest()){
  if(webLoading||runtimeSession.busy)return false;webScene=[...state.entities];
  if(state.entities.some(e=>e.webScripts?.length||e.animationRig)){
   const generation=runtimeSession.generation,entities=state.entities;webLoading=true;runtimeSession.phase='connecting';announce();
   runtimeSession.completion=Promise.all([webScriptRuntime.prepare(scriptContext()),prepareSkeletalAssets(state.entities)]).then(()=>{if(generation===runtimeSession.generation){webLoading=false;if(!sameWebScene(state.entities)){webScene=null;webScriptRuntime.stop()}runtimeSession.phase='ready';announce()}}).catch(error=>{if(generation===runtimeSession.generation){webLoading=false;runtimeSession.phase='error';runtimeSession.error='Scripts / animation : '+error.message;announce()}});return false;
  }else webScriptRuntime.stop();
 }
 if(webLoading)return false;
 if(runtimeSession.backend==='web'||!canRun()||webScriptRuntime.sandbox?.held?.type==='update'){const run=canRun();if(webScriptRuntime.isolated&&run)webElapsed=Math.min(.1,webElapsed+Math.max(0,Number(dt)||0));if(!runtimeSession.busy){const generation=runtimeSession.generation,delta=webScriptRuntime.isolated&&run?webElapsed:dt;webElapsed=0;const result=browserFrame(delta,update,run,canRun);if(result?.then){runtimeSession.busy=true;runtimeSession.completion=result.catch(error=>{if(generation===runtimeSession.generation){runtimeSession.phase='error';runtimeSession.error='Scripts JS/TS : '+error.message;announce()}}).finally(()=>{if(generation===runtimeSession.generation)runtimeSession.busy=false});return false}}return true}
 elapsed=Math.min(.1,elapsed+Math.max(0,Number(dt)||0));
 if(runtimeSession.busy)return false;
 // Hold a completed native frame while the debugger or game is paused.
 const generation=runtimeSession.generation,entities=state.entities,frame=++runtimeSession.frame,delta=elapsed;elapsed=0;
 runtimeSession.busy=true;
 const execute=async()=>{
  if(pending){const ready=pending;pending=null;return ready}
  if(!sameEntities(initializedScene,entities)){
   runtimeSession.phase='connecting';announce();
   const health=await requestNative('/health');
   if(requestNative===defaultRequest&&(health.authenticationRequired!==true||health.isolationRequired!==true))throw Error('Pont C# non sécurisé : mets à jour et redémarre le superviseur authentifié.');
   nativeCanStop=health.capabilities?.includes('mono-behaviour')===true;
   if(health.protocol<3||!health.capabilities?.includes('shared-play-frame'))throw Error('Le pont C# doit être mis à jour (protocole 3).');
   if(generation!==runtimeSession.generation)return null;
   const scripts=nativeScriptSources(entities,gameProject);if(scripts.length){if(requestNative===defaultRequest)await authorizeScripts(scripts.map(s=>({project:gameProject.id||'',language:'csharp',name:s.name,source:s.source})));if(generation!==runtimeSession.generation)return null;if(!health.capabilities?.includes('native-script-compiler'))throw Error('Redémarre le bridge C# à jour pour compiler MonoBehaviour.');await requestNative('/scripts/compile',{scripts});if(generation!==runtimeSession.generation)return null;}
   const response=await requestNative('/scene',bridgeScene(nativeScriptEntities(nativePlayEntities(entities),gameProject),{id:gameProject.activeSceneId}));
   if(generation!==runtimeSession.generation){await requestNative('/stop',{revision:response.revision}).catch(()=>{});return null;}
   revision=response.revision;initializedScene=[...entities];
  }
  const submitted=runtimeFrame(entities);
  const response=await requestNative('/frame',{revision,frame,dt:delta,actors:submitted,keys:[...gameplayKeys(state.keys)],pressedKeys:gameplayInputBlocked()?[]:[...(state.keyPresses||[])]});
  if(response.revision!==revision||response.frame!==frame)throw Error('Réponse C# périmée : scène ou image différente.');
  if(!Array.isArray(response.actors))throw Error('Image C# invalide.');
  return {response,delta,submitted};
 };
 const promise=execute().then(result=>{
  if(!result||generation!==runtimeSession.generation||!state.playing||state.entities!==entities)return;
  if(!canRun()){pending=result;return}
  for(const message of result.response.logs||[])scriptContext().log(String(message),'info',{name:'C#'});
  applyCsharpFrame(entities,result.response.actors,{expected:result.submitted});
  const living=new Set(result.response.actors.map(a=>a.id));for(let i=entities.length-1;i>=0;i--)if(result.submitted.some(a=>a.id===entities[i].id)&&!living.has(entities[i].id))entities.splice(i,1);
  runtimeSession.phase='ready';return browserFrame(result.delta,update,true,canRun);
 }).catch(error=>{
  if(generation!==runtimeSession.generation||!state.playing)return;
  runtimeSession.phase='error';runtimeSession.error='Play C# interrompu : '+error.message;announce();
 }).finally(()=>{if(generation===runtimeSession.generation){runtimeSession.busy=false;announce()}});
 runtimeSession.completion=promise;return false;
}

 // Runtime-only state is held outside authored components and cleared at session boundaries.
let paranormalActors=new WeakMap();
export function resetParanormalActors(){paranormalActors=new WeakMap()}
export function paranormalActorState(actor){const value=paranormalActors.get(actor);return value?structuredClone(value):null}
export function tickParanormalActors(entities,dt,{mode='3d',signal=()=>{},inputOwner=null,pressedKeys=new Set(),heldKeys=new Set()}={}){
 if(!Number.isFinite(dt)||dt<=0)return;
 const active=o=>o&&o.enabled!==false&&healthOf(o)>0;
 const spirits=entities.filter(o=>active(o)&&o.paranormalSpirit&&o.paranormalSpirit.enabled!==false);
 const actors=entities.filter(o=>active(o)&&o.paranormalSanity&&o.paranormalSanity.enabled!==false);
 const emitters=entities.filter(o=>active(o)&&o.paranormalManifestation&&o.paranormalManifestation.enabled!==false);
 const detectors=entities.filter(o=>active(o)&&o.paranormalDetector&&o.paranormalDetector.enabled!==false);
 const live=new Set([...actors,...spirits,...emitters,...detectors,...entities.filter(o=>active(o)&&o.paranormalPossession&&o.paranormalPossession.enabled!==false),...entities.filter(o=>active(o)&&o.paranormalAtmosphere&&o.paranormalAtmosphere.enabled!==false),...entities.filter(o=>active(o)&&o.paranormalEvidence&&o.paranormalEvidence.enabled!==false),...entities.filter(o=>active(o)&&o.paranormalHauntedObject&&o.paranormalHauntedObject.enabled!==false),...entities.filter(o=>active(o)&&o.paranormalHunt&&o.paranormalHunt.enabled!==false)]);
 for(const o of entities){
  if(!o||typeof o!=='object')continue;
  if(!live.has(o)){paranormalActors.delete(o);continue;}
  const previous=paranormalActors.get(o);
  if(previous&&(!o.paranormalHunt||o.paranormalHunt.enabled===false))delete previous.hunt;
  if(previous&&(!o.paranormalHauntedObject||o.paranormalHauntedObject.enabled===false))delete previous.haunted;
  if(previous&&(!o.paranormalEvidence||o.paranormalEvidence.enabled===false))delete previous.evidence;
  if(previous&&(!o.paranormalAtmosphere||o.paranormalAtmosphere.enabled===false))delete previous.atmosphere;
  if(previous&&(!o.paranormalPossession||o.paranormalPossession.enabled===false))delete previous.possession;
  if(previous&&!emitters.includes(o)&&Object.hasOwn(previous,'manifestation')){delete previous.manifestation;delete previous.lastManifestation;}
  if(previous&&!detectors.includes(o))delete previous.detector;
 }
 for(const detector of detectors){
  const previous=paranormalActors.get(detector)||{},authored=detector.paranormalDetector;
  let config={...authored,...previous.detector?.config,enabled:true};
  const owner=detector===inputOwner?inputOwner:null;
  if(owner&&inputActionPressed(owner,authored.toggleAction||'detector',pressedKeys)&&config.battery>0)config={...config,active:!config.active};
  const sources=spirits.filter(o=>o!==detector);
  const result=readDetector(config,sources,o=>actorDistance(detector,o,{mode}),dt);
  const depleted=result.config.battery<=0;
  if(depleted){result.config={...result.config,active:false};result.reading=0;}
  const level=Math.min(5,Math.max(0,Math.ceil(result.reading*5)));
  paranormalActors.set(detector,{...previous,detector:{...result,level}});
  if(level!==(previous.detector?.level??0))signal('paranormal:detector:level:'+level,detector.id);
  if(depleted&&(previous.detector?.config.battery??authored.battery)>0)signal('paranormal:detector:empty',detector.id);
 }
 for(const emitter of emitters){
  const previous=paranormalActors.get(emitter)||{};
  const result=stepManifestation(previous.manifestation,dt,emitter.paranormalManifestation);
  paranormalActors.set(emitter,{...previous,manifestation:result.state,lastManifestation:result.event??previous.lastManifestation??null});
  if(result.event)signal('paranormal:manifestation:'+result.event,emitter.id);
 }
 for(const actor of actors){
  let exposure=0;
  for(const spirit of spirits){if(spirit===actor)continue;const range=Math.max(1,Number.isFinite(spirit.paranormalSpirit.range)?spirit.paranormalSpirit.range:240);
   exposure=Math.max(exposure,Math.max(0,1-actorDistance(actor,spirit,{mode})/range));}
  const previous=paranormalActors.get(actor)||{},sanity=stepSanity(previous.sanity??actor.paranormalSanity,dt,exposure);
  paranormalActors.set(actor,{...previous,sanity});
 }
 for(const spirit of spirits){
  let target=null,distance=Infinity;
  for(const actor of actors){if(actor===spirit)continue;const d=actorDistance(spirit,actor,{mode});if(d<distance){target=actor;distance=d;}}
  const intent=spiritIntent(spirit.paranormalSpirit,{distance,visible:!!target&&hasLineOfSight(spirit,target,entities,{mode}),sanity:target?paranormalActors.get(target)?.sanity?.value:100});
  const previous=paranormalActors.get(spirit)||{};
  paranormalActors.set(spirit,{...previous,intent,targetId:target?.id??null});
  if(previous.intent!==intent)signal('paranormal:spirit:'+intent,spirit.id);
 }
 for(const o of entities){if(!active(o)||!o.paranormalPossession||o.paranormalPossession.enabled===false)continue;
 const cfg=o.paranormalPossession,prev=paranormalActors.get(o)||{};
 let exposure=0;for(const s of spirits)if(s!==o)exposure=Math.max(exposure,1-actorDistance(o,s,{mode})/Math.max(1,cfg.range||160));
 const resistance=o===inputOwner&&inputActionPressed(o,cfg.resistAction||'resist',heldKeys)?1:cfg.resistance;
 const value=stepPossession(prev.possession,dt,{exposure,resistance});
 paranormalActors.set(o,{...prev,possession:value});
 if(value.transition)signal('paranormal:possession:'+value.transition,o.id);
 }

 for(const o of entities){if(!active(o)||!o.paranormalAtmosphere||o.paranormalAtmosphere.enabled===false)continue;
 const cfg=o.paranormalAtmosphere,prev=paranormalActors.get(o)||{},old=prev.atmosphere;
 const event=prev.lastManifestation,changed=event&&event!==old?.lastEvent;
 const elapsed=changed?0:(old?.elapsed??0)+Math.min(dt,.1);
 const current=elapsed<Math.max(.1,cfg.duration||2)?event:null;
 const value=paranormalAtmosphere(current,{elapsed,intensity:cfg.intensity,baseLight:cfg.baseLight});
 paranormalActors.set(o,{...prev,atmosphere:{...value,elapsed,lastEvent:event}});
 if(changed&&value.cue)signal('paranormal:audio:'+value.cue,o.id);
 }

 for(const o of entities){if(!active(o)||!o.paranormalEvidence||o.paranormalEvidence.enabled===false)continue;
 const cfg=o.paranormalEvidence,prev=paranormalActors.get(o)||{},old=prev.evidence;
 const time=(old?.time??0)+Math.min(dt,.1);let journal=old?.journal??[];
 const level=prev.detector?.level??0;
 if(level>=Math.max(1,cfg.minimumLevel||3)&&!journal.some(e=>e.kind==='emf'))journal=recordEvidence(journal,{id:'emf',kind:'emf',time,sourceId:String(o.id)}).journal;
 const progress=evidenceProgress(journal,String(cfg.requiredKinds??'emf').split(',').map(s=>s.trim()));
 paranormalActors.set(o,{...prev,evidence:{journal,progress,time}});
 if(journal.length>(old?.journal?.length??0))signal('paranormal:evidence:collected',o.id);
 if(progress.complete&&!old?.progress?.complete)signal('paranormal:evidence:complete',o.id);
 }

 for(const o of entities){if(!active(o)||!o.paranormalHauntedObject||o.paranormalHauntedObject.enabled===false)continue;
 const cfg=o.paranormalHauntedObject,prev=paranormalActors.get(o)||{};
 const cooldown=Math.max(0,(prev.haunted?.cooldown??0)-Math.min(dt,.1));
 const distance=actors.reduce((d,a)=>a===o?d:Math.min(d,actorDistance(o,a,{mode})),Infinity);
 const action=hauntObject(cfg,{triggered:distance<=Math.max(0,cfg.range??120),distance,cooldown});
 paranormalActors.set(o,{...prev,haunted:{cooldown:action?.cooldown??cooldown,intent:action?.intent??null}});
 if(action)signal('paranormal:object:'+action.intent,action.targetId||o.id);
 }

 for(const o of entities){if(!active(o)||!o.paranormalHunt||o.paranormalHunt.enabled===false)continue;
 const cfg=o.paranormalHunt,prev=paranormalActors.get(o)||{};
 const value=stepHunt(prev.hunt,dt,cfg,{trigger:prev.intent==='hunt'});
 paranormalActors.set(o,{...prev,hunt:value.state});
 if(value.event)signal('paranormal:hunt:'+value.event,o.id);
 }

}

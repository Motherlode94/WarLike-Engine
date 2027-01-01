import {clearAllGhosts} from './ghost-preview.js';
import {setScriptPointerContext} from './script-pointer-snapshot.js';
import {clearAllMarkers} from './ground-markers.js';
import {clearDestinationPreviews} from './destination-preview.js';
import {clearPlacementPreviews} from './placement-preview.js';
import {queueScene as queueWarScriptScene,saveGameSlot,queueLoadGame,hasGameSlot,ensureSceneSet,loadedScenes as loadedGameScenes,setActiveScene as setActiveGameScene,queueUnloadScene} from './game-session.js';
import {syncMovedHierarchy3d,syncTransformHierarchy2d,keepTransformPoses2d,resetTransformHierarchy} from './transform-hierarchy.js';
import {tickScriptAutoSave,resetScriptSaves} from './script-api-save.js';
import {tickPrefabRuntime,purgeDestroyedCopies,resetPrefabRuntime} from './script-api-prefab.js';
import {queueSignalEvent,resetScriptEvents} from './script-api-events.js';
import {findPlayerActor} from './player-actor.js';
import {pollGamepadInput,resetGamepadInput} from './input-actions.js';
import {profileScope} from './runtime-profiler.js';
import {cleanupPlay} from './play-cleanup.js';
import {nativeBridgeRequest} from './native-bridge-client.js';
import {authorizeScripts} from './script-trust.js';
import {prepareSkeletalAssets} from './skeletal-animation.js';
import {stepEntityAnimations,resetAnimationRuntime} from './animation-runtime.js';
import {emitFx} from './fx-runtime.js';
import {playSound} from './audio.js';
import {webScriptRuntime} from './web-script-runtime.js';
import {nativeScriptEntities,nativeScriptSources} from './csharp-sources.js';
import {warScriptRuntime} from './war-script-runtime.js';
import {resetWarAI,updateWarAI} from './warai-runtime.js';
import {gameTime,advanceGameTime,resetGameTime} from './game-time.js';
import {pointerState,endPointerFrame,resetPointerState,resetGameCursor} from './pointer-state.js';
import {physicsContactEvents2d} from './physics-contact-events-2d.js';
import {physicsContactEvents3d} from './physics-contact-events-3d.js';
import {activeRapierScene3d} from './rapier-physics-3d.js';
import {workspace} from './workspaces.js';
import {view3d} from './viewport-3d-shared.js';
import {cameraRay3d,project3d} from './viewport-3d-picking.js';
import {activeSceneCamera,cameraOutput3d,viewportPixels3d} from './scene-camera-3d.js';
import {scenePlayView} from './play-view.js';
import {gameplayKeys,gameplayInputBlocked} from './gameplay-input.js';
import {isLanGuest} from './lan-state.js';
import {sequenceRuntime,emitSequenceSignal,addSequenceSignalListener} from './logic-sequences.js';
import {state,keepEntities} from './state.js';
import {gameProject} from './game-project.js';
import {gameIsRunning,gameStepDelta} from './game-session.js';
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
 resetGameCursor(gameProject.cursor);
 initializeWebComponents(state.entities,sequenceRuntime.globals);announce();
}
export function stopRuntimeSession(){resetTransformHierarchy();clearAllGhosts();clearAllMarkers();clearDestinationPreviews();clearPlacementPreviews();
 const stopNative=runtimeSession.backend==='native'&&nativeCanStop&&revision!==null,stoppedRevision=revision;
 // Invalidate pending responses before any script OnDestroy/cleanup can throw.
 runtimeSession.generation++;runtimeSession.phase='stopped';runtimeSession.busy=false;
 revision=null;initializedScene=null;pending=null;elapsed=0;nativeCanStop=false;
 webScene=null;webLoading=false;webElapsed=0;scriptPreviousKeys=new Set();scriptFrameInput=null;
 const errors=cleanupPlay([
  ()=>physicsContactEvents2d.reset(),()=>physicsContactEvents3d.reset(),resetAnimationRuntime,()=>webScriptRuntime.stop(),
  ()=>{if(stopNative)Promise.resolve(requestNative('/stop',{revision:stoppedRevision})).catch(()=>{})},
  ()=>warScriptRuntime.stop(),resetWarAI,resetGameTime,resetPointerState,()=>resetGameCursor(),resetScriptSaves,resetPrefabRuntime,()=>resetScriptEvents(),announce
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
// Convert Unity bottom-left screen pixels to the actual live game camera's local viewport.
const screenPointToRay3d=(id,x,y)=>{
 if(workspace.mode!=='3d'||!state.playing||scenePlayView()||!view3d.lastCamera||!view3d.lastViewport)return null;
 const camera=activeSceneCamera(state.entities);if(!camera||camera.id!==id)return null;
 const w=pointerState.screenWidth,h=pointerState.screenHeight;
 if(!Number.isFinite(x)||!Number.isFinite(y)||w<=0||h<=0)return null;
 const rect=viewportPixels3d(cameraOutput3d(camera).rect,w,h);
 if(rect.width<=0||rect.height<=0||x<rect.x||y<rect.y||x>=rect.x+rect.width||y>rect.y+rect.height)return null;
 return cameraRay3d(x-rect.x,rect.height-(y-rect.y),view3d.lastCamera,rect.width,rect.height);
};
// The inverse (Camera.WorldToScreenPoint in 3D): Unity bottom-left screen pixels, z = distance along the view.
const worldToScreenPoint3d=(id,p)=>{
 if(workspace.mode!=='3d'||!state.playing||scenePlayView()||!view3d.lastCamera)return null;
 const camera=activeSceneCamera(state.entities);if(!camera||camera.id!==id)return null;
 const w=pointerState.screenWidth,h=pointerState.screenHeight;if(w<=0||h<=0)return null;
 const rect=viewportPixels3d(cameraOutput3d(camera).rect,w,h),q=project3d([p.x,p.y,p.z],view3d.lastCamera,rect.width,rect.height);
 if(!q)return {x:NaN,y:NaN,z:-1};
 return {x:rect.x+q.x,y:rect.y+rect.height-q.y,z:q.depth};
};
const scriptContext=()=>({time:gameTime,pointer:pointerState,activeCamera3dId:activeSceneCamera(state.entities)?.id??null,screenPointToRay3d,worldToScreenPoint3d,camera2d:{x:Number(state.camera?.x)||0,y:Number(state.camera?.y)||0,zoom:Number(state.camera?.zoom)||1,width:pointerState.screenWidth,height:pointerState.screenHeight},entities:state.entities,project:gameProject,mode:workspace.mode,globals:sequenceRuntime.globals,keys:scriptFrameInput?.keys??new Set(gameplayKeys(state.keys)),pressedKeys:scriptFrameInput?.pressedKeys??new Set(gameplayInputBlocked()?[]:state.keyPresses),previousKeys:scriptFrameInput?.previousKeys??scriptPreviousKeys,signal:emitSequenceSignal,requestScene:queueWarScriptScene,scenes:()=>{ensureSceneSet(state.entities);return loadedGameScenes()},setActiveScene:setActiveGameScene,unloadScene:key=>queueUnloadScene(key,state.entities),saveGame:saveScriptGame,loadGame:slot=>queueLoadGame({},slot),hasSave:slot=>hasGameSlot({},slot),log:(message,level,entity)=>globalThis.document?.dispatchEvent(new CustomEvent('warlike:script-log',{detail:{message:(entity.name||'GameObject')+' · '+message,level}}))});
setScriptPointerContext(()=>state.playing?scriptContext():null);
// Where an animation FX appears: the middle of the object.
const fxCenter=(o,mode)=>{const n=(v,f=0)=>Number.isFinite(Number(v))?Number(v):f;return {x:n(o.x)+n(o.w,32)/2,y:n(o.y)+n(mode==='3d'?o.depth3d??o.h:o.h,32)/2,z:mode==='3d'?n(o.elevation3d)*64+n(o.h,64)*.55:0}};
const animationEvent=(event,owner)=>{if(event.type==='signal')emitSequenceSignal(String(event.value||'animation:event').slice(0,100),owner.id);else if(event.type==='fx')emitFx(event.value||'energy',fxCenter(owner,workspace.mode),{...event.options,color:event.color||event.options?.color,mode:workspace.mode,ownerId:owner.id});else if(event.type==='sound')playSound(String(event.value||'impact'),{gain:.5,cooldown:.08});};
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
function finishSampledBrowserFrame(dt,update,run,isolated=false){if(run){if(!isLanGuest()){if(!isolated)profileScope('javascript',()=>webScriptRuntime.update(dt,scriptContext()));profileScope('warscript',()=>warScriptRuntime.update(dt,scriptContext()));if(gameIsRunning()){tickPrefabRuntime(dt,state.entities);purgeDestroyedCopies(state.entities,keepEntities)}if(gameIsRunning())try{tickScriptAutoSave(dt,saveScriptGame,{project:gameProject})}catch(error){console.warn('[WarLike] Sauvegarde automatique impossible :',error instanceof Error?error.message:error)}if(gameIsRunning())profileScope('warai',()=>updateWarAI(state.entities,dt,workspace.mode));}}profileScope('gameplay',()=>update?.(dt));
 if(run&&!isLanGuest()&&workspace.mode==='2d'&&gameIsRunning()){
  for(const event of physicsContactEvents2d.update(state.entities)){
   warScriptRuntime.contact(event);
   emitSequenceSignal('physics2d:'+event.kind+':'+event.stage+':'+event.ownerId,event.otherId);
  }
 }
 if(run&&!isLanGuest()&&workspace.mode==='3d'&&gameIsRunning()){
  // Unity 3D messages: OnCollisionEnter/Stay/Exit and OnTriggerEnter/Stay/Exit.
  for(const event of physicsContactEvents3d.update(state.entities,activeRapierScene3d())){
   warScriptRuntime.contact(event);
   emitSequenceSignal('physics3d:'+event.kind+':'+event.stage+':'+event.ownerId,event.otherId);
  }
 }
 if(run&&!isLanGuest()){profileScope('animation',()=>stepEntityAnimations(state.entities,dt,{mode:workspace.mode,onEvent:animationEvent}));
  // Children back on their parents after everything that moved this frame (scripts, physics, animation, root motion), before LateUpdate and whether a frame is drawn or not.
  profileScope('hierarchy',()=>{try{if(workspace.mode==='3d')syncMovedHierarchy3d(state.entities);else syncTransformHierarchy2d(state.entities)}catch(error){console.warn('[WarLike] Hiérarchie',error)}});
  profileScope('warscript',()=>warScriptRuntime.late());if(!isolated)webScriptRuntime.late();
  if(workspace.mode!=='3d')keepTransformPoses2d(state.entities);}captureWebComponents(state.entities,sequenceRuntime.globals);if(run&&scriptFrameInput){scriptPreviousKeys=new Set(scriptFrameInput.keys);}if(run)endPointerFrame()}
export function runRuntimeFrame(dt,{update,canRun=gameIsRunning}={}){
 if(!state.playing||runtimeSession.phase==='error')return false;
 // Time.timeScale slows or freezes the whole game (scripts, physics, animation), as in Unity.
 dt=advanceGameTime(gameStepDelta(dt));
 pollGamepadInput(state,{enabled:gameIsRunning()&&!gameplayInputBlocked()});
 if(runtimeSession.phase==='stopped'){update?.(dt);return true} // standalone tools/tests
 if((!sameWebScene(state.entities)||webScriptRuntime.needsPrepare(scriptContext()))&&!isLanGuest()){
  if(webLoading||runtimeSession.busy)return false;webScene=[...state.entities];import('../assets/real-models-3d.js').then(m=>m.prefetchSceneModels(state.entities)).catch(()=>{});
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


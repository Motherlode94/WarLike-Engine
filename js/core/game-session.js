import {annotationState} from './annotations.js';
import {bumpSceneVersion} from './entity-lookup.js';
import {blueprintDebugger} from './blueprint-debugger.js';
import {makeGameDialogue,validGameDialogue} from './game-dialogue.js';
import {gameProject,safeKey,validEntities,sceneDefinition} from './game-project.js';
import {createSceneSet,adoptSingleScene,openSceneInstance,entitiesOfSceneWithSpawned,closeSceneInstance,danglingReferences,serializeSceneSet,validateSceneSetData,restoreSceneSet} from './scene-instance.js';
import {savedSceneEntities,carrySceneParty,resolveSceneSpawn,applySceneEntry,carryPersistentObjects,persistentTravellers} from './scene-progress.js';
const clone=value=>structuredClone(value);
const finite=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const ended=phase=>phase==='won'||phase==='lost';
function validateSequenceSignals(value){
 if(!value||value.version!==1||!Array.isArray(value.queue)||value.queue.length>64||value.queue.some(s=>typeof s!=='string'||!s||s.length>60)||!Array.isArray(value.actors)||value.actors.length>64||value.actors.some(pair=>!Array.isArray(pair)||pair.length!==2||!value.queue.includes(pair[0])||!Number.isSafeInteger(pair[1])||pair[1]<=0))throw Error('Signaux de sauvegarde invalides.');
}
export const freshSession=()=>({phase:'playing',elapsed:0,currentSceneId:gameProject.activeSceneId,sceneProgress:{},objectives:{},timers:{},dialogue:null,checkpoint:null,pending:null,notice:'',revision:0,sceneSet:createSceneSet(),unloads:[]});
export const gameSession=freshSession();
export function resetGameSession(){Object.assign(gameSession,freshSession())}
let stepping=false;
/** Unity "Step": while paused, let exactly the next frame run, then pause again. */
export function requestGameStep(){
 if(gameSession.phase!=='paused'||stepping)return false;
 stepping=true;
 // The game loop's own callback is already queued for the next frame; this one runs after it.
 const end=()=>{stepping=false};
 if(typeof requestAnimationFrame==='function')requestAnimationFrame(end);else setTimeout(end,16);
 return true;
}
/** Length of the next image: a step is always 1/60 s, whatever the time spent in pause or the speed of the screen. @param {number} dt */
export const gameStepDelta=dt=>stepping&&gameSession.phase==='paused'?1/60:dt;
export const gameIsRunning=()=>(gameSession.phase==='playing'||stepping&&gameSession.phase==='paused')&&!blueprintDebugger.paused&&!annotationState.open;
export function setGamePhase(phase,message=''){
 if(!['playing','paused','won','lost'].includes(phase))return false;
 gameSession.phase=phase;if(phase!=='paused')gameSession.editorPause=false;gameSession.notice=String(message).slice(0,240);gameSession.revision++;return true;
}
export function openGameDialogue(action,actorId=null,speaker=''){
 if(gameSession.dialogue)return false;
 gameSession.dialogue=makeGameDialogue(action,{actorId,speaker});gameSession.revision++;return true;
}
export function chooseGameDialogue(index,{id=null,actorId=null}={}){
 const d=gameSession.dialogue;if(!d||id&&d.id!==id||actorId!=null&&d.actorId!=null&&actorId!==d.actorId||!Number.isSafeInteger(index)||index< -1||index>=Math.max(1,d.choices?.length||0))return null;
 const choice=index<0?null:d.choices?.[index];gameSession.dialogue=null;gameSession.revision++;
 return [...new Set([d.signal,...(choice?.signal?[choice.signal]:[])].filter(Boolean))];
}
export function setObjective(id,label,total=1){
 if(!safeKey(id))return false;
 gameSession.objectives[id]={id,label:String(label||id).slice(0,160),current:0,total:Math.max(1,finite(total,1)),status:'active'};gameSession.revision++;return true;
}
export function advanceObjective(id,amount=1){
 const o=gameSession.objectives[id];if(!o||o.status!=='active')return false;
 o.current=Math.max(0,Math.min(o.total,o.current+finite(amount,1)));if(o.current>=o.total)o.status='complete';gameSession.revision++;return true;
}
export function completeObjective(id){const o=gameSession.objectives[id];if(!o)return false;o.current=o.total;o.status='complete';gameSession.revision++;return true}
export function startTimer(id,duration){if(!safeKey(id))return false;gameSession.timers[id]={remaining:Math.max(0,Math.min(86400,finite(duration,10))),expired:false};return true}
export function tickGameSession(dt){
 const events=[];if(!gameIsRunning())return events;
 const frame=Math.max(0,Math.min(.1,finite(dt)));gameSession.elapsed+=frame;
 for(const [id,timer] of Object.entries(gameSession.timers))if(!timer.expired){timer.remaining=Math.max(0,timer.remaining-frame);if(timer.remaining<=1e-9){timer.remaining=0;timer.expired=true;events.push('timer:'+id)}}
 return events;
}
function storageFor(ctx){try{return ctx.storage??globalThis.localStorage}catch{throw Error('Le stockage des sauvegardes est indisponible.')}}
function saveKey(slot){if(!safeKey(slot))throw Error('Nom de sauvegarde invalide.');return 'warlike.save.v1:'+encodeURIComponent(gameProject.id)+':'+slot}
export function captureGameSave(ctx){
 if(!validEntities(ctx.entities))throw Error('La scène ne peut pas être sauvegardée.');
 const sequenceSignals=ctx.signals===undefined?null:{version:1,queue:clone(ctx.signals),actors:[...(ctx.signalActors?.entries?.()||[])]};
 if(sequenceSignals)validateSequenceSignals(sequenceSignals);
 return {format:'warlike.save.v1',projectId:gameProject.id,sceneId:gameSession.currentSceneId,
  ...(sequenceSignals?{sequenceSignals}:{}),
  ...(gameSession.sceneSet.instances.length>1?{sceneSet:serializeSceneSet(gameSession.sceneSet,ctx.entities)}:{}),
  entities:savedSceneEntities(ctx.entities),sceneProgress:clone(gameSession.sceneProgress),globals:clone(ctx.globals||{}),fired:[...(ctx.fired||[])],
  session:clone({phase:gameSession.phase,notice:ended(gameSession.phase)?gameSession.notice:'',elapsed:gameSession.elapsed,objectives:gameSession.objectives,timers:gameSession.timers,dialogue:gameSession.dialogue})};
}
export function validateGameSave(data,{checkpoint=false}={}){
 if(data?.format!=='warlike.save.v1'||data.projectId!==gameProject.id||!validEntities(data.entities))throw Error('Sauvegarde incompatible avec ce jeu.');
 if(!safeKey(data.sceneId))throw Error('Identifiant de scène sauvegardée invalide.');
 if(!data.globals||typeof data.globals!=='object'||Array.isArray(data.globals)||!data.session||typeof data.session!=='object')throw Error('Données de sauvegarde invalides.');
 if(Object.hasOwn(data.session,'phase')&&!['playing','paused','won','lost'].includes(data.session.phase))throw Error('État de partie sauvegardé invalide.');
 if(Object.hasOwn(data.session,'notice')&&(typeof data.session.notice!=='string'||data.session.notice.length>240))throw Error('Texte de fin de partie invalide.');
 if(Object.hasOwn(data,'sequenceSignals'))validateSequenceSignals(data.sequenceSignals);
 if(Object.hasOwn(data,'sceneSet')){validateSceneSetData(data.sceneSet,new Set(data.entities.map(o=>o.id)));if(data.sceneSet.instances.find(i=>i.active)?.sceneId!==data.sceneId)throw Error('Scènes sauvegardées invalides : la scène active ne correspond pas.')}
 for(const key of Object.keys(data.globals))if(!safeKey(key))throw Error('Variable de sauvegarde invalide.');
 for(const collection of ['objectives','timers']){
  const record=data.session[collection];if(!record||typeof record!=='object'||Array.isArray(record)||Object.keys(record).length>256)throw Error('Progression invalide.');
  for(const [key,value] of Object.entries(record))if(!safeKey(key)||!value||typeof value!=='object'||Array.isArray(value))throw Error('Progression invalide.');
 }
 for(const objective of Object.values(data.session.objectives))if(!Number.isFinite(objective.current)||!Number.isFinite(objective.total)||objective.total<=0||objective.current<0||objective.current>objective.total||!['active','complete'].includes(objective.status))throw Error('Objectif de sauvegarde invalide.');
 for(const timer of Object.values(data.session.timers))if(!Number.isFinite(timer.remaining)||timer.remaining<0||typeof timer.expired!=='boolean')throw Error('Chronomètre de sauvegarde invalide.');
 if(!Number.isFinite(data.session.elapsed)||data.session.elapsed<0)throw Error('Durée de partie invalide.');
 if(!Array.isArray(data.fired)||data.fired.length>20000||data.fired.some(key=>typeof key!=='string'&&!Number.isSafeInteger(key)))throw Error('État des déclencheurs invalide.');
 if(data.sceneProgress!=null){
  if(typeof data.sceneProgress!=='object'||Array.isArray(data.sceneProgress)||Object.keys(data.sceneProgress).length>40)throw Error('Scènes sauvegardées invalides.');
  for(const [id,scene] of Object.entries(data.sceneProgress))if(!safeKey(id)||!scene||!validEntities(scene.entities)||!Array.isArray(scene.fired)||scene.fired.length>20000||scene.fired.some(key=>typeof key!=='string'&&!Number.isSafeInteger(key)))throw Error('Scène sauvegardée invalide.');
 }
 if(data.session.dialogue!=null&&!validGameDialogue(data.session.dialogue))throw Error('Dialogue de sauvegarde invalide.');
 if(data.checkpoint!=null){if(checkpoint)throw Error('Checkpoints imbriqués invalides.');validateGameSave(data.checkpoint,{checkpoint:true})}
 return data;
}
export function saveGameSlot(ctx,slot='quick'){
 const storage=storageFor(ctx);if(!storage?.setItem)throw Error('Le stockage des sauvegardes est indisponible.');
 const json=JSON.stringify({...captureGameSave(ctx),checkpoint:clone(gameSession.checkpoint),savedAt:Date.now()});if(json.length>8*1024*1024)throw Error('Sauvegarde trop volumineuse.');
 try{storage.setItem(saveKey(slot),json)}catch{throw Error('Impossible de sauvegarder : le stockage est indisponible ou plein.')}
 if(!ended(gameSession.phase))gameSession.notice='Partie sauvegardée';gameSession.revision++;return true;
}
export function readGameSlot(ctx,slot='quick'){
 const json=storageFor(ctx)?.getItem(saveKey(slot));if(!json)throw Error('Aucune sauvegarde dans cet emplacement.');
 if(json.length>8*1024*1024)throw Error('Sauvegarde trop volumineuse.');
 return validateGameSave(JSON.parse(json));
}
export function hasGameSlot(ctx,slot='quick'){try{readGameSlot(ctx,slot);return true}catch{return false}}
export function queueCheckpointRestore(){
 if(!gameSession.checkpoint)throw Error('Aucun checkpoint actif.');
 const data=clone(validateGameSave(gameSession.checkpoint,{checkpoint:true}));
 gameSession.pending={kind:'restore',data};return true;
}
export function queueLoadGame(ctx,slot='quick'){gameSession.pending={kind:'restore',data:readGameSlot(ctx,slot)};return true}
/** The scenes loaded in this Play session. A session that never loaded an additive scene has exactly one instance. */
export function ensureSceneSet(entities){
 const set=gameSession.sceneSet;
 if(!set.instances.length)adoptSingleScene(set,gameSession.currentSceneId,entities);
 return set;
}
export const loadedScenes=()=>gameSession.sceneSet.instances.map(i=>({...i}));
/** Makes a loaded scene the active one (the one new objects, progress and saves belong to). Returns false if it is not loaded. */
export function setActiveScene(key){
 const set=gameSession.sceneSet,target=set.instances.find(i=>i.key===key);if(!target)return false;
 if(!target.active){for(const i of set.instances)i.active=i===target;gameSession.currentSceneId=target.sceneId;gameSession.revision++}
 return true;
}
/** Entities of the active scene (and of what was created during Play), without the additive scenes around it. */
const activeSceneEntities=entities=>{const set=ensureSceneSet(entities),active=set.instances.find(i=>i.active);return active?entitiesOfSceneWithSpawned(entities,set,active.key):entities};
/** Asks to unload one loaded scene at the next frame boundary (the same moment a scene change happens). Refused for the last
 *  loaded scene and for a scene that is not loaded. @param {string} key instance key, as given by loadedScenes() */
export function queueUnloadScene(key,entities=null){
 const set=entities?ensureSceneSet(entities):gameSession.sceneSet;
 if(!set.instances.some(i=>i.key===key))throw Error('Scène non chargée : '+key);
 if(set.instances.length<2)throw Error('Impossible de décharger la dernière scène chargée.');
 if(!gameSession.unloads.includes(key))gameSession.unloads.push(key);return true;
}
export function queueScene(id,{preserveProgress=false,entryX,entryY,entryElevation,spawnId=0,mode='single'}={}){if(!sceneDefinition(id))throw Error('Scène introuvable : '+id);if(mode!=='single'&&mode!=='additive')throw Error('Mode de chargement de scène inconnu : '+mode);if(!Number.isSafeInteger(spawnId)||spawnId<0)throw Error('ID du point d’entrée invalide.');gameSession.pending={kind:'scene',id,preserveProgress:preserveProgress===true,entryX,entryY,entryElevation,spawnId,mode};return true}
/** Unloads one scene: its objects leave through the usual destroy path (OnDestroy, pools, physics), persistent objects stay
 *  and join the active scene, and every reference the remaining objects still held to it is removed and reported. */
function unloadSceneNow(ctx,key){
 const set=ensureSceneSet(ctx.entities),inst=set.instances.find(i=>i.key===key);
 if(!inst||set.instances.length<2)return null;
 const owned=entitiesOfSceneWithSpawned(ctx.entities,set,key),ownedIds=new Set(owned.map(o=>o.id));
 const travelling=new Set(persistentTravellers(owned).map(o=>o.id)),removed=owned.filter(o=>!travelling.has(o.id)),removedIds=new Set(removed.map(o=>o.id));
 const wasActive=inst.active;closeSceneInstance(set,ctx.entities,key);
 const heir=set.instances.find(i=>i.active)||set.instances[0];if(heir&&!heir.active)heir.active=true;
 if(wasActive&&heir)gameSession.currentSceneId=heir.sceneId;
 for(const o of owned)if(travelling.has(o.id)){
  // A persistent object leaves with nothing of its scene: it joins the active scene; a parent that stays behind is let go.
  o._sceneKey=heir?.key;if(o.parentId!=null&&!ownedIds.has(o.parentId)||o.parentId!=null&&removedIds.has(o.parentId)){delete o.parentId;delete o.localMatrix3d}
 }
 const dangling=danglingReferences(ctx.entities,removedIds,true);
 // Project-level sun source: reported when its object leaves. The id is never reused and the sun falls back to the automatic one.
 {const sun=Number(gameProject.lighting?.sunSourceId);if(sun>0&&removedIds.has(sun))dangling.push({ownerId:0,path:'lighting.sunSourceId',targetId:sun})}
 for(const o of removed)o._sequenceDestroyed=true;
 bumpSceneVersion();
 gameSession.revision++;
 return {kind:'unload',scene:inst.sceneId,instance:key,removed:[...removedIds],kept:[...travelling],dangling,active:heir?.key??null,fired:[]};
}
export function applySessionChange(ctx){
 const pending=gameSession.pending;
 if(!pending){
  const keys=gameSession.unloads.splice(0);if(!keys.length)return null;
  /** @type {any} */let last=null;const all={removed:[],kept:[],dangling:[]};
  for(const key of keys){const change=unloadSceneNow(ctx,key);if(change){last=change;all.removed.push(...change.removed);all.kept.push(...change.kept);all.dangling.push(...change.dangling)}}
  return last&&{...last,...all};
 }
 gameSession.unloads.length=0;// a Single load or a restore replaces every scene anyway
 gameSession.pending=null;
 if(pending.kind==='scene'){
  const scene=sceneDefinition(pending.id);if(!scene)throw Error('La scène demandée a disparu.');
  if(pending.mode==='additive'){
   // The scenes already open are not touched: no entity, script state, fired trigger or camera of theirs changes.
   const set=ensureSceneSet(ctx.entities);
   const opened=openSceneInstance(set,ctx.entities,scene.id,clone(scene.entities),'additive');
   // A persistent object of this scene remembers where it comes from, so a later Single load treats it like any other.
   for(const o of opened.entities)if(o.persistAcrossScenes===true&&!o._persistOrigin)o._persistOrigin={sceneId:scene.id,id:o._authoredId};
   ctx.entities.push(...opened.entities);gameSession.revision++;
   return {kind:'additive',scene:scene.id,instance:opened.instance.key,loaded:opened.entities.map(o=>o.id),fired:[]};
  }
  const remembered=pending.preserveProgress?(scene.id===gameSession.currentSceneId?{entities:savedSceneEntities(activeSceneEntities(ctx.entities).filter(o=>!o._netRemote)),fired:[...(ctx.fired||[])]}:Object.hasOwn(gameSession.sceneProgress,scene.id)?gameSession.sceneProgress[scene.id]:null):null;
  let entities=clone(remembered?.entities||scene.entities);
  const marker=pending.spawnId?resolveSceneSpawn(entities,pending.spawnId):null;
  if(pending.spawnId&&!marker)throw Error('Point d’entrée absent ou désactivé : '+pending.spawnId);
  const entry=marker?{entryX:marker.x,entryY:marker.y,entryElevation:marker.elevation3d,entryRotation:marker.rotation}:pending;
  if(pending.preserveProgress){
   entities=carrySceneParty(entities,ctx.entities,entry);
   // Persistent objects leave with the game: the scene left behind does not remember them.
   const leaving=new Set(persistentTravellers(ctx.entities));
   gameSession.sceneProgress[gameSession.currentSceneId]={entities:savedSceneEntities(activeSceneEntities(ctx.entities).filter(o=>!o._netRemote&&!leaving.has(o))),fired:[...(ctx.fired||[])]};
  }
  applySceneEntry(entities,entry);
  // Autoloads: objects marked persistent move, live, into the scene being opened.
  const persistent=carryPersistentObjects(entities,ctx.entities,{fromSceneId:gameSession.currentSceneId,toSceneId:scene.id});entities=persistent.entities;
  ctx.entities.splice(0,ctx.entities.length,...entities);gameSession.currentSceneId=scene.id;adoptSingleScene(gameSession.sceneSet,scene.id,ctx.entities);
  gameSession.phase='playing';gameSession.dialogue=null;gameSession.notice='';gameSession.revision++;return {kind:'scene',camera:clone(scene.camera),fired:remembered?.fired||[],persistent:persistent.carried};
 }
 const data=validateGameSave(pending.data);
 ctx.entities.splice(0,ctx.entities.length,...clone(data.entities));
 for(const key of Object.keys(ctx.globals))delete ctx.globals[key];Object.assign(ctx.globals,clone(data.globals));
 // Paused saves resume normally, but a completed game must keep its outcome.
 // Legacy v1 saves have no notice (and some have no phase): read them without
 // migrating storage or rewriting the source snapshot.
 const phase=ended(data.session.phase)?data.session.phase:'playing';
 const notice=ended(phase)?data.session.notice||(phase==='won'?'Mission accomplie.':'Partie terminée.'):'';
 Object.assign(gameSession,{elapsed:data.session.elapsed,sceneProgress:clone(data.sceneProgress||{}),objectives:clone(data.session.objectives),timers:clone(data.session.timers),checkpoint:Object.hasOwn(data,'checkpoint')?clone(data.checkpoint):gameSession.checkpoint,phase,notice,currentSceneId:data.sceneId,pending:null,dialogue:data.session.dialogue?makeGameDialogue(data.session.dialogue,{actorId:data.session.dialogue.actorId}):null,revision:gameSession.revision+1});
 // An older save (or any save) holds one scene: it opens as a single scene.
 if(Object.hasOwn(data,'sceneSet'))restoreSceneSet(gameSession.sceneSet,data.sceneSet,ctx.entities);else adoptSingleScene(gameSession.sceneSet,data.sceneId,ctx.entities);
 return {kind:'restore',fired:data.fired,sequenceSignals:data.sequenceSignals?clone(data.sequenceSignals):null};
}

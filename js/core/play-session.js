import {scriptHost,resetScriptHost} from './script-host.js';
import {syncActiveHierarchy} from './active-hierarchy.js';
import {lighting} from './lighting.js';
import {startProfiler,stopProfiler} from './runtime-profiler.js';
import {cleanupPlay} from './play-cleanup.js';
import {state,notify,replaceEntities} from './state.js';
import {syncProjectPrefabs} from './project-prefabs.js';
import {gameProject,registerPlayedScene} from './game-project.js';
import {workspace} from './workspaces.js';
import {stopAnimationEditorPreviews} from './animation-clips.js';
import {inspectRuntimeCompatibility,inspectLocalOnlyScripts} from './runtime-capabilities.js';
import {inspectBlueprintGame} from './blueprint-validation.js';
import {applyGraph} from './blueprint-graph.js';
import {sequenceEntries,resetSequences} from './logic-sequences.js';
import {resetEngineDiagnostics,stopEngineDiagnostics} from './engine-diagnostics.js';
import {startRuntimeSession,stopRuntimeSession} from './runtime-session.js';
import {resetGame} from './play-2d.js';
import {resetWarAI} from './warai-runtime.js';
import {editorServices} from './editor-services.js';
import {nativeFallbackIssue} from './native-3d.js';
import {editorCamera2dAtStop,resetPlayView,applyKeptPlayChanges,clearKeptPlayChanges,startKeepingPlayChanges} from './play-view.js';
const renderHistory=()=>editorServices.renderHistory();
// Keep editor state independent from mutable Play objects. All authoring data
// is snapshotted before graph compilation and runtime component initialization.
function restoreEditorAfterPlay(){
 if(state.playBackup!==null&&state.playBackup!==undefined)replaceEntities(JSON.parse(state.playBackup),'play-session');
 if(state.playSelectedBackup)state.selected=JSON.parse(state.playSelectedBackup);
 if(state.playProjectBackup){
  const saved=JSON.parse(state.playProjectBackup);
  for(const key of Object.keys(gameProject))if(!Object.hasOwn(saved,key))delete gameProject[key];
  Object.assign(gameProject,saved);
 }
 state.nextId=state.playNextId??state.nextId;
 const sceneCamera=editorCamera2dAtStop();if(sceneCamera)state.playCameraBackup=sceneCamera;
 if(state.playCameraBackup)state.camera=structuredClone(state.playCameraBackup);
 // The hour of the scene too: the day/night cycle or a Blueprint may have moved it during the game.
 if(Number.isFinite(state.playHourBackup))lighting.hour=state.playHourBackup;state.playHourBackup=null;
 state.playCameraBackup=null;state.playBackup=null;state.playNextId=null;
 state.playSelectedBackup=null;state.playProjectBackup=null;
 state.playing=false;state.keys.clear();state.keyPresses?.clear();
}

/**
 * Error that keeps every blocking problem (`error.issues`), so the editor can list
 * them all in the Console, each one linked to its object, instead of only the first.
 * @param {Array<{severity?:string,message:string,entityId?:number|null}>} issues
 */
export function playBlocked(issues){
 const error=/** @type {Error & {issues:typeof issues}} */(Error(issues[0].message+(issues.length>1?' (+ '+(issues.length-1)+' autre'+(issues.length>2?'s':'')+' problème'+(issues.length>2?'s':'')+' dans la Console)':'')));
 error.issues=issues;return error;
}
// Application.Quit() from a script: ends Play (the editor) or goes back to the game menu (exported player), like the
// « Retour » button. Deferred, so Play is never torn down in the middle of a script frame.
scriptHost.quit=()=>{setTimeout(()=>{if(state.playing)togglePlay()},0)};
export function togglePlay(){
 const btn=document.querySelector('#play');
 resetScriptHost();
 if(state.playing){
  // Always restore the editor copy, even if a runtime cleanup reports an error.
  let error=null;
  try{error=cleanupPlay([stopRuntimeSession,resetWarAI,stopEngineDiagnostics,resetSequences,stopProfiler])[0]??null}
  finally{
   try{restoreEditorAfterPlay()}catch(e){error??=e;state.playing=false;state.keys.clear();state.keyPresses?.clear()}
   // Values the user asked to keep (« Garder après Stop »), onto the restored objects, as one undo step.
   resetPlayView();
   try{const applied=applyKeptPlayChanges(state.entities,gameProject.activeSceneId);if(applied.length){editorServices.record?.('Garder les changements de Play ('+applied.map(a=>a.name||'#'+a.id).join(', ')+')');console.info('[WarLike] Changements de Play gardés :',applied)}}catch(e){error??=e}
   if(btn){btn.textContent='▶ Play';btn.classList.remove('active');btn.setAttribute('aria-pressed','false')}
   document.querySelector('#status')?.replaceChildren(document.createTextNode('Édition'));
   renderHistory();notify();
  }
  if(error)console.error('[WarLike Stop] Nettoyage incomplet :',error);
  return;
 }
 stopAnimationEditorPreviews();
 // Make a snapshot before any runtime mutation. Startup failures must not
 // leave Play active or damage the editable scene.
 const compatibility=inspectRuntimeCompatibility(state.entities,{target:gameProject.runtimeBackend==='native'?'native':'web',backend:gameProject.runtimeBackend,project:gameProject});
 // Errors stop Play; warnings (a removed component kept in an old project) only inform.
 const compatibilityErrors=compatibility.filter(issue=>issue.severity!=='warning');
 if(compatibilityErrors.length)throw playBlocked(compatibilityErrors);
 const warnings=[...compatibility.filter(issue=>issue.severity==='warning'),...(gameProject.runtimeBackend==='native'?[]:inspectLocalOnlyScripts(gameProject,state.entities)),...(nativeFallbackIssue()?[nativeFallbackIssue()]:[])];
 for(const issue of warnings.slice(0,20))console.warn('[WarLike Play]',issue.message);
 const blueprintErrors=inspectBlueprintGame(state.entities,{requirePlayer:false}).filter(issue=>issue.severity==='error');
 if(blueprintErrors.length)throw playBlocked(blueprintErrors);
 syncProjectPrefabs(gameProject,state.entities); // a prefab just edited or just chosen is the one that is played
 const backup=JSON.stringify(state.entities),nextId=state.nextId;
 const selectedBackup=JSON.stringify(state.selected),projectBackup=JSON.stringify(gameProject);
 state.playBackup=backup;state.playSelectedBackup=selectedBackup;state.playProjectBackup=projectBackup;
 state.playCameraBackup=structuredClone(state.camera);state.playHourBackup=lighting.hour;state.playNextId=nextId;state.keyPresses?.clear();
 try{
  // Play uses cloned entities. Blueprint compilation and scripts never touch
  // the authored objects or their legacy component fields.
  replaceEntities(JSON.parse(backup),'play-session');
  // Before the first simulated frame: children of inactive objects start inactive.
  syncActiveHierarchy(state.entities);
  // The game returns to, or reloads, the scene as it is edited now (the project is restored at Stop).
  registerPlayedScene(JSON.parse(backup),state.camera);
  for(const o of state.entities)for(const {sequence} of sequenceEntries(o))if(sequence.enabled!==false&&sequence.graph)applyGraph(sequence);
  state.playing=true;resetPlayView();startKeepingPlayChanges(gameProject.activeSceneId);
  // Scene ownership is explicit: Play never invents a temporary character.
  resetGame();resetSequences();resetEngineDiagnostics(workspace.mode);startProfiler();startRuntimeSession();
  if(btn){btn.textContent='■ Stop';btn.classList.add('active');btn.setAttribute('aria-pressed','true')}
  document.querySelector('#status')?.replaceChildren(document.createTextNode('Play mode'));
  renderHistory();notify();
  // Non-blocking problems, for the editor Console (each one linked to its object).
  return {warnings};
 }catch(error){
  for(const cleanupError of cleanupPlay([stopRuntimeSession,resetWarAI,stopEngineDiagnostics,resetSequences,stopProfiler]))console.error('[WarLike Play] rollback:',cleanupError);
  restoreEditorAfterPlay();
  if(btn){btn.textContent='▶ Play';btn.classList.remove('active');btn.setAttribute('aria-pressed','false')}
  document.querySelector('#status')?.replaceChildren(document.createTextNode('Erreur Play'));
  renderHistory();notify();
  throw error;
 }
}

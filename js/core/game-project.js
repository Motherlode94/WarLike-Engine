import {normalizeGameCursor} from './pointer-state.js';
import {normalizeAudioMixerGroups} from './audio.js';
import {sanitizeRenderSettings} from './render-settings.js';
import {setLegacyHazeDefault} from './atmosphere.js';
import {validateScript} from '../../script-editor/core.js';
import {stopAnimationEditorPreviews} from './animation-clips.js';
import {variableTypes} from './blueprint-types.js';
import {resolveGameGenre} from './game-genres.js';
import {restoreAnimatorControllerAssets} from './animator-controller-assets.js';
import {validRoadSpline} from './gaia-road-spline.js';
import {validTerrainHeightfield} from './gaia-terrain-physics.js';
import {migrateSceneCameras3d} from './scene-camera-3d.js';
import {sanitizeProjectPrefabs} from './project-prefabs.js';
import {setReferenceProject} from './scene-instance.js';
import {emptyAssetFolders,sanitizeAssetFolders} from './asset-user-folders.js';
// Version only the placement data. Keep recovery data outside the editable
// model so folder operations cannot discard or rewrite the original snapshot.
const assetPlacementVersion=2;
function restorePlacements(project){
 const version=project.assetFoldersVersion===undefined?1:project.assetFoldersVersion;
 if(version!==1&&version!==assetPlacementVersion)throw Error('Version de rangement des assets non prise en charge : '+version);
 const raw=project.assetFolders;
 if(raw===undefined&&version===1)return {assetFolders:emptyAssetFolders(),assetFoldersBackup:null};
 const invalid=()=>{throw Error('Rangement des assets invalide. Projet initial conservé.')};
 if(!Array.isArray(raw?.folders)||!raw.items||typeof raw.items!=='object'||Array.isArray(raw.items))invalid();
 const model=sanitizeAssetFolders(raw);
 // Do not commit a lossy normalization (dangling targets, cycles, limits).
 if(model.folders.length!==raw.folders.length||model.folders.some((folder,i)=>{
  const original=raw.folders[i];
  return folder.id!==original.id||folder.name!==original.name||folder.parent!==(original.parent??null);
 })||Object.keys(model.items).length!==Object.keys(raw.items).length)invalid();
 const backup=version===1?{version:1,assetFolders:raw}:project.assetFoldersBackup??null;
 return {assetFolders:model,assetFoldersBackup:structuredClone(backup)};
}

// Serializable game configuration, shared by the Hub, Blueprint and exported builds.
export const freshGameProject=()=>({version:1,id:'untitled',title:'Mon jeu',genre:'sandbox',activeSceneId:'main',startupSceneId:'main',scenes:[],animatorControllers:[],nativeAnimationAssets:[],fontAssets:[],cursor:normalizeGameCursor(),audioMixerGroups:[],variables:[],functions:[],prefabs:[],scripts:[],runtimeBackend:'web',physics3d:'rapier',physics2d:'rapier',uiSkin:'kenney-blue',lighting:null,environmentDefaults:'explicit-fog-v1',assetFoldersVersion:assetPlacementVersion,assetFoldersBackup:null,assetFolders:emptyAssetFolders()});
// Compatibility policy v1: only the historical project format may use implicit player
// camera and sprite facing. New Hub projects explicitly select neutral v1.
// Fog defaults follow the same split: a fresh project carries
// environmentDefaults:'explicit-fog-v1' (no fog unless Lighting/Sky/Weather/Volume asks
// for it); a project restored without that marker keeps the historical implicit haze,
// so existing scenes render in Play/export exactly as before. No scene is rewritten.
export const gameProject={...freshGameProject(),behaviorPolicy:'legacy-v1',environmentDefaults:'legacy'};
export const explicitFogDefaults=()=>gameProject.environmentDefaults==='explicit-fog-v1';
setReferenceProject(()=>gameProject); // copies of objects read the types of their script fields here
export const implicitPlayerBehaviors=()=>gameProject.behaviorPolicy!=='neutral-v1';
const clone=value=>structuredClone(value);
export const safeKey=key=>typeof key==='string'&&key.length>0&&key.length<=80&&!['__proto__','prototype','constructor'].includes(key);
/**
 * PLAY.REFUSAL.01 — why a scene is refused, in words an author can act on: which object, and what is wrong with it.
 * Same rules as `validEntities` below (it stays the single yes/no); at most `limit` problems are listed.
 * @param {any} entities @param {number} [limit]
 * @returns {{message:string,entityId:number|null}[]}
 */
export function entityProblems(entities,limit=5){
 if(!Array.isArray(entities))return [{message:'La scène n’a pas de liste d’objets.',entityId:null}];
 if(entities.length>10000)return [{message:'La scène contient '+entities.length+' objets ; le maximum est 10 000.',entityId:null}];
 const out=[],seen=new Map(),label=o=>'« '+(typeof o?.name==='string'&&o.name?o.name:'sans nom')+' »';
 for(const o of entities){
  if(out.length>=limit)break;
  if(!o||typeof o!=='object'){out.push({message:'Une entrée de la scène n’est pas un objet.',entityId:null});continue}
  if(!Number.isSafeInteger(o.id)||o.id<=0){out.push({message:label(o)+' n’a pas d’identifiant valide ('+String(o.id)+').',entityId:null});continue}
  if(seen.has(o.id)){out.push({message:label(seen.get(o.id))+' et '+label(o)+' ont le même identifiant ('+o.id+') : supprime ou duplique de nouveau l’un des deux.',entityId:o.id});continue}
  seen.set(o.id,o);
  if((o.type==='road'&&validRoadSpline(o.roadSpline))||(o.type==='terrain3d'&&validTerrainHeightfield(o.terrainHeightfield)))continue;
  const bad=['x','y','w','h'].filter(k=>!Number.isFinite(o[k]));
  if(bad.length)out.push({message:label(o)+' a une valeur illisible pour '+bad.join(', ')+'.',entityId:o.id});
  else if(!(o.w>0&&o.h>0))out.push({message:label(o)+' a une taille nulle ou négative ('+o.w+' × '+o.h+').',entityId:o.id});
 }
 return out;
}
export function validEntities(entities){
 if(!Array.isArray(entities)||entities.length>10000)return false;
 const ids=new Set();
 return entities.every(o=>o&&Number.isSafeInteger(o.id)&&o.id>0&&!ids.has(o.id)&&ids.add(o.id)&&
  ((['x','y','w','h'].every(k=>Number.isFinite(o[k]))&&o.w>0&&o.h>0)
   ||(o.type==='road'&&validRoadSpline(o.roadSpline))
   ||(o.type==='terrain3d'&&validTerrainHeightfield(o.terrainHeightfield))));
}
export function restoreGameProject(value,{entities=null,genre=null}={}){
 const next={...freshGameProject(),behaviorPolicy:value?.behaviorPolicy==='neutral-v1'?'neutral-v1':'legacy-v1',environmentDefaults:value?.environmentDefaults==='explicit-fog-v1'?'explicit-fog-v1':'legacy'};
 if(value&&typeof value==='object'){
  for(const key of ['id','activeSceneId','startupSceneId'])if(safeKey(value[key]))next[key]=value[key];
  if(['classic','kenney-blue','kenney-grey'].includes(value.uiSkin))next.uiSkin=value.uiSkin;
  if(typeof value.title==='string')next.title=value.title.slice(0,120);
  if(Array.isArray(value.scenes))next.scenes=value.scenes.filter(s=>s&&safeKey(s.id)&&validEntities(s.entities)).slice(0,40).map(s=>{const entities=clone(s.entities);migrateSceneCameras3d(entities);return {id:s.id,name:String(s.name||s.id).slice(0,80),entities,camera:clone(s.camera||{x:0,y:0,zoom:1})}});
  next.scenes=next.scenes.filter((s,i,a)=>a.findIndex(other=>other.id===s.id)===i);
  next.animatorControllers=restoreAnimatorControllerAssets(value.animatorControllers);
  next.nativeAnimationAssets=value.nativeAnimationAssets===undefined?[]:clone(value.nativeAnimationAssets);
  // Preserve unknown/missing font asset records for diagnosis; never mutate scenes on load.
  next.fontAssets=Array.isArray(value.fontAssets)?clone(value.fontAssets):[];
  next.audioMixerGroups=normalizeAudioMixerGroups(value.audioMixerGroups);
  // User asset folders; absent in older projects = no folders.
  Object.assign(next,restorePlacements(value));
  // Prefabs carried by the project (project-prefabs.js); absent in older projects = none.
  next.prefabs=sanitizeProjectPrefabs(value.prefabs);
  next.cursor=normalizeGameCursor(value.cursor);
  if(Array.isArray(value.scripts)){const seen=new Set();for(const raw of value.scripts){try{const s=validateScript(raw);if(!seen.has(s.id)){seen.add(s.id);next.scripts.push(s)}}catch{}}}
  if(Array.isArray(value.functions))next.functions=clone(value.functions.filter(f=>f&&typeof f==='object'&&Array.isArray(f.parameters)));
  if(['web','native'].includes(value.runtimeBackend))next.runtimeBackend=value.runtimeBackend;
  if(['rapier','builtin'].includes(value.physics3d))next.physics3d=value.physics3d;
  // 2D physics: Rapier 2D for projects created since December 2026; older projects, saved without this
  // setting, keep the built-in WarLike solver they were made with until switched in the settings.
  next.physics2d=['rapier','builtin'].includes(value.physics2d)?value.physics2d:'builtin';
  // Lighting window (render settings); absent in older projects = historical rendering.
  next.lighting=sanitizeRenderSettings(value.lighting);
  if(Array.isArray(value.variables))next.variables=value.variables.filter(v=>v&&safeKey(v.name)&&variableTypes.includes(v.type)).map(clone);
 }
 next.genre=resolveGameGenre(value?.genre??genre,entities||next.scenes.find(s=>s.id===next.activeSceneId)?.entities||[]);
 Object.assign(gameProject,next);setLegacyHazeDefault(!explicitFogDefaults());return gameProject;
}
export function captureGameScene(entities,camera,{id=gameProject.activeSceneId,name=id}={}){
 if(!safeKey(id)||!validEntities(entities))throw Error('La scène ou son identifiant est invalide.');
 stopAnimationEditorPreviews(entities);
 const scene={id,name:String(name||id).slice(0,80),entities:clone(entities),camera:clone(camera||{x:0,y:0,zoom:1})};
 const index=gameProject.scenes.findIndex(s=>s.id===id);
 if(index<0){if(gameProject.scenes.length>=40)throw Error('40 scènes maximum par projet.');gameProject.scenes.push(scene)}else gameProject.scenes[index]=scene;
 gameProject.activeSceneId=id;return scene;
}
export function sceneDefinition(id){return gameProject.scenes.find(scene=>scene.id===id)||null}
/**
 * Play starts in the scene being edited. While the game runs, the project must hold that scene as it is
 * now — not as it was last captured, and even if it never was — so that reloading it or coming back to
 * it gives the scene that was played, as an exported game does. The caller restores the project at Stop.
 * Returns false, and changes nothing, when the scene cannot be registered.
 */
export function registerPlayedScene(entities,camera,project=gameProject){
 const id=project.activeSceneId;if(!safeKey(id)||!Array.isArray(project.scenes)||!validEntities(entities))return false;
 const index=project.scenes.findIndex(scene=>scene.id===id);if(index<0&&project.scenes.length>=40)return false;
 const scene={id,name:index<0?'Scène principale':project.scenes[index].name,entities:clone(entities),camera:clone(camera||{x:0,y:0,zoom:1})};
 if(index<0)project.scenes.push(scene);else project.scenes[index]=scene;
 return true;
}

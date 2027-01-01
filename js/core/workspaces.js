import {stopAnimationEditorPreviews} from './animation-clips.js';
import {genreForMode} from './game-genres.js';
import {syncProjectPrefabs,installProjectPrefabs} from './project-prefabs.js';
import {gameProject,restoreGameProject} from './game-project.js';
import {migrateSceneCameras3d} from './scene-camera-3d.js';
import {repairLegacySceneEntities} from './legacy-scene-repair.js';
// Independent 2D/3D workspaces. Each keeps its own scene, selection and camera.
// Switching cannot happen during Play; callers stop simulation before switching.
import {state,notify,replaceEntities} from './state.js';
export const workspace={mode:'3d',scenes:{
 '2d':{entities:[],selected:[],nextId:1,camera:{x:0,y:0,zoom:1}},
 '3d':{entities:[],selected:[],nextId:1,camera:{x:0,y:0,zoom:1}}
}};
const clone=v=>structuredClone(v);
export function captureWorkspace(){
 stopAnimationEditorPreviews();
 const slot=workspace.scenes[workspace.mode];syncProjectPrefabs(gameProject,state.entities);
 Object.assign(slot,{entities:clone(state.entities),selected:clone(state.selected),nextId:state.nextId,camera:clone(state.camera),game:clone(gameProject)});
}
export function switchWorkspace(mode){
 if(!['2d','3d'].includes(mode))return false;
 if(state.playing)return false;
 if(workspace.mode===mode)return true;
 captureWorkspace();state.keys.clear();const slot=workspace.scenes[mode];
 workspace.mode=mode;
 restoreGameProject(slot.game,{entities:slot.entities});gameProject.genre=genreForMode(gameProject.genre,mode);installProjectPrefabs(gameProject);
 replaceEntities(clone(slot.entities||[]),'workspaces');state.selected=clone(slot.selected||[]);
 state.nextId=slot.nextId||1;state.camera=clone(slot.camera||{x:0,y:0,zoom:1});
 notify();return true;
}
export function workspacePayload(){
 captureWorkspace();
 return {workspaceMode:workspace.mode,workspaces:clone(workspace.scenes)};
}
export function prepareWorkspaces(data){
 if(!data?.workspaces?.['2d']||!data.workspaces?.['3d'])return false;
 // Validate both scenes *before* changing live editor state.
 const next={};
 try{
  for(const key of ['2d','3d']){
   const slot=data.workspaces[key];
   if(!Array.isArray(slot.entities)||!Array.isArray(slot.selected)||slot.entities.length>20000)return false;
   const ids=new Set();
   for(const entity of slot.entities){
    if(!entity||typeof entity!=='object'||!Number.isSafeInteger(entity.id)||entity.id<0||ids.has(entity.id))return false;
    ids.add(entity.id);
   }
   const selected=slot.selected.filter(id=>ids.has(id));
   const nextId=Math.max(1,...slot.entities.map(e=>e.id+1));
   const camera=slot.camera||{x:0,y:0,zoom:1};
   if(!['x','y','zoom'].every(k=>Number.isFinite(camera[k]))||camera.zoom<=0)return false;
   const entities=clone(slot.entities);
   // Camera rotation convention v2 (Unity): idempotent, view-preserving.
   migrateSceneCameras3d(entities);
   // Legacy HUD/selection states: idempotent, IDs and authored panels kept.
   repairLegacySceneEntities(entities);
   next[key]={entities,selected:clone(selected),nextId:Math.max(nextId,Number.isSafeInteger(slot.nextId)?slot.nextId:1),camera:clone(camera),game:clone(slot.game||null)};
  }
 }catch{return false}
 return next;
}
export function restoreWorkspaces(data,retainCurrent=false){
 const next=prepareWorkspaces(data);
 if(!next)return false;
 const mode=retainCurrent?workspace.mode:(data.workspaceMode==='3d'?'3d':'2d');
 stopAnimationEditorPreviews();
 workspace.scenes=next;workspace.mode=mode;
 const slot=next[mode];restoreGameProject(slot.game,{entities:slot.entities,genre:data.genre});gameProject.genre=genreForMode(gameProject.genre,mode);installProjectPrefabs(gameProject);
 replaceEntities(clone(slot.entities),'workspaces');state.selected=clone(slot.selected);
 state.nextId=slot.nextId;state.camera=clone(slot.camera);
 notify();return true;
}

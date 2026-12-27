import {state,notify} from '../core/state.js';
import {gameProject} from '../core/game-project.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';
import {attachProjectScript,attachSceneBlueprint} from '../core/editor-behavior-attachments.js';
import {resolveAnimatorSceneTarget} from './project-animator-assets.js';
import {inspectedObjects} from './inspector-context.js';
import {clearAssetInspection,inspectedAsset} from './inspector-assets.js';

export const behaviorDragType='application/x-warlike-behavior';
const context=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);
export function bindBehaviorDrag(handle,payload){
 handle.draggable=!state.playing;
 handle.ondragstart=event=>{if(state.playing){event.preventDefault();return}if(payload.kind==='script')clearAssetInspection();event.dataTransfer.setData(behaviorDragType,JSON.stringify({...payload,context:context()}));event.dataTransfer.effectAllowed='copy'};
}
export function mountEditorBehaviorAssets(toolbar){
 if(!toolbar||document.getElementById('editorDropStatus'))return;
 const status=document.createElement('span');status.id='editorDropStatus';status.className='editor-drop-status';status.setAttribute('role','status');toolbar.append(status);
 const resolve=event=>{
  const row=event.target.closest?.('.unity-hierarchy-row');
  if(row)return {object:state.entities.find(o=>o.id===Number(row.dataset.objectId)),element:row};
  if(event.target.closest?.('#properties')){
   const objects=inspectedObjects();return !inspectedAsset()&&objects.length===1?{object:objects[0],element:document.getElementById('properties')}:null;
  }
  const canvas=event.target.closest?.('#canvas,#canvas3d');
  if(canvas){const mode=canvas.id==='canvas3d'?'3d':'2d';if(mode!==workspace.mode)return null;return {object:resolveAnimatorSceneTarget(event,canvas,mode),element:canvas}}
  return null;
 };
 const clear=()=>document.querySelectorAll('.editor-behavior-drop-target').forEach(e=>e.classList.remove('editor-behavior-drop-target'));
 const accepts=event=>!state.playing&&Array.from(event.dataTransfer?.types||[]).includes(behaviorDragType);
 document.addEventListener('dragover',event=>{
  if(!accepts(event))return;const target=resolve(event);clear();
  if(!target?.object)return;
  event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';target.element.classList.add('editor-behavior-drop-target');
 },true);
 document.addEventListener('drop',event=>{
  if(!Array.from(event.dataTransfer?.types||[]).includes(behaviorDragType))return;
  // Filed in a folder of Project: the folder takes it (asset-user-folders.js).
  if(event.target.closest?.('#projectPanel :is([data-user-folder-id],[data-folder-card],[data-folder-id])')){clear();return}
  event.preventDefault();event.stopPropagation();clear();if(state.playing)return;
  try{
   const payload=JSON.parse(event.dataTransfer.getData(behaviorDragType));
   if(payload.context!==context())throw Error('Le projet ou la scène a changé pendant le glisser-déposer.');
   const target=resolve(event);if(!target?.object){status.textContent='Dépose le script sur un GameObject ou son Inspector.';return;}
   let changed=false;
   if(payload.kind==='script')changed=attachProjectScript(gameProject,target.object,payload.id,{confirmReplace:()=>window.confirm('Remplacer le script C# de « '+target.object.name+' » ?')});
   else if(payload.kind==='blueprint')changed=attachSceneBlueprint(target.object,state.entities.find(o=>o.id===payload.ownerId),payload.index);
   else throw Error('Source de comportement inconnue.');
   if(changed){clearAssetInspection();state.selected=[target.object.id];record('Déposer '+payload.kind+' sur '+target.object.name);notify();status.textContent='Attaché à '+target.object.name;}else status.textContent='Aucun changement : script déjà attaché ou remplacement annulé.';
  }catch(error){status.textContent='Dépôt refusé : '+error.message;}
 },true);
 document.addEventListener('dragleave',event=>{if(!event.relatedTarget)clear()});
 document.addEventListener('dragend',clear);
 document.addEventListener('keydown',event=>{if(event.key==='Escape')clear()});
 document.addEventListener('warlike:project-opened',()=>{clear();status.textContent=''});
}

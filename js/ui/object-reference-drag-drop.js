import {state} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {gameProject} from '../core/game-project.js';
import {droppedObjectReference} from '../core/editor-prefab-placement.js';
// Champs qui désignent un autre objet : affichés en liste d'objets (avec glisser-déposer depuis la Hiérarchie)
// au lieu d'un numéro d'ID à taper. sourceId = Source des contraintes, connectedId = Connected Body des articulations.
export const objectReferenceKeys=['targetId','ownerId','actorId','entityId','sourceId','connectedId','groupId','firstSelectedId'];
let installed=false;
export function bindObjectReferenceDrop(input){
 if(input.dataset.objectReference==='true')return;
 if(!installed){
  installed=true;const clearAll=()=>document.querySelectorAll('.editor-reference-drop-target').forEach(node=>node.classList.remove('editor-reference-drop-target'));
  document.addEventListener('dragend',clearAll);document.addEventListener('keydown',event=>{if(event.key==='Escape')clearAll()});
 }
 input.dataset.objectReference='true';
 input.title=(input.title?input.title+' · ':'')+'Glisser un objet depuis la Hiérarchie';
 const accepts=event=>!state.playing&&!input.disabled&&Array.from(event.dataTransfer?.types||[]).includes('application/x-warlike-object');
 const clear=()=>input.classList.remove('editor-reference-drop-target');
 input.addEventListener('dragover',event=>{if(!accepts(event))return;event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';input.classList.add('editor-reference-drop-target')});
 input.addEventListener('dragleave',clear);
 input.addEventListener('drop',event=>{
  clear();if(!accepts(event))return;event.preventDefault();event.stopPropagation();
  try{
   const context=JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);
   const allowed=[...input.options].filter(o=>!o.disabled).map(o=>Number(o.value));
   const id=droppedObjectReference(event.dataTransfer.getData('application/x-warlike-object'),context,state.entities,allowed);
   input.setCustomValidity('');if(input.value===String(id))return;
   input.value=String(id);input.dispatchEvent(new Event('change',{bubbles:true}));
  }catch(error){input.setCustomValidity(error.message);input.reportValidity()}
 });
 // Closing a native drag with Escape does not emit dragleave consistently.
 input.addEventListener('dragend',clear);
 input.addEventListener('input',()=>input.setCustomValidity(''));
}

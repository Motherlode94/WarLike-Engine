// Unity: "drag the asset from the Project view to the Hierarchy or Scene view".
// Scene view drops already exist (workspace.js); this adds the Hierarchy:
//   · library asset → Hierarchy : creates the object at the Scene view pivot,
//     as a child when dropped on a row;
//   · GameObject (Hierarchy) → Project window : creates a prefab, and the
//     original becomes an instance of it.
import {state,notify} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';
import {gameProject} from '../core/game-project.js';
import {getAsset} from '../assets/catalog.js';
import {get3dAsset,prefab3d} from '../assets/catalog-3d.js';
import {defaultCollider2d,solidCollider2d} from '../core/physics-2d.js';
import {placeAtCreationPivot} from '../core/editor-create-catalog.js';
import {moveHierarchyEntities} from '../core/editor-hierarchy-drop.js';
import {descendants} from '../core/scene-graph-v2.js';
import {createLinkedPrefab} from './inspector-prefabs.js';

export const assetDragType='application/x-warlike-asset',objectDragType='application/x-warlike-object';
const context=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);

// Pure part, shared with the tests: the new entity for a library asset.
export function entityFromLibraryAsset(assetId,id,mode){
 if(mode==='3d'){
  const asset=get3dAsset(assetId);if(!asset)return null;
  const o=prefab3d(assetId,id,120+(id%10)*25,120+(id%7)*25);if(!o)return null;
  o.name=asset.name;return o;
 }
 const asset=getAsset(assetId);if(!asset)return null;
 // Same serialized shape as a Scene view drop (scene.js addPrefab).
 const o={id,name:asset.name,type:'prefab',assetId:asset.id,x:120+(id%10)*25,y:100+(id%7)*25,w:asset.width,h:asset.height,color:'#6f9eaf',animation:asset.kind==='effect'?'loop':'idle',animationSpeed:1,animationPreview:false,animationAuto:false};
 if(solidCollider2d(o))o.collider2d=defaultCollider2d();
 return o;
}
// Adds the asset to the scene, optionally under a parent. Returns the new state or throws.
export function dropAssetInHierarchy(entities,nextId,assetId,{mode,parentId=null,place=null}={}){
 const o=entityFromLibraryAsset(assetId,nextId,mode);
 if(!o)throw Error('Asset absent ou incompatible avec un projet '+String(mode).toUpperCase()+'.');
 if(entities.length>=10000)throw Error('La scène est limitée à 10 000 objets.');
 if(parentId!=null&&!entities.some(e=>e.id===parentId))throw Error('Parent de dépôt absent.');
 const taken=new Set(entities.map(e=>e.name));
 if(taken.has(o.name)){let i=1;while(taken.has(o.name+' ('+i+')'))i++;o.name+=' ('+i+')'}
 place?.(o);
 let next=[...entities,o];
 if(parentId!=null)next=moveHierarchyEntities(next,[o.id],{targetId:parentId,placement:'inside',mode}).entities;
 return {entities:next,nextId:nextId+1,selected:[o.id],entity:o};
}
// Roots of a dragged selection: a child dragged with its parent is not a prefab of its own.
export function draggedRoots(entities,ids){
 const chosen=entities.filter(o=>ids.includes(o.id));
 return chosen.filter(o=>!chosen.some(p=>p!==o&&descendants(entities,p.id).has(o.id)));
}

let installed=false;
export function installAssetHierarchyDrops(){
 if(installed||typeof document==='undefined')return;installed=true;
 const status=message=>{const node=document.getElementById('editorDropStatus');if(node)node.textContent=message};
 const has=(event,type)=>!state.playing&&Array.from(event.dataTransfer?.types||[]).includes(type);
 const clear=()=>document.querySelectorAll('.editor-asset-drop-target').forEach(node=>{if(node.id!=='canvas'&&node.id!=='canvas3d')node.classList.remove('editor-asset-drop-target')});
 const hierarchy=event=>has(event,assetDragType)?event.target.closest?.('#objects'):null;
 // The Project window minus the Hierarchy-bound content: a prefab is an asset.
 const project=event=>has(event,objectDragType)?event.target.closest?.('#projectPanel'):null;
 document.addEventListener('dragover',event=>{
  const list=hierarchy(event),panel=list?null:project(event);
  if(!list&&!panel)return;
  clear();event.preventDefault();event.dataTransfer.dropEffect='copy';
  (list?event.target.closest('.unity-hierarchy-row')||list:panel).classList.add('editor-asset-drop-target');
 });
 document.addEventListener('drop',event=>{
  const list=hierarchy(event),panel=list?null:project(event);
  if(!list&&!panel)return;
  event.preventDefault();event.stopPropagation();clear();
  try{
   if(list){
    const row=event.target.closest('.unity-hierarchy-row'),parentId=row?Number(row.dataset.objectId):null;
    const result=dropAssetInHierarchy(state.entities,state.nextId,event.dataTransfer.getData(assetDragType),{mode:workspace.mode,parentId,place:placeAtCreationPivot});
    state.entities=result.entities;state.nextId=result.nextId;state.selected=result.selected;
    record('Déposer '+result.entity.name+' dans la Hiérarchie');notify();status('Ajouté à la scène : '+result.entity.name);
    return;
   }
   const payload=JSON.parse(event.dataTransfer.getData(objectDragType));
   const ids=typeof payload==='number'?[payload]:payload.ids;
   if(typeof payload!=='number'&&payload.context!==context())throw Error('Le projet ou la scène a changé.');
   const roots=draggedRoots(state.entities,ids);if(!roots.length)throw Error('Objet glissé introuvable.');
   const names=roots.map(root=>createLinkedPrefab(root).name);
   state.selected=roots.map(o=>o.id);record('Créer '+names.length+' prefab(s) par glisser-déposer');notify();
   status('Prefab créé : '+names.join(', '));
  }catch(error){status('Dépôt refusé : '+error.message)}
 });
 document.addEventListener('dragend',clear);
 document.addEventListener('dragleave',event=>{if(!event.relatedTarget)clear()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')clear()});
}

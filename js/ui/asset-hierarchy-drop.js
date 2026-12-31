import {placeNewAssetOnSupport3d} from '../core/viewport-3d-picking.js';
import {tileAtlasEntity2d} from '../core/tile-atlas-2d.js';
import {planEditorCreation} from '../core/editor-creation-plan.js';
import {durableStorage} from '../core/durable-storage.js';
// Unity: "drag the asset from the Project view to the Hierarchy or Scene view".
// Scene view drops already exist (workspace.js); this adds the Hierarchy:
//   · library asset → Hierarchy : creates the object at the Scene view pivot,
//     as a child when dropped on a row;
//   · GameObject (Hierarchy) → Project window : creates a prefab, and the
//     original becomes an instance of it.
import {state,notify,replaceEntities} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {record} from '../core/history.js';
import {gameProject} from '../core/game-project.js';
import {getAsset} from '../assets/catalog.js';
import {get3dAsset,prefab3d,prefab3dHierarchy} from '../assets/catalog-3d.js';
import {solidCollider2d} from '../core/physics-2d.js';
import {defaultBoxCollider2d} from '../core/unity-physics-2d.js';
import {placeAtCreationPivot} from '../core/editor-create-catalog.js';
import {moveHierarchyEntities} from '../core/editor-hierarchy-drop.js';
import {descendants} from '../core/scene-graph-v2.js';
import {createLinkedPrefab} from './inspector-prefabs.js';
import {applyMaterialToEntity} from '../core/inspector-order.js';
import {readPrefabs,prefabMode,makePrefabHierarchy,updatePrefab} from '../core/prefab-library.js';
import {resolveAnimatorSceneTarget} from './project-animator-assets.js';
import {inspectedObjects} from './inspector-context.js';
import {planPrefabFolderDrop,fileCreatedPrefabs,folderPath,prefabFolderDropSource,assetKey,sanitizeAssetFolders} from '../core/asset-user-folders.js';

export const assetDragType='application/x-warlike-asset',objectDragType='application/x-warlike-object',materialDragType='application/x-warlike-material';
// Unity: dragging a GameObject onto an existing prefab asset replaces that asset
// (after confirmation); the dragged object becomes an instance of it.
export function replacePrefabWith(prefabId,root,entities,{mode,storage=durableStorage}={}){
 const prefab=readPrefabs(storage).find(p=>p.id===prefabId);if(!prefab)throw Error('Prefab absent.');
 if(prefabMode(prefab)!==mode)throw Error('Ce prefab appartient à un projet '+String(prefabMode(prefab)).toUpperCase()+'.');
 const hierarchy=makePrefabHierarchy(root,entities,{mode,prefabs:readPrefabs(storage)});
 const next={...hierarchy,id:prefab.id,name:prefab.name};updatePrefab(next,storage);
 const keys=new Set(next.nodes.map(node=>node.key));
 for(const entity of entities)if(keys.has('node-'+entity.id)){entity.prefabSourceId=next.id;entity.prefabNodeKey='node-'+entity.id;entity.prefabInstanceRootId=root.id;entity.prefabLinks=[{prefabId:next.id,nodeKey:entity.prefabNodeKey,rootId:root.id}];entity.prefabOverrides=[]}
 return next;
}
const context=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);

// Pure part, shared with the tests: the new entity for a library asset.
export function entityFromLibraryAsset(assetId,id,mode){
 if(mode==='3d'){
  const asset=get3dAsset(assetId);if(!asset)return null;
  const o=prefab3d(assetId,id,120+(id%10)*25,120+(id%7)*25);if(!o)return null;
  o.name=asset.name;return o;
 }
 const asset=getAsset(assetId);if(!asset)return null;
 const tilemap=tileAtlasEntity2d(asset,id);if(tilemap)return tilemap;
 // Same serialized shape as a Scene view drop (scene.js addPrefab).
 const o={id,name:asset.name,type:'prefab',assetId:asset.id,x:120+(id%10)*25,y:100+(id%7)*25,w:asset.width,h:asset.height,color:'#6f9eaf',animation:asset.kind==='effect'?'loop':'idle',animationSpeed:1,animationPreview:false,animationAuto:false};
 if(solidCollider2d(o))o.boxCollider2d=defaultBoxCollider2d();
 return o;
}
// Adds the asset to the scene, optionally under a parent. Returns the new state or throws.
export function dropAssetInHierarchy(entities,nextId,assetId,{mode,parentId=null,place=null}={}){
 // A hierarchical catalogue prefab (character + equipment) drops as a whole.
 const made=mode==='3d'?prefab3dHierarchy(assetId,nextId,120+(nextId%10)*25,120+(nextId%7)*25):null;
 const o=made?made.entities.find(e=>e.id===made.rootId):entityFromLibraryAsset(assetId,nextId,mode);
 if(!o)throw Error('Asset absent ou incompatible avec un projet '+String(mode).toUpperCase()+'.');
 if(made)o.name=get3dAsset(assetId).name;

 if(parentId!=null&&!entities.some(e=>e.id===parentId))throw Error('Parent de dépôt absent.');
 const taken=new Set(entities.map(e=>e.name));
 if(taken.has(o.name)){let i=1;while(taken.has(o.name+' ('+i+')'))i++;o.name+=' ('+i+')'}
 place?.(o);
 const plan=planEditorCreation(entities,made?made.nextId:nextId+1,made?made.entities:[o],o.id);
 let next=plan.entities;
 if(parentId!=null)next=moveHierarchyEntities(next,[o.id],{targetId:parentId,placement:'inside',mode}).entities;
 return {...plan,entities:next,entity:o};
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
 const folderTarget=event=>event.target.closest?.('[data-prefab-drop-folder]');
 // Material → object under the pointer (Hierarchy row, Scene view) or the inspected object.
 const materialTarget=event=>{
  if(!has(event,materialDragType))return null;
  const row=event.target.closest?.('.unity-hierarchy-row');
  if(row)return {object:state.entities.find(o=>o.id===Number(row.dataset.objectId)),element:row};
  if(event.target.closest?.('#properties')){const objects=inspectedObjects();return objects.length===1?{object:objects[0],element:document.getElementById('properties')}:null}
  const canvas=event.target.closest?.('#canvas,#canvas3d');
  if(canvas){const mode=canvas.id==='canvas3d'?'3d':'2d';if(mode!==workspace.mode)return null;return {object:resolveAnimatorSceneTarget(event,canvas,mode),element:canvas}}
  return null;
 };
 document.addEventListener('dragover',event=>{
  const material=materialTarget(event);
  if(material?.object){clear();event.preventDefault();event.dataTransfer.dropEffect='copy';if(material.element.id!=='canvas'&&material.element.id!=='canvas3d')material.element.classList.add('editor-asset-drop-target');return}
  const list=hierarchy(event),panel=list?null:project(event);
  if(!list&&!panel)return;
  clear();event.preventDefault();event.dataTransfer.dropEffect='copy';
  (list?event.target.closest('.unity-hierarchy-row')||list:folderTarget(event)||panel).classList.add('editor-asset-drop-target');
 });
 document.addEventListener('drop',event=>{
  const material=materialTarget(event);
  if(material?.object){
   event.preventDefault();event.stopPropagation();clear();
   try{const payload=JSON.parse(event.dataTransfer.getData(materialDragType));
    if(applyMaterialToEntity(material.object,payload.data)){state.selected=[material.object.id];record('Appliquer le matériau '+String(payload.name||'').slice(0,60)+' à '+material.object.name);notify();status('Matériau appliqué à '+material.object.name)}
    else status('Matériau déjà appliqué ou invalide')}catch(error){status('Dépôt refusé : '+error.message)}
   return;
  }
  const list=hierarchy(event),panel=list?null:project(event);
  if(!list&&!panel)return;
  event.preventDefault();event.stopPropagation();clear();
  try{
   if(list){
    const row=event.target.closest('.unity-hierarchy-row'),parentId=row?Number(row.dataset.objectId):null;
    const result=dropAssetInHierarchy(state.entities,state.nextId,event.dataTransfer.getData(assetDragType),{mode:workspace.mode,parentId,place:o=>{placeAtCreationPivot(o);if(workspace.mode==='3d'&&parentId==null)placeNewAssetOnSupport3d(o)}});
    replaceEntities(result.entities,'asset-hierarchy-drop');state.nextId=result.nextId;state.selected=result.selected;
    record('Déposer '+result.entity.name+' dans la Hiérarchie');notify();status('Ajouté à la scène : '+result.entity.name);
    return;
   }
   const payload=JSON.parse(event.dataTransfer.getData(objectDragType));
   const ids=typeof payload==='number'?[payload]:payload.ids;
   if(typeof payload!=='number'&&payload.context!==context())throw Error('Le projet ou la scène a changé.');
   const roots=draggedRoots(state.entities,ids);if(!roots.length)throw Error('Objet glissé introuvable.');
   // Dropped on the list of saved prefabs: replace the selected prefab asset.
   const card=event.target.closest?.('[data-user-prefab-id]'),select=event.target.closest?.('select[aria-label="Prefabs enregistrés"]');
   const picker=card?{value:card.dataset.userPrefabId,selectedOptions:[{textContent:card.dataset.userPrefabName}]}:select;
   if(picker&&picker.value){
    if(roots.length!==1)throw Error('Glisse un seul objet pour remplacer un prefab.');
    const label=picker.selectedOptions[0]?.textContent||picker.value;
    if(!window.confirm('Remplacer le prefab « '+label+' » par « '+roots[0].name+' » ?'))return;
    const replaced=replacePrefabWith(picker.value,roots[0],state.entities,{mode:workspace.mode});
    state.selected=[roots[0].id];record('Remplacer le prefab '+replaced.name);notify();status('Prefab remplacé : '+replaced.name);return;
   }
   const folder=folderTarget(event)?.dataset.prefabDropFolder||null;
   const library=folder?readPrefabs():[],sources=roots.map(root=>folder?prefabFolderDropSource(root,library):{ok:true,prefab:null});
   const invalid=sources.find(s=>!s.ok);if(invalid)throw Error(invalid.error);
   const model=sanitizeAssetFolders(gameProject.assetFolders);
   const existingKeys=[...new Set(sources.filter(s=>s.prefab).map(s=>assetKey('project-prefabs',s.prefab.id)))];
   const needed=sources.filter(s=>!s.prefab).length+existingKeys.filter(key=>!Object.hasOwn(model.items,key)).length;
   const plan=planPrefabFolderDrop(model,folder,needed);if(!plan.ok)throw Error(plan.error);
   const prefabs=roots.map((root,i)=>sources[i].prefab||createLinkedPrefab(root));
   if(folder){
    const filed=fileCreatedPrefabs(plan.model,folder,prefabs);if(!filed.ok)throw Error(filed.error);
    gameProject.assetFolders=filed.model;
   }
   const names=prefabs.map(p=>p.name);
   state.selected=roots.map(o=>o.id);record((folder?'Ranger ou créer ':'Créer ')+names.length+' prefab(s) par glisser-déposer');notify();
   status((folder?'Prefab(s) rangé(s) : ':'Prefab créé : ')+names.join(', ')+(folder?' dans '+folderPath(gameProject.assetFolders,folder):''));
  }catch(error){status('Dépôt refusé : '+error.message)}
 });
 document.addEventListener('dragend',clear);
 document.addEventListener('dragleave',event=>{if(!event.relatedTarget)clear()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')clear()});
}


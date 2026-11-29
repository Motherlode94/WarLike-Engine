import {state,notify,replaceEntities} from '../core/state.js';
import {workspace} from '../core/workspaces.js';
import {gameProject} from '../core/game-project.js';
import {readPrefabs,prefabMode} from '../core/prefab-library.js';
import {instantiatePlacedPrefab} from '../core/editor-prefab-placement.js';
import {moveHierarchyEntities} from '../core/editor-hierarchy-drop.js';
import {get3dAsset} from '../assets/catalog-3d.js';
import {getModelGeometry} from '../assets/real-models-3d.js';
import {view3d} from '../core/viewport-3d.js';
import {toWorld} from '../core/camera.js';
import {record} from '../core/history.js';
export const prefabDragType='application/x-warlike-prefab';
const context=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,workspace.mode]);
export function bindPrefabDrag(handle,id){
 handle.draggable=!state.playing;
 handle.ondragstart=event=>{if(state.playing){event.preventDefault();return}event.dataTransfer.setData(prefabDragType,JSON.stringify({id,context:context()}));event.dataTransfer.effectAllowed='copy'};
}
let installed=false,cancellation=0;
export function installPrefabDrops(){
 if(installed)return;installed=true;
 const status=message=>{const node=document.getElementById('editorDropStatus');if(node)node.textContent=message};
 const clear=()=>document.querySelectorAll('.editor-prefab-drop-target').forEach(node=>node.classList.remove('editor-prefab-drop-target'));
 const accepts=event=>!state.playing&&Array.from(event.dataTransfer?.types||[]).includes(prefabDragType);
 const target=event=>event.target.closest?.('#canvas,#canvas3d,#objects');
 document.addEventListener('dragover',event=>{
  if(!accepts(event))return;const host=target(event);clear();if(!host)return;
  if(host.id==='canvas'&&workspace.mode!=='2d'||host.id==='canvas3d'&&workspace.mode!=='3d')return;
  event.preventDefault();event.dataTransfer.dropEffect='copy';(event.target.closest('.unity-hierarchy-row')||host).classList.add('editor-prefab-drop-target');
 });
 document.addEventListener('drop',async event=>{
  if(!accepts(event))return;const host=target(event);clear();if(!host)return;
  if(host.id==='canvas'&&workspace.mode!=='2d'||host.id==='canvas3d'&&workspace.mode!=='3d')return;
  event.preventDefault();event.stopPropagation();
  const epoch=cancellation,activeContext=context(),entities=state.entities;
  try{
   const data=JSON.parse(event.dataTransfer.getData(prefabDragType));if(data.context!==activeContext)throw Error('La scène active a changé.');
   const prefab=readPrefabs().find(p=>p.id===data.id);if(!prefab||prefabMode(prefab)!==workspace.mode)throw Error('Prefab absent ou incompatible avec la scène active.');
   const row=event.target.closest('.unity-hierarchy-row'),parentId=row?Number(row.dataset.objectId):null;
   const canvas=document.getElementById(workspace.mode==='3d'?'canvas3d':'canvas'),rect=canvas.getBoundingClientRect();
   const client=host.id==='objects'?{x:rect.left+rect.width/2,y:rect.top+rect.height/2}:{x:event.clientX,y:event.clientY};
   const point=workspace.mode==='2d'?toWorld({x:(client.x-rect.left)*canvas.clientWidth/rect.width,y:(client.y-rect.top)*canvas.clientHeight/rect.height}):null;
   const hit=workspace.mode==='3d'?view3d.surfaceAt?.(client.x,client.y):null;
   if(workspace.mode==='3d'&&!hit)throw Error('Aucune surface sous le point de dépôt.');
   const geometries=new Map();
   if(workspace.mode==='3d'){
    const sources=prefab.nodes?.length?prefab.nodes.map(n=>n.data):[prefab.components];
    const ids=[...new Set(sources.filter(o=>o?.visible!==false).map(o=>o.model3dId||o.assetId).filter(id=>get3dAsset(id)?.shape==='glb'))];
    if(ids.length)status('Chargement du prefab…');
    await Promise.all(ids.map(async id=>{const geometry=await getModelGeometry(id);geometries.set(id,{parts:geometry.parts,normalizedSize:geometry.normalizedSize})}));
   }
   if(cancellation!==epoch||state.playing||context()!==activeContext||state.entities!==entities){status('Dépôt du prefab annulé');return}
   const result=instantiatePlacedPrefab(prefab,state.nextId,{mode:workspace.mode,point,hit,geometries});
   if(entities.length+result.entities.length>10000)throw Error('La scène est limitée à 10 000 objets.');
   if(result.entities.some(o=>entities.some(existing=>existing.id===o.id)))throw Error('Identifiants de la scène incompatibles.');
   let next=[...entities,...result.entities];
   if(parentId!==null)next=moveHierarchyEntities(next,[result.rootId],{targetId:parentId,mode:workspace.mode}).entities;
   replaceEntities(next,'prefab-drag-drop');state.nextId=result.nextId;state.selected=[result.rootId];record('Déposer le prefab '+prefab.name);notify();status('Prefab déposé : '+prefab.name);
  }catch(error){if(cancellation===epoch)status('Dépôt refusé : '+error.message)}
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){cancellation++;clear()}});
 document.addEventListener('warlike:workspace',()=>{cancellation++;clear()});
 document.addEventListener('dragend',clear);
 document.addEventListener('dragleave',event=>{if(!event.relatedTarget)clear()});
}

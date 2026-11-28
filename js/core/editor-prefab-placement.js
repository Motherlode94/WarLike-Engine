import {instantiatePrefabHierarchy,prefabMode} from './prefab-library.js';
import {updateEditorEntityHierarchy3d,legacyReferenceMatrix3d,placementSupport3d} from './scene-graph-v2.js';

// Instantiate only authored user data, then translate the complete composition.
// Internal IDs/references are remapped by the canonical prefab instantiator.
export function instantiatePlacedPrefab(prefab,nextId,{mode,point=null,hit=null,geometries=new Map()}={}){
 if(prefabMode(prefab)!==mode)throw Error('Le prefab appartient à un autre espace 2D/3D.');
 const sourceRoot=prefab.nodes?.find(n=>n.parentKey==null)?.data||{};
 const result=instantiatePrefabHierarchy(prefab,nextId,Number(sourceRoot.x)||0,Number(sourceRoot.y)||0);
 if(result.entities.some(o=>!['x','y','w','h'].every(key=>Number.isFinite(o[key]))||o.w<=0||o.h<=0||mode==='3d'&&o.depth3d!=null&&(!Number.isFinite(o.depth3d)||o.depth3d<=0)))throw Error('Le placement nécessite des objets avec une position et des dimensions valides. La source du prefab reste conservée.');
 const root=result.entities.find(o=>o.id===result.rootId);
 if(mode==='2d'){
  if(!point||![point.x,point.y].every(Number.isFinite))throw Error('Point de dépôt 2D invalide.');
  const dx=Math.round(point.x-root.w/2)-root.x,dy=Math.round(point.y-root.h/2)-root.y;
  for(const object of result.entities){object.x+=dx;object.y+=dy}
  return result;
 }
 if(!hit||!Array.isArray(hit.point)||hit.point.length!==3||!hit.point.every(Number.isFinite))throw Error('Surface de dépôt 3D invalide.');
 const worlds=updateEditorEntityHierarchy3d(result.entities);
 const normal=Array.isArray(hit.normal)&&hit.normal.length===3&&hit.normal.every(Number.isFinite)&&Math.hypot(...hit.normal)>1e-8?hit.normal:[0,1,0];
 const length=Math.hypot(...normal),n=normal.map(v=>v/length);
 const delta=[hit.point[0]-(root.x+root.w/2)/64,hit.point[1]-(Number(root.elevation3d)||0),hit.point[2]-(root.y+(root.depth3d??root.h)/2)/64];
 const visible=result.entities.filter(o=>o.visible!==false&&!o.sceneCamera3d&&!o.lightType&&!o.audioEnabled);
 let minimum=Infinity;
 for(const object of visible){
  const support=placementSupport3d(object,n,geometries.get(object.model3dId||object.assetId)||{});
  const center=[(object.x+object.w/2)/64,(Number(object.elevation3d)||0)+object.h/128,(object.y+(object.depth3d??object.h)/2)/64];
  minimum=Math.min(minimum,center.reduce((sum,value,i)=>sum+(value+delta[i]-hit.point[i])*n[i],0)+support.minimum);
 }
 if(Number.isFinite(minimum)){
  if(Math.abs(n[1])>.2)delta[1]-=minimum/n[1];else for(let i=0;i<3;i++)delta[i]-=minimum*n[i];
 }
 for(const object of result.entities){
  object.x+=delta[0]*64;object.y+=delta[2]*64;object.elevation3d=(Number(object.elevation3d)||0)+delta[1];
  object.worldMatrix3d=[...worlds.get(object.id)];for(let i=0;i<3;i++)object.worldMatrix3d[12+i]+=delta[i];
  object.matrixReference3d=legacyReferenceMatrix3d(object);
 }
 updateEditorEntityHierarchy3d(result.entities);return result;
}

export function droppedObjectReference(raw,context,entities,allowedIds){
 const payload=JSON.parse(raw);
 if(!payload||payload.context!==context||!Array.isArray(payload.ids)||payload.ids.length!==1)throw Error('Glisse un seul objet de la scène active.');
 const id=payload.ids[0];
 if(!Number.isSafeInteger(id)||id<=0||!entities.some(o=>o.id===id)||!allowedIds.includes(id))throw Error('Objet incompatible avec ce champ de référence.');
 return id;
}

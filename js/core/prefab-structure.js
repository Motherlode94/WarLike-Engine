import {durableStorage} from './durable-storage.js';
// Prefab structure (Unity: added / removed GameObject overrides, Unpack).
//   · detect what an instance adds to or removes from its prefab,
//   · apply that structure to the prefab asset (base or variant),
//   · bring every other instance — including instances of prefabs that nest it
//     and of its variants — in line with the new structure,
//   · restore removed children, unpack an instance.
// Pure functions over the entity list; only applyPrefabStructure writes the library.
import {scriptLinksToNodes,mapScriptNodes} from './prefab-script-links.js';
import {readPrefabs,mutatePrefabLibrary,prefabObjectReferences,prefabReferenceSlots,prefabHierarchyFields} from './prefab-library.js';

// The outermost prefab an object belongs to. Legacy instances carry no link list.
export const outerPrefabLink=entity=>entity?.prefabLinks?.[0]||(entity?.prefabSourceId?{prefabId:entity.prefabSourceId,nodeKey:entity.prefabNodeKey,rootId:entity.prefabInstanceRootId??entity.id}:null);
const memberOf=(entity,prefabId,rootId)=>{const link=outerPrefabLink(entity);return !!link&&link.prefabId===prefabId&&link.rootId===rootId};
export const isPrefabInstanceRoot=entity=>{const link=outerPrefabLink(entity);return !!link&&link.rootId===entity.id};
export function prefabInstanceMembers(entities,root){
 const link=outerPrefabLink(root);if(!link)return [];
 return entities.filter(e=>memberOf(e,link.prefabId,link.rootId));
}
const descendantsOf=(entities,rootId)=>{
 const children=new Map();for(const e of entities)if(e.parentId!=null){if(!children.has(e.parentId))children.set(e.parentId,[]);children.get(e.parentId).push(e)}
 const out=[],todo=[rootId],seen=new Set([rootId]);
 while(todo.length)for(const child of children.get(todo.shift())||[])if(!seen.has(child.id)){seen.add(child.id);out.push(child);todo.push(child.id)}
 return out;
};
const validPrefab=(prefabs,id)=>{const prefab=prefabs.find(p=>p.id===id);return prefab&&!prefab.invalidVariant&&Array.isArray(prefab.nodes)?prefab:null};

// What this instance changes in the structure of its prefab.
export function prefabStructureOverrides(root,entities,prefabs){
 const link=outerPrefabLink(root),prefab=link&&validPrefab(prefabs,link.prefabId);
 if(!prefab||link.rootId!==root.id)return null;
 const members=prefabInstanceMembers(entities,root),present=new Set(members.map(e=>outerPrefabLink(e).nodeKey));
 const rootKey=prefab.nodes.find(n=>n.parentKey==null).key;
 // An instance saved before the prefab was replaced no longer shares its keys.
 if(outerPrefabLink(root).nodeKey!==rootKey)return {prefab,incompatible:true,added:[],nested:[],removed:[]};
 const memberIds=new Set(members.map(e=>e.id)),added=[],nested=[];
 for(const e of descendantsOf(entities,root.id)){
  if(memberIds.has(e.id))continue;
  // Another prefab's instance placed under this one is a nested prefab, not a plain object.
  if(outerPrefabLink(e))nested.push(e);else added.push(e);
 }
 // A removed parent hides its children: report the topmost removed nodes only.
 const missing=new Set(prefab.nodes.filter(n=>!present.has(n.key)).map(n=>n.key));
 const removed=[...missing].filter(key=>!missing.has(prefab.nodes.find(n=>n.key===key).parentKey));
 return {prefab,incompatible:false,added,nested,removed};
}

// One scene object for a prefab node, placed relative to its parent object.
function entityForNode(prefab,node,id,root,byKey){
 const data=structuredClone(node.data);for(const field of prefabHierarchyFields)delete data[field];
 const parent=byKey.get(node.parentKey),parentNode=prefab.nodes.find(n=>n.key===node.parentKey);
 const links=[{prefabId:prefab.id,nodeKey:node.key,rootId:root.id},...(node.sourceLinks||[]).map(link=>({prefabId:link.prefabId,nodeKey:link.nodeKey,rootId:link.scopeKey===node.key?id:byKey.get(link.scopeKey)?.id})).filter(link=>link.rootId!=null)];
 const closest=links.at(-1);
 const entity={...data,id,name:node.name||'GameObject',parentId:parent.id,x:(parent.x||0)+(node.data.x||0)-(parentNode?.data.x||0),y:(parent.y||0)+(node.data.y||0)-(parentNode?.data.y||0),
  prefabSourceId:closest.prefabId,prefabNodeKey:closest.nodeKey,prefabInstanceRootId:closest.rootId,prefabOverrides:[],prefabLinks:links};
 return entity;
}
function addMissingNodes(prefab,root,entities,keys,nextId){
 const members=prefabInstanceMembers(entities,root),byKey=new Map(members.map(e=>[outerPrefabLink(e).nodeKey,e]));
 const wanted=new Set(keys.filter(key=>!byKey.has(key))),created=[];
 // Parent first; a node whose parent is absent from this instance is left out.
 for(let moved=true;moved&&wanted.size;){
  moved=false;
  for(const node of prefab.nodes)if(wanted.has(node.key)&&byKey.has(node.parentKey)){
   const entity=entityForNode(prefab,node,nextId++,root,byKey);byKey.set(node.key,entity);created.push({entity,node});wanted.delete(node.key);moved=true;
  }
 }
 // Declared references (joints, sockets, cameras, IK) point at objects of this instance.
 for(const {entity} of created)mapScriptNodes(entity,key=>byKey.get(key)?.id??0);
 const references=created.length?prefabObjectReferences(prefab):{};
 for(const {entity,node} of created)for(const {path,value} of prefabReferenceSlots(entity)){
  const key=references[node.key]?.[path]??value.targetNodeKey,target=key&&byKey.get(key);
  if(target)value.targetId=target.id;else if(value.targetNodeKey!=null)delete value.targetId;
  delete value.targetNodeKey;
 }
 return {created:created.map(c=>c.entity),nextId};
}
// Removes the objects of removed nodes. Objects the user added below them are
// never deleted: they move up to the removed object's parent.
function removeNodes(root,entities,keys){
 const doomed=new Set(prefabInstanceMembers(entities,root).filter(e=>keys.has(outerPrefabLink(e).nodeKey)&&e.id!==root.id).map(e=>e.id));
 if(!doomed.size)return {entities,removed:0};
 const byId=new Map(entities.map(e=>[e.id,e])),survivor=id=>{let current=byId.get(id);const seen=new Set();while(current&&doomed.has(current.id)&&!seen.has(current.id)){seen.add(current.id);current=byId.get(current.parentId)}return current?.id??null};
 const next=[];
 for(const e of entities){
  if(doomed.has(e.id))continue;
  if(e.parentId!=null&&doomed.has(e.parentId)){const copy={...e},parent=survivor(e.parentId);if(parent==null)delete copy.parentId;else copy.parentId=parent;next.push(copy)}else next.push(e);
 }
 return {entities:next,removed:doomed.size};
}

// After the library changed: every instance gains the nodes its prefab gained and
// loses the nodes it lost. Only the difference is applied, so children a user
// deleted from one instance on purpose do not come back.
export function syncPrefabStructure(entities,before,after,nextId){
 let list=entities,added=0,removed=0;const skipped=[];
 for(const prefab of after){
  if(prefab.invalidVariant||!Array.isArray(prefab.nodes))continue;
  const old=validPrefab(before,prefab.id);if(!old)continue;
  const oldKeys=new Set(old.nodes.map(n=>n.key)),newKeys=new Set(prefab.nodes.map(n=>n.key));
  const gained=[...newKeys].filter(key=>!oldKeys.has(key)),lost=new Set([...oldKeys].filter(key=>!newKeys.has(key)));
  if(!gained.length&&!lost.size)continue;
  const rootKey=prefab.nodes.find(n=>n.parentKey==null).key;
  const roots=list.filter(e=>isPrefabInstanceRoot(e)&&outerPrefabLink(e).prefabId===prefab.id);
  for(const rootRef of roots){
   const root=list.find(e=>e.id===rootRef.id);
   if(outerPrefabLink(root).nodeKey!==rootKey){skipped.push(root.id);continue}
   if(lost.size){const result=removeNodes(root,list,lost);list=result.entities;removed+=result.removed}
   if(gained.length){const result=addMissingNodes(prefab,list.find(e=>e.id===root.id),list,gained,nextId);if(result.created.length){list=[...list,...result.created];added+=result.created.length;nextId=result.nextId}}
  }
 }
 return {entities:list,nextId,added,removed,skipped};
}

// Unity · Overrides > Apply: the children added to this instance become part of
// the prefab, the children deleted from it are removed from the prefab.
export function applyPrefabStructure(root,entities,nextId,storage=durableStorage){
 const info=prefabStructureOverrides(root,entities,readPrefabs(storage));
 if(!info)throw Error('Sélectionner la racine d’une instance de prefab.');
 if(info.incompatible)throw Error('Cette instance date d’avant le remplacement du prefab : la recréer depuis le prefab.');
 if(info.nested.length)throw Error('Un autre prefab est placé sous cette instance ('+info.nested[0].name+') : enregistrer une nouvelle composition pour l’imbriquer.');
 if(!info.added.length&&!info.removed.length)return {entities,nextId,added:0,removed:0,pruned:0,changed:false};
 const {prefab}=info,members=prefabInstanceMembers(entities,root),keyOf=new Map(members.map(e=>[e.id,outerPrefabLink(e).nodeKey]));
 const stamp=Date.now().toString(36)+Math.random().toString(36).slice(2,6),order=[];
 // Parent first, so a child added under an added object finds its parent key.
 for(let pending=[...info.added],moved=true;moved&&pending.length;){moved=false;pending=pending.filter(e=>{if(!keyOf.has(e.parentId))return true;keyOf.set(e.id,'add-'+stamp+'-'+order.length);order.push(e);moved=true;return false})}
 if(order.length!==info.added.length)throw Error('Hiérarchie des objets ajoutés non résolue.');
 const byId=new Map(entities.map(e=>[e.id,e])),nodeData=key=>prefab.nodes.find(n=>n.key===key)?.data,dataOf=new Map();
 const addedNodes=order.map(e=>{
  const data=structuredClone(e);for(const field of prefabHierarchyFields)delete data[field];
  const parent=byId.get(e.parentId),parentKey=keyOf.get(e.parentId),parentData=dataOf.get(parentKey)||nodeData(parentKey)||{};
  // Stored in prefab space: offset from the parent node, like every other child.
  data.x=(e.x||0)-(parent.x||0)+(parentData.x||0);data.y=(e.y||0)-(parent.y||0)+(parentData.y||0);
  scriptLinksToNodes(data,id=>keyOf.get(id));
  for(const {path,value} of prefabReferenceSlots(data))if(value.targetId){
   const key=keyOf.get(Number(value.targetId));
   if(key){value.targetNodeKey=key;delete value.targetId}
   else if(path==='joint3d'||path==='joint2d')throw Error('Articulation de « '+e.name+' » vers un objet extérieur au prefab.');
  }
  dataOf.set(keyOf.get(e.id),data);
  return {key:keyOf.get(e.id),parentKey,name:String(e.name||'GameObject').slice(0,120),data};
 });
 const {before,after,pruned}=mutatePrefabLibrary(storage,entries=>{
  const entry=entries.find(p=>p.id===prefab.id);if(!entry)throw Error('Prefab absent de la bibliothèque.');
  if(!Array.isArray(entry.nodes)&&!entry.basePrefabId)throw Error('Ce prefab simple n’a pas de hiérarchie : créer d’abord un prefab avec ses enfants.');
  const own=Array.isArray(entry.addedNodes)?entry.addedNodes:[];
  // Removing a child that this same prefab added simply takes it back out.
  const ownKeys=new Set(own.map(n=>n.key)),dropOwn=new Set(info.removed.filter(key=>ownKeys.has(key)));
  for(let grew=true;grew;){grew=false;for(const node of own)if(!dropOwn.has(node.key)&&dropOwn.has(node.parentKey)){dropOwn.add(node.key);grew=true}}
  const nextAdded=[...own.filter(n=>!dropOwn.has(n.key)),...addedNodes];
  const nextRemoved=[...new Set([...(Array.isArray(entry.removedNodes)?entry.removedNodes:[]),...info.removed.filter(key=>!ownKeys.has(key))])];
  if(nextAdded.length)entry.addedNodes=nextAdded;else delete entry.addedNodes;
  if(nextRemoved.length)entry.removedNodes=nextRemoved;else delete entry.removedNodes;
 },{pruneOrphans:info.removed.length>0});
 // The objects that were added are now ordinary members of this instance.
 const linked=entities.map(e=>{const key=order.includes(e)?keyOf.get(e.id):null;return key?{...e,prefabSourceId:prefab.id,prefabNodeKey:key,prefabInstanceRootId:root.id,prefabOverrides:[],prefabLinks:[{prefabId:prefab.id,nodeKey:key,rootId:root.id}]}:e});
 const synced=syncPrefabStructure(linked,before,after,nextId);
 return {...synced,added:addedNodes.length,removed:info.removed.length,pruned,changed:true,instancesAdded:synced.added,instancesRemoved:synced.removed};
}

// Unity · Overrides > Revert (removed GameObjects): the deleted children come back.
export function restoreRemovedPrefabNodes(root,entities,prefabs,nextId){
 const info=prefabStructureOverrides(root,entities,prefabs);
 if(!info||info.incompatible||!info.removed.length)return {entities,nextId,restored:0};
 const present=new Set(prefabInstanceMembers(entities,root).map(e=>outerPrefabLink(e).nodeKey));
 const result=addMissingNodes(info.prefab,root,entities,info.prefab.nodes.filter(n=>!present.has(n.key)).map(n=>n.key),nextId);
 return {entities:[...entities,...result.created],nextId:result.nextId,restored:result.created.length};
}

// Unity · Prefab > Unpack: the outermost prefab link is removed and prefabs
// nested inside stay prefab instances. Unpack Completely removes every link.
export function unpackPrefabInstance(root,entities,{completely=false}={}){
 const link=outerPrefabLink(root);if(!link||link.rootId!==root.id)return {entities,unpacked:0};
 let unpacked=0;
 const next=entities.map(e=>{
  if(!memberOf(e,link.prefabId,link.rootId))return e;
  const copy={...e},rest=completely?[]:(e.prefabLinks||[]).slice(1);unpacked++;
  if(rest.length){const closest=rest.at(-1);copy.prefabLinks=structuredClone(rest);copy.prefabSourceId=closest.prefabId;copy.prefabNodeKey=closest.nodeKey;copy.prefabInstanceRootId=closest.rootId}
  else for(const field of ['prefabSourceId','prefabNodeKey','prefabInstanceRootId','prefabLinks','prefabOverrides'])delete copy[field];
  return copy;
 });
 return {entities:next,unpacked};
}

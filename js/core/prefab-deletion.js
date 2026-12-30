import {storedPrefabs,mutatePrefabLibrary} from './prefab-library.js';
import {durableStorage} from './durable-storage.js';
import {stopAnimationEditorPreviews} from './animation-clips.js';
import {assetKey} from './asset-user-folders.js';

// Only placement links can be unpacked. An asset reference used to spawn an
// object, or to construct a variant, must still resolve after the operation.
function checkReferences(value,ids){
 if(!value||typeof value!=='object')return;
 if(ids.has(value.$prefab))throw Error('Un champ de script utilise ce prefab. Retirez la référence avant de le supprimer.');
 for(const child of Object.values(value))checkReferences(child,ids);
}
function checkDependents(entries,ids){
 for(const p of entries){
  if(ids.has(p.id))continue;
  if(ids.has(p.basePrefabId)||[...(p.nodes||[]),...(p.addedNodes||[])].some(n=>ids.has(n?.nested?.prefabId)))
   throw Error('Le prefab « '+(p.name||p.id)+' » dépend de cette source. Retirez cette dépendance avant la suppression.');
  checkReferences(p,ids);
 }
}

function unpackScene(entities,ids,count){
 const roots=new Set();
 const result=entities.map(o=>{
  checkReferences(o.warScripts,ids);
  const links=Array.isArray(o.prefabLinks)?o.prefabLinks:[];
  const remaining=links.filter(link=>{
   if(!ids.has(link.prefabId))return true;
   roots.add(link.prefabId+':'+link.rootId);return false;
  });
  if(ids.has(o.prefabSourceId))roots.add(o.prefabSourceId+':'+(o.prefabInstanceRootId??o.id));
  else if(remaining.length===links.length)return o;
  const copy={...o},closest=remaining.at(-1);
  if(closest){
   copy.prefabLinks=remaining;copy.prefabSourceId=closest.prefabId;
   copy.prefabNodeKey=closest.nodeKey;copy.prefabInstanceRootId=closest.rootId;
  }else{
   for(const key of ['prefabLinks','prefabSourceId','prefabNodeKey','prefabInstanceRootId','prefabOverrides'])delete copy[key];
  }
  return copy;
 });
 if(count)count.instances+=roots.size;
 return result;
}

// Plan before confirmation. The saved copy of the active scene is not a second instance.
export function planPrefabDeletion(keys,entities,project,storage=durableStorage){
 const ids=new Set(keys),entries=storedPrefabs(storage);
 const removed=entries.flatMap((entry,index)=>ids.has(entry.id)?[{entry,index}]:[]);
 if(!ids.size||removed.length!==ids.size||new Set(removed.map(x=>x.entry.id)).size!==ids.size)
  throw Error('Sélection périmée ou identifiants en double. Actualisez la bibliothèque.');
 checkDependents(entries,ids);checkDependents(project.prefabs||[],ids);
 const plan={removed,instances:0};
 // Preview controllers restore their original objects, not the detached copies.
 stopAnimationEditorPreviews(entities);
 plan.entities=unpackScene(entities,ids,plan);
 // The active snapshot can contain stale references. Refresh it without
 // sharing mutable objects with the editor or counting its instances twice.
 plan.scenes=(project.scenes||[]).map(s=>({...s,entities:
  project.activeSceneId!=null&&s.id===project.activeSceneId
   ?structuredClone(plan.entities):unpackScene(s.entities,ids,plan)}));
 plan.prefabs=(project.prefabs||[]).filter(p=>!ids.has(p.id));
 plan.items={...project.assetFolders?.items};
 for(const id of ids)delete plan.items[assetKey('project-prefabs',id)];
 return plan;
}

// Replay just the library deltas in one validated write, even on a history jump.
// Never replace unrelated prefabs or silently overwrite a newer revision.
export function replayPrefabDeletes(changes,undo,storage=durableStorage){
 if(!changes.length)return;
 mutatePrefabLibrary(storage,entries=>{
  for(const removed of changes){
   if(undo){
    for(const {entry,index} of removed){
     if(entries.some(p=>p.id===entry.id))throw Error('Identifiant déjà présent dans la bibliothèque : '+entry.name);
     entries.splice(index,0,entry);
    }
   }else{
    checkDependents(entries,new Set(removed.map(x=>x.entry.id)));
    for(const {entry} of removed){
     const index=entries.findIndex(p=>p.id===entry.id);
     if(index<0||JSON.stringify(entries[index])!==JSON.stringify(entry))
      throw Error('La bibliothèque a changé. Suppression annulée.');
     entries.splice(index,1);
    }
   }
  }
 });
}

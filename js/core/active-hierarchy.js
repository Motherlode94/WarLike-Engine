// GameObject.activeInHierarchy on top of the existing `enabled` flag (Unity:
// activeSelf). Every runtime system already tests `entity.enabled===false`, so
// during Play an object below an inactive parent is switched off through that
// same flag and marked `_inactiveByParent` (runtime only, never authored).
// Reactivating the parent restores exactly the children it had switched off;
// a child that is inactive on its own stays inactive.
const byParent=entity=>entity?._inactiveByParent===true;
// activeSelf: the object's own switch, whatever its parents say.
export const activeSelf=entity=>!!entity&&(entity.enabled!==false||byParent(entity));
const quiet=entities=>{for(const o of entities)if(o&&(o.enabled===false||o._inactiveByParent))return false;return true};

// IDs of objects that have an inactive ancestor. Pure: usable in the Editor.
export function inheritedInactiveIds(entities){
 const out=new Set();
 if(!Array.isArray(entities)||quiet(entities))return out;
 const byId=new Map(entities.map(o=>[o?.id,o])),known=new Map();
 const blocked=o=>{
  // Walk up iteratively; a corrupt parent cycle ends the walk instead of hanging.
  const chain=[],seen=new Set();let result=false,current=o;
  for(;;){
   const parent=current?.parentId==null?null:byId.get(current.parentId);
   if(!parent||seen.has(parent.id)){result=false;break}
   if(known.has(parent.id)){result=known.get(parent.id)||!activeSelf(parent);break}
   if(!activeSelf(parent)){result=true;break}
   seen.add(parent.id);chain.push(parent);current=parent;
  }
  for(const node of chain)known.set(node.id,result);
  return result;
 };
 for(const o of entities)if(o&&o.id!=null&&blocked(o)){known.set(o.id,true);out.add(o.id)}
 return out;
}
export const activeInHierarchy=(entity,entities)=>activeSelf(entity)&&!inheritedInactiveIds(entities).has(entity?.id);

// Play only: mirror the hierarchy state into `enabled`. Returns the number of
// objects whose state changed. Cheap no-op for scenes without inactive objects.
export function syncActiveHierarchy(entities){
 if(!Array.isArray(entities)||quiet(entities))return 0;
 const inherited=inheritedInactiveIds(entities);let changed=0;
 for(const o of entities){
  if(!o)continue;
  if(inherited.has(o.id)){
   if(o.enabled!==false){o.enabled=false;o._inactiveByParent=true;changed++}
  }else if(byParent(o)){delete o.enabled;delete o._inactiveByParent;changed++}
 }
 return changed;
}
// Script API: SetActive changes activeSelf. Under an inactive parent the object
// stays off until the parent comes back.
export function setActiveSelf(entity,value){
 if(!entity)return;
 if(value){if(!byParent(entity))delete entity.enabled}
 else{entity.enabled=false;delete entity._inactiveByParent}
}

// Editor Scene view (not Play): Unity does not draw inactive GameObjects. The
// selected ones stay visible so they can still be placed and edited.
const NONE=new Set();
export function editorHiddenInactiveIds(entities,selected=[]){
 if(!Array.isArray(entities)||quiet(entities))return NONE;
 const inherited=inheritedInactiveIds(entities),chosen=new Set(selected),hidden=new Set();
 for(const o of entities)if(o&&(o.enabled===false||inherited.has(o.id))&&!chosen.has(o.id))hidden.add(o.id);
 return hidden;
}

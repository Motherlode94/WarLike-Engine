import {bumpSceneVersion} from './entity-lookup.js';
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
 bumpSceneVersion();
}

// One object: does an inactive ancestor switch it off? For the few owners of a scene-wide effect (lights, sky,
// weather, cameras, canvases), without walking the whole scene.
export function underInactiveParent(entity,entities){
 if(entity?.parentId==null||!Array.isArray(entities))return false;
 const seen=new Set([entity.id]);let id=entity.parentId;
 while(id!=null&&!seen.has(id)){
  seen.add(id);const parent=entities.find(o=>o?.id===id);if(!parent)return false;
  if(!activeSelf(parent))return true;id=parent.parentId;
 }
 return false;
}

// Selection keeps the Inspector available but never changes activation.
const NONE=new Set();
export function editorHiddenInactiveIds(entities){
 if(!Array.isArray(entities)||quiet(entities))return NONE;
 const hidden=inheritedInactiveIds(entities);
 for(const o of entities)if(o?.enabled===false)hidden.add(o.id);
 return hidden;
}
// Editor views: inactive objects, plus those hidden with the eye of the Hierarchy. Hiding a parent hides everything
// below it. The game view ignores the eye; the small Scene camera thumbnail reuses Scene draw lists.
export function editorHiddenIds(entities){
 const inactive=editorHiddenInactiveIds(entities),eye=eyeHiddenIds(entities);
 if(!eye.size)return inactive;if(!inactive.size)return eye;
 return new Set([...inactive,...eye]);
}
// Render-only projection for scene-wide components (lighting, fog, probes, effects).
// Keep IDs and inactive entries: removing the last directional light would bring
// back the legacy global sun. Do not write to the saved entities or use the copies
// for simulation/animation. The caller computes the hidden set for its own view.
export function effectEntitiesForView(entities,hidden){
 if(!hidden?.size)return entities;
 return entities.map(o=>o&&hidden.has(o.id)&&o.enabled!==false?{...o,enabled:false}:o);
}
// Ownerless effects (e.g. transient game impacts) have no GameObject visibility.
export const effectOwnerVisible=(effect,hidden)=>effect?.ownerId==null||!hidden?.has(effect.ownerId);
export function eyeHiddenIds(entities){
 if(!Array.isArray(entities)||!entities.some(o=>o?.editorHidden===true))return NONE;
 const hidden=new Set(),children=new Map();
 for(const o of entities)if(o?.parentId!=null){const list=children.get(o.parentId);if(list)list.push(o.id);else children.set(o.parentId,[o.id])}
 const stack=entities.filter(o=>o?.editorHidden===true).map(o=>o.id),seen=new Set();
 while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);hidden.add(id);stack.push(...children.get(id)||[])}
 return hidden;
}

// ED.SC.07 — selecting parents and children of the current selection (pure, cycle-safe, O(n)).
// A click in the Scene View selects the object under the pointer, which is usually a leaf
// (a model under a unit, a part under a building). These helpers let the editor reach the
// parent group the same way: Shift+P, the menu, or a double-click that climbs one level.
const CYCLE_MS=2000;
const byId=entities=>{const map=new Map();for(const o of entities)if(o&&o.id!=null)map.set(o.id,o);return map};

/** [id, parent, grandparent, …] — stops at a root, an unknown parent or a cycle. */
export function ancestorChain(entities,id,map=byId(entities)){
 const chain=[],seen=new Set();
 for(let current=map.get(id);current&&!seen.has(current.id);current=current.parentId!=null?map.get(current.parentId):null){seen.add(current.id);chain.push(current.id)}
 return chain;
}
/** Each selected object is replaced by its parent; roots stay. Entity order, no duplicates. */
export function selectionParents(entities,ids){
 const map=byId(entities),out=new Set();
 for(const id of ids){const o=map.get(id);if(!o)continue;out.add(o.parentId!=null&&map.has(o.parentId)?o.parentId:id)}
 return entities.filter(o=>out.has(o.id)).map(o=>o.id);
}
export const hasSelectionParent=(entities,ids)=>{const map=byId(entities);return ids.some(id=>{const p=map.get(id)?.parentId;return p!=null&&map.has(p)})};
/** The selection plus every descendant, in entity order (same result as the former Shift+C loop). */
export function selectionDescendants(entities,ids){
 const children=new Map();
 for(const o of entities)if(o.parentId!=null){if(!children.has(o.parentId))children.set(o.parentId,[]);children.get(o.parentId).push(o.id)}
 const out=new Set(ids),stack=[...ids];
 while(stack.length){const id=stack.pop();for(const child of children.get(id)||[])if(!out.has(child)){out.add(child);stack.push(child)}}
 return entities.filter(o=>out.has(o.id)).map(o=>o.id);
}
export const hasSelectionChildren=(entities,ids)=>{const set=new Set(ids);return entities.some(o=>o.parentId!=null&&set.has(o.parentId))};

/**
 * Double-click on the object `clickedId`: climb one level from the current selection.
 * Repeated double-clicks on the same object keep climbing, then return to the object itself.
 * @param {{leafId:any,levelId:any,time:number}|null} previous
 */
export function climbSelection(entities,clickedId,selectedIds,previous,now){
 const chain=ancestorChain(entities,clickedId);
 if(!chain.length)return {ids:[...selectedIds],state:previous};
 let index;
 if(previous&&previous.leafId===clickedId&&now-previous.time<CYCLE_MS&&chain.includes(previous.levelId))index=(chain.indexOf(previous.levelId)+1)%chain.length;
 else index=selectedIds.length===1&&selectedIds[0]===clickedId&&chain.length>1?1:0;
 const levelId=chain[index];
 return {ids:[levelId],state:{leafId:clickedId,levelId,time:now}};
}

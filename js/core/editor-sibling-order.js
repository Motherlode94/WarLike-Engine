// Unity Hierarchy > Set as first sibling / Set as last sibling. Only for
// GameObjects that have a parent (Unity 6000.6 manual). One atomic edit built
// on the Hierarchy drop command, so parenting, 3D matrices and groups follow
// the same rules as a drag-and-drop.
import {moveHierarchyEntities} from './editor-hierarchy-drop.js';
export function siblingsOf(entities,entity){
 return entity?.parentId==null?[]:entities.filter(o=>o.parentId===entity.parentId);
}
export function canSetSibling(entities,ids,edge){
 const chosen=entities.filter(o=>ids.includes(o.id));
 if(!chosen.length||chosen.some(o=>o.parentId==null)||new Set(chosen.map(o=>o.parentId)).size!==1)return false;
 const siblings=siblingsOf(entities,chosen[0]),set=new Set(ids),count=chosen.length;
 const block=edge==='first'?siblings.slice(0,count):siblings.slice(-count);
 return siblings.length>count&&!block.every(o=>set.has(o.id));
}
export function setSiblingEdge(entities,ids,edge,{mode='2d'}={}){
 if(!['first','last'].includes(edge))throw Error('Position de frère invalide.');
 if(!canSetSibling(entities,ids,edge))return {entities,selected:ids,changed:false};
 const set=new Set(ids),chosen=entities.filter(o=>set.has(o.id));
 const others=siblingsOf(entities,chosen[0]).filter(o=>!set.has(o.id));
 const target=edge==='first'?others[0]:others.at(-1);
 const result=moveHierarchyEntities(entities,chosen.map(o=>o.id),{targetId:target.id,placement:edge==='first'?'before':'after',mode});
 return {...result,changed:true};
}

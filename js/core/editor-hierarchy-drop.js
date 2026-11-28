import {descendants,validateReparent,updateEditorEntityHierarchy3d,legacyReferenceMatrix3d} from './scene-graph-v2.js';

// A drop is one atomic edit. Validate the complete selection before cloning or
// computing transforms, so a rejected cycle cannot partially move the scene.
export function moveHierarchyEntities(entities,ids,{targetId=null,placement='inside',mode='2d'}={}){
 if(!Array.isArray(ids)||!ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<=0))throw Error('Sélection à déplacer invalide.');
 if(!['inside','before','after','root'].includes(placement))throw Error('Position de dépôt invalide.');
 const byId=new Map(entities.map(o=>[o.id,o])),selected=new Set(ids);
 if(ids.some(id=>!byId.has(id)))throw Error('Un objet déplacé a disparu.');
 const roots=entities.filter(o=>selected.has(o.id)&&!ids.some(id=>id!==o.id&&descendants(entities,id).has(o.id)));
 const moving=new Set(roots.flatMap(o=>[...descendants(entities,o.id)]));
 const target=byId.get(targetId);
 if(placement!=='root'&&!target)throw Error('Cible de dépôt absente.');
 if(moving.has(targetId))throw Error('Dépôt dans sa propre sélection ou descendance interdit.');
 const parentId=placement==='root'?null:placement==='inside'?target.id:target.parentId??null;
 for(const root of roots)validateReparent(entities,root.id,parentId);
 const next=structuredClone(entities),rootIds=new Set(roots.map(o=>o.id));
 const worlds=mode==='3d'?updateEditorEntityHierarchy3d(next):null;
 for(const object of next){
  if(!rootIds.has(object.id))continue;
  const changed=(object.parentId??null)!==parentId;
  object.parentId=parentId;
  if(placement==='root')object.hierarchyGroup='';
  else if(placement!=='inside')object.hierarchyGroup=target.hierarchyGroup||'';
  if(changed&&worlds?.has(object.id)){
   delete object.localMatrix3d;object.worldMatrix3d=[...worlds.get(object.id)];
   object.matrixReference3d=legacyReferenceMatrix3d(object);
  }
 }
 const block=next.filter(o=>moving.has(o.id)),rest=next.filter(o=>!moving.has(o.id));
 let index=rest.length;
 if(placement==='before')index=rest.findIndex(o=>o.id===targetId);
 if(placement==='after'||placement==='inside'){
  const branch=descendants(rest,targetId);
  index=Math.max(...rest.map((o,i)=>branch.has(o.id)?i:-1))+1;
 }
 rest.splice(index,0,...block);
 if(worlds)updateEditorEntityHierarchy3d(rest);
 return {entities:rest,selected:roots.map(o=>o.id)};
}

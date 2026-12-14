// ED.UI.07 — which assets each scene uses, who uses an asset (reverse references), what is missing,
// what a deletion would break, renames that keep links, prefab cycles, and the export list.
// Pure: it reads entity data and asks the caller whether an asset exists. It never mutates, except
// `renameReference`, which rewrites the ids in the entities it is given (the caller records one undo step).
//
// Reference fields are listed explicitly (see FIELD_KINDS). A reference stored under another name is not seen;
// add its field name here rather than guessing from values.
export const FIELD_KINDS=Object.freeze({
 assetId:'asset',model3dId:'model',scriptId:'script',clip:'clip',clipId:'clip',audioId:'audio',audioClip:'audio',sound:'audio',soundId:'audio',
 textureId:'texture',texture:'texture',baseColorTexture:'texture',normalTexture:'texture',prefabId:'prefab',controllerId:'controller',hdriId:'hdri',environmentHdri:'hdri'
});
const ARRAY_KINDS=Object.freeze({scripts:'script'});// arrays of plain ids
const MAX_DEPTH=8,MAX_ARRAY=2000;
export const referenceKey=(kind,id)=>kind+':'+id;
const usable=value=>typeof value==='string'&&value.length>0&&value.length<200;

/** Visits every reference of one entity: callback(kind,id,path). */
export function visitReferences(entity,callback){
 const walk=(node,path,depth)=>{
  if(!node||typeof node!=='object'||depth>MAX_DEPTH)return;
  if(Array.isArray(node)){
   if(node.length>MAX_ARRAY)return;
   for(const item of node)walk(item,path,depth+1);return;
  }
  for(const [key,value] of Object.entries(node)){
   const kind=FIELD_KINDS[key];
   if(kind&&usable(value))callback(kind,value,path?path+'.'+key:key);
   else if(ARRAY_KINDS[key]&&Array.isArray(value)){for(const item of value.slice(0,MAX_ARRAY))if(usable(item))callback(ARRAY_KINDS[key],item,path?path+'.'+key:key)}
   else if(value&&typeof value==='object')walk(value,path?path+'.'+key:key,depth+1);
  }
 };
 walk(entity,'',0);
}

/**
 * @param {Array<{id:any,name?:string,entities:any[]}>} scenes
 * @returns index with `uses` (reference key → [{sceneId,entityId,path}]) and `byScene` (sceneId → Set of reference keys)
 */
export function buildReferenceIndex(scenes){
 const uses=new Map(),byScene=new Map(),meta=new Map();
 for(const scene of scenes){
  const keys=new Set();byScene.set(scene.id,keys);
  for(const entity of scene.entities||[])visitReferences(entity,(kind,id,path)=>{
   const key=referenceKey(kind,id);keys.add(key);meta.set(key,{kind,id});
   (uses.get(key)||uses.set(key,[]).get(key)).push({sceneId:scene.id,entityId:entity.id,path});
  });
 }
 return {uses,byScene,meta,scenes:scenes.map(s=>({id:s.id,name:s.name||String(s.id)}))};
}

export const referencesTo=(index,kind,id)=>index.uses.get(referenceKey(kind,id))||[];
export const assetsUsedBy=(index,sceneId)=>[...(index.byScene.get(sceneId)||[])].sort().map(key=>index.meta.get(key));

/** References whose target does not exist. `exists(kind,id)` is the caller's catalogue lookup. */
export function missingReferences(index,exists){
 const out=[];
 for(const [key,list] of index.uses){const {kind,id}=index.meta.get(key);if(!exists(kind,id))out.push({kind,id,count:list.length,users:list})}
 return out.sort((a,b)=>referenceKey(a.kind,a.id).localeCompare(referenceKey(b.kind,b.id)));
}

/** Warning text before deleting an asset, or null when nothing uses it. */
export function deleteWarning(index,kind,id,label=id){
 const list=referencesTo(index,kind,id);if(!list.length)return null;
 const scenes=new Set(list.map(use=>use.sceneId)),names=index.scenes.filter(s=>scenes.has(s.id)).map(s=>s.name);
 return '« '+label+' » est utilisé par '+list.length+' référence(s) dans '+scenes.size+' scène(s) ('+names.slice(0,3).join(', ')+(names.length>3?'…':'')+'). La supprimer laissera ces liens vides.';
}

/** Moves every reference from oldId to newId (rename / move keeps the links). Returns how many were rewritten. */
export function renameReference(entities,kind,oldId,newId){
 let changed=0;
 const walk=(node,depth)=>{
  if(!node||typeof node!=='object'||depth>MAX_DEPTH)return;
  if(Array.isArray(node)){if(node.length>MAX_ARRAY)return;for(const item of node)walk(item,depth+1);return}
  for(const [key,value] of Object.entries(node)){
   if(FIELD_KINDS[key]===kind&&value===oldId){node[key]=newId;changed++}
   else if(ARRAY_KINDS[key]===kind&&Array.isArray(value)){for(let i=0;i<value.length&&i<MAX_ARRAY;i++)if(value[i]===oldId){value[i]=newId;changed++}}
   else if(value&&typeof value==='object')walk(value,depth+1);
  }
 };
 for(const entity of entities)walk(entity,0);
 return changed;
}

/** Cycles in a prefab dependency graph ([{id,nested:[ids]}]). Each cycle is reported once, as [a,b,…,a]. */
export function prefabCycles(prefabs){
 const graph=new Map(prefabs.map(p=>[p.id,p.nested||[]])),state=new Map(),stack=[],cycles=[],seen=new Set();
 const visit=id=>{
  state.set(id,1);stack.push(id);
  for(const next of graph.get(id)||[]){
   if(!graph.has(next))continue;
   if(state.get(next)===1){
    const cycle=stack.slice(stack.indexOf(next));const key=[...cycle].sort().join('|');
    if(!seen.has(key)){seen.add(key);cycles.push([...cycle,next])}
   }else if(!state.has(next))visit(next);
  }
  stack.pop();state.set(id,2);
 };
 for(const id of graph.keys())if(!state.has(id))visit(id);
 return cycles;
}

/** What an export of these scenes must ship: every referenced asset once, with the scenes needing it. */
export function exportAssetList(index,exists=()=>true){
 const list=[];
 for(const [key,uses] of index.uses){const {kind,id}=index.meta.get(key);list.push({kind,id,present:!!exists(kind,id),scenes:[...new Set(uses.map(u=>u.sceneId))]})}
 return list.sort((a,b)=>referenceKey(a.kind,a.id).localeCompare(referenceKey(b.kind,b.id)));
}

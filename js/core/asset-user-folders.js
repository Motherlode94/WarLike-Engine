// User asset folders: collections of catalog assets chosen by the author, stored in the project
// (gameProject.assetFolders). The shared catalog is never modified; an explicitly placed
// asset has one project-local location, rather than a copy in its original category.
// Model: {folders:[{id,name,parent:string|null}],items:{assetKey:folderId}} where assetKey = packId + '::' + assetId
// (the Project pack the asset is listed in, then its id). Pure functions only.
// A folder's parent is another user folder, null (the root of Assets) or one of the project's own folders below.
// An editor that does not know the latter shows such a folder at the root: nothing is lost.
export const systemFolders=Object.freeze({'project-scenes':'Scènes','project-scripts':'Scripts','project-blueprints':'Blueprints','project-prefabs':'Prefabs','project-documents':'Documents','project-imports':'Imports'});
export const isSystemFolder=id=>typeof id==='string'&&Object.hasOwn(systemFolders,id);
export const assetRootFolder='project-root';
const reservedFolder=id=>id===assetRootFolder||isSystemFolder(id);
export const assetKey=(packId,assetId)=>packId+'::'+assetId;
export function parseAssetKey(key){const at=typeof key==='string'?key.indexOf('::'):-1;return at>0?{packId:key.slice(0,at),assetId:key.slice(at+2)}:null}
export const userFolderPrefix='user:';
export const maxUserFolders=200,maxFolderDepth=8,maxFolderName=48,maxFiledAssets=5000;
export const emptyAssetFolders=()=>({folders:[],items:{}});
const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,40}$/.test(value);
const safeAsset=value=>typeof value==='string'&&value.length>0&&value.length<=240&&!['__proto__','prototype','constructor'].includes(value);
export const cleanFolderName=name=>String(name??'').replace(/[\u0000-\u001f\u007f<>\\/:*?"|]/g,' ').replace(/\s+/g,' ').trim().slice(0,maxFolderName);
export const folderValue=id=>userFolderPrefix+id;
export const folderIdFromValue=value=>typeof value==='string'&&value.startsWith(userFolderPrefix)?value.slice(userFolderPrefix.length):null;
const depthOf=(folders,id)=>{let depth=0,at=folders.find(f=>f.id===id);while(at&&depth<=maxFolderDepth+1){depth++;at=at.parent?folders.find(f=>f.id===at.parent):null}return depth};
// Tolerant restore: unknown, duplicate, cyclic or dangling data is dropped, never thrown on.
export function sanitizeAssetFolders(value){
 const out=emptyAssetFolders();
 if(!value||typeof value!=='object'||!Array.isArray(value.folders))return out;
 const seen=new Set(),names=new Map();
 for(const raw of value.folders){
  if(out.folders.length>=maxUserFolders)break;
  if(!raw||!safeId(raw.id)||reservedFolder(raw.id)||seen.has(raw.id))continue;
  const name=cleanFolderName(raw.name);if(!name)continue;
  seen.add(raw.id);out.folders.push({id:raw.id,name,parent:safeId(raw.parent)?raw.parent:null});
 }
 const ids=new Set(out.folders.map(f=>f.id));
 for(const f of out.folders)if(f.parent&&!isSystemFolder(f.parent)&&(!ids.has(f.parent)||f.parent===f.id))f.parent=null;
 // Break cycles and over-deep chains by moving the offending folder to the root.
 for(const f of out.folders)if(depthOf(out.folders,f.id)>maxFolderDepth)f.parent=null;
 for(const f of out.folders){const key=(f.parent||'')+'|'+f.name.toLowerCase();if(names.has(key)){let n=2,next;do next=f.name.slice(0,maxFolderName-5)+' ('+n++ +')';while(names.has((f.parent||'')+'|'+next.toLowerCase()));f.name=next}names.set((f.parent||'')+'|'+f.name.toLowerCase(),1)}
 if(value.items&&typeof value.items==='object'){
  let count=0;
  for(const [asset,folder] of Object.entries(value.items)){if(count>=maxFiledAssets)break;if(safeAsset(asset)&&(ids.has(folder)||reservedFolder(folder))){out.items[asset]=folder;count++}}
 }
 return out;
}
export const folderChildren=(model,parent=null)=>model.folders.filter(f=>(f.parent||null)===parent);
export const findFolder=(model,id)=>model.folders.find(f=>f.id===id)||null;
export function folderPath(model,id){const parts=[];let at=findFolder(model,id),guard=0;while(at&&guard++<=maxFolderDepth+1){parts.unshift(at.name);if(isSystemFolder(at.parent))parts.unshift(systemFolders[at.parent]);at=at.parent?findFolder(model,at.parent):null}return parts.join(' / ')}
export function descendantIds(model,id){const out=[id];for(let i=0;i<out.length;i++)for(const f of model.folders)if(f.parent===out[i]&&!out.includes(f.id))out.push(f.id);return out}
const sameName=(model,parent,name,exceptId=null)=>model.folders.some(f=>f.id!==exceptId&&(f.parent||null)===(parent||null)&&f.name.toLowerCase()===name.toLowerCase());
export function nextFolderId(model){let n=model.folders.length+1,id;do id='f'+(n++).toString(36)+Math.random().toString(36).slice(2,6);while(model.folders.some(f=>f.id===id));return id}
// Each operation returns {ok:true,model,id?} or {ok:false,error}; the input model is never mutated.
const clone=model=>({folders:model.folders.map(f=>({...f})),items:{...model.items}});
const fail=error=>({ok:false,error});
export function createFolder(model,name,parent=null){
 const clean=cleanFolderName(name);if(!clean)return fail('Donne un nom au dossier.');
 if(parent&&!isSystemFolder(parent)&&!findFolder(model,parent))return fail('Dossier parent introuvable.');
 if(model.folders.length>=maxUserFolders)return fail('Limite de '+maxUserFolders+' dossiers atteinte.');
 if(parent&&depthOf(model.folders,parent)>=maxFolderDepth)return fail('Profondeur maximale ('+maxFolderDepth+') atteinte.');
 if(sameName(model,parent,clean))return fail('Un dossier « '+clean+' » existe déjà ici.');
 const next=clone(model),id=nextFolderId(model);next.folders.push({id,name:clean,parent:parent||null});return {ok:true,model:next,id};
}
export function renameFolder(model,id,name){
 const folder=findFolder(model,id);if(!folder)return fail('Dossier introuvable.');
 const clean=cleanFolderName(name);if(!clean)return fail('Donne un nom au dossier.');
 if(sameName(model,folder.parent,clean,id))return fail('Un dossier « '+clean+' » existe déjà ici.');
 const next=clone(model);next.folders.find(f=>f.id===id).name=clean;return {ok:true,model:next,id};
}
// Deleting a folder removes it and its sub-folders and releases the assets filed inside them
// (assets themselves are never deleted: they stay in their catalog category).
export function deleteFolder(model,id){
 if(!findFolder(model,id))return fail('Dossier introuvable.');
 const gone=new Set(descendantIds(model,id)),next=clone(model);
 next.folders=next.folders.filter(f=>!gone.has(f.id));
 let released=0;for(const [asset,folder] of Object.entries(next.items))if(gone.has(folder)){delete next.items[asset];released++}
 return {ok:true,model:next,removed:gone.size,released};
}
export function moveFolder(model,id,parent){
 const folder=findFolder(model,id);if(!folder)return fail('Dossier introuvable.');
 parent=parent||null;
 if(parent&&!isSystemFolder(parent)&&!findFolder(model,parent))return fail('Dossier cible introuvable.');
 if(parent&&descendantIds(model,id).includes(parent))return fail('Impossible de déplacer un dossier dans lui-même.');
 if((folder.parent||null)===parent)return {ok:true,model,id};
 if(sameName(model,parent,folder.name,id))return fail('Un dossier « '+folder.name+' » existe déjà dans la cible.');
 const next=clone(model);next.folders.find(f=>f.id===id).parent=parent;
 const deepest=Math.max(...descendantIds(next,id).map(d=>depthOf(next.folders,d)));
 if(deepest>maxFolderDepth)return fail('Profondeur maximale ('+maxFolderDepth+') atteinte.');
 return {ok:true,model:next,id};
}
// folder=null releases the asset (it is then only found through its catalog category).
export function fileAsset(model,assetId,folder){
 if(!safeAsset(assetId))return fail('Asset invalide.');
 if(folder&&!reservedFolder(folder)&&!findFolder(model,folder))return fail('Dossier introuvable.');
 if(!folder&&!(assetId in model.items))return {ok:true,model};
 if(folder&&model.items[assetId]===folder)return {ok:true,model};
 if(folder&&!(assetId in model.items)&&Object.keys(model.items).length>=maxFiledAssets)return fail('Limite d’assets rangés atteinte.');
 const next=clone(model);if(folder)next.items[assetId]=folder;else delete next.items[assetId];return {ok:true,model:next};
}
/**
 * File several assets and move several folders at once: all of them or none. A folder below another selected one
 * moves with it. `target`: user/system folder, assetRootFolder (Assets), or null (release to original location).
 */
export function moveItems(model,{assets=[],folders=[]},target=null){
 if(target&&!reservedFolder(target)&&!findFolder(model,target))return fail('Dossier cible introuvable.');
 const tops=folders.filter(id=>findFolder(model,id)&&!folders.some(other=>other!==id&&descendantIds(model,other).includes(id)));
 let next=model;
 for(const id of tops){const r=moveFolder(next,id,target===assetRootFolder?null:target);if(!r.ok)return r;next=r.model}
 for(const key of assets){const r=fileAsset(next,key,target);if(!r.ok)return r;next=r.model}
 return {ok:true,model:next,folders:tops.length,assets:assets.length};
}
export const assetFolderId=(model,assetId)=>model.items[assetId]||null;
// Assets inside a folder include those of its sub-folders (like opening a folder tree).
export function assetInUserFolder(model,assetId,folderId){const at=model.items[assetId];return !!at&&descendantIds(model,folderId).includes(at)}
export function folderCounts(model,assetIds){const direct={};for(const id of assetIds){const f=model.items[id];if(f)direct[f]=(direct[f]||0)+1}const out={};for(const f of model.folders)out[f.id]=descendantIds(model,f.id).reduce((n,d)=>n+(direct[d]||0),0);return out}
// Flat, depth-first listing used by menus and the tree: [{folder,depth,system}]; `system` is the project folder the
// branch hangs from (null at the root of Assets).
export function folderTree(model){const out=[],walk=(parent,depth,system)=>{for(const f of folderChildren(model,parent).slice().sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}))){out.push({folder:f,depth,system});walk(f.id,depth+1,system)}};walk(null,0,null);for(const id of Object.keys(systemFolders))walk(id,1,id);return out}
// Asset keys filed in a folder, sub-folders included.
export function keysInFolder(model,folderId){const ids=new Set(descendantIds(model,folderId));return Object.entries(model.items).filter(([,folder])=>ids.has(folder)).map(([key])=>key)}

// Hierarchy -> Project: store references to the new prefabs in the requested user folder.
export function planPrefabFolderDrop(value,folder,count){
 const model=sanitizeAssetFolders(value);
 if(!folder)return {ok:true,model};
 if(!findFolder(model,folder))return fail('Dossier cible introuvable.');
 if(Object.keys(model.items).length+count>maxFiledAssets)return fail('Limite d’assets rangés atteinte.');
 return {ok:true,model};
}
export function fileCreatedPrefabs(value,folder,prefabs){
 const model=sanitizeAssetFolders(value),keys=[...new Set(prefabs.map(p=>assetKey('project-prefabs',p.id)))];
 const plan=planPrefabFolderDrop(model,folder,keys.filter(key=>!Object.hasOwn(model.items,key)).length);if(!plan.ok||!folder)return plan;
 return moveItems(plan.model,{assets:keys},folder);
}


// Existing instance roots are filed by reference, not cloned or modified.
export function prefabFolderDropSource(root,prefabs){
 const link=root?.prefabLinks?.[0]||(root?.prefabSourceId?{prefabId:root.prefabSourceId,rootId:root.prefabInstanceRootId??root.id}:null);
 if(!link||link.rootId!==root.id)return {ok:true,prefab:null};
 const prefab=prefabs.find(p=>p.id===link.prefabId);
 return prefab?{ok:true,prefab}:fail('Source du prefab absente : '+root.name);
}

// The direct contents of a directory are distinct from the recursive folder
// utilities retained for legacy callers. Opening a parent does not show its
// children's files as duplicates.
export function directAssetKeys(model,folderId){return Object.entries(model.items).filter(([,folder])=>folder===folderId).map(([key])=>key)}
// The same library record can appear in collections and aggregate catalog views.
// Project-owned files keep their source namespace; 2D and 3D remain distinct.
export function assetPlacementIdentity(key,packType){
 const parsed=parseAssetKey(key);if(!parsed||parsed.packId.startsWith('project-'))return key;
 const type=packType(parsed.packId);return type?'library:'+type+'::'+parsed.assetId:key;
}
export function assetPlacementIndex(model,packType){
 const placed=new Map();
 for(const [key,folder] of Object.entries(model.items)){
  const identity=assetPlacementIdentity(key,packType);
  if(!placed.has(identity))placed.set(identity,new Set());
  placed.get(identity).add(folder);
 }
 return placed;
}
// Explicit moves consolidate aliases of the selected record, without changing
// any unrelated legacy assignments. The transaction remains all-or-nothing.
export function moveAssetItems(model,items,target,packType){
 const assets=[...new Map((items.assets||[]).map(key=>[assetPlacementIdentity(key,packType),key])).values()];
 const selected=new Set(assets.map(key=>assetPlacementIdentity(key,packType)));
 const next={folders:model.folders,items:Object.fromEntries(Object.entries(model.items).filter(([key])=>!selected.has(assetPlacementIdentity(key,packType))))};
 return moveItems(next,{assets,folders:items.folders||[]},target);
}

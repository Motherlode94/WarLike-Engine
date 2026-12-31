// @ts-check
// Prefabs of a project. The library of prefabs belongs to the browser and is shared by its projects; a project carries
// with it the prefabs it uses (instances in its scenes, script fields, and what these prefabs are made of), so that it can
// be saved, opened elsewhere and exported as a game. In a script field a prefab is {$prefab:id}; an object is its id.
import {durableStorage} from './durable-storage.js';
import {readPrefabs,storedPrefabs,mutatePrefabLibrary,instantiatePrefabHierarchy} from './prefab-library.js';

export const MAX_PROJECT_PREFABS=500;
/** @param {any} value @returns {string|null} */
export const prefabReference=value=>value&&typeof value==='object'&&typeof value.$prefab==='string'&&value.$prefab?value.$prefab:null;
/** @param {any} object @param {Set<string>} ids */
function usedBy(object,ids){
 if(typeof object?.prefabSourceId==='string')ids.add(object.prefabSourceId);
 for(const link of Array.isArray(object?.prefabLinks)?object.prefabLinks:[])if(typeof link?.prefabId==='string')ids.add(link.prefabId);
 for(const component of Array.isArray(object?.warScripts)?object.warScripts:[])for(const value of Object.values(component?.values||{})){const id=prefabReference(value);if(id)ids.add(id)}
}
/** Valid records only, copied. @param {any} value @returns {any[]} */
export function sanitizeProjectPrefabs(value){
 if(!Array.isArray(value))return [];const seen=new Set(),out=[];
 for(const p of value){if(out.length>=MAX_PROJECT_PREFABS)break;if(!p||typeof p.id!=='string'||!p.id||seen.has(p.id)||!p.components||typeof p.components!=='object')continue;seen.add(p.id);out.push(JSON.parse(JSON.stringify(p)))}
 return out;
}
/** Records of every prefab used by these objects, sources of nested prefabs and variants included. The library comes first
 * (it is where a prefab is edited); a prefab that is not there is taken from the project.
 * `keep`: also those the project already has and that are still in the library (a prefab made for later).
 * @param {any[]} entities @param {any} project @param {any} [storage] @param {{keep?:boolean}} [options] @returns {any[]} */
export function collectProjectPrefabs(entities,project,storage=durableStorage,{keep=false}={}){
 /** @type {Set<string>} */const ids=new Set();
 if(keep&&project?.prefabs?.length){const there=new Set(storedPrefabs(storage).map(p=>p.id));for(const p of project.prefabs)if(there.has(p?.id))ids.add(p.id)}
 for(const o of entities)usedBy(o,ids);
 for(const scene of Array.isArray(project?.scenes)?project.scenes:[])for(const o of Array.isArray(scene?.entities)?scene.entities:[])usedBy(o,ids);
 if(!ids.size)return [];
 const byId=new Map(sanitizeProjectPrefabs(project?.prefabs).map(p=>[p.id,p]));for(const p of storedPrefabs(storage))byId.set(p.id,p);
 const out=[];for(const id of ids){ // the set grows while it is read
  const p=byId.get(id);if(!p||out.length>=MAX_PROJECT_PREFABS)continue;out.push(JSON.parse(JSON.stringify(p)));
  if(typeof p.basePrefabId==='string')ids.add(p.basePrefabId);usedBy(p.components,ids);
  for(const node of [...(p.nodes||[]),...(p.addedNodes||[])]){usedBy(node?.data,ids);if(typeof node?.nested?.prefabId==='string')ids.add(node.nested.prefabId)}
  for(const patch of Object.values(p.overrides||{}))usedBy(patch,ids);
 }
 return out;
}
/** Brings the prefabs carried by the project up to date (before Play, a save or an export). @param {any} project @param {any[]} entities @param {any} [storage] @param {{keep?:boolean}} [options] */
export function syncProjectPrefabs(project,entities,storage=durableStorage,options={keep:true}){project.prefabs=collectProjectPrefabs(entities,project,storage,options);return project.prefabs}
/** A prefab made in this project belongs to it, even before it is used. @param {any} project @param {any} prefab */
export function addProjectPrefab(project,prefab){if(prefab?.id&&!(project.prefabs||[]).some((/** @type {any} */p)=>p.id===prefab.id))project.prefabs=[...(project.prefabs||[]),JSON.parse(JSON.stringify(prefab))];return prefab}
/** Puts in the library the prefabs of an opened project that are not there. One that is there is never replaced.
 * @param {any} project @param {any} [storage] @returns {number} how many were added */
export function installProjectPrefabs(project,storage=durableStorage){
 const known=new Set(storedPrefabs(storage).map(p=>p.id)),missing=sanitizeProjectPrefabs(project?.prefabs).filter(p=>!known.has(p.id));if(!missing.length)return 0;
 try{mutatePrefabLibrary(storage,(/** @type {any[]} */entries)=>{entries.push(...missing)});return missing.length}catch(error){console.warn('[WarLike Prefabs]',error);return 0}
}
/** @type {WeakMap<any[],Map<string,any>>} */
const resolved=new WeakMap();
/** A prefab of the project, ready to be instantiated, or null. @param {any} project @param {string} id */
export function projectPrefab(project,id){
 const list=project?.prefabs;if(!Array.isArray(list))return null;let map=resolved.get(list);
 if(!map){map=new Map(readPrefabs(/** @type {any} */({getItem:()=>JSON.stringify(list)})).filter(p=>!p.invalidVariant).map(p=>[p.id,p]));resolved.set(list,map)}
 return map.get(id)||null;
}
/** The prefab as an object of the running game: inactive, out of the Hierarchy, made once. Scripts read it and
 * `Instantiate` copies it, as Unity does with a prefab asset. Play ends: it goes away with the other created objects.
 * @param {any[]} entities @param {any} project @param {string} id @returns {any|null} */
export function prefabAsset(entities,project,id){
 const made=entities.find(o=>o._prefabAsset===id&&!o._sequenceDestroyed);if(made)return made;
 const prefab=projectPrefab(project,id);if(!prefab)return null;
 let next=1;for(const o of entities)if(o.id>=next)next=o.id+1;
 const source=prefab.nodes?.find((/** @type {any} */n)=>n.parentKey==null)?.data||prefab.components,result=instantiatePrefabHierarchy(prefab,next,Number(source.x)||0,Number(source.y)||0);
 for(const o of result.entities){o._spawned=true;o._prefabPart=true}
 const root=result.entities.find((/** @type {any} */o)=>o.id===result.rootId);root._prefabAsset=id;root.enabled=false;root.name=prefab.name||root.name;
 entities.push(...result.entities);return root;
}

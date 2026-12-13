// @ts-check
// WS.23 — Prefab API for WarScript: create, destroy and find objects while the game runs.
//
//   Instantiate (source)                         copy of `source` at its own place; returns the new object's id
//   Instantiate (source, position)               … at a Vector3 position (metres, like transform.position)
//   Instantiate (source, position, rotationY)    … turned by rotationY degrees
//   Instantiate (source, position, rotationY, parentId)  … as a child of another object
//     source = id of a scene object used as a model (with its children), its name, or a catalogue asset ("crate", a 3D model id)
//   Destroy () · Destroy (id) · Destroy (id, seconds)    the object and its children; OnDestroy runs on their scripts
//   Find (name) · FindWithTag (tag) · CountWithTag (tag) 0 when nothing matches
//   GameObject.Exists / Name / Position / SetPosition / SetActive / Parent / SetParent (id, …)
//   Prefab.Preload (source, count) · Prefab.Release (id)  object pool: Release hides an instance, Instantiate reuses it
//
// Copies made while playing are removed from the scene when destroyed (they never pile up);
// objects authored in the scene are only marked destroyed, as the Blueprint action does, and
// Stop restores them.
import {activeSelf,setActiveSelf} from './active-hierarchy.js';
import {getAsset} from '../assets/catalog.js';
import {prefab3d,get3dAsset} from '../assets/catalog-3d.js';

/** @typedef {import('../../types/scene-object').SceneObject} SceneObject */
export const PREFAB_SCRIPT_CALLS=Object.freeze(['Instantiate','Destroy','Find','FindWithTag','CountWithTag','GameObject.Exists','GameObject.Name','GameObject.Position','GameObject.SetPosition','GameObject.SetActive','GameObject.Parent','GameObject.SetParent','Prefab.Preload','Prefab.Release','AssetState.Get','AssetState.Has','AssetState.Set']);
export const MAX_SCENE_OBJECTS=10000,MAX_SPAWNS_PER_FRAME=128,MAX_POOL_SIZE=256;

// Generic catalogue visual states; no damage, ownership, repair or capture logic.
// Resolve declared catalogue relationships, never construct arbitrary file URLs.
/** @param {any} asset @param {(id:string)=>any} lookup */
export function assetVariantFamily(asset,lookup){
 if(!asset||!['WarLike','WarLike Originals'].includes(asset.author))return null;
 const id=asset.id;if(typeof id!=='string')return null;
 const rootId=asset.stateOf||id.replace(/-damaged(?:-light)?$/,'');
 const master=rootId===id?asset:lookup(rootId);
 if(!master||master.author!==asset.author||master.pack!==asset.pack||master.view!==asset.view)return null;
 /** @type {Record<string,any>} */const states={master};
 for(const [key,suffix] of [['damagedLight','-damaged-light'],['damaged','-damaged']]){
  const declared=master.states?.[key]||master[key];if(!declared)continue;
  const candidate=lookup(declared.id||master.id+suffix),url=declared.url||declared.spriteUrl;
  if(!candidate||candidate===master||candidate.author!==master.author||candidate.pack!==master.pack||candidate.view!==master.view||candidate.shape!==master.shape)continue;
  if(typeof url!=='string'||url!==(candidate.url||candidate.spriteUrl))continue;
  states[key]=candidate;
 }
 const current=Object.keys(states).find(k=>states[k].id===id);
 return current&&Object.keys(states).length>1?{current,states}:null;
}
/** @param {any} o @param {string} mode */
export function assetStateView(o,mode){
 const three=mode==='3d',lookup=three?get3dAsset:getAsset,asset=lookup(three?(o?.model3dId||o?.assetId):o?.assetId),family=assetVariantFamily(asset,lookup);
 if(!family)return {current:'',states:[],writable:false};
 // Use a dedicated visual child when swapping meshes on physical/rigged actors.
 // Reject systems whose geometry or animation bindings would need rebuilding.
 const writable=!o._sequenceDestroyed&&!o._pooled&&!o.proceduralModel&&!(o.meshCollider&&o.meshCollider.enabled!==false)&&!(o.animatorGraph&&o.animatorGraph.enabled!==false)&&!o.animation3dClip&&!(o.spriteAnimator2d&&o.spriteAnimator2d.enabled!==false);
 return {current:family.current,states:Object.keys(family.states),writable};
}
/** @param {any} o @param {string} mode @param {any} key */
export function setAssetVisualState(o,mode,key){
 if(!['master','damagedLight','damaged'].includes(key))throw Error('État visuel attendu : master, damagedLight ou damaged.');
 if(!o||o._sequenceDestroyed||o._pooled)throw Error('Objet visuel absent ou détruit.');
 const three=mode==='3d',lookup=three?get3dAsset:getAsset,id=three?(o.model3dId||o.assetId):o.assetId;
 const family=assetVariantFamily(lookup(id),lookup),next=family?.states[key];
 if(!next)throw Error('Variante visuelle non déclarée : '+key);
 if(next.id===id)return;
 if(!assetStateView(o,mode).writable)throw Error('Variante : utiliser un enfant visuel sans Mesh Collider, Animator ou modèle procédural.');
 // Keep ID, transform, scripts, physics settings, material overrides and every
 // other authored property intact. A model wrapper with a distinct ID stays.
 if(three&&o.model3dId){o.model3dId=next.id;if(o.assetId===id)o.assetId=next.id}
 else o.assetId=next.id;
}


/** Runtime state of one Play session; reset at Play and Stop. */
/** @typedef {{spawnedThisFrame:number,timers:Array<{id:number,remaining:number}>,pools:Map<string,number[]>}} PrefabRuntime */
/** @type {PrefabRuntime} */
export const prefabRuntime={spawnedThisFrame:0,timers:[],pools:new Map()};
export function resetPrefabRuntime(){prefabRuntime.spawnedThisFrame=0;prefabRuntime.timers=[];prefabRuntime.pools=new Map()}

const alive=(/** @type {SceneObject|undefined} */o)=>!!o&&!o._sequenceDestroyed&&!o._pooled;
/** @param {SceneObject[]} entities @param {number} id */
const byId=(entities,id)=>entities.find(o=>o.id===id);
/** @param {any} value @returns {number} */
function idArg(value){if(!Number.isSafeInteger(value)||value<1)throw Error('Identifiant d’objet attendu (entier positif).');return value}
/** @param {SceneObject[]} entities @param {number} id */
function liveObject(entities,id){const object=byId(entities,idArg(id));if(!alive(object))throw Error('Objet '+id+' introuvable ou détruit.');return /** @type {SceneObject} */(object)}
/** The object and every descendant, parents first. @param {SceneObject[]} entities @param {SceneObject} root */
function subtree(entities,root){
 const out=[root],seen=new Set([root.id]);
 for(let i=0;i<out.length;i++)for(const child of entities)if(child.parentId===out[i].id&&!seen.has(child.id)){seen.add(child.id);out.push(child)}
 return out;
}
/** @param {SceneObject[]} entities */
const nextFreeId=entities=>{let max=0;for(const o of entities)if(o.id>max)max=o.id;return max+1};

// ---- positions: metres in scripts, scene units (64 per metre) in objects --------------
/** @param {SceneObject} o @param {string} mode */
export const positionOf=(o,mode)=>mode==='3d'?{x:(Number(o.x)||0)/64,y:Number(o.elevation3d)||0,z:(Number(o.y)||0)/64}:{x:(Number(o.x)||0)/64,y:(Number(o.y)||0)/64,z:0};
/** @param {any} v */
function vector(v){if(!v||typeof v!=='object'||!['x','y','z'].every(k=>Number.isFinite(v[k])))throw Error('Position Vector3 attendue.');return v}
/** Moves an object and its children together. @param {SceneObject[]} entities @param {SceneObject} root @param {any} target @param {string} mode */
function moveTree(entities,root,target,mode){
 const from=positionOf(root,mode),dx=(target.x-from.x)*64,dy=mode==='3d'?(target.z-from.z)*64:(target.y-from.y)*64,dz=mode==='3d'?target.y-from.y:0;
 for(const o of subtree(entities,root)){o.x=(Number(o.x)||0)+dx;o.y=(Number(o.y)||0)+dy;if(mode==='3d')o.elevation3d=(Number(o.elevation3d)||0)+dz}
}

// ---- sources ---------------------------------------------------------------------------
/** A scene object (id or name) or a catalogue asset. @param {SceneObject[]} entities @param {any} source @param {string} mode */
function resolveSource(entities,source,mode){
 if(typeof source==='number'){const model=byId(entities,idArg(source));if(!model||model._sequenceDestroyed)throw Error('Modèle '+source+' introuvable.');return {key:'id:'+source,model}}
 if(typeof source!=='string'||!source||source.length>120)throw Error('Source attendue : identifiant, nom d’objet ou asset du catalogue.');
 const model=entities.find(o=>o.name===source&&!o._sequenceDestroyed&&!o._pooled&&!o._spawned);
 if(model)return {key:'name:'+source,model};
 const made=mode==='3d'?prefab3d(source,1,0,0):catalog2d(source);
 if(!made)throw Error('Aucun objet ni asset nommé « '+source+' ».');
 return {key:'asset:'+source,model:/** @type {SceneObject} */(made),fromCatalogue:true};
}
/** @param {string} id */
function catalog2d(id){const asset=getAsset(id);if(!asset)return null;return {id:1,name:asset.name,type:'prefab',assetId:asset.id,x:0,y:0,w:asset.width,h:asset.height,color:'#6f9eaf',hp:asset.hp,animation:asset.kind==='effect'?'loop':'idle',animationSpeed:1}}

// Runtime-only fields that must not be copied to a new instance.
const transient=['_sequenceDestroyed','_pooled','_poolKey','sequenceLocal','sequenceLocalTypes','_support2d','_support3d','_animatorFrame','_platformMotion','_netRemote'];
/** @param {SceneObject} copy */
function freshCopy(copy){
 for(const key of transient)delete copy[key];
 copy.playable3d=false;
 // Scripts start again on the copy (Awake, Start…), with the values written in the model.
 for(const list of ['warScripts','webScripts','csharpComponents'])if(Array.isArray(copy[list]))copy[list]=copy[list].map((/** @type {any} */c)=>{const {runtime,...rest}=c;return rest});
 return copy;
}

/**
 * Creates a copy of a model (with its children). Reuses a pooled instance when one is free.
 * @param {any} ctx script context (entities, mode) @param {any} source @param {{position?:any,rotationY?:number,parentId?:number,fresh?:boolean}} [options] fresh: never take from the pool (Preload)
 * @returns {number} id of the new root object
 */
export function instantiateObject(ctx,source,{position,rotationY,parentId,fresh=false}={}){
 const entities=/** @type {SceneObject[]} */(ctx.entities),mode=ctx.mode==='3d'?'3d':'2d';
 if(++prefabRuntime.spawnedThisFrame>MAX_SPAWNS_PER_FRAME)throw Error(MAX_SPAWNS_PER_FRAME+' instanciations maximum par image.');
 const {key,model,fromCatalogue}=resolveSource(entities,source,mode);
 if(parentId!==undefined&&parentId!==0)liveObject(entities,parentId);
 let root;
 const pooled=fresh?undefined:prefabRuntime.pools.get(key)?.find(id=>byId(entities,id)?._pooled);
 if(pooled!==undefined){
  root=/** @type {SceneObject} */(byId(entities,pooled));
  for(const o of subtree(entities,root)){delete o._pooled;freshCopy(o)}
  const template=model;
  // A reused instance restarts its scripts from the model's components.
  if(Array.isArray(template.warScripts))root.warScripts=template.warScripts.map((/** @type {any} */c)=>{const {runtime,...rest}=structuredClone(c);return rest});
  setActiveSelf(root,true);root.visible=template.visible!==false;
  moveTree(entities,root,positionOf(template,mode),mode);
 }else{
  const tree=fromCatalogue?[model]:subtree(entities,model);
  if(entities.length+tree.length>MAX_SCENE_OBJECTS)throw Error('Limite de '+MAX_SCENE_OBJECTS+' objets atteinte.');
  let next=nextFreeId(entities);const ids=new Map(tree.map(o=>[o.id,next++]));
  const copies=tree.map(o=>{const copy=freshCopy(structuredClone(o));copy.id=/** @type {number} */(ids.get(o.id));copy.parentId=o===model?null:(ids.get(/** @type {number} */(o.parentId))??o.parentId??null);copy._spawned=true;if(o===model){copy.name=String(o.name||'Objet')+' (copie)';if(o.enabled===false)copy.enabled=true;if(o.visible===false&&!fromCatalogue)copy.visible=true}return copy});
  entities.push(...copies);root=copies[0];
 }
 root._poolKey=key;
 if(parentId)root.parentId=parentId;
 if(position!==undefined)moveTree(entities,root,vector(position),mode);
 if(rotationY!==undefined){if(!Number.isFinite(rotationY))throw Error('Rotation en degrés attendue.');root.rotation=rotationY}
 return root.id;
}

/**
 * Destroys an object and its children now. OnDestroy runs on their scripts (the runtime
 * detaches destroyed objects). Copies made while playing are removed at the end of the frame.
 * @param {SceneObject[]} entities @param {number} id
 */
export function destroyObject(entities,id){
 const root=byId(entities,idArg(id));if(!root||root._sequenceDestroyed)return false;
 for(const o of subtree(entities,root))o._sequenceDestroyed=true;
 prefabRuntime.timers=prefabRuntime.timers.filter(t=>t.id!==id);return true;
}
/** Removes destroyed copies made while playing. Returns how many objects were removed. @param {SceneObject[]} entities @param {(keep:(o:SceneObject)=>boolean)=>number} keep */
export function purgeDestroyedCopies(entities,keep){
 if(!entities.some(o=>o._spawned&&o._sequenceDestroyed))return 0;
 return keep(o=>!(o._spawned&&o._sequenceDestroyed));
}
/** Advances delayed Destroy calls and opens a new frame for the spawn budget. @param {number} dt @param {SceneObject[]} entities */
export function tickPrefabRuntime(dt,entities){
 prefabRuntime.spawnedThisFrame=0;if(!prefabRuntime.timers.length)return;
 const frame=Math.max(0,Math.min(.1,Number(dt)||0)),due=[];
 for(const timer of prefabRuntime.timers){timer.remaining-=frame;if(timer.remaining<=1e-9)due.push(timer.id)}
 prefabRuntime.timers=prefabRuntime.timers.filter(t=>t.remaining>1e-9);
 for(const id of due)destroyObject(entities,id);
}

/**
 * Runs one WS.23 call for a script attached to `entity`.
 * @param {SceneObject} entity @param {any} ctx @param {string} name @param {any[]} args
 */
export function callPrefabScript(entity,ctx,name,args){
 const entities=/** @type {SceneObject[]} */(ctx.entities),mode=ctx.mode==='3d'?'3d':'2d';
 switch(name){
  case 'AssetState.Get':if(args.length!==1)throw Error('AssetState.Get(id) attendu.');return assetStateView(liveObject(entities,args[0]),mode).current;
  case 'AssetState.Has':if(args.length!==2||typeof args[1]!=='string')throw Error('AssetState.Has(id, état) attendu.');return assetStateView(liveObject(entities,args[0]),mode).states.includes(args[1]);
  case 'AssetState.Set':if(args.length!==2)throw Error('AssetState.Set(id, état) attendu.');setAssetVisualState(liveObject(entities,args[0]),mode,args[1]);return null;
  case 'Instantiate':{
   if(args.length<1||args.length>4)throw Error('Instantiate(source, position, rotationY, parentId) : 1 à 4 arguments.');
   return instantiateObject(ctx,args[0],{position:args[1],rotationY:args[2],parentId:args[3]});
  }
  case 'Destroy':{
   if(args.length>2)throw Error('Destroy(id, secondes) : 2 arguments maximum.');
   const id=args.length?idArg(args[0]):entity.id;
   if(args.length===2){const delay=args[1];if(typeof delay!=='number'||!Number.isFinite(delay)||delay<0||delay>3600)throw Error('Délai de destruction entre 0 et 3600 secondes.');if(delay>0){if(prefabRuntime.timers.length>=4096)throw Error('Trop de destructions différées.');prefabRuntime.timers.push({id,remaining:delay});return null}}
   destroyObject(entities,id);return null;
  }
  case 'Find':{if(args.length!==1||typeof args[0]!=='string')throw Error('Find attend un nom.');return entities.find(o=>alive(o)&&o.name===args[0])?.id??0}
  case 'FindWithTag':case 'CountWithTag':{
   if(args.length!==1||typeof args[0]!=='string')throw Error(name+' attend un tag.');
   const tagged=entities.filter(o=>alive(o)&&activeSelf(o)&&Array.isArray(o.tags)&&o.tags.includes(args[0]));
   return name==='FindWithTag'?tagged[0]?.id??0:tagged.length;
  }
  case 'GameObject.Exists':if(args.length!==1)throw Error('Un identifiant attendu.');return Number.isSafeInteger(args[0])&&alive(byId(entities,args[0]));
  case 'GameObject.Name':if(args.length!==1)throw Error('Un identifiant attendu.');return String(liveObject(entities,args[0]).name||'');
  case 'GameObject.Position':if(args.length!==1)throw Error('Un identifiant attendu.');return positionOf(liveObject(entities,args[0]),mode);
  case 'GameObject.SetPosition':if(args.length!==2)throw Error('SetPosition(id, position) attendu.');moveTree(entities,liveObject(entities,args[0]),vector(args[1]),mode);return null;
  case 'GameObject.SetActive':if(args.length!==2||typeof args[1]!=='boolean')throw Error('SetActive(id, booléen) attendu.');setActiveSelf(liveObject(entities,args[0]),args[1]);return null;
  case 'GameObject.Parent':if(args.length!==1)throw Error('Un identifiant attendu.');return liveObject(entities,args[0]).parentId||0;
  case 'GameObject.SetParent':{
   if(args.length!==2)throw Error('SetParent(id, parentId) attendu ; 0 détache.');
   const child=liveObject(entities,args[0]);if(args[1]===0){child.parentId=null;return null}
   const parent=liveObject(entities,args[1]);if(subtree(entities,child).includes(parent))throw Error('Un objet ne peut pas devenir l’enfant de son propre descendant.');
   child.parentId=parent.id;return null;
  }
  case 'Prefab.Preload':{
   if(args.length!==2||!Number.isSafeInteger(args[1])||args[1]<1||args[1]>MAX_POOL_SIZE)throw Error('Prefab.Preload(source, nombre) : de 1 à '+MAX_POOL_SIZE+' objets.');
   const ids=[];for(let i=0;i<args[1];i++){const id=instantiateObject(ctx,args[0],{fresh:true});prefabRuntime.spawnedThisFrame--;releaseObject(entities,id);ids.push(id)}
   return null;
  }
  case 'Prefab.Release':if(args.length!==1)throw Error('Un identifiant attendu.');releaseObject(entities,idArg(args[0]));return null;
 }
 throw Error('Méthode inconnue : '+name);
}
/** Hides an instance and keeps it for the next Instantiate of the same source. @param {SceneObject[]} entities @param {number} id */
function releaseObject(entities,id){
 const root=liveObject(entities,id);if(!root._poolKey)throw Error('Seul un objet créé par Instantiate peut retourner dans le pool.');
 const pool=prefabRuntime.pools.get(root._poolKey)??[];if(pool.length>=MAX_POOL_SIZE&&!pool.includes(id)){destroyObject(entities,id);return}
 for(const o of subtree(entities,root))o._pooled=true;setActiveSelf(root,false);
 if(!pool.includes(id))pool.push(id);prefabRuntime.pools.set(root._poolKey,pool);
}

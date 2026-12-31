// @ts-check
// SCENE.ADD.01 : the identity model of several scenes loaded at once. Pure data functions; nothing here is wired into
// Play yet, so LoadScene keeps its Single behaviour untouched. Written before any merge of entities (SCENE.ADD.02).
//
// Rules (see docs/scene-additive.md):
//  - A scene INSTANCE is one loaded copy of a scene definition: key « <sceneId>#<n> » (n counts the copies of that
//    scene opened in this session, so the same scene can be loaded twice, as in Unity).
//  - Every live entity belongs to exactly one instance: runtime field `_sceneKey` (runtime-only: the `_` prefix keeps
//    it out of copies, saves and exports, like every other runtime field).
//  - An entity keeps `_authoredId`, the id its scene file gives it; `id` is the live id, unique in the whole session.
//  - The first instance (Single, or the first one of an additive session) keeps its authored ids unchanged, so scripts,
//    saves and Blueprints written for a single scene behave exactly as before.
//  - Later instances get fresh ids from a monotonic allocator: an id freed by an unloaded scene is never reused in the
//    session, so a stale reference can never retarget another object.
//  - References (parentId, targetId…) are rewritten inside the instance that owns them; a reference to an id that
//    is not in its own scene is left as it is (cross-scene references are resolved by (instance, authoredId)).

export const SCENE_KEY_FIELD='_sceneKey';
export const AUTHORED_ID_FIELD='_authoredId';
export const MAX_SCENE_INSTANCES=16;
export const MAX_LIVE_ENTITIES=10000;

/** Fields whose value is the id of another entity: the editor paste's list, plus the references of joints (`connectedId`),
 *  Blueprint actions (`otherId`), Timeline triggers (`directorId`) and the navigation agent (`waterEntityId`). The paste
 *  and the scene loader share this list, so an object means the same thing wherever it is copied. */
export const ENTITY_REFERENCE_KEYS=Object.freeze(['targetId','entityId','actorId','ownerId','sourceId','parentId','weaponOwner','vehicleId','followTargetId','aiTargetId','linkedEntityId','connectedId','otherId','directorId','waterEntityId','groupId','firstSelectedId','healthTargetId','visualId','cameraId']);
/** Blueprint actions whose `value` is the id of an entity (« ID de l'objet modèle »). */
export const VALUE_IS_ENTITY_ACTIONS=Object.freeze(['spawnObject']);
const valueActions=new Set(VALUE_IS_ENTITY_ACTIONS);
/** Fields holding an ARRAY of entity ids (a Gaia road junction lists its roads). */
export const ENTITY_REFERENCE_ARRAY_KEYS=Object.freeze(['roadIds']);
const refKeys=new Set(ENTITY_REFERENCE_KEYS),refArrayKeys=new Set(ENTITY_REFERENCE_ARRAY_KEYS),unsafe=new Set(['__proto__','constructor','prototype']);

/** @typedef {{key:string,sceneId:string,mode:'single'|'additive',loadOrder:number,active:boolean}} SceneInstance */
/** @typedef {{instances:SceneInstance[],nextId:number,opened:Record<string,number>,loadCounter:number}} SceneSet */

/** An empty session: no scene open, no id handed out. */
export const createSceneSet=()=>/** @type {SceneSet} */({instances:[],nextId:1,opened:{},loadCounter:0});

/** @param {string} sceneId @param {number} n */
export const sceneInstanceKey=(sceneId,n)=>String(sceneId)+'#'+n;

/** Names of the fields of an attached script that hold an object (script-references.js: the script itself says so). @type {(component:any)=>Set<string>} */
let scriptReferenceFields=()=>new Set();
/** The open project, where the text of the scripts is (given by game-project.js). @type {()=>any} */
let referenceProject=()=>null;
/** @param {()=>any} get */
export const setReferenceProject=get=>{referenceProject=get};
export const currentReferenceProject=()=>referenceProject();
/** @param {any} component @returns {Set<string>} */
export const scriptLinkFields=component=>scriptReferenceFields(component);
/** @param {(component:any)=>Set<string>} find */
export const setScriptReferenceFields=find=>{scriptReferenceFields=find};
/** The Inspector values of a script: object fields follow the copy, numbers stay numbers. @param {any} component @param {Map<number,number>} map */
function remapScript(component,map){
 const out=remapEntityReferences(component,map),values=component.values;if(!values||typeof values!=='object'||Array.isArray(values))return out;
 // A field is what its type says, whatever its name (`int targetId` is a number): start again from the authored values.
 const fields=scriptReferenceFields(component);out.values={...values};
 for(const [name,value] of Object.entries(values)){
  if(unsafe.has(name)){delete out.values[name];continue}
  if(!fields.has(name)){if(value&&typeof value==='object')out.values[name]=remapEntityReferences(value,map);continue}
  if(typeof value==='number')out.values[name]=map.get(value)??value;
  else if(value&&typeof value==='object')out.values[name]={...structuredClone(value),...(map.has(value.id)?{id:map.get(value.id)}:{})};
 }
 return out;
}
/** Deep copy of `value` where every entity reference found in `map` is replaced. Runtime (`_`) fields are left alone.
 *  @param {any} value @param {Map<number,number>} map @returns {any} */
export function remapEntityReferences(value,map){
 if(Array.isArray(value))return value.map(item=>remapEntityReferences(item,map));
 if(!value||typeof value!=='object')return value;
 /** @type {Record<string,any>} */const out={};
 for(const [key,item] of Object.entries(value)){
  if(unsafe.has(key))continue;
  if(key.startsWith('_'))out[key]=item;
  else if(refKeys.has(key)&&typeof item==='number'&&map.has(item))out[key]=map.get(item);
  else if(key==='value'&&typeof item==='number'&&valueActions.has(value.type)&&map.has(item))out[key]=map.get(item);
  else if(key==='signal'&&value.event==='directorStopped'&&Number(item)>0&&map.has(Number(item)))out[key]=typeof item==='string'?String(map.get(Number(item))):map.get(Number(item));
  else if(key==='warScripts'&&Array.isArray(item))out[key]=item.map(c=>c&&typeof c==='object'?remapScript(c,map):c);
  else if(refArrayKeys.has(key)&&Array.isArray(item))out[key]=item.map(id=>typeof id==='number'&&map.has(id)?map.get(id):id);
  else out[key]=remapEntityReferences(item,map);
 }
 return out;
}

/** Hands out `count` fresh ids, above every live id and above every id ever handed out in this session.
 *  @param {SceneSet} set @param {{id:number}[]} live @param {number} count */
export function allocateEntityIds(set,live,count){
 if(!Number.isSafeInteger(count)||count<0)throw Error('Nombre d’identifiants invalide.');
 let next=Math.max(set.nextId,1);for(const o of live)if(Number.isSafeInteger(o?.id)&&o.id>=next)next=o.id+1;
 const ids=[];for(let i=0;i<count;i++)ids.push(next++);
 set.nextId=next;return ids;
}

/**
 * Opens a scene in the set: registers an instance and returns its entities, tagged and with live ids.
 * - `single` replaces the whole session (every other instance is closed) and keeps the authored ids.
 * - `additive` keeps the instances already open. The first instance of a session keeps its authored ids; the next ones
 *   keep them only if every one is above all ids of the session so far, otherwise the whole instance is renumbered
 *   (never part of it: a scene is either its authored self or a consistent renumbering).
 * The input entities are never modified. `live` is the current entity list of the session (all open instances).
 * @param {SceneSet} set @param {any[]} live @param {string} sceneId @param {any[]} definition @param {'single'|'additive'} [mode]
 * @returns {{instance:SceneInstance,entities:any[],idMap:Map<number,number>,closed:string[]}}
 */
export function openSceneInstance(set,live,sceneId,definition,mode='single'){
 if(typeof sceneId!=='string'||!sceneId)throw Error('Scène invalide.');
 if(!Array.isArray(definition))throw Error('Entités de scène invalides.');
 if(mode!=='single'&&mode!=='additive')throw Error('Mode de chargement inconnu : '+mode);
 const closed=mode==='single'?set.instances.map(i=>i.key):[];
 const kept=mode==='single'?[]:live;
 if(mode==='additive'&&set.instances.length>=MAX_SCENE_INSTANCES)throw Error('Limite de '+MAX_SCENE_INSTANCES+' scènes chargées atteinte.');
 if(kept.length+definition.length>MAX_LIVE_ENTITIES)throw Error('Limite de '+MAX_LIVE_ENTITIES+' objets atteinte.');
 const seen=new Set();for(const o of definition){if(!Number.isSafeInteger(o?.id)||o.id<1||seen.has(o.id))throw Error('Identifiant d’objet invalide ou dupliqué dans la scène '+sceneId+'.');seen.add(o.id)}
 if(mode==='single'){set.instances=[];set.nextId=1}
 // Authored ids are kept only if no id of this session was ever handed out at or above them: ids of live objects and of
 // objects of unloaded scenes alike stay unique for the whole session.
 // Objects created during Play (Instantiate…) count too: their ids are live ids, whatever the scene says.
 const floor=Math.max(set.nextId,...kept.map(o=>(Number.isSafeInteger(o?.id)?o.id:0)+1));
 const renumber=mode==='additive'&&definition.some(o=>o.id<floor);
 /** @type {Map<number,number>} */const idMap=new Map();
 if(renumber){const ids=allocateEntityIds(set,kept,definition.length);definition.forEach((o,i)=>idMap.set(o.id,ids[i]))}
 else{for(const o of definition)idMap.set(o.id,o.id);let top=0;for(const o of definition)top=Math.max(top,o.id);set.nextId=Math.max(set.nextId,top+1)}
 const n=(set.opened[sceneId]||0)+1;set.opened[sceneId]=n;
 const instance=/** @type {SceneInstance} */({key:sceneInstanceKey(sceneId,n),sceneId,mode,loadOrder:set.loadCounter++,active:mode==='single'||set.instances.length===0});
 const entities=definition.map(o=>{const copy=remapEntityReferences(o,idMap);copy.id=idMap.get(o.id);copy[AUTHORED_ID_FIELD]=o.id;copy[SCENE_KEY_FIELD]=instance.key;return copy});
 set.instances.push(instance);
 return {instance,entities,idMap,closed};
}

/** @param {any[]} live @param {string} key */
export const entitiesOfScene=(live,key)=>live.filter(o=>o?.[SCENE_KEY_FIELD]===key);

/** The entity an authored id designates inside one scene instance (an id is only meaningful inside its scene).
 *  @param {any[]} live @param {string} key @param {number} authoredId */
export const findByAuthoredId=(live,key,authoredId)=>live.find(o=>o?.[SCENE_KEY_FIELD]===key&&o?.[AUTHORED_ID_FIELD]===authoredId)||null;

/** Every reference held by an object that is NOT in `removedIds` towards an object that is. With `clear`, the reference
 *  is removed from its owner (an array loses the id), so nothing can ever retarget another object: never silent, the list
 *  comes back to the caller. @param {any[]} live @param {Set<number>} removedIds @param {boolean} [clear] */
export function danglingReferences(live,removedIds,clear=false){
 /** @type {{ownerId:number,path:string,targetId:number}[]} */const found=[];
 const visit=(/** @type {any} */value,/** @type {any} */owner,/** @type {string} */path)=>{
  if(Array.isArray(value)){value.forEach((item,i)=>visit(item,owner,path+'['+i+']'));return}
  if(!value||typeof value!=='object')return;
  for(const [k,item] of Object.entries(value)){
   if(unsafe.has(k)||k.startsWith('_'))continue;
   if((refKeys.has(k)||k==='value'&&valueActions.has(value.type))&&typeof item==='number'&&removedIds.has(item)){found.push({ownerId:owner.id,path:path+'.'+k,targetId:item});if(clear)delete value[k]}
   // `directorStopped` waits for a Timeline director by id. Reported, never cleared: an empty signal would mean "my own director", and ids are never reused, so the trigger simply never fires.
   else if(k==='signal'&&value.event==='directorStopped'&&Number(item)>0&&removedIds.has(Number(item)))found.push({ownerId:owner.id,path:path+'.'+k,targetId:Number(item)});
   else if(refArrayKeys.has(k)&&Array.isArray(item)){const gone=item.filter(id=>removedIds.has(id));for(const id of gone)found.push({ownerId:owner.id,path:path+'.'+k,targetId:id});if(clear&&gone.length)value[k]=item.filter(id=>!removedIds.has(id))}
   else visit(item,owner,path+'.'+k);
  }
 };
 for(const o of live)if(o&&!removedIds.has(o.id))visit(o,o,'');
 return found;
}

/** What unloading an instance would remove: its entities, then the references of the other scenes into it.
 *  Pure: nothing is removed. @param {any[]} live @param {string} key */
export function unloadPlan(live,key){
 const owned=entitiesOfScene(live,key),ids=new Set(owned.map(o=>o.id));
 return {remove:owned.map(o=>o.id),dangling:danglingReferences(live,ids)};
}

/** Closes an instance in the set's bookkeeping and returns the entities that stay. Reserved ids are not recycled.
 *  @param {SceneSet} set @param {any[]} live @param {string} key */
export function closeSceneInstance(set,live,key){
 const index=set.instances.findIndex(i=>i.key===key);if(index<0)throw Error('Scène non chargée : '+key);
 const [gone]=set.instances.splice(index,1);
 if(gone.active&&set.instances.length)set.instances[0].active=true;
 return live.filter(o=>o?.[SCENE_KEY_FIELD]!==key);
}

/**
 * Registers a scene whose entities already exist (the Single path builds them with the scene-entry rules, the first
 * Play frame uses the scene as opened). Single resets the set; the entities are tagged in place, and an entity that
 * arrived from another scene (a persistent object) keeps its `_authoredId`.
 * @param {SceneSet} set @param {string} sceneId @param {any[]} entities
 */
export function adoptSingleScene(set,sceneId,entities){
 set.instances=[];set.nextId=1;set.opened={};
 const instance=/** @type {SceneInstance} */({key:sceneInstanceKey(sceneId,1),sceneId,mode:'single',loadOrder:set.loadCounter++,active:true});
 set.opened[sceneId]=1;set.instances.push(instance);
 for(const o of entities){if(!o)continue;o[SCENE_KEY_FIELD]=instance.key;if(!Number.isSafeInteger(o[AUTHORED_ID_FIELD]))o[AUTHORED_ID_FIELD]=o.id;if(Number.isSafeInteger(o.id)&&o.id>=set.nextId)set.nextId=o.id+1}
 return instance;
}

/** Entities with no scene tag (created during Play) belong to the active scene, as in Unity. @param {any[]} live @param {SceneSet} set @param {string} key */
export function entitiesOfSceneWithSpawned(live,set,key){
 const active=set.instances.find(i=>i.active)?.key;
 return live.filter(o=>o?.[SCENE_KEY_FIELD]===key||!o?.[SCENE_KEY_FIELD]&&key===active);
}

// ---- Save data (SCENE.ADD.05) --------------------------------------------------------------------------------------
// A save written while one scene is loaded is exactly what it always was: no `sceneSet` field. With several scenes it
// carries one, version 1. An older build that does not know the field restores the objects as one scene.

/** @typedef {{version:1,instances:SceneInstance[],nextId:number,opened:Record<string,number>,loadCounter:number,owners:[number,string,number][]}} SceneSetData */

/** @param {SceneSet} set @param {any[]} entities @returns {SceneSetData} */
export function serializeSceneSet(set,entities){
 /** @type {[number,string,number][]} */const owners=[];
 for(const o of entities)if(typeof o?.[SCENE_KEY_FIELD]==='string')owners.push([o.id,o[SCENE_KEY_FIELD],Number.isSafeInteger(o[AUTHORED_ID_FIELD])?o[AUTHORED_ID_FIELD]:o.id]);
 return {version:1,instances:set.instances.map(i=>({key:i.key,sceneId:i.sceneId,mode:i.mode,loadOrder:i.loadOrder,active:i.active})),nextId:set.nextId,opened:{...set.opened},loadCounter:set.loadCounter,owners};
}

/** Throws a French error if the data cannot be restored. @param {any} data @param {Set<number>} entityIds */
export function validateSceneSetData(data,entityIds){
 const bad=(/** @type {string} */m)=>{throw Error('Scènes sauvegardées invalides : '+m)};
 if(!data||typeof data!=='object'||data.version!==1)bad('version');
 if(!Array.isArray(data.instances)||data.instances.length<1||data.instances.length>MAX_SCENE_INSTANCES)bad('liste des scènes');
 const keys=new Set();let active=0,orders=new Set();
 for(const i of data.instances){
  if(!i||typeof i.key!=='string'||!i.key||i.key.length>100||keys.has(i.key)||typeof i.sceneId!=='string'||!i.sceneId||i.sceneId.length>80||unsafe.has(i.sceneId)||!['single','additive'].includes(i.mode)||!Number.isSafeInteger(i.loadOrder)||i.loadOrder<0||orders.has(i.loadOrder)||typeof i.active!=='boolean')bad('scène');
  keys.add(i.key);orders.add(i.loadOrder);if(i.active)active++;
 }
 if(active!==1)bad('une seule scène active attendue');
 if(!Number.isSafeInteger(data.nextId)||data.nextId<1||!Number.isSafeInteger(data.loadCounter)||data.loadCounter<0)bad('compteurs');
 if(!data.opened||typeof data.opened!=='object'||Array.isArray(data.opened)||Object.keys(data.opened).length>64||Object.entries(data.opened).some(([k,v])=>unsafe.has(k)||!Number.isSafeInteger(v)||v<1))bad('compteur de copies');
 if(!Array.isArray(data.owners)||data.owners.length>MAX_LIVE_ENTITIES)bad('appartenances');
 const seen=new Set();
 for(const entry of data.owners){if(!Array.isArray(entry)||entry.length!==3||!entityIds.has(entry[0])||seen.has(entry[0])||!keys.has(entry[1])||!Number.isSafeInteger(entry[2]))bad('appartenance');seen.add(entry[0])}
 return true;
}

/** Rebuilds the set from validated data and tags the entities. An entity with no owner belongs to the active scene.
 *  @param {SceneSet} set @param {SceneSetData} data @param {any[]} entities */
export function restoreSceneSet(set,data,entities){
 set.instances=data.instances.map(i=>({key:i.key,sceneId:i.sceneId,mode:i.mode,loadOrder:i.loadOrder,active:i.active}));
 set.opened={...data.opened};set.loadCounter=data.loadCounter;
 let top=data.nextId;for(const o of entities)if(Number.isSafeInteger(o?.id)&&o.id>=top)top=o.id+1;set.nextId=top;
 const owner=new Map(data.owners.map(([id,key,authored])=>[id,{key,authored}])),active=set.instances.find(i=>i.active);
 for(const o of entities){const hit=owner.get(o.id);o[SCENE_KEY_FIELD]=hit?hit.key:active?.key;o[AUTHORED_ID_FIELD]=hit?hit.authored:o.id}
}

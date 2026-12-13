import {findPlayerActor} from './player-actor.js';
// Personal progress travels with the party; level objects belong to their scene.
// Authoring data (controllers, quests, sequences and appearance) comes from the
// destination's player template, so a chapter can introduce new behaviours.
const personalFields=['combatState','lifeState','inventory','stats','hp','rpgProgression','heroState','survivalState','survivalCompanions','coopSeat','coopName','_netPeerId','_netRemote'];
// The player is the object tagged « Player » (Unity); older scenes keep their legacy markers.
export const scenePlayer=entities=>findPlayerActor(entities.filter(o=>!o._netRemote))||entities.find(o=>!o._netRemote&&(o.controller2d||o.adventure))||null;
export function savedSceneEntities(entities){
 return entities.map(entity=>{const copy=structuredClone(entity);for(const key of ['_netKeys','_netFrom','_netTo','_netAt','_animatorFrame','_support3d','_sceneKey','_authoredId'])delete copy[key];return copy});
}
function transferPersonal(copy,actor){
 for(const key of personalFields){delete copy[key];if(Object.hasOwn(actor,key))copy[key]=structuredClone(actor[key])}
 return copy;
}
export function sceneCompanion(template,actor){
 const copy=transferPersonal(structuredClone(template),actor);copy.name=actor.name;copy.playable3d=false;
 delete copy.sequence;delete copy.sequences;delete copy.survivalCompanions;return copy;
}
export function carrySceneParty(destination,source,{entryX,entryY,entryElevation,entryRotation}={}){
 const template=scenePlayer(destination),host=scenePlayer(source);
 if(!template||!host)throw Error('Conserver le groupe demande un personnage jouable dans les deux scènes.');
 const party=[host,...source.filter(o=>o!==host&&o._netRemote)];
 if(destination.length+party.length-1>10000)throw Error('Limite de 10000 objets atteinte.');
 const result=destination.filter(o=>!o._netRemote),spawn={x:Number.isFinite(entryX)?entryX:template.x,y:Number.isFinite(entryY)?entryY:template.y,elevation3d:Number.isFinite(entryElevation)?entryElevation:Number(template.elevation3d)||0};
 let next=Math.max(0,...result.map(o=>o.id))+1;
 party.forEach((actor,index)=>{
  const copy=index?sceneCompanion(template,actor):transferPersonal(template,actor);
  // A saved destination must not resurrect its previous party or inventory.
  Object.assign(copy,{x:spawn.x+index*65,y:spawn.y+index*45,elevation3d:spawn.elevation3d});
  if(Number.isFinite(entryRotation))copy.rotation=entryRotation;
  if(index){copy.id=next++;result.push(copy)}
 });
 return result;
}

// Persistent objects (Godot's autoloads, Unity's DontDestroyOnLoad): an object marked
// `persistAcrossScenes` leaves with the game when the scene changes and keeps living in the next one,
// with its children, its variables and its running scripts. Typical use: score keeper, music, game rules.
export const isPersistentObject=object=>object?.persistAcrossScenes===true&&!object._netRemote&&!object._sequenceDestroyed;
/** The persistent objects of a scene and all their descendants, in scene order. */
export function persistentTravellers(entities){
 const list=Array.isArray(entities)?entities:[],byId=new Map(list.map(o=>[o?.id,o])),cache=new Map();
 const travels=object=>{
  if(!object)return false;if(cache.has(object))return cache.get(object);
  cache.set(object,false);// guards against a parent loop
  const result=isPersistentObject(object)||(!object._netRemote&&object.parentId!=null&&travels(byId.get(object.parentId)));
  cache.set(object,result);return result;
 };
 return list.filter(travels);
}
const sameOrigin=(a,b)=>!!a&&!!b&&a.sceneId===b.sceneId&&a.id===b.id;
/**
 * Moves the persistent objects of `source` into `destination` (the entities of the scene being opened).
 * The live objects themselves are moved, not copies, so scripts attached to them keep running.
 * - The copy the destination scene holds of the same object (its authored twin, or a remembered one) is
 *   dropped, so going back to the scene where the object was created does not duplicate it.
 * - Where the scene holds a twin, the traveller takes the twin's ID: the scene knows the object by that
 *   ID, so what targets it there (a Blueprint, a camera, a script) still finds it after a round trip.
 * - Elsewhere it keeps its ID, or gets a free one if it is taken; children follow their parent's new ID.
 * - A parent that stays behind is let go: the traveller becomes a root object at the place where it is,
 *   instead of hanging under whichever object has that ID in the next scene.
 * Returns the new entity list and the IDs of the objects that travelled.
 */
export function carryPersistentObjects(destination,source,{fromSceneId,toSceneId}={}){
 const travellers=persistentTravellers(source);
 if(!travellers.length)return {entities:destination,carried:[]};
 const leaving=new Set(travellers.map(object=>object.id)),home=String(toSceneId??'');
 for(const object of travellers){
  object._persistOrigin??={sceneId:String(fromSceneId??''),id:object.id};
  // Positions are in world space: the object stays where it is; only the link and its cached local matrix go.
  if(object.parentId!=null&&!leaving.has(object.parentId)){delete object.parentId;delete object.localMatrix3d}
 }
 const twinOf=traveller=>destination.find(object=>sameOrigin(object._persistOrigin,traveller._persistOrigin)||(!object._persistOrigin&&traveller._persistOrigin.sceneId===home&&traveller._persistOrigin.id===object.id))||null;
 const twins=new Map(travellers.map(object=>[object,twinOf(object)]));
 // A twin's own children are authored copies of the traveller's children: they go with it.
 const dropped=new Set([...twins.values()].filter(Boolean).map(o=>o.id));
 for(let grew=true;grew;){grew=false;for(const object of destination)if(!dropped.has(object.id)&&object.parentId!=null&&dropped.has(object.parentId)){dropped.add(object.id);grew=true}}
 const result=destination.filter(object=>!dropped.has(object.id));
 if(result.length+travellers.length>10000)throw Error('Limite de 10000 objets atteinte.');
 const used=new Set(result.map(o=>o.id)),renamed=new Map();let next=Math.max(0,...destination.map(o=>o.id),...travellers.map(o=>o.id))+1;
 // Travellers with a twin choose first, so that an ID the scene expects is never taken by another traveller.
 for(const object of [...travellers.filter(o=>twins.get(o)),...travellers.filter(o=>!twins.get(o))]){
  const wanted=twins.get(object)?.id??object.id,id=used.has(wanted)?next++:wanted;
  used.add(id);if(id!==object.id)renamed.set(object,id);
 }
 const moved=new Map([...renamed].map(([object,id])=>[object.id,id]));
 for(const object of travellers)if(moved.has(object.parentId))object.parentId=moved.get(object.parentId);
 for(const [object,id] of renamed)object.id=id;
 return {entities:[...result,...travellers],carried:travellers.map(o=>o.id)};
}

export function resolveSceneSpawn(entities,id){
 // Any active GameObject of the scene can mark the entry, as an empty object does in Unity
 // (the removed « Point d’apparition » component is no longer needed; old markers still work).
 const point=entities.find(o=>o.id===id&&o.enabled!==false&&o.sequenceEnabled!==false&&!o._sequenceDestroyed&&o.elementEnabled!==false);
 if(!point||![point.x,point.y].every(Number.isFinite))return null;
 return {x:point.x,y:point.y,elevation3d:Number.isFinite(point.elevation3d)?point.elevation3d:0,...(Number.isFinite(point.rotation)?{rotation:point.rotation}:{})};
}
export function applySceneEntry(entities,{entryX,entryY,entryElevation,entryRotation}={}){
 if(![entryX,entryY,entryElevation,entryRotation].some(Number.isFinite))return entities;
 const player=scenePlayer(entities);if(!player)throw Error('Le point d’entrée nécessite un joueur dans la scène de destination.');
 if(Number.isFinite(entryX))player.x=entryX;if(Number.isFinite(entryY))player.y=entryY;
 if(Number.isFinite(entryElevation))player.elevation3d=entryElevation;if(Number.isFinite(entryRotation))player.rotation=entryRotation;
 player._verticalVelocity=0;delete player._support3d;player.grounded3d=false;
 if(player.rigidbody2d){player.rigidbody2d.vx=0;player.rigidbody2d.vy=0;}
 if(player.rigidbody3d)for(const axis of ['vx','vy','vz'])player.rigidbody3d[axis]=0;
 return entities;
}

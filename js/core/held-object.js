// @ts-check
// Held objects: put a catalogue object on a character's fixing point, or replace the one it holds. The character, its
// scripts and its place do not change; the object brings its own size, grip, second hand and Animator. The same
// character can be copied for a whole squad and only what each one holds is different.
// Generic: any object whose catalogue prefab has a Bone Socket (weapon, tool, torch, flag…) can be held.
import {get3dAsset} from '../assets/catalog-3d.js';
import {deleteEntitySubtrees} from './scene-graph-v2.js';

/** What belongs to the model of a held object; anything else on the replaced object (scripts, tags, links…) stays. */
const OF_THE_MODEL=['assetId','model3dId','meshShape','w','h','depth3d','color','animatorGraph','animationRig','animationMap','animationAuto','animationPreview','materialColors'];
const clone=value=>value===undefined?undefined:structuredClone(value);

/** The fixing point asked by a catalogue object, or null when it is not made to be held. @param {any} asset @returns {string|null} */
export const holdPointOf=asset=>asset?.nativePrefab?.components?.socket3d?.bone||null;
/** Catalogue objects that a character with these fixing points can hold. @param {any[]} assets @param {string[]} points */
export const holdableAssets=(assets,points)=>assets.filter(a=>points.includes(/** @type {string} */(holdPointOf(a))));
/** The object held on this point (or the first one). @param {any[]} entities @param {number} ownerId @param {string|null} [point] */
export const heldBy=(entities,ownerId,point=null)=>entities.find(o=>o.socket3d&&o.socket3d.targetId===ownerId&&(!point||o.socket3d.bone===point))||null;

/** Gives `asset` to every owner: replaces what is held on the same point, else adds the object as a child of the owner.
 * `asset.attach.animator` sets the default of the holder's own Animator parameters that have the same name ({armed:true}).
 * @param {any[]} entities @param {number[]} ownerIds @param {any} asset @param {number} nextId
 * @returns {{entities:any[],nextId:number,held:any[]}} */
export function holdAsset(entities,ownerIds,asset,nextId){
 const point=holdPointOf(asset);if(!point)throw Error('Cet objet n’a pas de point de prise (Bone Socket).');
 const source=asset.nativePrefab.components,list=[...entities],held=[];
 for(const ownerId of new Set(ownerIds)){
  const owner=list.find(o=>o.id===ownerId);if(!owner)throw Error('Personnage introuvable.');
  let object=heldBy(list,ownerId,point);
  if(object){
   // A name given by the author is kept; the name of the previous model follows the model.
   const old=object.socket3d,named=(object.name||'').startsWith(get3dAsset(object.assetId)?.nativePrefab?.name||'\0');
   for(const key of OF_THE_MODEL){if(source[key]===undefined)delete object[key];else object[key]=clone(source[key])}
   object.socket3d={...clone(source.socket3d),enabled:old.enabled!==false,targetId:ownerId};if(named)object.name=asset.nativePrefab.name;
  }else{
   object={...clone(source),id:nextId++,name:asset.nativePrefab.name,x:owner.x,y:owner.y,elevation3d:owner.elevation3d||0,rotation:owner.rotation||0,parentId:ownerId};
   object.socket3d={...object.socket3d,targetId:ownerId};list.push(object);
  }
  for(const [name,value] of Object.entries(asset.attach?.animator||{})){
   const parameter=owner.animatorGraph?.parameters?.find?.(p=>p.name===name);if(parameter)parameter.default=value;
  }
  // The way to hold it, walk with it, aim and reload: the set of shared animations made for this kind of object.
  if(asset.attach?.animations&&/** @type {any} */(get3dAsset(owner.model3dId||owner.assetId))?.rig?.humanoid)owner.animationSet={...asset.attach.animations};
  held.push(object);
 }
 return {entities:list,nextId,held};
}
/** Takes away what these owners hold on a point. @param {any[]} entities @param {number[]} ownerIds @param {string} point */
export function dropHeld(entities,ownerIds,point){
 for(const id of ownerIds){const owner=entities.find(o=>o.id===id),asset=/** @type {any} */(get3dAsset(heldBy(entities,id,point)?.assetId));if(!owner||!asset)continue;
  if(asset.attach?.animations?.library===owner.animationSet?.library)delete owner.animationSet;
  for(const name of Object.keys(asset.attach?.animator||{})){const parameter=owner.animatorGraph?.parameters?.find?.(/** @param {any} p */p=>p.name===name);if(parameter)parameter.default=false}
 }
 const ids=ownerIds.map(id=>heldBy(entities,id,point)?.id).filter(id=>id!=null);return deleteEntitySubtrees(entities,ids);
}

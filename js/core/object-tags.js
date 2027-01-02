import {bumpSceneVersion} from './entity-lookup.js';
// Tags work as groups (Godot's groups, Unity's tags): free labels on an object, several per object,
// that Blueprints and WarScript can test, count and target all at once. They are stored in the
// `tags` array objects have always had, so scenes saved before this module need no migration.
export const MAX_TAG_LENGTH=60;
export const MAX_TAGS_PER_OBJECT=16;
// Members a single group action may reach in one go.
export const MAX_TAG_TARGETS=256;
const reserved=new Set(['__proto__','prototype','constructor']);
/** A usable tag name, or '' when the value is not one. */
export const cleanTag=value=>{const tag=typeof value==='string'?value.trim().slice(0,MAX_TAG_LENGTH):'';return reserved.has(tag)?'':tag};
export const tagsOf=object=>Array.isArray(object?.tags)?object.tags.filter(tag=>typeof tag==='string'&&tag.length>0):[];
export const hasTag=(object,tag)=>tagsOf(object).includes(tag);
/** Adds a tag. False when it was already there, is not a valid name, or the object is full. */
export function addTag(object,value){
 const tag=cleanTag(value);if(!object||!tag||hasTag(object,tag))return false;
 const tags=tagsOf(object);if(tags.length>=MAX_TAGS_PER_OBJECT)return false;
 object.tags=[...tags,tag];bumpSceneVersion();return true;
}
export function removeTag(object,value){
 const tag=cleanTag(value);if(!object||!tag||!hasTag(object,tag))return false;
 object.tags=tagsOf(object).filter(existing=>existing!==tag);bumpSceneVersion();return true;
}
/** Replaces the tags of an object with a cleaned, de-duplicated list, in the order given. */
export function setTags(object,values){
 const tags=[...new Set((Array.isArray(values)?values:[]).map(cleanTag).filter(Boolean))].slice(0,MAX_TAGS_PER_OBJECT);
 object.tags=tags;bumpSceneVersion();return tags;
}
const alive=object=>!!object&&object.enabled!==false&&!object._sequenceDestroyed;
/** Objects carrying the tag, in scene order. With activeOnly, disabled and destroyed objects are left out. */
export function entitiesWithTag(entities,value,{activeOnly=false}={}){
 const tag=cleanTag(value);if(!tag||!Array.isArray(entities))return [];
 return entities.filter(object=>object&&hasTag(object,tag)&&(!activeOnly||alive(object)));
}
/** How many objects of the group are still in play (enabled and not destroyed). */
export const countTag=(entities,tag)=>entitiesWithTag(entities,tag,{activeOnly:true}).length;
/** Every tag used in the scene, alphabetical: the suggestions offered by the editor. */
export function sceneTags(entities){
 const tags=new Set();for(const object of Array.isArray(entities)?entities:[])for(const tag of tagsOf(object))tags.add(tag);
 return [...tags].sort((a,b)=>a.localeCompare(b,'fr'));
}
export const tagScriptMethods=Object.freeze(['Has','Add','Remove','Count','SetActive']);
/** WarScript API: Tags.Has("x"), Tags.Add("x"), Tags.Remove("x") act on this object; Tags.Count("x") and Tags.SetActive("x",bool) on the whole group. */
export function callTagsScript(entity,ctx,method,args,{setActive=(object,value)=>{object.enabled=value}}={}){
 const name=()=>{const tag=typeof args[0]==='string'?cleanTag(args[0]):'';if(!tag)throw Error('Tags.'+method+' attend un nom de tag entre guillemets.');return tag};
 switch(method){
  case 'Has':if(args.length!==1)throw Error('Tags.Has attend un tag.');return hasTag(entity,name());
  case 'Add':if(args.length!==1)throw Error('Tags.Add attend un tag.');addTag(entity,name());return null;
  case 'Remove':if(args.length!==1)throw Error('Tags.Remove attend un tag.');removeTag(entity,name());return null;
  case 'Count':if(args.length!==1)throw Error('Tags.Count attend un tag.');return countTag(ctx.entities,name());
  case 'SetActive':{
   if(args.length!==2||typeof args[1]!=='boolean')throw Error('Tags.SetActive attend un tag et true ou false.');
   const tag=name();for(const object of entitiesWithTag(ctx.entities,tag).filter(object=>!object._sequenceDestroyed).slice(0,MAX_TAG_TARGETS))setActive(object,args[1]);
   return null;
  }
  default:throw Error('Tags.'+method+' n’existe pas.');
 }
}

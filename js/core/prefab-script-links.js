// @ts-check
// Links between the objects of a prefab that are held by its scripts (`barrel` = the turret of this tank). In the scene they
// are ids; an id means nothing in a prefab, so its stored data names the node instead: {$node:'node-12'}. Every instance
// gets the ids of its own objects. A link to an object outside the prefab keeps its id, like the other links of a prefab.
import {scriptLinkFields} from './scene-instance.js';

/** @param {any} data object data, or a patch of it @param {(component:any,name:string,value:any)=>any} change undefined: leave as it is */
function eachValue(data,change){
 for(const component of Array.isArray(data?.warScripts)?data.warScripts:[]){
  const values=component?.values;if(!values||typeof values!=='object'||Array.isArray(values))continue;
  for(const [name,value] of Object.entries(values)){const next=change(component,name,value);if(next!==undefined)values[name]=next}
 }
 return data;
}
/** Scene ids → nodes. `keyOf` answers null for an object that is not part of the prefab. In place.
 * @param {any} data @param {(id:number)=>string|null|undefined} keyOf */
export function scriptLinksToNodes(data,keyOf){
 /** @type {Map<any,Set<string>>} */const fields=new Map();
 return eachValue(data,(component,name,value)=>{
  const id=typeof value==='number'?value:value&&typeof value==='object'&&typeof value.id==='number'&&value.$native?value.id:0;if(!(id>0))return undefined;
  if(!fields.has(component))fields.set(component,scriptLinkFields(component));if(!fields.get(component)?.has(name))return undefined;
  const key=keyOf(id);return key?{$node:key}:undefined;
 });
}
/** Nodes → something else (the id of the object of this instance, the key of the node in a parent prefab). In place.
 * @param {any} data @param {(key:string)=>any} valueOf */
export const mapScriptNodes=(data,valueOf)=>eachValue(data,(_,__,value)=>value&&typeof value==='object'&&typeof value.$node==='string'?valueOf(value.$node):undefined);

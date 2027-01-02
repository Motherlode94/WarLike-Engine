// @ts-check
/**
 * Objects by id, for the code that resolves a reference many times per frame (scripts: every GetComponent, field read
 * or null test on a GameObject). Walking the scene for each of them cost more than the scripts themselves.
 * The index is only a hint: the object found there is checked, and the scene is walked again when it moved in the list.
 */
/** @type {WeakMap<any[],Map<any,number>>} */
const indexes=new WeakMap();
/** Same result as entities.find(o=>o.id===id). @param {any[]} entities @param {any} id @returns {any} */
export function entityById(entities,id){
 if(!Array.isArray(entities)||id===undefined||id===null)return undefined;
 let index=indexes.get(entities);
 if(index){const at=index.get(id);if(at!==undefined){const o=entities[at];if(o&&o.id===id)return o}
  const found=entities.findIndex(o=>o.id===id);if(found<0)return undefined;index.set(id,found);return entities[found]}
 index=new Map();for(let i=0;i<entities.length;i++){const o=entities[i];if(o&&!index.has(o.id))index.set(o.id,i)}
 indexes.set(entities,index);const at=index.get(id);return at===undefined?undefined:entities[at];
}
/**
 * Version of the world for cached scene queries (the tag groups of script-api-unity.js).
 * Every mutation that can change which objects carry a tag or are active — SetActive,
 * Tags.Add/Remove, Instantiate, Destroy, a sequence destroying an object — bumps it, so a
 * cached group is rebuilt only when the world actually changed, never on a timer.
 */
let sceneVersionValue=0;
export const sceneVersion=()=>sceneVersionValue;
export const bumpSceneVersion=()=>{sceneVersionValue++};

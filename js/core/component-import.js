// Scene import (.json): keeps the data of every registered component.
// The importer rebuilds objects field by field, which used to drop any component
// added after it was written (Constraints, UI controls, 2D joints, Audio
// filters, Character Select…). WL-COMPAT-001: component data is never lost
// silently on a load path.
import {componentChoices} from './component-definitions.js';
import {componentRegistryVersion} from './component-registry.js';
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const FORBIDDEN=new Set(['__proto__','prototype','constructor','id','name','type','x','y','w','h','color','parentId']);
// Cached, but refreshed when an extension registers or unregisters a component:
// a component registered after the first import must not lose its data.
let ids=null,idsVersion=-1;
export const registeredComponentIds=()=>ids&&idsVersion===componentRegistryVersion()?ids:(idsVersion=componentRegistryVersion(),ids=new Set([...componentChoices('2d'),...componentChoices('3d')].map(d=>d.id).filter(id=>typeof id==='string'&&/^[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(id)&&!FORBIDDEN.has(id))));
function jsonSafe(value,depth=0){
 if(depth>24)return false;
 if(value===null||typeof value==='string'||typeof value==='boolean')return true;
 if(typeof value==='number')return Number.isFinite(value);
 if(Array.isArray(value))return value.length<=4096&&value.every(item=>jsonSafe(item,depth+1));
 if(!plain(value))return false;
 return Object.entries(value).every(([key,item])=>!['__proto__','prototype','constructor'].includes(key)&&jsonSafe(item,depth+1));
}
// Copies registered components the importer did not already rebuild itself.
// Returns the list of component IDs carried over.
export function carryRegisteredComponents(source,target,{maxBytes=262144}={}){
 if(!plain(source)||!target||typeof target!=='object')return [];
 const carried=[];
 for(const id of registeredComponentIds()){
  if(!Object.hasOwn(source,id)||Object.hasOwn(target,id))continue;
  const value=source[id];
  // "multiple" components (Blueprint triggers) are arrays and have their own import path.
  if(!plain(value)||!jsonSafe(value))continue;
  let size;try{size=JSON.stringify(value).length}catch{continue}
  if(size>maxBytes)continue;
  target[id]=structuredClone(value);carried.push(id);
 }
 // GameObject active state (SetActive): absent means active.
 if(source.enabled===false&&!Object.hasOwn(target,'enabled'))target.enabled=false;
 return carried;
}

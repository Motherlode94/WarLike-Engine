// @ts-check
// WS.25 — Object-oriented WarScript: classes, inheritance, encapsulation, constructors.
//
//   class Arme {                          // a class declared in the script
//       public string nom;                // public field
//       protected int degats = 10;        // visible in Arme and its subclasses
//       private int munitions;            // visible in Arme only
//       public int Munitions { get; private set; }   // auto-property, public read, private write
//       public Arme(string n, int d) { nom = n; degats = d; munitions = 6; }    // constructor
//       public virtual int Degats() { return degats; }
//   }
//   class Epee : Arme {
//       public Epee() : base("Épée", 25) { }
//       public override int Degats() { return base.Degats() * 2; }
//   }
//   Arme a = new Epee();  a.Degats();  a is Epee;  Epee e = a as Epee;  a = null;
//
// Objects are references: two variables can point to the same object. In a script's saved
// state (game saves, [Persist], JSON.Stringify) the object graph is encoded with $class/$id/$ref,
// so shared objects and cycles survive a save. This module holds the helpers shared by the
// compiler (script-editor/warscript.js), the Play runtime and the Save API.

export const MAX_CLASSES=16,MAX_CLASS_MEMBERS=48,MAX_INHERITANCE=8,MAX_NEW_PER_RUN=256,MAX_REACHABLE_OBJECTS=4096;

/**
 * @typedef {{name:string,type:string,access:'public'|'protected'|'private',value?:any,token?:any,property?:{get:'public'|'protected'|'private'|null,set:'public'|'protected'|'private'|null,getter?:string,setter?:string}}} ClassField
 * @typedef {{name:string,returnType:string,parameters:{name:string,type:string}[],access:'public'|'protected'|'private',virtual?:boolean,override?:boolean,abstract?:boolean,body:any[]|null,owner:string,accessor?:boolean}} ClassMethod
 * @typedef {{name:string,base:string|null,abstract:boolean,fields:ClassField[],methods:Record<string,ClassMethod>,ctor:{parameters:{name:string,type:string}[],access:'public'|'protected'|'private',baseArgs:any[]|null,body:any[]}|null,token?:any}} ClassInfo
 * @typedef {Record<string,ClassInfo>} ClassTable
 */

/** True for a WarScript object (an instance of a script class). @param {any} value */
export const isScriptObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value)&&typeof value.$class==='string';

/** Classes from `name` up to the root. @param {ClassTable} classes @param {string} name @returns {ClassInfo[]} */
export function classChain(classes,name){
 const chain=[];let current=Object.hasOwn(classes,name)?classes[name]:null;
 while(current){chain.push(current);if(chain.length>MAX_INHERITANCE)throw Error('Héritage trop profond ('+MAX_INHERITANCE+' niveaux).');current=current.base&&Object.hasOwn(classes,current.base)?classes[current.base]:null}
 return chain;
}
/** `name` is `type` or one of its subclasses. @param {ClassTable} classes @param {string} name @param {string} type */
export const isSubclassOf=(classes,name,type)=>classChain(classes,name).some(c=>c.name===type||(/** @type {any} */(c).interfaces||[]).some((/** @type {string} */i)=>isSubclassOf(classes,i,type)));

/**
 * The field, property or method `member` seen from class `name` (nearest definition first).
 * @param {ClassTable} classes @param {string} name @param {string} member
 * @returns {{owner:string,field?:ClassField,method?:ClassMethod}|null}
 */
export function findMember(classes,name,member){
 for(const cls of classChain(classes,name)){
  const field=cls.fields.find(f=>f.name===member);if(field)return {owner:cls.name,field};
  if(Object.hasOwn(cls.methods,member)&&!cls.methods[member].accessor)return {owner:cls.name,method:cls.methods[member]};
 }
 return null;
}
/** The method run for `method` on an object of class `name` (virtual dispatch). @param {ClassTable} classes @param {string} name @param {string} method */
export function dispatchMethod(classes,name,method){
 for(const cls of classChain(classes,name))if(Object.hasOwn(cls.methods,method)&&cls.methods[method].body)return cls.methods[method];
 return null;
}
/**
 * Encapsulation: can code in class `from` (null = the script itself) use a member of `owner`?
 * @param {ClassTable} classes @param {string|null} from @param {string} owner @param {string|null|undefined} access
 */
export function canAccess(classes,from,owner,access){
 if(access==='public')return true;
 if(!from||!access)return false;
 return access==='private'?from===owner:isSubclassOf(classes,from,owner);
}
const accessLabel={private:'privé',protected:'protégé',public:'public'};
/** @param {string} member @param {string} owner @param {string} access */
export const accessError=(member,owner,access)=>member+' est '+(accessLabel[/** @type {'private'} */(access)]||access)+' dans '+owner+' : utilise une méthode ou une propriété publique.';

/**
 * Counts the objects reachable from a script's fields (guards memory). @param {any} root
 */
export function countReachable(root,limit=MAX_REACHABLE_OBJECTS){
 if(!root||typeof root!=='object')return 0;
 // The common case is a flat field table of scalars. Avoid allocating a
 // stack, a Set and Object.values for each such lifecycle call.
 if(!Array.isArray(root)&&limit>=1){
  let nested=false;
  for(const key in root){
   if(!Object.hasOwn(root,key))continue;
   const child=root[key];
   if(child&&typeof child==='object'){nested=true;break}
  }
  if(!nested)return 1;
 }
 return countWithScratch(root,limit);
}
/** Traversal with a given seen-set and stack. @param {any} root @param {number} limit @param {Set<any>} seen @param {any[]} stack */
function countWith(root,limit,seen,stack){
 stack.push(root);
 while(stack.length){const v=stack.pop();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);if(seen.size>limit)throw Error('Trop d’objets en mémoire ('+limit+' maximum) : libère des références (= null).');
  // for..in guarded by hasOwn visits exactly the values Object.values would
  // (own enumerable string keys, array indices included) without allocating
  // an array per visited object: this walk runs ~150 times per frame.
  for(const key in v){if(!Object.hasOwn(v,key))continue;const child=v[key];if(child&&typeof child==='object')stack.push(child)}}
 return seen.size;
}
// This guard runs after every method call of every script: allocating a Set and a stack per call
// made it one of the hottest functions of a frame. The traversal itself runs no script code, so a
// shared scratch pair is safe; a re-entrant call (a getter reached through Object.values) falls
// back to fresh allocations, and the scratch is always emptied, even on the limit error.
/** @type {Set<any>} */
const scratchSeen=new Set();
/** @type {any[]} */
const scratchStack=[];
let scratchBusy=false;
/** @param {any} root @param {number} limit */
function countWithScratch(root,limit){
 if(scratchBusy)return countWith(root,limit,new Set(),[]);
 scratchBusy=true;
 try{return countWith(root,limit,scratchSeen,scratchStack)}
 finally{scratchSeen.clear();scratchStack.length=0;scratchBusy=false}
}

/**
 * Encodes a value for storage: objects get $id, a second reference to the same object
 * becomes {$ref:id}. Vectors, arrays and plain data are copied.
 * @param {any} value @param {Map<any,number>} [ids]
 * @returns {any}
 */
export function snapshotScriptValue(value,ids=new Map()){
 if(!value||typeof value!=='object')return value;
 // Delegates (lambdas, events) hold code: they are not saved (an event field comes back empty).
 if(value.$native==='Lambda'||value.$native==='Delegate')return null;
 if(ids.has(value))return {$ref:ids.get(value)};
 if(Array.isArray(value))return value.map(v=>snapshotScriptValue(v,ids));
 if(isScriptObject(value)||value.$list||value.$dict){const id=ids.size+1;ids.set(value,id);const out=/** @type {any} */({$id:id});for(const [k,v] of Object.entries(value))out[k]=snapshotScriptValue(v,ids);return out}
 const out=/** @type {any} */({});for(const [k,v] of Object.entries(value))out[k]=snapshotScriptValue(v,ids);return out;
}
/** Decodes snapshotScriptValue (shared objects and cycles are rebuilt). @param {any} value */
export function restoreScriptValue(value){
 /** @type {Map<number,any>} */const byId=new Map();
 /** @param {any} v */
 const collect=v=>{if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach(collect);return}if(Number.isSafeInteger(v.$id)&&!byId.has(v.$id)){const {$id:_,...rest}=v;byId.set(v.$id,rest)}for(const x of Object.values(v))collect(x)};
 collect(value);
 /** @param {any} v @returns {any} */
 const link=v=>{if(!v||typeof v!=='object')return v;if(Array.isArray(v))return v.map(link);if(Number.isSafeInteger(v.$ref)&&Object.keys(v).length===1){if(!byId.has(v.$ref))throw Error('Référence d’objet invalide dans la sauvegarde.');return byId.get(v.$ref)}
  if(Number.isSafeInteger(v.$id))return byId.get(v.$id);
  const out=/** @type {any} */({});for(const [k,x] of Object.entries(v))out[k]=link(x);return out};
 for(const obj of byId.values())for(const [k,x] of Object.entries(obj))obj[k]=link(x);
 return link(value);
}
/** A script's fields as stored in component.runtime.fields. @param {Record<string,any>} fields */
export function snapshotWarScriptFields(fields){const ids=new Map(),out=/** @type {Record<string,any>} */({});for(const [k,v] of Object.entries(fields))out[k]=snapshotScriptValue(v,ids);return out}
/** @param {Record<string,any>} saved */
export function restoreWarScriptFields(saved){return restoreScriptValue(saved)}

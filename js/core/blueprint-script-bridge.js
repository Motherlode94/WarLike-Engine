// @ts-check
// Blueprint ↔ WarScript: a Blueprint reads or writes a public field of a script on an object and calls one of
// its methods. The WarScript runtime registers its scripts API here when it starts (no import cycle between
// the two runtimes). Values cross with the Blueprint types: number, boolean, string, vector2 [x,y],
// vector3 [x,y,z]; script objects and engine objects do not cross.
/** @type {{api:null|{find:Function,getField:Function,setField:Function,call:Function}}} */
export const blueprintScripts={api:null};
/** @param {any} api */
export function setBlueprintScriptApi(api){blueprintScripts.api=api}
const scriptName=/^[A-Za-z_]\w{0,79}$/;
/** @param {any} name @param {string} what */
export function scriptIdentifier(name,what){const s=String(name??'').trim();if(!scriptName.test(s))throw Error(what+' invalide : '+(s||'(vide)'));return s}
/** A WarScript value as a Blueprint value of `type` (or as it comes when type is 'any'). @param {any} v @param {string} [type] */
export function fromWarScript(v,type){
 if(v&&typeof v==='object'&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&!('w' in v)&&!v.$native)v=Number.isFinite(v.z)&&type!=='vector2'?[v.x,v.y,v.z]:[v.x,v.y];
 if(v&&typeof v==='object'&&v.$enum)v=v.value;
 if(v&&typeof v==='object'&&!Array.isArray(v))throw Error('Ce champ contient un objet : un Blueprint lit les nombres, booléens, textes et vecteurs.');
 if(type==='number'&&typeof v!=='number')throw Error('Le champ n’est pas un nombre.');
 if(type==='boolean'&&typeof v!=='boolean')throw Error('Le champ n’est pas un booléen.');
 if(type==='string')return v==null?'':String(v);
 if((type==='vector2'||type==='vector3')&&!Array.isArray(v))throw Error('Le champ n’est pas un vecteur.');
 if(type==='vector3'&&Array.isArray(v)&&v.length===2)v=[v[0],v[1],0];
 if(type==='vector2'&&Array.isArray(v)&&v.length===3)v=[v[0],v[1]];
 return v;
}
/** A Blueprint value for WarScript. @param {any} v */
export const toWarScript=v=>Array.isArray(v)&&v.every(Number.isFinite)?(v.length===3?{x:v[0],y:v[1],z:v[2]}:{x:v[0],y:v[1]}):v;
/** Runs a script call for a Blueprint action. @param {(api:any)=>any} fn */
export function withScripts(fn){const api=blueprintScripts.api;if(!api)throw Error('WarScript n’est pas démarré : le Blueprint ne peut pas joindre de script.');return fn(api)}

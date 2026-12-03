// @ts-check
// LINQ for WarScript (using System.Linq): Where, Select, Any, All, Count, Sum, Max, Min, Average, First,
// FirstOrDefault, Last, OrderBy, Distinct, Take, Skip, ToList, ToArray… on arrays and List<T>, plus the
// List<T> predicate methods (Find, FindAll, Exists, RemoveAll, ForEach, FindIndex, TrueForAll) and
// Dictionary.TryGetValue(key, out value). Sequences are evaluated at once into a new List<T> (no deferred
// execution): the result is the same for a script, and every element visited costs execution budget.
import {arrayElement,listElement,dictionaryTypes,isListValue,isDictValue,MAX_COLLECTION_ITEMS} from './script-api-collections.js';

/**
 * Signatures. `fn`: the argument is a lambda taking one element (index of that argument, or -1).
 * returns: 'T' element, 'L' List<T>, 'A' T[], 'S' the selector's type, or a plain type.
 * @type {Record<string,{min:number,max:number,fn:number,returns:string,list?:boolean}>}
 */
export const LINQ_METHODS=Object.freeze({
 Where:{min:1,max:1,fn:0,returns:'L'},Select:{min:1,max:1,fn:0,returns:'S'},
 Any:{min:0,max:1,fn:0,returns:'bool'},All:{min:1,max:1,fn:0,returns:'bool'},Count:{min:0,max:1,fn:0,returns:'int'},
 Sum:{min:0,max:1,fn:0,returns:'N'},Max:{min:0,max:1,fn:0,returns:'N'},Min:{min:0,max:1,fn:0,returns:'N'},Average:{min:0,max:1,fn:0,returns:'float'},
 First:{min:0,max:1,fn:0,returns:'T'},FirstOrDefault:{min:0,max:1,fn:0,returns:'T'},Last:{min:0,max:1,fn:0,returns:'T'},LastOrDefault:{min:0,max:1,fn:0,returns:'T'},
 OrderBy:{min:1,max:1,fn:0,returns:'L'},OrderByDescending:{min:1,max:1,fn:0,returns:'L'},
 Distinct:{min:0,max:0,fn:-1,returns:'L'},Take:{min:1,max:1,fn:-1,returns:'L'},Skip:{min:1,max:1,fn:-1,returns:'L'},
 ToList:{min:0,max:0,fn:-1,returns:'L'},ToArray:{min:0,max:0,fn:-1,returns:'A'},Contains:{min:1,max:1,fn:-1,returns:'bool'},
 Find:{min:1,max:1,fn:0,returns:'T',list:true},FindAll:{min:1,max:1,fn:0,returns:'L',list:true},Exists:{min:1,max:1,fn:0,returns:'bool',list:true},
 FindIndex:{min:1,max:1,fn:0,returns:'int',list:true},TrueForAll:{min:1,max:1,fn:0,returns:'bool',list:true},
 RemoveAll:{min:1,max:1,fn:0,returns:'int',list:true},ForEach:{min:1,max:1,fn:0,returns:'void',list:true}
});
/** Element type of an array or List type (or undefined). @param {any} type */
export const sequenceElement=type=>arrayElement(type)??listElement(type);
/** The LINQ signature of `name` on `type`, or null. @param {any} type @param {string} name */
export function linqMethod(type,name){
 const element=sequenceElement(type);if(element===undefined||!Object.hasOwn(LINQ_METHODS,name))return null;
 const sig=LINQ_METHODS[name];if(sig.list&&!listElement(type))return null;return {...sig,element};
}
/**
 * Static return type. `selected` is the selector lambda's body type (or undefined when unknown).
 * @param {{returns:string,element:string}} sig @param {string|undefined} selected @param {number} argc
 */
export function linqReturnType(sig,selected,argc){
 const e=sig.element,numeric=(/** @type {any} */t)=>t==='int'||t==='float';
 switch(sig.returns){
  case 'T':return e;case 'L':return 'List<'+e+'>';case 'A':return e+'[]';case 'void':return undefined;
  case 'S':return selected&&selected!=='number'&&selected!=='lambda'&&selected!=='null'?'List<'+selected+'>':undefined;
  case 'N':if(argc===0)return numeric(e)?e:undefined;return numeric(selected)?selected:'float';
 }
 return sig.returns;
}
const nullSequence=()=>Error('Référence nulle : la collection est null (ArgumentNullException).');
const empty=(/** @type {string} */name)=>Error('InvalidOperationException : '+name+' sur une séquence vide.');
/** @param {any} a @param {any} b */
const order=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return a-b;if(typeof a==='string'&&typeof b==='string')return a<b?-1:a>b?1:0;if(typeof a==='boolean'&&typeof b==='boolean')return Number(a)-Number(b);throw Error('OrderBy trie par nombre, chaîne ou booléen.')};
/** @param {any} v */
const num=v=>{if(typeof v!=='number')throw Error('Sum, Max, Min et Average portent sur des nombres.');return v};
/** Element type of a Select result at run time. @param {string|undefined} selected @param {any[]} items */
const selectedType=(selected,items)=>selected&&selected!=='number'?selected:items.length&&items.every(v=>typeof v==='number')?(items.every(Number.isInteger)?'int':'float'):items.length&&items.every(v=>typeof v==='string')?'string':items.length&&items.every(v=>typeof v==='boolean')?'bool':'var';

/**
 * Runs a LINQ method. @param {any} v list or array value @param {string} name @param {any[]} args
 * @param {{spend:(n:number)=>void,truthy:(v:any)=>boolean,fallback:(type:string)=>any,selected?:string}} env
 */
export function callLinq(v,name,args,env){
 if(v===null||v===undefined)throw nullSequence();
 if(!isListValue(v))throw Error('LINQ s’utilise sur un tableau ou une List.');
 const sig=LINQ_METHODS[name];if(!sig)throw Error('Méthode LINQ inconnue : '+name);
 if(args.length<sig.min||args.length>sig.max)throw Error('Nombre de paramètres incorrect : '+name);
 const items=v.items,e=v.$list,fn=sig.fn===0&&args.length?args[0]:null;
 if(fn&&!(fn.$native==='Lambda'&&typeof fn.call==='function'))throw Error(name+' attend une lambda : x => …');
 env.spend(Math.ceil(items.length/4)+1);
 const call=(/** @type {any} */x)=>fn.call([x]);const test=(/** @type {any} */x)=>env.truthy(call(x));
 const list=(/** @type {any[]} */xs,type=e)=>{if(xs.length>MAX_COLLECTION_ITEMS)throw Error('Collection limitée à '+MAX_COLLECTION_ITEMS+' éléments.');return {$list:type,items:xs}};
 const pick=()=>fn?items.filter(test):items;
 switch(name){
  case 'Where':case 'FindAll':return list(items.filter(test));
  case 'Select':{const out=items.map(call);return list(out,selectedType(env.selected,out))}
  case 'Any':return fn?items.some(test):items.length>0;case 'All':case 'TrueForAll':return items.every(test);case 'Exists':return items.some(test);
  case 'Count':return pick().length;
  case 'Sum':return (fn?items.map(call):items).reduce((s,x)=>s+num(x),0);
  case 'Average':{const xs=fn?items.map(call):items;if(!xs.length)throw empty(name);return xs.reduce((s,x)=>s+num(x),0)/xs.length}
  case 'Max':case 'Min':{const xs=fn?items.map(call):items;if(!xs.length)throw empty(name);return xs.reduce((m,x)=>name==='Max'?(order(x,m)>0?x:m):(order(x,m)<0?x:m))}
  case 'First':{const p=pick();if(!p.length)throw empty(name);return p[0]}
  case 'Last':{const p=pick();if(!p.length)throw empty(name);return p[p.length-1]}
  case 'FirstOrDefault':case 'Find':{const i=fn?items.findIndex(test):items.length?0:-1;return i>=0?items[i]:env.fallback(e)}
  case 'LastOrDefault':{const p=pick();return p.length?p[p.length-1]:env.fallback(e)}
  case 'FindIndex':return items.findIndex(test);
  case 'OrderBy':case 'OrderByDescending':{const keyed=items.map((x,i)=>({x,k:call(x),i}));keyed.sort((a,b)=>(name==='OrderBy'?order(a.k,b.k):order(b.k,a.k))||a.i-b.i);return list(keyed.map(p=>p.x))}
  case 'Distinct':return list(items.filter((x,i)=>items.findIndex(y=>y===x||(x&&typeof x==='object'&&JSON.stringify(x)===JSON.stringify(y)))===i));
  case 'Take':case 'Skip':{const n=args[0];if(!Number.isInteger(n))throw Error(name+' attend un entier.');const k=Math.max(0,n);return list(name==='Take'?items.slice(0,k):items.slice(k))}
  case 'ToList':return list(items.slice());case 'ToArray':return {...list(items.slice()),fixed:true};
  case 'Contains':return items.some(y=>y===args[0]);
  case 'RemoveAll':{const keep=items.filter(x=>!test(x)),n=items.length-keep.length;items.splice(0,items.length,...keep);return n}
  case 'ForEach':for(const x of items.slice())call(x);return null;
 }
 throw Error('Méthode LINQ inconnue : '+name);
}
/** Dictionary.TryGetValue(key, out value). @param {any} dict @param {any[]} args */
export function tryGetValue(dict,args){
 if(!isDictValue(dict))throw Error('TryGetValue s’utilise sur un Dictionary.');
 const [key,slot]=args;if(!slot?.$out)throw Error('TryGetValue(clé, out valeur) : le second paramètre est out.');
 const k='#'+JSON.stringify(key),found=(typeof key==='string'||Number.isSafeInteger(key))&&Object.hasOwn(dict.items,k);
 const vt=dictionaryTypes('Dictionary<'+dict.$dict+'>')?.[1];slot.value=found?dict.items[k]:vt==='int'||vt==='float'?0:vt==='bool'?false:vt==='string'?null:null;return found;
}

// @ts-check
// WS.26 — Collections for WarScript: arrays, List<T>, Dictionary<K,V>, indexing and foreach.
//
//   int[] scores = new int[5];        string[] noms = { "Léa", "Tom" };      scores[0] = 3;  noms.Length
//   List<Arme> sac = new List<Arme>();  sac.Add(a);  sac[0];  sac.Count;  sac.Remove(a);  sac.Sort();
//   Dictionary<string, int> stock = new Dictionary<string, int> { { "bois", 3 } };
//   stock["pierre"] = 2;  stock.ContainsKey("bois");  stock.Keys;  foreach (var p in stock) { p.Key; p.Value; }
//
// A collection is a reference, like a class object. At run time: arrays and lists are
// {$list:'int', items:[…], fixed:true for arrays}; dictionaries are {$dict:'string,int', items:{'#"clé"':valeur}}
// (keys are JSON with a '#' prefix, so the insertion order is kept and the value is plain JSON).
// The same encoding is stored in saves; script-api-oop.js keeps shared collections and cycles.

export const MAX_COLLECTION_ITEMS=4096;

/** @typedef {{$list:string,items:any[],fixed?:boolean}} ListValue */
/** @typedef {{$dict:string,items:Record<string,any>}} DictValue */
/** @typedef {{$pair:true,Key:any,Value:any}} PairValue */

// ---- static types (compiler) ---------------------------------------------------
/** Splits "a,List<b,c>" at top-level commas. @param {string} text */
export function splitTypeArguments(text){const parts=[];let depth=0,start=0;for(let i=0;i<text.length;i++){const c=text[i];if(c==='<')depth++;else if(c==='>')depth--;else if(c===','&&depth===0){parts.push(text.slice(start,i));start=i+1}}parts.push(text.slice(start));return parts}
/** @param {string|undefined} t */
export const arrayElement=t=>typeof t==='string'&&t.endsWith('[]')?t.slice(0,-2):undefined;
/** @param {string|undefined} t */
export const listElement=t=>typeof t==='string'?/^List<(.+)>$/.exec(t)?.[1]:undefined;
/** @param {string|undefined} t @returns {[string,string]|undefined} */
export const dictionaryTypes=t=>{const m=typeof t==='string'?/^Dictionary<(.+)>$/.exec(t):null;if(!m)return undefined;const parts=splitTypeArguments(m[1]);return parts.length===2?[parts[0],parts[1]]:undefined};
/** @param {string|undefined} t */
export const pairTypes=t=>{const m=typeof t==='string'?/^KeyValuePair<(.+)>$/.exec(t):null;if(!m)return undefined;const parts=splitTypeArguments(m[1]);return parts.length===2?parts:undefined};
/** @param {string|undefined} t */
export const isCollectionType=t=>!!(arrayElement(t)||listElement(t)||dictionaryTypes(t));
/** Element type of foreach over `t`. @param {string|undefined} t */
export const foreachElement=t=>{const d=dictionaryTypes(t);return d?'KeyValuePair<'+d[0]+','+d[1]+'>':arrayElement(t)??listElement(t)};

/**
 * Methods of collections for the compiler: parameter and return types, with T (element), K, V.
 * @type {Record<'list'|'dict',Record<string,{params:string[],returns:string}>>}
 */
export const COLLECTION_METHODS={
 list:{Add:{params:['T'],returns:'void'},Insert:{params:['int','T'],returns:'void'},Remove:{params:['T'],returns:'bool'},RemoveAt:{params:['int'],returns:'void'},Clear:{params:[],returns:'void'},Contains:{params:['T'],returns:'bool'},IndexOf:{params:['T'],returns:'int'},Sort:{params:[],returns:'void'},Reverse:{params:[],returns:'void'},AddRange:{params:['List<T>'],returns:'void'},ToArray:{params:[],returns:'T[]'}},
 dict:{Add:{params:['K','V'],returns:'void'},ContainsKey:{params:['K'],returns:'bool'},ContainsValue:{params:['V'],returns:'bool'},Remove:{params:['K'],returns:'bool'},Clear:{params:[],returns:'void'},GetValueOrDefault:{params:['K','V'],returns:'V'}}
};
/** Members readable on a collection (Count, Length, Keys, Values). @param {string} type @param {string} name */
export function collectionMemberType(type,name){
 if(arrayElement(type))return name==='Length'?'int':undefined;
 if(listElement(type))return name==='Count'?'int':undefined;
 const d=dictionaryTypes(type);if(d)return name==='Count'?'int':name==='Keys'?'List<'+d[0]+'>':name==='Values'?'List<'+d[1]+'>':undefined;
 const p=pairTypes(type);if(p)return name==='Key'?p[0]:name==='Value'?p[1]:undefined;
 return undefined;
}
/** Signature of a collection method with T/K/V replaced. @param {string} type @param {string} name */
export function collectionMethod(type,name){
 const element=listElement(type),dict=dictionaryTypes(type);
 const table=element?COLLECTION_METHODS.list:dict?COLLECTION_METHODS.dict:null;if(!table||!Object.hasOwn(table,name))return null;
 /** @param {string} t */
 const sub=t=>t.replace(/\bT\b/g,element||'').replace(/^K$/,dict?.[0]||'').replace(/^V$/,dict?.[1]||'');
 return {params:table[name].params.map(sub),returns:sub(table[name].returns)};
}

// ---- values (run time) ----------------------------------------------------------
/** @param {any} v @returns {v is ListValue} */
export const isListValue=v=>!!v&&typeof v==='object'&&typeof v.$list==='string'&&Array.isArray(v.items);
/** @param {any} v @returns {v is DictValue} */
export const isDictValue=v=>!!v&&typeof v==='object'&&typeof v.$dict==='string'&&!!v.items&&typeof v.items==='object'&&!Array.isArray(v.items);
/** @param {any} v */
export const isCollectionValue=v=>isListValue(v)||isDictValue(v);
/** @param {any} v @returns {v is PairValue} */
export const isPairValue=v=>!!v&&typeof v==='object'&&v.$pair===true;
/** The static type of a run-time collection. @param {any} v */
export const collectionTypeOf=v=>isListValue(v)?(v.fixed?v.$list+'[]':'List<'+v.$list+'>'):isDictValue(v)?'Dictionary<'+v.$dict+'>':isPairValue(v)?'KeyValuePair':undefined;

/** Changes during foreach are errors, as in C#. @type {WeakMap<object,number>} */
const versions=new WeakMap();
/** @param {object} v */
export const collectionVersion=v=>versions.get(v)??0;
/** @param {object} v */
const touch=v=>versions.set(v,collectionVersion(v)+1);

const limit=(/** @type {number} */n)=>{if(n>MAX_COLLECTION_ITEMS)throw Error('Collection limitée à '+MAX_COLLECTION_ITEMS+' éléments.')};
/** @param {any} key */
const keyOf=key=>{if(!(typeof key==='string'||Number.isSafeInteger(key)))throw Error('Clé de dictionnaire invalide (int ou string).');return '#'+JSON.stringify(key)};
/** @param {string} encoded */
const keyFrom=encoded=>JSON.parse(encoded.slice(1));

/**
 * New collection of static type `type`.
 * @param {string} type @param {any[]} items initial elements (pairs [k,v] for a dictionary)
 * @param {(type:string,value:any)=>any} typed checks one value against a type
 */
export function createCollection(type,items,typed){
 limit(items.length);
 const element=arrayElement(type)??listElement(type);
 if(element!==undefined)return /** @type {ListValue} */({$list:element,items:items.map(v=>typed(element,v)),...(arrayElement(type)?{fixed:true}:{})});
 const d=dictionaryTypes(type);if(!d)throw Error('Type de collection inconnu : '+type);
 /** @type {DictValue} */const dict={$dict:d[0]+','+d[1],items:{}};
 for(const pair of items){if(!Array.isArray(pair)||pair.length!==2)throw Error('Un élément de dictionnaire s’écrit { clé, valeur }.');const k=keyOf(typed(d[0],pair[0]));if(Object.hasOwn(dict.items,k))throw Error('Clé déjà présente : '+pair[0]);dict.items[k]=typed(d[1],pair[1])}
 return dict;
}
/** `new int[n]`: n default values. @param {string} element @param {any} size @param {any} fill */
export function createArray(element,size,fill){if(!Number.isSafeInteger(size)||size<0)throw Error('Taille de tableau invalide : '+size);limit(size);return /** @type {ListValue} */({$list:element,items:Array.from({length:size},()=>structuredClone(fill)),fixed:true})}

const nullCollection=()=>Error('Référence nulle : la collection est null (crée-la avec new).');
/** @param {ListValue} list @param {any} index */
const position=(list,index)=>{if(!Number.isSafeInteger(index)||index<0||index>=list.items.length)throw Error('Index '+index+' hors limites ('+(list.items.length?'0 à '+(list.items.length-1):'la collection est vide')+').');return index};

/** collection[index] @param {any} v @param {any} index */
export function readIndex(v,index){
 if(v===null||v===undefined)throw nullCollection();
 if(isListValue(v))return v.items[position(v,index)];
 if(isDictValue(v)){const k=keyOf(index);if(!Object.hasOwn(v.items,k))throw Error('Clé absente du dictionnaire : '+index+' (teste avec ContainsKey).');return v.items[k]}
 if(typeof v==='string'){if(!Number.isSafeInteger(index)||index<0||index>=v.length)throw Error('Index '+index+' hors limites.');return v[index]}
 throw Error('Cette valeur ne s’indexe pas avec [ ].');
}
/** collection[index] = value @param {any} v @param {any} index @param {any} value @param {(type:string,value:any)=>any} typed */
export function writeIndex(v,index,value,typed){
 if(v===null||v===undefined)throw nullCollection();
 if(isListValue(v)){v.items[position(v,index)]=typed(v.$list,value);return}
 if(isDictValue(v)){const [kt,vt]=splitTypeArguments(v.$dict),k=keyOf(typed(kt,index));if(!Object.hasOwn(v.items,k)){limit(Object.keys(v.items).length+1);touch(v)}v.items[k]=typed(vt,value);return}
 throw Error('Cette valeur ne s’indexe pas avec [ ].');
}
/** Count, Length, Keys, Values, Key, Value, string.Length @param {any} v @param {string} name */
export function readCollectionMember(v,name){
 if(v===null||v===undefined)throw nullCollection();
 if(typeof v==='string'&&name==='Length')return v.length;
 if(isListValue(v)&&(name===(v.fixed?'Length':'Count')))return v.items.length;
 if(isDictValue(v)){const [kt,vt]=splitTypeArguments(v.$dict);if(name==='Count')return Object.keys(v.items).length;if(name==='Keys')return {$list:kt,items:Object.keys(v.items).map(keyFrom)};if(name==='Values')return {$list:vt,items:Object.values(v.items)}}
 if(isPairValue(v)&&(name==='Key'||name==='Value'))return v[name];
 throw Error('Pas de membre '+name+' sur cette collection.');
}
/** The elements foreach visits (pairs for a dictionary). @param {any} v */
export function foreachItems(v){
 if(v===null||v===undefined)throw nullCollection();
 if(isListValue(v))return v.items.slice();
 if(isDictValue(v))return Object.entries(v.items).map(([k,value])=>(/** @type {PairValue} */({$pair:true,Key:keyFrom(k),Value:value})));
 if(typeof v==='string')return [...v];
 throw Error('foreach parcourt un tableau, une List, un Dictionary ou une chaîne.');
}
/** @param {any} a @param {any} b */
const compare=(a,b)=>{if(typeof a==='number'&&typeof b==='number')return a-b;if(typeof a==='string'&&typeof b==='string')return a<b?-1:a>b?1:0;if(typeof a==='boolean'&&typeof b==='boolean')return Number(a)-Number(b);throw Error('Sort trie des nombres, des chaînes ou des booléens.')};

/**
 * List / Dictionary methods.
 * @param {any} v @param {string} name @param {any[]} args
 * @param {(type:string,value:any)=>any} typed @param {(n:number)=>void} spend charges the script budget
 */
export function callCollection(v,name,args,typed,spend){
 if(v===null||v===undefined)throw nullCollection();
 const type=collectionTypeOf(v)||'';const signature=collectionMethod(type,name);
 if(!signature)throw Error(type+' n’a pas de méthode '+name+'.');
 if(args.length!==signature.params.length)throw Error('Nombre de paramètres incorrect : '+name);
 const a=args.map((x,i)=>signature.params[i].endsWith('>')||signature.params[i].endsWith('[]')?x:typed(signature.params[i],x));
 if(isListValue(v)){const items=v.items;spend(Math.ceil(items.length/16));
  switch(name){
   case 'Add':limit(items.length+1);items.push(a[0]);touch(v);return null;
   case 'Insert':if(!Number.isSafeInteger(a[0])||a[0]<0||a[0]>items.length)throw Error('Index '+a[0]+' hors limites.');limit(items.length+1);items.splice(a[0],0,a[1]);touch(v);return null;
   case 'Remove':{const i=items.indexOf(a[0]);if(i<0)return false;items.splice(i,1);touch(v);return true}
   case 'RemoveAt':items.splice(position(v,a[0]),1);touch(v);return null;
   case 'Clear':items.length=0;touch(v);return null;
   case 'Contains':return items.includes(a[0]);
   case 'IndexOf':return items.indexOf(a[0]);
   case 'Sort':spend(items.length);items.sort(compare);touch(v);return null;
   case 'Reverse':items.reverse();touch(v);return null;
   case 'AddRange':{if(!isListValue(a[0])||a[0].fixed||a[0].$list!==v.$list)throw Error('AddRange attend une List<'+v.$list+'>.');limit(items.length+a[0].items.length);items.push(...a[0].items);touch(v);return null}
   case 'ToArray':return {$list:v.$list,items:items.slice(),fixed:true};
  }
 }
 if(isDictValue(v)){const items=v.items;
  switch(name){
   case 'Add':{const k=keyOf(a[0]);if(Object.hasOwn(items,k))throw Error('Clé déjà présente : '+a[0]+' (utilise dico[clé] = valeur pour la remplacer).');limit(Object.keys(items).length+1);items[k]=a[1];touch(v);return null}
   case 'ContainsKey':return Object.hasOwn(items,keyOf(a[0]));
   case 'ContainsValue':return Object.values(items).includes(a[0]);
   case 'Remove':{const k=keyOf(a[0]);if(!Object.hasOwn(items,k))return false;delete items[k];touch(v);return true}
   case 'Clear':for(const k of Object.keys(items))delete items[k];touch(v);return null;
   case 'GetValueOrDefault':{const k=keyOf(a[0]);return Object.hasOwn(items,k)?items[k]:a[1]}
  }
 }
 throw Error('Méthode de collection inconnue : '+name);
}

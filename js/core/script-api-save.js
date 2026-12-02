// @ts-check
import {snapshotScriptValue,restoreScriptValue} from './script-api-oop.js';
// WS.22 — Save System for WarScript.
//
// Persistent variables (like Unity PlayerPrefs), per project and per player profile:
//   Save.SetInt / SetFloat / SetString / SetBool (key, value)
//   Save.GetInt / GetFloat / GetString / GetBool (key, default)
//   Save.HasKey (key) · Save.DeleteKey (key) · Save.DeleteAll ()
// Player profiles (each profile has its own variables and its own game slots):
//   Save.SetProfile (name) · Save.Profile () · Save.DeleteProfile (name)
// Whole game, through the engine's save slots (same data as the Blueprint action):
//   Save.Game (slot) · Save.Load (slot) · Save.Exists (slot) · Save.DeleteSlot (slot)
//   Save.SlotCount () · Save.SlotName (index) · Save.SlotDate (slot) · Save.SlotAge (slot)
//   Save.AutoSave (seconds, slot)        0 seconds stops it
// JSON: JSON.Stringify (value) · JSON.Parse (text)
// Fields marked [Persist] are restored when the script starts and saved when they change.
//
// Storage: `warlike.prefs.v1:<project>` (default profile) or `warlike.prefs.v1:<project>@<profile>`,
// each with a `#backup` copy used if the record is damaged; the active profile is remembered in
// `warlike.prefs.v1:<project>#profile`. Game slots stay `warlike.save.v1:<project>:<slot>`, prefixed
// `<profile>.` for a named profile.

export const SAVE_SCRIPT_CALLS=Object.freeze(['Save.SetInt','Save.SetFloat','Save.SetString','Save.SetBool','Save.GetInt','Save.GetFloat','Save.GetString','Save.GetBool','Save.HasKey','Save.DeleteKey','Save.DeleteAll','Save.SetProfile','Save.Profile','Save.DeleteProfile','Save.Game','Save.Load','Save.Exists','Save.DeleteSlot','Save.SlotCount','Save.SlotName','Save.SlotDate','Save.SlotAge','Save.AutoSave','JSON.Stringify','JSON.Parse']);
export const MAX_PREF_KEYS=256,MAX_PREFS_BYTES=65536,MAX_SLOTS_LISTED=64;
const keyPattern=/^[A-Za-z0-9_.:-]{1,64}$/;
const slotPattern=/^[A-Za-z0-9_-]{1,40}$/;
const profilePattern=/^[A-Za-z0-9_-]{1,24}$/;
const reserved=['__proto__','constructor','prototype'];

/** @param {unknown} key @returns {string} */
function prefKey(key){if(typeof key!=='string'||!keyPattern.test(key))throw Error('Nom de variable de sauvegarde invalide (lettres, chiffres, _ . : -, 64 caractères).');return key}
/** @param {unknown} slot @returns {string} */
function slotName(slot){if(slot===undefined)return 'quick';if(typeof slot!=='string'||!slotPattern.test(slot))throw Error('Nom d’emplacement de sauvegarde invalide (lettres, chiffres, _ -, 40 caractères).');return slot}
/** @param {unknown} name @returns {string} */
function profileName(name){if(name==='')return '';if(typeof name!=='string'||!profilePattern.test(name))throw Error('Nom de profil invalide (lettres, chiffres, _ -, 24 caractères).');return name}
/** @param {any} ctx */
function storageOf(ctx){let storage=null;try{storage=ctx.storage??globalThis.localStorage}catch{}if(!storage?.getItem||!storage?.setItem)throw Error('Le stockage des sauvegardes est indisponible.');return storage}
/** @param {any} ctx */
const projectOf=ctx=>encodeURIComponent(String(ctx.project?.id||'project'));

// ---- player profiles -------------------------------------------------------
/** @param {any} ctx @returns {string} */
export function activeProfile(ctx){
 try{const name=storageOf(ctx).getItem('warlike.prefs.v1:'+projectOf(ctx)+'#profile')||'';return profilePattern.test(name)?name:''}catch{return ''}
}
/** @param {any} ctx @param {string} [profile] */
export const prefsStorageKey=(ctx,profile=activeProfile(ctx))=>'warlike.prefs.v1:'+projectOf(ctx)+(profile?'@'+profile:'');
/** Name of an engine save slot for the active profile. @param {any} ctx @param {string} slot */
export const profileSlot=(ctx,slot)=>{const profile=activeProfile(ctx);return profile?profile+'.'+slot:slot};
const gameSlotPrefix=(/** @type {any} */ctx)=>'warlike.save.v1:'+projectOf(ctx)+':';

// ---- persistent variables --------------------------------------------------
/** @typedef {{type:string,value:any}} PrefEntry */
/** @param {string|null} json @returns {Record<string,PrefEntry>|null} */
function parsePrefs(json){
 if(!json)return null;
 try{const data=JSON.parse(json);if(data?.format!=='warlike.prefs.v1'||!data.values||typeof data.values!=='object'||Array.isArray(data.values))return null;
  /** @type {Record<string,PrefEntry>} */const values=Object.create(null);
  for(const [key,entry] of Object.entries(data.values))if(keyPattern.test(key)&&entry&&Object.hasOwn(accepts,entry.type)&&accepts[entry.type](entry.value))values[key]={type:entry.type,value:entry.value};
  return values}
 catch{return null}
}
/** Reads the profile's variables; a damaged record falls back to its backup copy, never stops the game. @param {any} ctx @returns {Record<string,PrefEntry>} */
export function readPrefs(ctx){
 const storage=storageOf(ctx),key=prefsStorageKey(ctx),main=storage.getItem(key);
 const values=parsePrefs(main);if(values)return values;
 const backup=parsePrefs(storage.getItem(key+'#backup'));if(backup){if(main)try{storage.setItem(key,JSON.stringify({format:'warlike.prefs.v1',values:backup}))}catch{}return backup}
 return Object.create(null);
}
/** @param {any} ctx @param {Record<string,PrefEntry>} values */
function writePrefs(ctx,values){
 if(Object.keys(values).length>MAX_PREF_KEYS)throw Error(MAX_PREF_KEYS+' variables de sauvegarde maximum par profil.');
 const json=JSON.stringify({format:'warlike.prefs.v1',values});if(json.length>MAX_PREFS_BYTES)throw Error('Variables de sauvegarde trop volumineuses (64 Ko par profil).');
 const storage=storageOf(ctx),key=prefsStorageKey(ctx);
 try{storage.setItem(key,json);storage.setItem(key+'#backup',json)}catch{throw Error('Impossible d’enregistrer : le stockage est plein ou refusé.')}
}
/** @type {Record<string,(value:any)=>boolean>} */
const accepts={
 int:v=>Number.isSafeInteger(v),float:v=>typeof v==='number'&&Number.isFinite(v),string:v=>typeof v==='string'&&v.length<=4096,bool:v=>typeof v==='boolean',
 vector3:v=>!!v&&typeof v==='object'&&['x','y','z'].every(k=>Number.isFinite(v[k]))&&Object.keys(v).length===3,
 json:v=>{try{scriptJson(v);return true}catch{return false}}
};

// ---- [Persist] fields ------------------------------------------------------
/** Prefs type of a WarScript field type. @param {string} fieldType */
export const persistType=fieldType=>({int:'int',float:'float',string:'string',bool:'bool',Vector3:'vector3'})[fieldType]||'json';
/** @param {number} entityId @param {string} field */
export const persistKey=(entityId,field)=>'field:'+entityId+':'+field;
/** Persisted value of a field, or undefined. @param {any} ctx @param {number} entityId @param {string} field @param {string} fieldType */
export function readPersistedField(ctx,entityId,field,fieldType){
 try{const entry=readPrefs(ctx)[persistKey(entityId,field)];return entry&&entry.type===persistType(fieldType)?structuredClone(entry.value):undefined}catch{return undefined}
}
/** Writes changed [Persist] fields in one record. @param {any} ctx @param {Array<{entityId:number,field:string,fieldType:string,value:any}>} changes */
export function writePersistedFields(ctx,changes){
 if(!changes.length)return;const values=readPrefs(ctx);
 for(const change of changes){const type=persistType(change.fieldType);if(accepts[type](change.value))values[persistKey(change.entityId,change.field)]={type,value:structuredClone(change.value)}}
 writePrefs(ctx,values);
}

// ---- game slots --------------------------------------------------------------
/** Slots of the active profile, most recent first. @param {any} ctx @returns {Array<{slot:string,savedAt:number}>} */
export function listGameSlots(ctx){
 const storage=storageOf(ctx),prefix=gameSlotPrefix(ctx),profile=activeProfile(ctx),slots=[];
 const count=Number.isSafeInteger(storage.length)?storage.length:0;
 for(let i=0;i<count&&slots.length<1000;i++){
  const key=storage.key?.(i);if(typeof key!=='string'||!key.startsWith(prefix))continue;
  const full=key.slice(prefix.length),dot=full.indexOf('.');
  const owner=dot<0?'':full.slice(0,dot),slot=dot<0?full:full.slice(dot+1);
  if(owner!==profile||!slotPattern.test(slot))continue;
  let savedAt=0;try{savedAt=Number(JSON.parse(storage.getItem(key)||'{}').savedAt)||0}catch{}
  slots.push({slot,savedAt});
 }
 return slots.sort((a,b)=>b.savedAt-a.savedAt||a.slot.localeCompare(b.slot)).slice(0,MAX_SLOTS_LISTED);
}
/** @param {any} ctx @param {string} slot */
function slotRecord(ctx,slot){const json=storageOf(ctx).getItem(gameSlotPrefix(ctx)+profileSlot(ctx,slot));if(!json)return null;try{return JSON.parse(json)}catch{return null}}
/** @param {number} time */
const localDate=time=>{const d=new Date(time),p=(/** @type {number} */n)=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())};

// ---- auto-save ------------------------------------------------------------------
/** One auto-save per Play session; reset by the runtime at Play and Stop. */
export const scriptAutoSave={seconds:0,slot:'auto',elapsed:0};
export function resetScriptSaves(){Object.assign(scriptAutoSave,{seconds:0,slot:'auto',elapsed:0})}
/**
 * Advances the auto-save clock; saves when the interval is reached. Called once per game frame.
 * @param {number} dt @param {(slot:string)=>unknown} save receives the profile-qualified slot @param {any} ctx
 * @returns {boolean} whether a save happened
 */
export function tickScriptAutoSave(dt,save,ctx){
 if(!(scriptAutoSave.seconds>0))return false;
 scriptAutoSave.elapsed+=Math.max(0,Math.min(.1,Number(dt)||0));
 if(scriptAutoSave.elapsed<scriptAutoSave.seconds)return false;
 scriptAutoSave.elapsed=0;save(profileSlot(ctx,scriptAutoSave.slot));return true;
}

// ---- JSON ------------------------------------------------------------------------
/** JSON of a WarScript value: numbers, text, booleans, Vector3, and lists / dictionaries of them. @param {any} value */
export function scriptJson(value){
 let size=0;
 const check=(/** @type {any} */v,depth=0)=>{if(depth>16||++size>10000)throw Error('Valeur trop complexe pour JSON.');
  if(v===null||typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v))return;
  if(Array.isArray(v)){v.forEach(x=>check(x,depth+1));return}
  if(v&&typeof v==='object'&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null)){for(const [k,x] of Object.entries(v)){if(reserved.includes(k))throw Error('Clé JSON réservée.');check(x,depth+1)}return}
  throw Error('Valeur non convertible en JSON.')};
 check(value);const text=JSON.stringify(value);if(text.length>65536)throw Error('JSON limité à 64 Ko.');return text;
}
/** @param {unknown} text */
export function parseScriptJson(text){
 if(typeof text!=='string'||text.length>65536)throw Error('Texte JSON invalide.');
 let value;try{value=JSON.parse(text,(k,v)=>{if(reserved.includes(k))throw Error();return v})}catch{throw Error('Texte JSON invalide.')}
 scriptJson(value);return value;
}

// ---- dispatcher ------------------------------------------------------------------
/** @param {any[]} args @param {number} count @param {string} name */
const arity=(args,count,name)=>{if(args.length!==count)throw Error(name+' attend '+(count===0?'aucun argument':count===1?'un argument':count+' arguments')+'.')};

/**
 * Runs one Save.* or JSON.* call for a script.
 * @param {any} ctx script context (project, storage; saveGame / loadGame / hasSave from the Play runtime)
 * @param {string} name
 * @param {any[]} args
 */
export function callSaveScript(ctx,name,args){
 const typed=/^Save\.(Set|Get)(Int|Float|String|Bool)$/.exec(name);
 if(typed){
  const type=typed[2].toLowerCase();arity(args,2,name);
  const key=prefKey(args[0]);if(!accepts[type](args[1]))throw Error('Valeur incompatible avec '+type+'.');
  const values=readPrefs(ctx);
  if(typed[1]==='Set'){values[key]={type,value:args[1]};writePrefs(ctx,values);return null}
  const entry=values[key];return entry&&entry.type===type?entry.value:args[1];
 }
 switch(name){
  case 'Save.HasKey':arity(args,1,name);return Object.hasOwn(readPrefs(ctx),prefKey(args[0]));
  case 'Save.DeleteKey':{arity(args,1,name);const values=readPrefs(ctx),key=prefKey(args[0]);if(Object.hasOwn(values,key)){delete values[key];writePrefs(ctx,values)}return null}
  case 'Save.DeleteAll':{arity(args,0,name);const storage=storageOf(ctx),key=prefsStorageKey(ctx);storage.removeItem?.(key);storage.removeItem?.(key+'#backup');return null}
  case 'Save.SetProfile':{arity(args,1,name);const profile=profileName(args[0]),storage=storageOf(ctx),key='warlike.prefs.v1:'+projectOf(ctx)+'#profile';
   try{if(profile)storage.setItem(key,profile);else storage.removeItem?.(key)}catch{throw Error('Impossible de changer de profil : stockage refusé.')}return null}
  case 'Save.Profile':arity(args,0,name);return activeProfile(ctx);
  case 'Save.DeleteProfile':{arity(args,1,name);const profile=profileName(args[0]);if(!profile)throw Error('Le profil par défaut ne peut pas être supprimé ; utiliser Save.DeleteAll.');
   const storage=storageOf(ctx),prefs=prefsStorageKey(ctx,profile),prefix=gameSlotPrefix(ctx)+profile+'.',doomed=[prefs,prefs+'#backup'];
   for(let i=0;i<(Number(storage.length)||0);i++){const key=storage.key?.(i);if(typeof key==='string'&&key.startsWith(prefix))doomed.push(key)}
   for(const key of doomed)storage.removeItem?.(key);
   if(activeProfile(ctx)===profile)storage.removeItem?.('warlike.prefs.v1:'+projectOf(ctx)+'#profile');return null}
  case 'Save.Game':case 'Save.Load':case 'Save.Exists':{
   if(args.length>1)throw Error(name+' attend au plus un emplacement.');const slot=profileSlot(ctx,slotName(args[0]));
   const hook=name==='Save.Game'?ctx.saveGame:name==='Save.Load'?ctx.loadGame:ctx.hasSave;
   if(typeof hook!=='function')throw Error('Sauvegarde de partie disponible uniquement en Play.');
   const result=hook(slot);return name==='Save.Exists'?result===true:null;
  }
  case 'Save.DeleteSlot':arity(args,1,name);storageOf(ctx).removeItem?.(gameSlotPrefix(ctx)+profileSlot(ctx,slotName(args[0])));return null;
  case 'Save.SlotCount':arity(args,0,name);return listGameSlots(ctx).length;
  case 'Save.SlotName':{arity(args,1,name);if(!Number.isSafeInteger(args[0]))throw Error('Index entier attendu.');return listGameSlots(ctx)[args[0]]?.slot??''}
  case 'Save.SlotDate':{arity(args,1,name);const at=Number(slotRecord(ctx,slotName(args[0]))?.savedAt)||0;return at?localDate(at):''}
  case 'Save.SlotAge':{arity(args,1,name);const at=Number(slotRecord(ctx,slotName(args[0]))?.savedAt)||0;return at?Math.max(0,(Date.now()-at)/1000):-1}
  case 'Save.AutoSave':{
   if(args.length<1||args.length>2)throw Error('Save.AutoSave attend un intervalle en secondes et, au besoin, un emplacement.');
   const seconds=args[0];if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds!==0&&(seconds<10||seconds>3600))throw Error('Intervalle de sauvegarde automatique : 0 (arrêt) ou de 10 à 3600 secondes.');
   if(seconds&&typeof ctx.saveGame!=='function')throw Error('Sauvegarde automatique disponible uniquement en Play.');
   Object.assign(scriptAutoSave,{seconds,slot:slotName(args[1]??'auto'),elapsed:0});return null;
  }
  // WS.25: objects keep their class, shared objects and cycles ($class/$id/$ref).
  case 'JSON.Stringify':arity(args,1,name);return scriptJson(snapshotScriptValue(args[0]));
  case 'JSON.Parse':arity(args,1,name);return restoreScriptValue(parseScriptJson(args[0]));
 }
 throw Error('Méthode de sauvegarde inconnue : '+name);
}

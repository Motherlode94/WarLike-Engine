// WarLike Open Ecosystem — data-only community packs (v1).
// Deliberately NO remote loading, eval, dynamic import, or executable extensions.
// A pack can register only validated Logic Sequence recipes.
import {sequenceEvents,sequenceConditions,sequenceInstructions} from './logic-sequences.js';
import {validateComponentManifest} from './component-registry.js';
export const communityApiVersion='1.0';
// PLUG.01 — API 1.1 adds `components`: data components (typed properties, defaults, 2D/3D) shown in Add Component.
export const communityApiVersions=Object.freeze(['1.0','1.1']);
const MAX_COMPONENTS=16;
// PLUG.02 — Package Manager: each pack can be enabled or disabled (kept apart from the packs themselves) and can
// depend on other packs (API 1.1 `dependencies`: "id": "1.2.3" | "^1.2.3" | "~1.2.3" | ">=1.2.3").
const STATE_KEY='warlike.community.packs.state.v1',MAX_DEPENDENCIES=16;
const RANGE=/^(\^|~|>=)?(\d+)\.(\d+)\.(\d+)$/;
/** Does `version` satisfy `range`? */
export function satisfiesCommunityRange(version,range){
 const m=RANGE.exec(range||''),v=/^(\d+)\.(\d+)\.(\d+)$/.exec(version||'');if(!m||!v)return false;
 const want=[+m[2],+m[3],+m[4]],have=[+v[1],+v[2],+v[3]],cmp=compareCommunityVersions(version,want.join('.'));
 if(!m[1])return cmp===0;
 if(m[1]==='>=')return cmp>=0;
 if(m[1]==='^')return cmp>=0&&(want[0]>0?have[0]===want[0]:want[1]>0?have[0]===0&&have[1]===want[1]:have[0]===0&&have[1]===0&&have[2]===want[2]);
 return cmp>=0&&have[0]===want[0]&&have[1]===want[1];
}
/** @type {Set<(packs:any[])=>void>} */
const listeners=new Set();
/** Called with the installed packs whenever they change (load, install, uninstall). */
export function onCommunityPacksChanged(listener){listeners.add(listener);return ()=>listeners.delete(listener)}
const changed=()=>{const list=activeCommunityPacks();for(const listener of listeners){try{listener(list)}catch(error){console.error('[community] '+(error?.message||error))}}};
const KEY='warlike.community.packs.v1',MAX_PACKS=30,MAX_RECIPES=20,MAX_BYTES=131072;
const safeText=(v,max=80)=>typeof v==='string'?v.trim().slice(0,max):'';
const slug=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{2,63}$/.test(v);
const reserved=new Set(['__proto__','constructor','prototype']);
const safeKey=v=>typeof v==='string'&&/^[a-zA-Z][a-zA-Z0-9_:-]{0,59}$/.test(v)&&!reserved.has(v);
const allowedActions=new Set(sequenceInstructions.filter(x=>!['destroyObject','teleportObject','moveObject'].includes(x)));
const allowedConditions=new Set(sequenceConditions.filter(x=>x!=='randomChance'));
const keys=new Set(['enabled','event','key','radius','once','interval','signal','conditions','instructions','branches','elseInstructions']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const scalar=v=>typeof v==='string'?v.slice(0,160):typeof v==='boolean'?v:Number.isFinite(v)?v:null;
const allowedSteps=steps=>{
 if(!Array.isArray(steps)||steps.length>24)throw Error('Une recette accepte au plus 24 actions.');
 return steps.map(s=>{
  if(!s||typeof s!=='object'||Array.isArray(s)||!allowedActions.has(s.type))throw Error('Action Blueprint non autorisée.');
  const result={type:s.type};
  for(const k of ['key','value','targetRole','slot','x','y']){
   if(!own(s,k))continue;
   if(k==='targetRole'&&s[k]!=='player')throw Error('Seule la cible player est autorisée.');
   if(k==='key'||k==='slot'){const value=safeText(s[k],60);if(!safeKey(value))throw Error('Clé non autorisée.');result[k]=value;continue}
   const value=scalar(s[k]);if(value===null)throw Error('Paramètre non scalaire.');result[k]=value;
  }
  return result;
 });
};
const conditions=value=>{
 if(!Array.isArray(value)||value.length>8)throw Error('Trop de conditions.');
 return value.map(c=>{
  if(!c||typeof c!=='object'||!allowedConditions.has(c.type))throw Error('Condition non autorisée.');
  const key=safeText(c.key,60);
  if((c.type==='variable'||c.type==='localVariable')&&!safeKey(key))throw Error('Clé de condition non autorisée.');
  if(c.value!==undefined&&scalar(c.value)===null)throw Error('Valeur de condition non scalaire.');
  return {type:c.type,key,value:scalar(c.value)??0,operator:['==','!=','>','<','>=','<='].includes(c.operator)?c.operator:'=='};
 });
};
function sequence(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Séquence absente.');
 for(const key of Object.keys(value))if(!keys.has(key))throw Error('Champ Blueprint non autorisé : '+key);
 if(!sequenceEvents.includes(value.event))throw Error('Déclencheur inconnu.');
 const result={enabled:true,event:value.event,key:safeText(value.key,1)||'e',
  radius:Math.max(0,Math.min(500,Number(value.radius)||110)),once:value.once===true,
  interval:Math.max(.1,Math.min(120,Number(value.interval)||2)),
  signal:safeText(value.signal,60),conditions:conditions(value.conditions||[]),
  instructions:allowedSteps(value.instructions||[])};
 if(value.branches!==undefined){
  if(!Array.isArray(value.branches)||value.branches.length>4)throw Error('Trop de branches.');
  result.branches=value.branches.map(b=>({conditions:conditions(b.conditions||[]),instructions:allowedSteps(b.instructions||[])}));
 }
 if(value.elseInstructions!==undefined)result.elseInstructions=allowedSteps(value.elseInstructions);
 return result;
}
export function validateCommunityPack(input){
 const size=JSON.stringify(input).length;
 if(size>MAX_BYTES)throw Error('Pack trop volumineux (128 Ko max).');
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Manifest JSON requis.');
 if(!communityApiVersions.includes(input.apiVersion))throw Error('Version API incompatible.');
 if(!slug(input.id))throw Error('Identifiant requis : minuscules, chiffres et tirets.');
 if(!/^\d+\.\d+\.\d+$/.test(input.version||''))throw Error('Version SemVer x.y.z requise.');
 const declared=input.components??[];
 if(input.components!==undefined&&input.apiVersion==='1.0')throw Error('Les composants demandent l’API 1.1.');
 if(!Array.isArray(declared)||declared.length>MAX_COMPONENTS)throw Error('Au plus 16 composants par pack.');
 const minRecipes=declared.length?0:1;
 if(!Array.isArray(input.recipes??[])||(input.recipes??[]).length<minRecipes||(input.recipes??[]).length>MAX_RECIPES)throw Error(minRecipes?'Entre 1 et 20 recettes requises.':'Au plus 20 recettes.');
 const supportedModes=['2d','3d'];
 const packModes=input.modes===undefined?supportedModes:input.modes;
 if(!Array.isArray(packModes)||!packModes.length||packModes.some(m=>!supportedModes.includes(m))||new Set(packModes).size!==packModes.length)throw Error('Modes 2D/3D invalides.');
 const seen=new Set();
 const dependencies=input.dependencies??{};
 if(input.dependencies!==undefined&&input.apiVersion==='1.0')throw Error('Les dépendances demandent l’API 1.1.');
 if(!dependencies||typeof dependencies!=='object'||Array.isArray(dependencies)||Object.keys(dependencies).length>MAX_DEPENDENCIES)throw Error('Dépendances invalides (16 au plus).');
 for(const [id,range] of Object.entries(dependencies)){if(!slug(id)||id===input.id)throw Error('Dépendance invalide : '+id);if(typeof range!=='string'||!RANGE.test(range))throw Error('Version de dépendance invalide : '+id+' '+range)}
 const componentIds=new Set();
 const components=declared.map(spec=>{
  let manifest;try{manifest=validateComponentManifest(spec)}catch(error){throw Error('Composant invalide : '+(error?.message||error))}
  if(componentIds.has(manifest.id))throw Error('Composant dupliqué : '+manifest.id);
  if(manifest.modes.some(m=>!packModes.includes(m)))throw Error('Modes de composant incompatibles : '+manifest.id);
  componentIds.add(manifest.id);
  return {id:manifest.id,name:manifest.name,category:manifest.category,description:manifest.description,supportedModes:[...manifest.modes],properties:structuredClone(manifest.properties),defaults:structuredClone(manifest.defaults)};
 });
 const recipes=(input.recipes??[]).map(recipe=>{
  if(!recipe||!slug(recipe.id)||seen.has(recipe.id))throw Error('Identifiant de recette invalide ou dupliqué.');
  seen.add(recipe.id);
  const modes=recipe.modes===undefined?packModes:recipe.modes;
  if(!Array.isArray(modes)||!modes.length||modes.some(m=>!packModes.includes(m))||new Set(modes).size!==modes.length)throw Error('Modes de recette incompatibles.');
  return {id:recipe.id,modes:[...modes],name:safeText(recipe.name,80)||recipe.id,
   description:safeText(recipe.description,200),sequence:sequence(recipe.sequence)};
 });
 return {apiVersion:input.apiVersion,id:input.id,version:input.version,
  name:safeText(input.name,80)||input.id,modes:[...packModes],author:safeText(input.author,80)||'Communauté',
  description:safeText(input.description,300),recipes,...(components.length?{components}:{}),...(Object.keys(dependencies).length?{dependencies:{...dependencies}}:{})};
}
export function compareCommunityVersions(a,b){
 const semver=/^\d+\.\d+\.\d+$/;
 if(!semver.test(a)||!semver.test(b))throw Error('Version SemVer invalide.');
 const aa=a.split('.').map(Number),bb=b.split('.').map(Number);
 if([...aa,...bb].some(n=>!Number.isSafeInteger(n)))throw Error('Numéro de version trop élevé.');
 for(let i=0;i<3;i++)if(aa[i]!==bb[i])return aa[i]>bb[i]?1:-1;
 return 0;
}
export function previewCommunityPack(input){
 const pack=validateCommunityPack(input);
 const installed=packs.find(p=>p.id===pack.id);
 const relation=installed?compareCommunityVersions(pack.version,installed.version):null;
 return {pack,installedVersion:installed?.version||null,
  action:!installed?'install':relation>0?'upgrade':relation===0?'same-version':'downgrade',
  compatible:communityApiVersions.includes(pack.apiVersion),
  permissions:[...(pack.recipes.length?['Écrire des variables Blueprint','Déclencher les actions Blueprint autorisées']:[]),...(pack.components?.length?['Ajouter des composants de données ('+pack.components.map(c=>c.name).join(', ')+')']:[])],
  dependencies:Object.entries(pack.dependencies||{}).map(([id,range])=>({id,range,ok:!communityDependencyProblems({dependencies:{[id]:range}}).length})),
  components:(pack.components||[]).map(c=>({id:c.id,name:c.name,category:c.category,modes:c.supportedModes,properties:Object.keys(c.properties)})),
  recipes:pack.recipes.map(r=>({id:r.id,name:r.name,modes:r.modes,event:r.sequence.event,actions:r.sequence.instructions.map(x=>x.type) }))};
}
let packs=[];
/** @type {Record<string,{enabled:boolean}>} */
let packState={};
let stateStorage=null;
export function installedCommunityPacks(){return packs.map(p=>({...structuredClone(p),enabled:packState[p.id]?.enabled!==false}))}
const isEnabled=id=>packState[id]?.enabled!==false;
/** The installed packs that are enabled: they provide components and recipes. */
export function activeCommunityPacks(){return installedCommunityPacks().filter(p=>p.enabled)}
const saveState=storage=>{try{storage?.setItem(STATE_KEY,JSON.stringify(packState))}catch{throw Error('Stockage local indisponible : état du pack non enregistré.')}};
/** Unmet dependencies of a pack among `available` packs (enabled ones). */
export function communityDependencyProblems(pack,available=activeCommunityPacks()){
 return Object.entries(pack?.dependencies||{}).flatMap(([id,range])=>{
  const found=available.find(p=>p.id===id);
  if(!found)return [packs.some(p=>p.id===id)?id+' '+range+' (désactivé)':id+' '+range+' (absent)'];
  return satisfiesCommunityRange(found.version,range)?[]:[id+' '+range+' (installé : '+found.version+')'];
 });
}
/** Enabled packs that depend on `id`. */
export function communityDependents(id){return activeCommunityPacks().filter(p=>p.id!==id&&Object.hasOwn(p.dependencies||{},id))}
export function loadCommunityPacks(storage=globalThis.localStorage){
 let raw='[]';try{raw=storage?.getItem(KEY)||'[]'}catch{}
 try{const parsed=JSON.parse(raw);packs=Array.isArray(parsed)?parsed.slice(0,MAX_PACKS).flatMap(p=>{try{return [validateCommunityPack(p)]}catch{return []}}):[]}
 catch{packs=[]}
 stateStorage=storage;
 try{const parsed=JSON.parse(storage?.getItem(STATE_KEY)||'{}');packState=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?Object.fromEntries(Object.entries(parsed).filter(([id,v])=>slug(id)&&v&&typeof v==='object').map(([id,v])=>[id,{enabled:v.enabled!==false}])):{}}catch{packState={}}
 changed();
 return installedCommunityPacks();
}
export function installCommunityPack(input,storage=globalThis.localStorage){
 const pack=validateCommunityPack(input);
 const existing=packs.find(p=>p.id===pack.id);
 if(existing&&compareCommunityVersions(pack.version,existing.version)<=0)throw Error('Cette version est déjà installée ou plus ancienne.');
 const next=[...packs.filter(p=>p.id!==pack.id),pack];
 if(next.length>MAX_PACKS)throw Error('Limite de 30 packs atteinte.');
 const missing=communityDependencyProblems(pack);
 if(missing.length)throw Error('Dépendances manquantes : '+missing.join(', ')+'.');
 for(const dependent of communityDependents(pack.id))if(!satisfiesCommunityRange(pack.version,dependent.dependencies[pack.id]))throw Error(dependent.name+' demande '+pack.id+' '+dependent.dependencies[pack.id]+'.');
 // A component ID belongs to one pack only.
 for(const component of pack.components||[]){const other=packs.find(p=>p.id!==pack.id&&(p.components||[]).some(c=>c.id===component.id));if(other)throw Error('Le composant '+component.id+' appartient déjà au pack '+other.name+'.')}
 try{storage?.setItem(KEY,JSON.stringify(next))}catch{throw Error('Stockage local indisponible : pack non installé.')}
 packs=next;if(!packState[pack.id]){packState[pack.id]={enabled:true};try{saveState(storage)}catch{}}changed();return structuredClone(pack);
}
export function uninstallCommunityPack(id,storage=globalThis.localStorage){
 const dependents=communityDependents(id);
 if(dependents.length)throw Error('Utilisé par '+dependents.map(p=>p.name).join(', ')+' : désactive ou désinstalle d’abord ce(s) pack(s).');
 const next=packs.filter(p=>p.id!==id);
 if(next.length===packs.length)return false;
 try{storage?.setItem(KEY,JSON.stringify(next))}catch{throw Error('Impossible de sauvegarder la suppression.')}
 packs=next;delete packState[id];try{saveState(storage)}catch{}changed();return true;
}
/** Enables or disables an installed pack (its components and recipes come and go; the objects keep their data). */
export function setCommunityPackEnabled(id,enabled,storage=stateStorage||globalThis.localStorage){
 const pack=packs.find(p=>p.id===id);if(!pack)throw Error('Pack inconnu : '+id);
 if(isEnabled(id)===!!enabled)return false;
 if(enabled){const missing=communityDependencyProblems(pack);if(missing.length)throw Error('Dépendances manquantes : '+missing.join(', ')+'.')}
 else{const dependents=communityDependents(id);if(dependents.length)throw Error('Utilisé par '+dependents.map(p=>p.name).join(', ')+' : désactive d’abord ce(s) pack(s).')}
 packState={...packState,[id]:{enabled:!!enabled}};saveState(storage);changed();return true;
}
export function communityRecipes(mode=null){
 return packs.filter(p=>isEnabled(p.id)).flatMap(pack=>pack.recipes.filter(recipe=>!mode||recipe.modes.includes(mode)).map(recipe=>({
  id:'community:'+pack.id+':'+recipe.id,name:recipe.name,
  description:pack.name+' · '+recipe.description,category:'Communauté',
  author:pack.author,modes:[...recipe.modes]
 })));
}
export function applyCommunityRecipe(entity,id,mode=null){
 if(!entity||typeof entity!=='object'||typeof id!=='string'||!id.startsWith('community:'))return false;
 for(const pack of packs.filter(p=>isEnabled(p.id)))for(const recipe of pack.recipes){
  if(id==='community:'+pack.id+':'+recipe.id&&(!mode||recipe.modes.includes(mode))){
   entity.sequence=structuredClone(recipe.sequence);
   return true;
  }
 }
 return false;
}

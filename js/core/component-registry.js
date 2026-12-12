// Registry for declared editor components. Registration does not imply Play/export support.
// Extensions may attach data but must provide a separately verified runtime integration.
// Definitions/functions remain in the registry, never serialized into the scene.
const registry=new Map();
// PLUG.01 — where a registered component comes from (a community pack): id → {pack, version, name}.
/** @type {Map<string,{pack:string,version:string,name:string}>} */
const sources=new Map();
// Bumped on every change so caches derived from the registry can refresh.
let registryVersion=0;
export const componentRegistryVersion=()=>registryVersion;
const idPattern=/^[a-z][a-zA-Z0-9]{2,63}$/;
const allowedTypes=new Set(['number','boolean','string','color','enum','vector3']);
const modes=new Set(['2d','3d']);
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const safeClone=value=>structuredClone(value);
export function validateComponentManifest(spec,builtinIds=[]){
 if(!plain(spec))throw new TypeError('Component manifest must be an object');
 const {id,name,category,defaults,properties,description='',supportedModes=['2d','3d']} =spec;
 if(typeof id!=='string'||!idPattern.test(id)||id==='constructor'||id==='prototype'||id==='__proto__')throw Error('Invalid component ID');
 if(builtinIds.includes(id))throw Error('Component ID already belongs to the engine: '+id);
 if(typeof name!=='string'||!name.trim()||name.length>100)throw Error('Component name required');
 if(typeof category!=='string'||!category.trim()||category.length>80)throw Error('Component category required');
 if(typeof description!=='string'||description.length>500)throw Error('Invalid component description');
 if(!Array.isArray(supportedModes)||!supportedModes.length||supportedModes.some(x=>!modes.has(x)))throw Error('Invalid component modes');
 if(!plain(defaults))throw Error('Component defaults must be an object');
 if(!plain(properties))throw Error('Component properties must be an object');
 for(const [key,meta] of Object.entries(properties)){
  if(!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key)||!plain(meta)||!allowedTypes.has(meta.type))throw Error('Invalid property schema: '+key);
  if(!Object.hasOwn(defaults,key))throw Error('Missing default for '+key);
  if(meta.type==='number'&&(!Number.isFinite(defaults[key])||(Number.isFinite(meta.min)&&defaults[key]<meta.min)||(Number.isFinite(meta.max)&&defaults[key]>meta.max)))throw Error('Invalid number default: '+key);
  if(meta.type==='boolean'&&typeof defaults[key]!=='boolean')throw Error('Invalid boolean default: '+key);
  if(meta.type==='string'&&typeof defaults[key]!=='string')throw Error('Invalid string default: '+key);
  if(meta.type==='color'&&!/^#[0-9a-f]{6}$/i.test(defaults[key]))throw Error('Invalid color default: '+key);
  if(meta.type==='enum'&&(!Array.isArray(meta.options)||!meta.options.includes(defaults[key])))throw Error('Invalid enum default: '+key);
  if(meta.type==='vector3'&&(!plain(defaults[key])||!['x','y','z'].every(axis=>Number.isFinite(defaults[key][axis]))))throw Error('Invalid vector3 default: '+key);
 }
 try{safeClone(defaults)}catch{throw Error('Defaults must be serializable')}
 const json=JSON.stringify(defaults);
 if(typeof json!=='string'||json.length>32768)throw Error('Component defaults too large');
 // Runtime is intentionally "unverified"; displaying a manifest does not implement behavior.
 return Object.freeze({id,name,category,description,modes:[...new Set(supportedModes)],runtime:'unverified',properties:safeClone(properties),defaults:safeClone(defaults)});
}
export function registerComponentManifest(spec,{builtinIds=[],source=null}={}){
 const manifest=validateComponentManifest(spec,builtinIds);
 if(registry.has(manifest.id))throw Error('Component already registered: '+manifest.id);
 registry.set(manifest.id,manifest);if(source)sources.set(manifest.id,{pack:String(source.pack),version:String(source.version),name:String(source.name||source.pack)});registryVersion++;
 return manifest.id;
}
export function unregisterComponentManifest(id){const removed=registry.delete(id);sources.delete(id);if(removed)registryVersion++;return removed}
/** The pack a registered component comes from, or null (engine or code registration). */
export function componentSource(id){const source=sources.get(id);return source?{...source}:null}
/**
 * Plugin components on an object whose pack is not installed (or no longer declares them): their data stays on the
 * object untouched (WL-COMPAT-001); the Inspector says which pack to install.
 * @returns {{id:string,pack:string,version:string}[]}
 */
export function missingPluginComponents(object){
 const used=object?.pluginComponents;if(!plain(used))return [];
 return Object.entries(used).filter(([id,from])=>!registry.has(id)&&plain(from)&&Object.hasOwn(object,id)).map(([id,from])=>({id,pack:String(from.pack||'?'),version:String(from.version||'?')}));
}
export function getRegisteredComponentManifest(id){return registry.get(id)||null}
export function getRegisteredComponentManifests(mode){
 return [...registry.values()].filter(x=>x.modes.includes(mode));
}
export function registeredComponentChoices(mode){
 return getRegisteredComponentManifests(mode).map(spec=>{
  const source=sources.get(spec.id)||null;
  return {id:spec.id,name:spec.name,category:spec.category,description:spec.description+(source?' · Pack '+source.name+' '+source.version+' · Données uniquement : conservées en Play et à l’export, sans comportement.':' · Runtime non intégré (données éditables uniquement).'),
   modes:spec.modes,runtime:source?'data':'unverified',properties:spec.properties,extension:true,source:source?{...source}:null,
   create:()=>safeClone(spec.defaults)};
 });
}

// WarGame Creator: portable definition contract, distinct from scene instances.
// Import never grants execution trust or claims a runtime certification.
const WGC_VERSION=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const WGC_KINDS=new Set(['blueprint','script','composite','native']);
function portableJson(value,depth=0){
 if(depth>40)throw Error('Component data too deeply nested');
 if(value===null||typeof value==='string'||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return;
 if(Array.isArray(value)){for(const item of value)portableJson(item,depth+1);return;}
 if(!plain(value)||Object.getPrototypeOf(value)!==Object.prototype&&Object.getPrototypeOf(value)!==null)throw Error('Component requires JSON data');
 for(const [key,item] of Object.entries(value)){if(['__proto__','prototype','constructor'].includes(key))throw Error('Unsafe component key');portableJson(item,depth+1);}
}
export function validateWarComponent(definition,{builtinIds=[]}={}){
 portableJson(definition);
 if(!plain(definition)||definition.schema!=='warlike.component.v1'||!WGC_KINDS.has(definition.kind)||!WGC_VERSION.test(definition.version||''))throw Error('Invalid WarComponent contract');
 if(JSON.stringify(definition).length>262144)throw Error('WarComponent exceeds 256 KiB character limit');
 const manifest=validateComponentManifest(definition.manifest,builtinIds);
 if(Object.keys(manifest.defaults).some(key=>!Object.hasOwn(manifest.properties,key)))throw Error('Undeclared component default');
 const dependencies=definition.dependencies??[];
 if(!Array.isArray(dependencies)||dependencies.length>32||dependencies.some(d=>!plain(d)||!idPattern.test(d.id||'')||!WGC_VERSION.test(d.version||'')||d.id===manifest.id)||new Set(dependencies.map(d=>d.id)).size!==dependencies.length)throw Error('Invalid component dependencies');
 if(!plain(definition.payload))throw Error('Invalid component payload');
 return {schema:'warlike.component.v1',kind:definition.kind,version:definition.version,manifest:{id:manifest.id,name:manifest.name,category:manifest.category,description:manifest.description,supportedModes:manifest.modes,properties:manifest.properties,defaults:manifest.defaults},dependencies:safeClone(dependencies),payload:safeClone(definition.payload),certification:'unverified'};
}
export function instantiateWarComponent(definition,{instanceId,mode,overrides={}}={}){
 const def=validateWarComponent(definition);
 if(typeof instanceId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(instanceId)||!def.manifest.supportedModes.includes(mode))throw Error('Invalid component instance or mode');
 portableJson(overrides);if(!plain(overrides)||Object.keys(overrides).some(k=>!Object.hasOwn(def.manifest.properties,k)))throw Error('Unknown component property');
 const values={...def.manifest.defaults,...safeClone(overrides)};
 validateComponentManifest({...def.manifest,defaults:values});
 return {instanceId,componentId:def.manifest.id,version:def.version,enabled:true,values:safeClone(values)};
}

// Resolve the existing WarComponent exact-version dependency contract without executing payloads.
// A plan is dependency-first and immutable with respect to the input catalog.
export function resolveWarComponentDependencies(definitions,roots,{builtinIds=[]}={}){
 if(!Array.isArray(definitions)||definitions.length>512||!Array.isArray(roots)||roots.length>128)throw Error('Invalid component dependency catalog');
 const catalog=new Map();
 for(const source of definitions){const def=validateWarComponent(source,{builtinIds}),key=def.manifest.id+'@'+def.version;if(catalog.has(key))throw Error('Duplicate component version: '+key);catalog.set(key,def)}
 const visiting=new Set(),done=new Set(),versions=new Map(),ordered=[];
 function visit(request){
  if(!request||typeof request.id!=='string'||!idPattern.test(request.id)||!WGC_VERSION.test(request.version||''))throw Error('Invalid component dependency reference');
  const key=request.id+'@'+request.version;
  if(versions.has(request.id)&&versions.get(request.id)!==request.version)throw Error('Component version conflict: '+request.id);
  if(visiting.has(key))throw Error('Component dependency cycle: '+key);
  if(done.has(key))return;
  const def=catalog.get(key);if(!def)throw Error('Missing component dependency: '+key);
  if(visiting.size>=64)throw Error('Component dependency depth exceeded');
  versions.set(request.id,request.version);visiting.add(key);
  for(const dependency of def.dependencies)visit(dependency);
  visiting.delete(key);done.add(key);ordered.push(def);
 }
 for(const root of roots)visit(root);
 return ordered;
}

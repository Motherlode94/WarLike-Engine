// Biomes shared between projects (GAIA.BIOME.04): a biome — its ground rules and everything it plants — leaves a terrain
// as a small document, to a file or to the library of this browser, and comes back on any terrain of any project.
// The scene never depends on the library: what is added to a terrain is a copy.
import {addBiome,biomeOf,validBiomeMap,BIOME_LIMIT} from './gaia-biome-map.js';
import {gaiaSpawnerSettings,spawnerEntity} from './gaia-spawner.js';

export const BIOME_FILE_SCHEMA='warlike.gaia.biome.v1',BIOME_LIBRARY_KEY='warlike.gaia.biomes.library.v1',LIBRARY_LIMIT=60;
const SPAWNERS=24,MAX_TEXT=400000;
/** @param {any} terrain @param {string} id @param {any[]} entities */
export function exportBiome(terrain,id,entities){
 const biome=biomeOf(terrain,id);if(!biome)throw Error('Biome absent');
 const spawners=entities.filter(o=>o?.gaiaSpawner3d?.biome===id).slice(0,SPAWNERS).map(o=>{const {biome:_,...spawner}=gaiaSpawnerSettings(o.gaiaSpawner3d)||{};return {name:String(o.name||'Semeur').slice(0,80),spawner}}).filter(s=>s.spawner.schema);
 return {schema:BIOME_FILE_SCHEMA,name:biome.name,preset:biome.preset,color:biome.color,ground:{...biome.ground},spawners};
}
/** A document read from anywhere, within bounds. Throws a sentence for the author. @param {any} raw */
export function readBiome(raw){
 if(typeof raw==='string'){if(raw.length>MAX_TEXT)throw Error('Fichier de biome trop grand');try{raw=JSON.parse(raw)}catch{throw Error('Ce fichier n’est pas un biome Gaia')}}
 if(!raw||typeof raw!=='object'||typeof raw.schema!=='string'||!raw.schema.startsWith('warlike.gaia.biome.'))throw Error('Ce fichier n’est pas un biome Gaia');
 if(raw.schema!==BIOME_FILE_SCHEMA)throw Error('Biome créé avec une version plus récente de WarLike');
 const spawners=(Array.isArray(raw.spawners)?raw.spawners:[]).slice(0,SPAWNERS).map((/** @type {any} */s)=>{const spawner=gaiaSpawnerSettings(s?.spawner);if(spawner)delete spawner.biome;return spawner?{name:String(s.name||'Semeur').slice(0,80),spawner}:null}).filter(Boolean);
 return {schema:BIOME_FILE_SCHEMA,name:String(raw.name||'Biome').slice(0,60),preset:/^[a-z]{0,20}$/.test(raw.preset)?raw.preset:'',color:/^#[0-9a-f]{6}$/i.test(raw.color)?raw.color:'#8bb8e8',ground:raw.ground&&typeof raw.ground==='object'?{...raw.ground}:null,spawners};
}
/**
 * Adds a biome document to a terrain: its entry on the map and its spawners, under one group. Returns the new objects
 * (the caller puts them in the scene) and the models this project does not have — kept, so they come back with the asset.
 * @param {any} terrain @param {any} raw @param {{nextId:number,assetFor:(id:string)=>any}} options
 */
export function importBiome(terrain,raw,{nextId,assetFor}){
 const doc=readBiome(raw);if(validBiomeMap(terrain?.gaiaBiomes3d)&&terrain.gaiaBiomes3d.biomes.length>=BIOME_LIMIT)throw Error(BIOME_LIMIT+' biomes au plus par terrain');
 const biome=addBiome(terrain,{name:doc.name,preset:doc.preset,color:doc.color,ground:doc.ground||undefined}),group=spawnerEntity(nextId++,'Biome · '+biome.name,null);delete group.gaiaSpawner3d;
 const entities=[group,...doc.spawners.map((/** @type {any} */s)=>spawnerEntity(nextId++,s.name,{...s.spawner,biome:biome.id},[0,0],group.id))];
 return {biome,entities,nextId,missing:[...new Set(doc.spawners.flatMap((/** @type {any} */s)=>s.spawner.items.map((/** @type {any} */i)=>i.assetId)).filter((/** @type {string} */id)=>!assetFor(id)))]};
}
const store=()=>{try{return globalThis.localStorage||null}catch{return null}};
/** What is kept in this browser. Entries of a later version stay in the storage and are not listed. @returns {{key:string,doc:any}[]} */
export function biomeLibrary(storage=store()){return entries(storage).map((/** @type {any} */e)=>{try{return {key:String(e.key),doc:readBiome(e.doc)}}catch{return null}}).filter(Boolean)}
const entries=(/** @type {any} */storage)=>{let text=null;try{text=storage?.getItem(BIOME_LIBRARY_KEY)}catch{}if(!text)return [];let data;try{data=JSON.parse(text)}catch{throw Error('Bibliothèque de biomes illisible : conservée sans modification')}if(!Array.isArray(data))throw Error('Bibliothèque de biomes illisible : conservée sans modification');return data};
/** Keeps a biome under its name: the same name is replaced. @param {any} raw */
export function keepBiome(raw,storage=store()){
 const doc=readBiome(raw),list=entries(storage),key=doc.name.trim().toLowerCase(),at=list.findIndex((/** @type {any} */e)=>e?.key===key);if(at<0&&list.length>=LIBRARY_LIMIT)throw Error(LIBRARY_LIMIT+' biomes au plus dans la bibliothèque');
 if(at<0)list.push({key,doc});else list[at]={key,doc};try{if(!storage)throw 0;storage.setItem(BIOME_LIBRARY_KEY,JSON.stringify(list))}catch{throw Error('Le navigateur n’a plus de place : exporte ce biome dans un fichier')}return at<0?'added':'replaced';
}
export function forgetBiome(/** @type {string} */key,storage=store()){const list=entries(storage),rest=list.filter((/** @type {any} */e)=>e?.key!==key);if(rest.length===list.length)return false;storage.setItem(BIOME_LIBRARY_KEY,JSON.stringify(rest));return true}

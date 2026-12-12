// @ts-check
// PLUG.01 — Components declared by community packs (API 1.1) are registered while their pack is installed:
// they appear in Add Component, their data is saved on the objects, an object keeps the pack it came from
// (`pluginComponents`). Uninstalled, the components leave Add Component; the objects keep their data and the
// Inspector names the missing pack (WL-COMPAT-001). Data only: no code runs (runtime « unverified »).
import {onCommunityPacksChanged,installedCommunityPacks} from './community-plugins.js';
import {registerWarLikeComponent} from './component-definitions.js';
import {unregisterComponentManifest,componentSource} from './component-registry.js';

/** component id → pack id, for the components this module registered. */
const owned=new Map();
let started=false;
/** @param {any[]} packs */
export function syncPluginComponents(packs=installedCommunityPacks()){
 const wanted=new Map();
 for(const pack of packs)for(const component of pack.components||[])wanted.set(component.id,{pack,component});
 for(const [id,packId] of [...owned]){
  const next=wanted.get(id);
  const source=componentSource(id);
  if(!next||next.pack.id!==packId||source?.version!==next.pack.version){unregisterComponentManifest(id);owned.delete(id)}
 }
 const errors=[];
 for(const [id,{pack,component}] of wanted){
  if(owned.has(id))continue;
  try{registerWarLikeComponent({...component,source:undefined},{pack:pack.id,version:pack.version,name:pack.name});owned.set(id,pack.id)}
  catch(error){errors.push(id+' : '+(error?.message||error))}
 }
 return {registered:[...owned.keys()],errors};
}
/** Follows the installed packs from now on (editor start-up). */
export function initPluginComponents(){
 if(started)return;started=true;
 onCommunityPacksChanged(packs=>syncPluginComponents(packs));
 syncPluginComponents();
}

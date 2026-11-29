// Storage that never crashes the game.
// A browser can refuse site data to a page — typically a game embedded in an
// iframe of another site when third-party cookies / site data are blocked
// (Edge, Chrome, Firefox, Safari settings). Reading `window.localStorage` then
// throws a SecurityError, and one unguarded read used to stop the whole game.
// This module must be the FIRST import of every entry point: when storage is
// refused, it installs an in-memory replacement with the same interface.
// Real storage is never replaced when it works, even when it is full.
export function createMemoryStorage(initial=[]){
 const data=new Map(initial);
 return {
  get length(){return data.size},
  key:index=>[...data.keys()][index]??null,
  getItem:key=>data.has(String(key))?data.get(String(key)):null,
  setItem(key,value){data.set(String(key),String(value))},
  removeItem(key){data.delete(String(key))},
  clear(){data.clear()},
  __warlikeMemory:true
 };
}
// Usable = the browser hands the object over and lets us read. Writing is not
// probed: a full storage throws on write and must stay the real storage.
export function storageAccessible(read){
 try{const storage=read();if(!storage||typeof storage.getItem!=='function')return false;storage.getItem('__warlike_probe__');return true}catch{return false}
}
export function installSafeStorage(target=globalThis){
 const report={localStorage:'native',sessionStorage:'native'};
 for(const name of ['localStorage','sessionStorage']){
  if(storageAccessible(()=>target[name]))continue;
  try{Object.defineProperty(target,name,{configurable:true,enumerable:true,writable:true,value:createMemoryStorage()});report[name]='memory'}
  catch{report[name]='blocked'}
 }
 try{target.__WARLIKE_STORAGE__=report}catch{}
 if(report.localStorage!=='native')console.warn('[WarLike stockage] Le navigateur refuse le stockage à cette page (jeu intégré, données de sites tiers bloquées). Le jeu continue ; les sauvegardes ne durent que si la page hôte les conserve.');
 return report;
}
if(typeof window!=='undefined')installSafeStorage(window);

// Saves kept by the page that embeds the game.
// When the browser refuses storage to the embedded game (see safe-storage.js),
// the game runs on in-memory storage. The embedding page is first-party and
// still has storage: the game asks it to keep the `warlike…` keys.
//   game → host   {type:'warlike-player:storage-load'}
//   host → game   {type:'warlike-player:storage-data', entries:{key:value}}
//   game → host   {type:'warlike-player:storage-set', key, value}
//   game → host   {type:'warlike-player:storage-remove', key}
// Nothing is sent when the game has real storage.
export const hostStorageKey=key=>typeof key==='string'&&/^warlike[\w.:-]{0,120}$/i.test(key);
export const HOST_STORAGE_MAX_VALUE=1_500_000,HOST_STORAGE_MAX_ENTRIES=200;
export function validHostEntries(entries){
 const out=[];if(!entries||typeof entries!=='object'||Array.isArray(entries))return out;
 for(const [key,value] of Object.entries(entries)){if(out.length>=HOST_STORAGE_MAX_ENTRIES)break;if(hostStorageKey(key)&&typeof value==='string'&&value.length<=HOST_STORAGE_MAX_VALUE)out.push([key,value])}
 return out;
}
// Resolves to 'native' (nothing to do), 'host' (saves kept by the host page) or
// 'memory' (no host answered: saves last until the page is closed).
export function connectHostStorage({win=globalThis.window,storage=win?.localStorage,trusted=()=>false,timeout=1500}={}){
 if(!storage?.__warlikeMemory)return Promise.resolve('native');
 const host=win?.parent&&win.parent!==win?win.parent:null;
 if(!host)return Promise.resolve('memory');
 return new Promise(done=>{
  let origin=null;
  const finish=mode=>{clearTimeout(timer);win.removeEventListener('message',onMessage);done(mode)};
  const timer=setTimeout(()=>finish('memory'),timeout);
  function onMessage(event){
   if(event.source!==host||!trusted(event.origin)||event.data?.type!=='warlike-player:storage-data')return;
   origin=event.origin;
   for(const [key,value] of validHostEntries(event.data.entries))storage.setItem(key,value);
   // From now on every write of a game key is mirrored to the host.
   const set=storage.setItem.bind(storage),remove=storage.removeItem.bind(storage);
   const send=message=>{try{host.postMessage(message,origin)}catch{}};
   storage.setItem=(key,value)=>{set(key,value);key=String(key);value=String(value);if(hostStorageKey(key)&&value.length<=HOST_STORAGE_MAX_VALUE)send({type:'warlike-player:storage-set',key,value})};
   storage.removeItem=key=>{remove(key);key=String(key);if(hostStorageKey(key))send({type:'warlike-player:storage-remove',key})};
   finish('host');
  }
  win.addEventListener('message',onMessage);
  try{host.postMessage({type:'warlike-player:storage-load'},'*')}catch{finish('memory')}
 });
}

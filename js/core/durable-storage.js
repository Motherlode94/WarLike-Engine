// Durable storage for projects and prefabs: IndexedDB behind the synchronous
// getItem / setItem / removeItem interface the engine already uses.
//
// Why: localStorage is capped at about 5 MB per site; a project and its backup
// copy can exceed it. IndexedDB has no such small cap.
//
// Compatibility rules (WL-COMPAT-001):
//   · localStorage keys are never deleted nor rewritten by the migration; they
//     stay the readable copy for older versions of the editor,
//   · every write still goes to localStorage first when it fits (mirror),
//   · when localStorage is full, the value lives in IndexedDB only and the key
//     is remembered as such, so the stale localStorage copy is not read back,
//   · without IndexedDB (private mode, Node tests) this is plain localStorage.
export const DURABLE_SCHEMA=1;
const DB='warlike-engine-storage',STORE='kv',BACKUP='backup-v1',META='__warlike_durable_meta__';
export const durableManagedKey=key=>typeof key==='string'&&(key==='warlike.hub.projects.v1'||key.startsWith('warlike.hub.project.')||key==='warlike.prefabs.library.v1'||key.startsWith('warlike.prefabs.library.v1.'));

// `backend` is asynchronous: loadAll() → [{key,value,mirrored,updated}],
// put(record), remove(key), backup([{key,value}]) (written once, never replaced).
export function createDurableStorage({local,backend=null,managed=durableManagedKey,channel=null,now=()=>Date.now(),onError=error=>console.error('[WarLike stockage]',error)}={}){
 const memory=new Map(),idbOnly=new Set(),pending=new Set();
 let mode='local',migration=null,lastError=null;
 const track=promise=>{const p=Promise.resolve(promise).catch(error=>{lastError=error;onError(error)}).finally(()=>pending.delete(p));pending.add(p);return p};
 const readLocal=key=>{try{return local?.getItem(key)??null}catch{return null}};
 const put=(key,value,mirrored)=>track(backend.put({key,value,mirrored,updated:now()}));
 const localKeys=()=>{const keys=[];try{for(let i=0;i<(local?.length??0);i++){const key=local.key(i);if(managed(key))keys.push(key)}}catch{}return keys};

 const ready=(async()=>{
  if(!backend||!local)return;
  let records;
  try{records=await backend.loadAll()}catch(error){lastError=error;onError(error);return}
  const meta=records.find(r=>r.key===META);
  // First run: keep a one-time copy of every managed localStorage key as it was.
  const keys=localKeys();
  if(!meta){
   const snapshot=keys.map(key=>({key,value:readLocal(key)})).filter(entry=>entry.value!==null);
   try{await backend.backup(snapshot);await backend.put({key:META,value:JSON.stringify({schema:DURABLE_SCHEMA,migratedAt:now(),keys:snapshot.length}),mirrored:false,updated:now()})}
   catch(error){lastError=error;onError(error);return}
   migration={schema:DURABLE_SCHEMA,keys:snapshot.length,first:true};
  }else{try{migration={...JSON.parse(meta.value),first:false}}catch{migration={schema:DURABLE_SCHEMA,first:false}}}
  for(const record of records){
   if(record.key===META||!managed(record.key)||typeof record.value!=='string')continue;
   const current=readLocal(record.key);
   // Not mirrored at the last write: localStorage was full, IndexedDB is newer.
   if(record.mirrored===false){memory.set(record.key,record.value);idbOnly.add(record.key);continue}
   // Mirrored but different now: something else (an older editor) wrote localStorage since.
   if(current!==null&&current!==record.value){memory.set(record.key,current);put(record.key,current,true);continue}
   memory.set(record.key,record.value);
  }
  // Keys known to localStorage only (first run, or written by an older editor).
  for(const key of keys)if(!memory.has(key)){const value=readLocal(key);if(value!==null){memory.set(key,value);put(key,value,true)}}
  mode='indexeddb';
  if(channel)channel.onmessage=event=>{
   const message=event?.data;if(!message||!managed(message.key))return;
   if(message.value===null){memory.delete(message.key);idbOnly.delete(message.key)}
   else{memory.set(message.key,message.value);if(message.idbOnly)idbOnly.add(message.key);else idbOnly.delete(message.key)}
  };
 })();

 const storage={
  getItem(key){
   key=String(key);
   if(mode!=='indexeddb'||!managed(key))return readLocalStrict(key);
   if(!idbOnly.has(key)){
    // localStorage stays authoritative while it holds the mirror: a write made
    // by other code or another tab is adopted, never overwritten.
    const current=readLocal(key),known=memory.get(key)??null;
    if(current!==null&&current!==known){memory.set(key,current);put(key,current,true);return current}
   }
   return memory.get(key)??null;
  },
  setItem(key,value){
   key=String(key);value=String(value);
   if(mode!=='indexeddb'||!managed(key)){local.setItem(key,value);return}
   let mirrored=true;
   try{local.setItem(key,value)}catch{mirrored=false}
   memory.set(key,value);if(mirrored)idbOnly.delete(key);else idbOnly.add(key);
   put(key,value,mirrored);
   try{channel?.postMessage({key,value,idbOnly:!mirrored})}catch{}
  },
  removeItem(key){
   key=String(key);
   if(mode!=='indexeddb'||!managed(key)){local.removeItem(key);return}
   try{local.removeItem(key)}catch{}
   memory.delete(key);idbOnly.delete(key);track(backend.remove(key));
   try{channel?.postMessage({key,value:null})}catch{}
  }
 };
 function readLocalStrict(key){return local?local.getItem(key):null}
 return {storage,ready,
  // Resolves once every write issued so far has reached IndexedDB.
  async flush(){while(pending.size)await Promise.all([...pending])},
  status:()=>({mode,schema:DURABLE_SCHEMA,keys:memory.size,indexedDbOnly:[...idbOnly],pendingWrites:pending.size,migration,error:lastError?String(lastError.message||lastError):null})
 };
}

// IndexedDB backend. Every operation is its own transaction: a write is durable
// as soon as its transaction completes.
export function indexedDbBackend(factory=globalThis.indexedDB){
 if(!factory)return null;
 let opening=null;
 const open=()=>opening??=new Promise((resolve,reject)=>{
  const request=factory.open(DB,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'key'});if(!db.objectStoreNames.contains(BACKUP))db.createObjectStore(BACKUP,{keyPath:'key'})};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||Error('IndexedDB indisponible'));request.onblocked=()=>reject(Error('IndexedDB bloqué par un autre onglet'));
 });
 const run=async(store,type,work)=>{const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(store,type);let result;tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('Écriture IndexedDB refusée'));result=work(tx.objectStore(store))})};
 return {
  loadAll:async()=>{const db=await open();return new Promise((resolve,reject)=>{const request=db.transaction(STORE,'readonly').objectStore(STORE).getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error)})},
  put:record=>run(STORE,'readwrite',store=>{store.put(record)}),
  remove:key=>run(STORE,'readwrite',store=>{store.delete(key)}),
  // add(), not put(): an existing backup entry is never replaced.
  backup:entries=>run(BACKUP,'readwrite',store=>{for(const entry of entries){const request=store.add({...entry,savedAt:Date.now()});request.onerror=event=>{event.preventDefault();event.stopPropagation()}}})
 };
}

const withTimeout=(promise,ms)=>new Promise(resolve=>{const timer=setTimeout(resolve,ms);promise.then(()=>{clearTimeout(timer);resolve()},()=>{clearTimeout(timer);resolve()})});
const browserLocal=(()=>{try{return globalThis.localStorage||null}catch{return null}})();
const browserBackend=browserLocal&&typeof document!=='undefined'?indexedDbBackend():null;
// The channel only exists next to a real IndexedDB: an open BroadcastChannel would keep a Node process alive.
const durable=createDurableStorage({local:browserLocal,backend:browserBackend,channel:browserBackend&&typeof BroadcastChannel!=='undefined'?new BroadcastChannel('warlike-durable-storage'):null});
// Modules that read projects or prefabs at start-up import this module, so the
// IndexedDB copy is loaded before their first read. A blocked database must not
// freeze the editor: after 4 s it starts on localStorage alone.
await withTimeout(durable.ready,4000);
// Use this instead of localStorage for project and prefab keys. Outside a
// browser it is whatever globalThis.localStorage is at call time (tests).
export const durableStorage={
 getItem:key=>browserLocal?durable.storage.getItem(key):globalThis.localStorage.getItem(key),
 setItem:(key,value)=>browserLocal?durable.storage.setItem(key,value):globalThis.localStorage.setItem(key,value),
 removeItem:key=>browserLocal?durable.storage.removeItem(key):globalThis.localStorage.removeItem(key)
};
export const durableStorageStatus=()=>durable.status();
export const flushDurableStorage=()=>durable.flush();

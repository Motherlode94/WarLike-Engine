// ED.UI.05 — asset thumbnail cache: bounded memory (LRU by size) in front of an optional persistent store.
// Keys carry the resource version (`id|url|size|version`), so a changed resource never serves a stale picture;
// `invalidate(id)` also drops every version of one asset. The persistent store is IndexedDB in the browser
// (its own database, never touching the project / save / pref keys, WL-COMPAT-001) and any {get,put,delete,keys}
// object in tests. A failing store only costs the persistence, never the thumbnail.
const DB='warlike-thumbnails-v1',TABLE='thumbs',DEFAULT_MEMORY=24*1024*1024,DEFAULT_ENTRIES=600;

export function createThumbnailCache({maxBytes=DEFAULT_MEMORY,store=null}={}){
 const memory=new Map(),inflight=new Map();// Map keeps insertion order: first key = least recently used
 let bytes=0,hits=0,storeHits=0,misses=0,evictions=0;
 const size=value=>value.length*2;
 const remember=(key,value)=>{
  if(memory.has(key)){bytes-=size(memory.get(key));memory.delete(key)}
  if(size(value)>maxBytes)return;
  memory.set(key,value);bytes+=size(value);
  while(bytes>maxBytes&&memory.size>1){const oldest=memory.keys().next().value;bytes-=size(memory.get(oldest));memory.delete(oldest);evictions++}
 };
 const safe=async(fn,fallback)=>{try{return await fn()}catch{return fallback}};
 return {
  /** Cached picture (memory, then store), else renders it once even for concurrent callers. */
  async getOrCreate(key,render){
   if(memory.has(key)){const value=memory.get(key);memory.delete(key);memory.set(key,value);hits++;return value}
   if(inflight.has(key))return inflight.get(key);
   const task=(async()=>{
    const stored=store?await safe(()=>store.get(key),null):null;
    if(typeof stored==='string'&&stored){storeHits++;remember(key,stored);return stored}
    misses++;
    const value=await render();
    remember(key,value);
    if(store)safe(()=>store.put(key,value),null);
    return value;
   })();
   inflight.set(key,task);
   try{return await task}finally{inflight.delete(key)}
  },
  /** Drops every version of an asset from memory and from the store. */
  async invalidate(id){
   const prefix=String(id)+'|';
   for(const key of [...memory.keys()])if(key.startsWith(prefix)){bytes-=size(memory.get(key));memory.delete(key)}
   if(store)for(const key of await safe(()=>store.keys(),[]))if(String(key).startsWith(prefix))await safe(()=>store.delete(key),null);
  },
  clearMemory(){memory.clear();bytes=0},
  get stats(){return {entries:memory.size,bytes,hits,storeHits,misses,evictions,pending:inflight.size}}
 };
}

/** IndexedDB store with a bounded number of entries (oldest dropped first). Returns null when unavailable. */
export function openIndexedDbThumbnailStore(maxEntries=DEFAULT_ENTRIES,idb=globalThis.indexedDB){
 if(!idb)return null;
 let opening=null;
 const open=()=>opening??=new Promise((resolve,reject)=>{
  const request=idb.open(DB,1);
  request.onupgradeneeded=()=>{const table=request.result.createObjectStore(TABLE);table.createIndex('time','time')};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 const run=async(mode,work)=>{const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(TABLE,mode),table=tx.objectStore(TABLE);let result;const request=work(table);if(request)request.onsuccess=()=>{result=request.result};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})};
 return {
  async get(key){const row=await run('readonly',table=>table.get(key));return row?.data??null},
  async put(key,data){
   await run('readwrite',table=>table.put({data,time:Date.now()},key));
   const count=await run('readonly',table=>table.count());
   if(count>maxEntries){const drop=count-maxEntries;await run('readwrite',table=>{let left=drop;const cursor=table.index('time').openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c&&left-->0){c.delete();c.continue()}};return null})}
  },
  async delete(key){await run('readwrite',table=>table.delete(key))},
  async keys(){return (await run('readonly',table=>table.getAllKeys()))||[]}
 };
}

/** Next job to run: the first one whose card is on screen (scanning at most `limit`), else the oldest. */
export function pickNextJob(queue,limit=64){
 const end=Math.min(queue.length,limit);
 for(let i=0;i<end;i++)if(queue[i].visible?.())return i;
 return queue.length?0:-1;
}

// Disposable HTTP asset cache. Never opens project or imported-model databases.
export const ASSET_CACHE_DB='warlike-remote-asset-cache-v1';
export const ASSET_CACHE_BYTES=128*1024*1024;
export const ASSET_CACHE_ENTRIES=128;
const MAX_TTL=24*60*60*1000,DEFAULT_TTL=5*60*1000,STORE='responses';
const openCache=()=>new Promise((resolve,reject)=>{
 if(typeof indexedDB==='undefined'){reject(Error('IndexedDB unavailable'));return}
 const request=indexedDB.open(ASSET_CACHE_DB,1);let blocked=false;
 request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'key'});
 request.onblocked=()=>{blocked=true;reject(Error('Asset cache blocked'))};
 request.onerror=()=>reject(request.error);
 request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result)};
});
async function withStore(mode,action){
 const db=await openCache();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let result;
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Asset cache transaction aborted'));
  try{action(store,value=>{result=value})}catch(error){tx.abort();reject(error)}
 })}finally{db.close()}
}
export const indexedAssetCache={
 get:key=>withStore('readwrite',(store,done)=>{const req=store.get(key);req.onsuccess=()=>{const record=req.result;if(record){record.lastUsed=Date.now();store.put(record)}done(record)}}),
 delete:key=>withStore('readwrite',store=>store.delete(key)),
 clear:()=>withStore('readwrite',store=>store.clear()),
 put:record=>withStore('readwrite',store=>{
  const req=store.getAll();req.onsuccess=()=>{
   const entries=req.result.filter(item=>item.key!==record.key).sort((a,b)=>a.lastUsed-b.lastUsed||a.key.localeCompare(b.key));
   let size=record.blob.size+entries.reduce((n,item)=>n+item.blob.size,0);
   while(entries.length&&(size>ASSET_CACHE_BYTES||entries.length+1>ASSET_CACHE_ENTRIES)){
    const old=entries.shift();size-=old.blob.size;store.delete(old.key);
   }
   if(record.blob.size<=ASSET_CACHE_BYTES)store.put(record);
  };
 })
};
export function remoteCacheKey(address,kind,base=globalThis.location?.href){
 let url;try{url=new URL(address,base)}catch{return null}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
 if(url.protocol==='http:'&&url.origin!==globalThis.location?.origin)return null;
 // Unknown query parameters could be credentials or signed download URLs.
 if([...url.searchParams.keys()].some(key=>!['v','version','hash'].includes(key)))return null;
 url.hash='';return kind+':'+url.href;
}
export function cacheLifetime(headers){
 const control=(headers.get('cache-control')||'').toLowerCase();
 if(/(?:^|,)\s*(?:no-store|private|no-cache)(?:\s*[,=]|\s*$)/.test(control))return 0;
 const vary=(headers.get('vary')||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
 if(vary.some(name=>!['accept-encoding','origin'].includes(name)))return 0;
 const age=Math.max(0,Number(headers.get('age'))||0)*1000;
 const match=control.match(/(?:^|,)\s*max-age\s*=\s*"?(\d+)/);
 const expires=headers.get('expires');
 const lifetime=match?Number(match[1])*1000:expires?Math.max(0,Date.parse(expires)-Date.now()):DEFAULT_TTL;
 return Math.max(0,Math.min(MAX_TTL,lifetime-age)||0);
}
export async function boundedAssetBlob(response,maxBytes){
 const length=Number(response.headers.get('content-length')||0);
 if(length>maxBytes)throw Error('Asset supérieur à '+Math.floor(maxBytes/1048576)+' Mo');
 const type=response.headers.get('content-type')||'application/octet-stream';
 if(!response.body){const blob=await response.blob();if(blob.size>maxBytes)throw Error('Asset supérieur à '+Math.floor(maxBytes/1048576)+' Mo');return blob}
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw Error('Asset supérieur à '+Math.floor(maxBytes/1048576)+' Mo')}chunks.push(value)}}
 finally{reader.releaseLock()}
 return new Blob(chunks,{type});
}
// Caching is optional: storage failures never turn a valid download into an import failure.
const optional=async task=>{try{return await task()}catch{return undefined}};
export async function loadRemoteAsset(address,{kind,maxBytes,decode,storage=indexedAssetCache,fetcher=globalThis.fetch,now=Date.now}){
 const key=remoteCacheKey(address,kind);
 const record=key?await optional(()=>storage.get(key)):null;
 if(record&&record.expiresAt>now()&&record.blob instanceof Blob&&record.blob.size<=maxBytes){
  try{return await decode(record.blob)}catch{await optional(()=>storage.delete(key))}
 }
 if(record&&key)await optional(()=>storage.delete(key));
 // The browser handles HTTP revalidation (ETag/Last-Modified) without a
 // custom cross-origin request header or additional CORS preflight.
 const response=await fetcher(address,{mode:'cors',credentials:'omit',...(record?{cache:'no-cache'}:{})});
 if(!response.ok)throw Error('Téléchargement '+kind+' : HTTP '+response.status);
 const blob=await boundedAssetBlob(response,maxBytes);
 const result=await decode(blob); // invalid content is never persisted
 const ttl=cacheLifetime(response.headers);
 // A redirect to a signed URL is not persisted either.
 if(key&&ttl>0&&(!response.url||remoteCacheKey(response.url,kind))){
  const time=now();await optional(()=>storage.put({key,blob,expiresAt:time+ttl,lastUsed:time,etag:response.headers.get('etag')||null}));
 }
 return result;
}

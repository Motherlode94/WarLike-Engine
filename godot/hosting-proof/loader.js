// GODOT.02 — WarLike loader for the embedded Godot runtime.
// Downloads the runtime described by runtime.json, checks the size and the SHA-256 of the compressed WebAssembly
// binary BEFORE anything is executed, decompresses it in the browser and hands it to the Godot engine script.
// A binary that fails a check is never instantiated. Every failure carries a code and a message for the user.
export class GodotLoadError extends Error{constructor(code,message,cause){super(message);this.name='GodotLoadError';this.code=code;if(cause)this.cause=cause}}
const hex=buffer=>[...new Uint8Array(buffer)].map(b=>b.toString(16).padStart(2,'0')).join('');
const now=()=>performance.now();

/**
 * Fetches and reads a whole response, with one retry when the connection fails or is cut while the body arrives.
 * An HTTP error is not retried: the server answered.
 */
async function download(url,init,what,read){
 let last;
 for(let attempt=1;attempt<=2;attempt++){
  let response;
  try{response=await fetch(url,init)}catch(error){last=error;continue}
  if(!response.ok)throw new GodotLoadError('DOWNLOAD',what+' : le serveur a répondu '+response.status+'.');
  try{return {data:await read(response),attempts:attempt}}catch(error){last=error}
 }
 throw new GodotLoadError('DOWNLOAD',what+' : téléchargement impossible ou interrompu. Vérifie la connexion puis réessaie.',last);
}
function loadScript(url,integrity){
 return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.integrity=integrity;s.crossOrigin='anonymous';
  s.onload=()=>resolve();s.onerror=()=>reject(new GodotLoadError('ENGINE','Le script du moteur Godot n’a pas pu être chargé ou ne correspond pas à son empreinte.'));document.head.append(s)});
}
/**
 * @param {{base:string,canvas:HTMLCanvasElement,args?:string[],onStatus?:(step:string,detail?:object)=>void}} options
 * @returns {Promise<{engine:any,manifest:any,metrics:Record<string,any>}>}
 */
export async function loadGodotRuntime({base,canvas,args=[],onStatus=()=>{}}){
 const started=now(),metrics={},root=new URL(base.endsWith('/')?base:base+'/',location.href);
 if(typeof DecompressionStream!=='function'||!globalThis.crypto?.subtle||typeof WebAssembly!=='object')
  throw new GodotLoadError('UNSUPPORTED','Ce navigateur ne sait pas décompresser ou vérifier le moteur (DecompressionStream, Web Crypto ou WebAssembly manquant).');
 // 1. Manifest: always revalidated, it names the content-hashed files of the current build.
 onStatus('manifest');let manifest;
 {const {data}=await download(new URL('runtime.json',root),{cache:'no-cache'},'Description du moteur',response=>response.text());
  try{manifest=JSON.parse(data)}catch(error){throw new GodotLoadError('MANIFEST','Description du moteur illisible.',error)}
  if(manifest?.schema!=='warlike.godot-runtime.v1'||!manifest.files?.wasm?.sha256||manifest.files.wasm.encoding!=='gzip')throw new GodotLoadError('MANIFEST','Description du moteur inconnue ou incomplète.')}
 metrics.manifestMs=Math.round(now()-started);
 // 2. Compressed binary: downloaded whole, then size and SHA-256 checked before any use.
 const wasm=manifest.files.wasm,wasmUrl=new URL(wasm.path,root);onStatus('download',{bytes:wasm.bytes});
 let t=now();let {data:compressed,attempts}=await download(wasmUrl,{},'Moteur Godot',response=>{metrics.served={cacheControl:response.headers.get('cache-control'),contentType:response.headers.get('content-type'),contentEncoding:response.headers.get('content-encoding'),cfCacheStatus:response.headers.get('cf-cache-status')};return response.arrayBuffer()});
 metrics.downloadMs=Math.round(now()-t);metrics.downloadAttempts=attempts;metrics.compressedBytes=compressed.byteLength;
 const timing=performance.getEntriesByName(wasmUrl.href).at(-1);metrics.transferBytes=timing?timing.transferSize:null;metrics.fromCache=timing?timing.transferSize===0&&timing.decodedBodySize>0:null;
 if(compressed.byteLength!==wasm.bytes)throw new GodotLoadError('SIZE','Moteur Godot incomplet : '+compressed.byteLength+' octets reçus, '+wasm.bytes+' attendus.');
 onStatus('verify');t=now();
 const digest=hex(await crypto.subtle.digest('SHA-256',compressed));metrics.verifyMs=Math.round(now()-t);
 if(digest!==wasm.sha256)throw new GodotLoadError('INTEGRITY','Moteur Godot refusé : son empreinte ne correspond pas à celle attendue. Il n’a pas été exécuté.');
 // 3. Engine script, protected by Subresource Integrity.
 onStatus('engine');await loadScript(new URL(manifest.files.engine.path,root).href,manifest.files.engine.integrity);
 if(typeof globalThis.Engine!=='function')throw new GodotLoadError('ENGINE','Le script du moteur Godot ne définit pas Engine.');
 // 4. Godot asks for « <executable>.wasm »: answer that single request with the verified binary, decompressed as a
 //    stream so the 39 MB are never held twice by this loader. The byte count is checked at the end of the stream.
 const executable=new URL(manifest.executable,root).href,virtual=executable+'.wasm',nativeFetch=globalThis.fetch;let streamed=0,streamError=null,served=false,failStream=()=>{};
 const streamFailed=new Promise((_,reject)=>{failStream=reject});streamFailed.catch(()=>{});
 globalThis.fetch=function(input,init){
  const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href).href;
  if(url!==virtual||served)return nativeFetch.call(this,input,init);
  served=true;
  // Read the decompressed stream by hand: Godot's own reader does not report a stream that fails half-way.
  const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const fail=(error,controller)=>{streamError=error instanceof GodotLoadError?error:new GodotLoadError('DECOMPRESS','Moteur Godot : archive illisible, décompression impossible.',error);controller.error(streamError);failStream(streamError)};
  const body=new ReadableStream({async pull(controller){
   try{const {done,value}=await reader.read();
    if(!done){streamed+=value.byteLength;controller.enqueue(value);return}
    if(streamed!==wasm.rawBytes)fail(new GodotLoadError('DECOMPRESS','Moteur Godot : décompression incomplète ('+streamed+' octets sur '+wasm.rawBytes+').'),controller);else controller.close();
   }catch(error){fail(error,controller)}
  },cancel(reason){return reader.cancel(reason)}});
  compressed=null;
  return Promise.resolve(new Response(body,{status:200,headers:{'Content-Type':'application/wasm','Content-Length':String(wasm.rawBytes)}}));
 };
 onStatus('start');t=now();
 const engine=new globalThis.Engine({...manifest.config,args:[...(manifest.config.args||[]),...args],canvas,executable,mainPack:new URL(manifest.files.pack.path,root).href,
  fileSizes:{[new URL(manifest.files.pack.path,root).href]:manifest.files.pack.bytes,[virtual]:wasm.rawBytes},ensureCrossOriginIsolationHeaders:false});
 try{await Promise.race([engine.startGame(),streamFailed])}
 catch(error){
  if(streamError)throw streamError;
  if(!streamed||streamed!==wasm.rawBytes)throw new GodotLoadError('DECOMPRESS','Moteur Godot : décompression impossible.',error);
  throw new GodotLoadError('START','Godot n’a pas démarré : '+(error?.message||error),error);
 }finally{globalThis.fetch=nativeFetch}
 metrics.startMs=Math.round(now()-t);metrics.rawBytes=streamed;metrics.totalMs=Math.round(now()-started);
 onStatus('ready',metrics);
 return {engine,manifest,metrics};
}

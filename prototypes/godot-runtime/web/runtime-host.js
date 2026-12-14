// WarLike GODOT.01 — isolated host for the Godot Web runtime (no-threads build).
// Not imported by the editor or the player. Backend historique inchangé.
// Messages: JS -> Godot through window.WarlikeGodotBridge.command(json); Godot -> JS through
// window.warlikeGodotMessage(json). Transform reads are asynchronous (request id).
export function createGodotRuntimeHost({baseUrl,pack='warlike.pck',executable='godot',canvas,onMessage=()=>{},onLog=()=>{}}){
 let engine=null,state='idle',pending=new Map(),nextReq=1,script=null;
 const marks={};
 const mark=name=>{marks[name]=performance.now()};
 const dispatch=raw=>{
  let m;try{m=JSON.parse(raw)}catch{return}
  if(m.type==='transform'&&pending.has(m.reqId)){pending.get(m.reqId)(m);pending.delete(m.reqId)}
  onMessage(m);
 };
 const send=obj=>{
  const bridge=globalThis.WarlikeGodotBridge;
  if(!bridge)throw new Error('Godot bridge not ready (start() not finished)');
  bridge.command(JSON.stringify(obj));
 };
 const loadScript=url=>new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=url;s.onload=()=>resolve(s);s.onerror=()=>reject(new Error('cannot load '+url));document.head.appendChild(s);
 });
 return {
  get state(){return state},get marks(){return {...marks}},
  /** Loads godot.js + godot.wasm + the pack, then resolves when the GDScript bridge says "ready". */
  async start(){
   if(state!=='idle'&&state!=='stopped')throw new Error('already '+state);
   mark('start');
   const ready=new Promise(resolve=>{globalThis.warlikeGodotMessage=raw=>{dispatch(raw);try{if(JSON.parse(raw).type==='ready')resolve()}catch{}}});
   script=await loadScript(baseUrl+'/'+executable+'.js');mark('engineScript');
   if(typeof Engine==='undefined')throw new Error('Godot Engine global missing');
   engine=new Engine({executable:baseUrl+'/'+executable,canvas,args:[],onPrintError:(...a)=>onLog('err',a.join(' ')),onPrint:(...a)=>onLog('log',a.join(' ')),onExit:code=>{state='stopped';onLog('exit',String(code))}});
   await engine.init(baseUrl+'/'+executable);mark('wasmCompiled');
   await engine.preloadFile(baseUrl+'/'+pack,pack);mark('packLoaded');
   const done=engine.start({args:['--main-pack',pack]});
   await ready;mark('ready');state='running';
   done.catch(e=>onLog('err',String(e)));
   return {...marks};
  },
  spawn(id,kind,transform={}){send({cmd:'spawn',id,kind,...transform})},
  remove(id){send({cmd:'remove',id})},
  setTransform(id,transform){send({cmd:'set_transform',id,...transform})},
  getTransform(id){return new Promise(resolve=>{const reqId=nextReq++;pending.set(reqId,resolve);send({cmd:'get_transform',id,reqId})})},
  async loadGlb(id,arrayBuffer,transform={}){
   let binary='';const bytes=new Uint8Array(arrayBuffer);for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
   send({cmd:'load_glb',id,base64:btoa(binary),...transform});
  },
  memory(){send({cmd:'memory'})},
  pause(){send({cmd:'pause'});state='paused'},
  resume(){send({cmd:'resume'});state='running'},
  /** Asks Godot to quit; the wasm heap is only returned to the browser when the page/iframe is dropped. */
  stop(){if(!engine)return;send({cmd:'stop'});engine.requestQuit();engine=null;delete globalThis.WarlikeGodotBridge;state='stopped'}
 };
}

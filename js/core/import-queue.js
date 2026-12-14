// ED.UI.06 — import queue: bounded concurrency, progress, cancel / retry, duplicate protection, error isolation.
// Decoding itself already runs off the main thread (GLB: worker pool in real-models-3d.js, images: createImageBitmap);
// this queue keeps a batch of files from running all at once and gives the batch one status to show.
// Jobs receive {signal, progress(fraction)} and should check `signal.aborted` between their steps.
export function createImportQueue({concurrency=2,onChange=()=>{}}={}){
 const items=new Map();let sequence=0,running=0;
 const notify=()=>{try{onChange(snapshot())}catch{}};
 function snapshot(){
  const all=[...items.values()],count=state=>all.filter(item=>item.state===state).length;
  const finished=all.filter(item=>['done','failed','canceled','duplicate'].includes(item.state)).length;
  const partial=all.reduce((sum,item)=>sum+(item.state==='running'?item.progress:0),0);
  return {total:all.length,queued:count('queued'),running:count('running'),done:count('done'),failed:count('failed'),canceled:count('canceled'),duplicate:count('duplicate'),
   fraction:all.length?Math.min(1,(finished+partial)/all.length):1,items:all.map(({id,key,label,state,progress,error})=>({id,key,label,state,progress,error}))};
 }
 function pump(){
  while(running<concurrency){
   const next=[...items.values()].find(item=>item.state==='queued');if(!next)return;
   start(next);
  }
 }
 async function start(item){
  item.state='running';item.controller=new AbortController();running++;notify();
  try{
   const result=await item.run({signal:item.controller.signal,progress:fraction=>{item.progress=Math.max(0,Math.min(1,Number(fraction)||0));notify()}});
   if(item.controller.signal.aborted){item.state='canceled';item.settle({canceled:true})}
   else{item.state='done';item.progress=1;item.result=result;item.settle({value:result})}
  }catch(error){
   if(item.controller.signal.aborted){item.state='canceled';item.settle({canceled:true})}
   else{item.state='failed';item.error=String(error?.message||error);item.settle({error})}
  }finally{running--;notify();pump()}
 }
 return {
  /** Adds a job. A key already queued, running or done returns the existing entry (duplicate protection). */
  enqueue({key,label=key,run}){
   const existing=[...items.values()].find(item=>item.key===key&&['queued','running','done'].includes(item.state));
   if(existing){return {id:existing.id,duplicate:true,promise:existing.promise}}
   const id=++sequence;let settle;
   const item={id,key,label,run,state:'queued',progress:0,error:null,result:undefined,controller:null,promise:null,settle:null};
   item.promise=new Promise(resolve=>{settle=resolve});item.settle=settle;items.set(id,item);notify();pump();
   return {id,duplicate:false,promise:item.promise};
  },
  cancel(id){
   const item=items.get(id);if(!item)return false;
   if(item.state==='queued'){item.state='canceled';item.settle({canceled:true});notify();return true}
   if(item.state==='running'){item.controller.abort();return true}
   return false;
  },
  cancelAll(){let n=0;for(const id of items.keys())if(this.cancel(id))n++;return n},
  /** Re-queues a failed or canceled job (resume: only that file runs again, finished ones are untouched). */
  retry(id){
   const item=items.get(id);if(!item||!['failed','canceled'].includes(item.state))return false;
   item.state='queued';item.error=null;item.progress=0;item.promise=new Promise(resolve=>{item.settle=resolve});notify();pump();return true;
  },
  clearFinished(){for(const [id,item] of items)if(['done','failed','canceled','duplicate'].includes(item.state))items.delete(id);notify()},
  snapshot
 };
}
export const fileKey=file=>[file.webkitRelativePath||file.name,file.size,file.lastModified].join('|');

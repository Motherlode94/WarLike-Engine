// Projects and prefabs in IndexedDB behind the synchronous storage interface.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDurableStorage,durableManagedKey,durableStorage,durableStorageStatus,DURABLE_SCHEMA} from '../js/core/durable-storage.js';
import {saveProjectSafely,restoreProjectSafely} from '../js/core/project-storage-guard.js';
import {savePrefabHierarchy,readPrefabs} from '../js/core/prefab-library.js';

const INDEX='warlike.hub.projects.v1',P='warlike.hub.project.',PREFABS='warlike.prefabs.library.v1';
// localStorage with a size cap, like the browser quota.
function fakeLocal(initial={},quota=Infinity){
 const data=new Map(Object.entries(initial)),size=()=>[...data].reduce((n,[k,v])=>n+k.length+v.length,0);
 return {data,get length(){return data.size},key:i=>[...data.keys()][i]??null,getItem:k=>data.has(k)?data.get(k):null,
  setItem(k,v){v=String(v);const next=size()-(data.has(k)?k.length+data.get(k).length:0)+k.length+v.length;if(next>quota){const e=Error('QuotaExceededError');e.name='QuotaExceededError';throw e}data.set(k,v)},
  removeItem:k=>{data.delete(k)}};
}
// Asynchronous key-value backend, like IndexedDB.
function fakeBackend(records=[]){
 const kv=new Map(records.map(r=>[r.key,r])),backups=new Map();let fail=false;
 const later=fn=>new Promise((resolve,reject)=>setTimeout(()=>{if(fail)reject(Error('disk'));else resolve(fn())},0));
 return {kv,backups,set failing(v){fail=v},loadAll:()=>later(()=>[...kv.values()].map(r=>({...r}))),put:r=>later(()=>{kv.set(r.key,{...r})}),remove:k=>later(()=>{kv.delete(k)}),backup:list=>later(()=>{for(const e of list)if(!backups.has(e.key))backups.set(e.key,e.value)})};
}
const project=name=>JSON.stringify({name,workspaces:{'2d':{entities:[],selected:[]},'3d':{entities:[],selected:[]}}});
const quiet={onError(){}};

test('only project and prefab keys are managed; saves and UI keys are not',()=>{
 for(const key of [INDEX,P+'abc',P+'abc.backup.v1',PREFABS,PREFABS+'.before-v4'])assert.equal(durableManagedKey(key),true,key);
 for(const key of ['warlike.save.v1:slot','warlike.layout.v1','warlike.prefabs.library.v10',null])assert.equal(durableManagedKey(key),false,String(key));
});

test('first run: existing localStorage is copied and backed up, never deleted nor rewritten',async()=>{
 const legacy={[INDEX]:'[{"id":"a"}]',[P+'a']:project('Ancien'),[PREFABS]:'[]','warlike.save.v1:s':'{"hp":3}','other':'x'};
 const local=fakeLocal(legacy),backend=fakeBackend(),d=createDurableStorage({local,backend});
 await d.ready;await d.flush();
 assert.deepEqual(Object.fromEntries(local.data),legacy,'localStorage untouched');
 assert.equal(backend.kv.get(P+'a').value,legacy[P+'a']);assert.equal(backend.kv.get(INDEX).mirrored,true);
 assert.deepEqual([...backend.backups.keys()].sort(),[INDEX,P+'a',PREFABS].sort(),'one-time backup of the managed keys only');
 assert.ok(!backend.kv.has('warlike.save.v1:s')&&!backend.kv.has('other'));
 const s=d.status();assert.equal(s.mode,'indexeddb');assert.equal(s.migration.schema,DURABLE_SCHEMA);assert.equal(s.migration.keys,3);assert.equal(s.migration.first,true);
 assert.equal(d.storage.getItem(P+'a'),legacy[P+'a']);assert.equal(d.storage.getItem('other'),'x');
});

test('the migration runs once: a second start keeps the first backup',async()=>{
 const local=fakeLocal({[P+'a']:project('v1')}),backend=fakeBackend();
 let d=createDurableStorage({local,backend});await d.ready;d.storage.setItem(P+'a',project('v2'));await d.flush();
 d=createDurableStorage({local,backend});await d.ready;await d.flush();
 assert.equal(d.status().migration.first,false);assert.equal(backend.backups.get(P+'a'),project('v1'));assert.equal(d.storage.getItem(P+'a'),project('v2'));
});

test('writes go to both stores; a full localStorage no longer loses the save',async()=>{
 const local=fakeLocal({[P+'a']:project('small')},400),backend=fakeBackend(),d=createDurableStorage({local,backend});await d.ready;
 const big=project('big '+'x'.repeat(2000));
 assert.throws(()=>local.setItem(P+'a',big),/Quota/,'the cap is real');
 d.storage.setItem(P+'a',big);
 assert.equal(d.storage.getItem(P+'a'),big,'readable at once');assert.equal(local.getItem(P+'a'),project('small'),'the old localStorage copy is left as it was');
 await d.flush();assert.equal(backend.kv.get(P+'a').value,big);assert.equal(backend.kv.get(P+'a').mirrored,false);assert.deepEqual(d.status().indexedDbOnly,[P+'a']);
 // Next start: IndexedDB wins over the stale localStorage copy.
 const again=createDurableStorage({local,backend});await again.ready;assert.equal(again.storage.getItem(P+'a'),big);
 // When it fits again, the mirror is restored.
 again.storage.setItem(P+'a',project('tiny'));await again.flush();assert.equal(local.getItem(P+'a'),project('tiny'));assert.deepEqual(again.status().indexedDbOnly,[]);assert.equal(backend.kv.get(P+'a').mirrored,true);
});

test('saveProjectSafely succeeds past the localStorage quota, with its backup copy',async()=>{
 const local=fakeLocal({},700),backend=fakeBackend(),d=createDurableStorage({local,backend});await d.ready;
 const small=JSON.parse(project('small')),big=JSON.parse(project('P'+'y'.repeat(900)));let indexed=0;
 assert.equal(saveProjectSafely(local,P+'q',small,()=>indexed++),true);
 assert.equal(saveProjectSafely(local,P+'q',big,()=>indexed++),false,'plain localStorage: the project no longer fits');
 assert.equal(JSON.parse(local.getItem(P+'q')).name,'small','and the previous save is kept');
 assert.equal(saveProjectSafely(d.storage,P+'q',big,()=>indexed++),true);
 assert.equal(restoreProjectSafely(d.storage,P+'q',()=>true).data.name,big.name);
 assert.equal(JSON.parse(d.storage.getItem(P+'q.backup.v1')).name,'small','the backup copy holds the previous save');
 assert.equal(indexed,2);
});

test('a write made directly to localStorage (older editor, other code) is adopted, not overwritten',async()=>{
 const local=fakeLocal({[P+'a']:project('one')}),backend=fakeBackend(),d=createDurableStorage({local,backend});await d.ready;await d.flush();
 local.setItem(P+'a',project('external'));
 assert.equal(d.storage.getItem(P+'a'),project('external'));await d.flush();assert.equal(backend.kv.get(P+'a').value,project('external'));
 // Same at start-up.
 local.setItem(P+'a',project('external 2'));const again=createDurableStorage({local,backend});await again.ready;assert.equal(again.storage.getItem(P+'a'),project('external 2'));
});

test('localStorage wiped: projects come back from IndexedDB',async()=>{
 const local=fakeLocal({[INDEX]:'[{"id":"a"}]',[P+'a']:project('kept')}),backend=fakeBackend();
 let d=createDurableStorage({local,backend});await d.ready;await d.flush();
 const wiped=fakeLocal();d=createDurableStorage({local:wiped,backend});await d.ready;
 assert.equal(d.storage.getItem(P+'a'),project('kept'));assert.equal(d.storage.getItem(INDEX),'[{"id":"a"}]');
});

test('removeItem removes from both stores; other tabs are told',async()=>{
 const sent=[],channel={postMessage:m=>sent.push(m)},local=fakeLocal({[P+'a']:project('x')}),backend=fakeBackend(),d=createDurableStorage({local,backend,channel});await d.ready;
 d.storage.setItem(P+'b',project('b'));d.storage.removeItem(P+'a');await d.flush();
 assert.equal(local.getItem(P+'a'),null);assert.ok(!backend.kv.has(P+'a'));assert.equal(d.storage.getItem(P+'a'),null);
 assert.deepEqual(sent.map(m=>[m.key,m.value===null]),[[P+'b',false],[P+'a',true]]);
 // A message from another tab updates this one.
 channel.onmessage({data:{key:P+'c',value:project('c'),idbOnly:true}});assert.equal(d.storage.getItem(P+'c'),project('c'));
 channel.onmessage({data:{key:'warlike.save.v1:s',value:'hack'}});assert.equal(d.storage.getItem('warlike.save.v1:s'),null,'unmanaged keys are ignored');
});

test('without IndexedDB, or when it fails, behaviour is plain localStorage',async()=>{
 const local=fakeLocal({[P+'a']:project('x')},300),none=createDurableStorage({local});await none.ready;
 assert.equal(none.status().mode,'local');assert.equal(none.storage.getItem(P+'a'),project('x'));
 assert.throws(()=>none.storage.setItem(P+'a','z'.repeat(1000)),/Quota/,'quota errors still surface');
 const broken=fakeBackend();broken.failing=true;const d=createDurableStorage({local,backend:broken,...quiet});await d.ready;
 assert.equal(d.status().mode,'local');assert.match(d.status().error,/disk/);assert.equal(d.storage.getItem(P+'a'),project('x'));
 // A later IndexedDB write failure is reported and the mirrored value stays safe.
 const flaky=fakeBackend(),e=createDurableStorage({local:fakeLocal(),backend:flaky,...quiet});await e.ready;flaky.failing=true;e.storage.setItem(P+'z','{}');await e.flush();
 assert.match(e.status().error,/disk/);assert.equal(e.storage.getItem(P+'z'),'{}');
});

test('the prefab library works through the durable storage, including past the quota',async()=>{
 const local=fakeLocal({},500),backend=fakeBackend(),d=createDurableStorage({local,backend});await d.ready;
 const entities=[{id:1,name:'Root',type:'object',x:0,y:0,w:10,h:10,color:'#fff',note:'n'.repeat(600)},{id:2,name:'Child',type:'object',x:5,y:5,w:10,h:10,color:'#fff',parentId:1}];
 const prefab=savePrefabHierarchy(entities[0],entities,d.storage,{mode:'2d'});
 assert.equal(readPrefabs(d.storage)[0].id,prefab.id);await d.flush();assert.ok(backend.kv.get(PREFABS).value.includes(prefab.id));
 const again=createDurableStorage({local,backend});await again.ready;assert.equal(readPrefabs(again.storage)[0].nodes.length,2);
});

test('module default: in Node it is the current globalThis.localStorage',()=>{
 const previous=globalThis.localStorage,mine=fakeLocal();
 try{Object.defineProperty(globalThis,'localStorage',{value:mine,configurable:true,writable:true});durableStorage.setItem(P+'n','1');assert.equal(mine.getItem(P+'n'),'1');assert.equal(durableStorage.getItem(P+'n'),'1');durableStorage.removeItem(P+'n');assert.equal(mine.getItem(P+'n'),null)}
 finally{Object.defineProperty(globalThis,'localStorage',{value:previous,configurable:true,writable:true})}
 assert.equal(durableStorageStatus().mode,'local');
});

test('wiring: the hub and the prefab library no longer call localStorage directly, and no key is ever cleared',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 for(const file of ['js/core/project-hub.js','js/core/prefab-library.js'])assert.doesNotMatch(read(file),/(?<![.\w])localStorage\b/,file);
 assert.match(read('js/ui/private-workspace.js'),/durableStorage\.getItem\(PREFIX/);
 const source=read('js/core/durable-storage.js');assert.doesNotMatch(source,/\.clear\(\)/);assert.match(source,/store\.add\(/,'backups are added, never replaced');
});

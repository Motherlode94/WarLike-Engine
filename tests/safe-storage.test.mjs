// Storage refused by the browser (game embedded in another site with third-party
// site data blocked — an Edge / Chrome / Firefox / Safari setting) must not stop the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMemoryStorage,storageAccessible,installSafeStorage} from '../js/core/safe-storage.js';
import {connectHostStorage,hostStorageKey,validHostEntries,HOST_STORAGE_MAX_VALUE} from '../js/core/host-storage.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const denied=()=>{const e=new Error("Failed to read the 'localStorage' property from 'Window': Access is denied for this document.");e.name='SecurityError';throw e};
const quiet=fn=>{const warn=console.warn;console.warn=()=>{};try{return fn()}finally{console.warn=warn}};

test('memory storage behaves like Storage',()=>{
 const s=createMemoryStorage();assert.equal(s.getItem('a'),null);assert.equal(s.length,0);
 s.setItem('a',1);s.setItem('b','two');assert.equal(s.getItem('a'),'1','values are text');assert.equal(s.length,2);assert.equal(s.key(1),'b');assert.equal(s.key(9),null);
 s.removeItem('a');assert.equal(s.getItem('a'),null);s.clear();assert.equal(s.length,0);assert.equal(s.__warlikeMemory,true);
});

test('refused storage is replaced; working storage is never replaced, even when full',()=>{
 // Refused: reading the property throws.
 const blocked={};Object.defineProperty(blocked,'localStorage',{configurable:true,get:denied});Object.defineProperty(blocked,'sessionStorage',{configurable:true,get:denied});
 const report=quiet(()=>installSafeStorage(blocked));
 assert.deepEqual(report,{localStorage:'memory',sessionStorage:'memory'});assert.equal(blocked.__WARLIKE_STORAGE__,report);
 blocked.localStorage.setItem('warlike.save.v1:a','1');assert.equal(blocked.localStorage.getItem('warlike.save.v1:a'),'1','the game can read and write again');
 // Refused the other way: the object exists but every read throws.
 const throwing={localStorage:{getItem:denied,setItem:denied},sessionStorage:createMemoryStorage()};assert.equal(quiet(()=>installSafeStorage(throwing)).localStorage,'memory');
 // Missing altogether.
 assert.equal(quiet(()=>installSafeStorage({})).localStorage,'memory');
 // Working but full: writes throw, reads work. It stays the real storage — the user's projects live there.
 const full={getItem:()=>'{"project":1}',setItem(){const e=new Error('QuotaExceededError');e.name='QuotaExceededError';throw e},removeItem(){}},target={localStorage:full,sessionStorage:createMemoryStorage()};
 assert.deepEqual(installSafeStorage(target),{localStorage:'native',sessionStorage:'native'});assert.equal(target.localStorage,full);
 assert.equal(storageAccessible(()=>full),true);assert.equal(storageAccessible(denied),false);assert.equal(storageAccessible(()=>null),false);
 // A property that cannot be redefined is reported, not thrown.
 const frozen={};Object.defineProperty(frozen,'localStorage',{configurable:false,get:denied});Object.defineProperty(frozen,'sessionStorage',{configurable:false,get:denied});
 assert.deepEqual(quiet(()=>installSafeStorage(frozen)),{localStorage:'blocked',sessionStorage:'blocked'});
});

test('every entry point installs it before anything else',()=>{
 for(const file of ['js/play-scene.js','js/editor.js','js/runtime/bootstrap.js','js/game-build-player.js']){
  const source=read(file),first=source.split('\n').find(line=>/^\s*import\b/.test(line));
  assert.match(first,/safe-storage\.js/,file+' imports safe-storage first');
 }
 assert.match(read('js/core/safe-storage.js'),/storage\.getItem\('__warlike_probe__'\)/);assert.doesNotMatch(read('js/core/safe-storage.js'),/setItem\('__warlike_probe__'/,'the probe never writes');
 assert.ok(JSON.parse(read('runtime-files.json')).some?.(f=>String(f).includes('safe-storage.js'))||read('runtime-files.json').includes('safe-storage.js'),'shipped with exported games');
});

// A window pair: the game (embedded) and the page that embeds it.
function pair({hostAnswers=true,entries={},hostOrigin='https://warlike-one.pages.dev'}={}){
 const listeners=new Set(),received=[];
 const host={postMessage(message,target){received.push([message,target]);if(message.type==='warlike-player:storage-load'&&hostAnswers)queueMicrotask(()=>emit({source:host,origin:hostOrigin,data:{type:'warlike-player:storage-data',entries}}))}};
 const win={parent:host,addEventListener:(t,f)=>listeners.add(f),removeEventListener:(t,f)=>listeners.delete(f)};
 const emit=event=>{for(const f of [...listeners])f(event)};
 return {win,host,received,emit,listeners};
}
const trusted=o=>o==='https://warlike-one.pages.dev';

test('with real storage nothing is asked of the host page',async()=>{
 const p=pair(),native={getItem:()=>null,setItem(){},removeItem(){}};
 assert.equal(await connectHostStorage({win:p.win,storage:native,trusted}),'native');assert.equal(p.received.length,0);
 assert.equal(await connectHostStorage({win:{parent:null},storage:createMemoryStorage(),trusted}),'memory','not embedded: memory only');
 const top={};top.parent=top;assert.equal(await connectHostStorage({win:top,storage:createMemoryStorage(),trusted}),'memory');
});

test('the host page hands the saves back, then receives every later write of a game key',async()=>{
 const p=pair({entries:{'warlike.save.v1:slot':'{"hp":5}','not-a-game-key':'x','warlike.num':7}}),storage=createMemoryStorage();
 assert.equal(await connectHostStorage({win:p.win,storage,trusted}),'host');
 assert.equal(storage.getItem('warlike.save.v1:slot'),'{"hp":5}');assert.equal(storage.getItem('not-a-game-key'),null);assert.equal(storage.getItem('warlike.num'),null,'only text values of game keys are taken');
 assert.equal(p.listeners.size,0,'the listener is removed once connected');
 const before=p.received.length;
 storage.setItem('warlike.save.v1:slot','{"hp":9}');storage.setItem('ui.theme','dark');storage.removeItem('warlike.save.v1:slot');storage.removeItem('ui.theme');
 assert.deepEqual(p.received.slice(before),[[{type:'warlike-player:storage-set',key:'warlike.save.v1:slot',value:'{"hp":9}'},'https://warlike-one.pages.dev'],[{type:'warlike-player:storage-remove',key:'warlike.save.v1:slot'},'https://warlike-one.pages.dev']],'game keys only, sent to the host origin only');
 assert.equal(storage.getItem('ui.theme'),null);
 storage.setItem('warlike.big','x'.repeat(HOST_STORAGE_MAX_VALUE+1));assert.equal(p.received.length,before+2,'an oversized value stays local');assert.equal(storage.getItem('warlike.big').length,HOST_STORAGE_MAX_VALUE+1);
});

test('an untrusted or silent host is ignored: the game goes on in memory',async()=>{
 const evil=pair({hostOrigin:'https://evil.example',entries:{'warlike.save.v1:slot':'forged'}}),storage=createMemoryStorage();
 assert.equal(await connectHostStorage({win:evil.win,storage,trusted,timeout:30}),'memory');assert.equal(storage.getItem('warlike.save.v1:slot'),null,'nothing is taken from an unknown site');
 const silent=pair({hostAnswers:false});assert.equal(await connectHostStorage({win:silent.win,storage:createMemoryStorage(),trusted,timeout:30}),'memory');assert.equal(silent.listeners.size,0);
 // A message from another window than the parent does not count either.
 const p=pair({hostAnswers:false}),s2=createMemoryStorage(),waiting=connectHostStorage({win:p.win,storage:s2,trusted,timeout:40});
 p.emit({source:{},origin:'https://warlike-one.pages.dev',data:{type:'warlike-player:storage-data',entries:{'warlike.x':'1'}}});assert.equal(await waiting,'memory');assert.equal(s2.getItem('warlike.x'),null);
 assert.equal(hostStorageKey('warlike.save.v1:a'),true);for(const key of ['token','__proto__','warlike key','',null,7])assert.equal(hostStorageKey(key),false,String(key));
 assert.deepEqual(validHostEntries(null),[]);assert.deepEqual(validHostEntries([['warlike.a','1']]),[]);
 assert.match(read('js/play-scene.js'),/connectHostStorage\(\{trusted:trustedGameOrigin\}\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Regression: the account recheck (window focus, visibility, every 2 min) called /api/engine/me over http
// too, where the Engine API does not exist: each focus change logged a 404 in local servers and browser tests.
test('the Engine account is rechecked only where the first check runs (HTTPS)',()=>{
 const source=readFileSync(new URL('../js/ui/private-workspace.js',import.meta.url),'utf8');
 assert.match(source,/if\(location\.protocol==='https:'\)\{\n  try\{await run\(async\(\)=>\{await returnPairing\(\);await restoreIdentity\(\);\}\);\}/,'first check HTTPS only');
 const recheck=source.match(/const recheck=\(\)=>\{([^}]*)\};/)?.[1]||'';
 assert.match(recheck,/^if\(location\.protocol==='https:'&&/,'recheck guarded by the same condition');
 for(const trigger of ["window.addEventListener('focus',recheck)","document.addEventListener('visibilitychange',recheck)","setInterval(recheck,120000)"])assert.ok(source.includes(trigger),trigger);
});

// Execute the actual workspace module in a minimal DOM/transport harness. No real
// credentials, browser storage, or cloud requests are used.
import vm from 'node:vm';
async function harness(){
 const nodes=new Map(),node=()=>({textContent:'',disabled:false,hidden:false,append(){},replaceChildren(){},querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)}});
 let listener;const requests=[];
 const sandbox={document:{createElement:node,head:node(),getElementById:()=>node(),addEventListener(){},readyState:'loading',hidden:false},window:{addEventListener(){}},location:{origin:'https://warlike-engine.pages.dev',protocol:'https:',hash:''},setHubIdentity:()=>true,unownedProjectCount:()=>0,recoverUnownedProjects:()=>0,durableStorage:{getItem:()=>null,setItem(){},removeItem(){}},sessionStorage:{getItem:()=>null},hub:{},setInterval(){},queueMicrotask,URLSearchParams,BroadcastChannel:class{postMessage(){}addEventListener(_,fn){listener=fn}},fetch:(url)=>new Promise(resolve=>requests.push({url,resolve})),Error,Response};
 const source=readFileSync(new URL('../js/ui/private-workspace.js',import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace('export async function mountPrivateWorkspace','async function mountPrivateWorkspace');
 vm.createContext(sandbox);vm.runInContext(source+'\n globalThis.api={mountPrivateWorkspace,identity,run,list,send,read:()=>({account,verified,busy}),invalidate:()=>clearIdentity()};',sandbox);
 const mounted=sandbox.api.mountPrivateWorkspace();
 await new Promise(resolve=>setImmediate(resolve));
 requests.shift().resolve(Response.json({userId:'WL-ALICE',engineAccess:true}));await mounted;
 return {api:sandbox.api,requests,change:()=>listener({data:'changed'})};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('a stale response cannot restore the account after another tab changes session',async()=>{
 const h=await harness();assert.equal(h.api.read().account.userId,'WL-ALICE');
 const operation=h.api.run(h.api.list);await tick();
 const old=h.requests.shift();assert.ok(old.url.endsWith('/me'));
 h.change();assert.equal(h.api.read().verified,false);
 old.resolve(Response.json({userId:'WL-ALICE',engineAccess:true}));await operation;await tick();
 assert.equal(h.api.read().account,null);
 const check=h.requests.shift();assert.ok(check.url.endsWith('/me'));check.resolve(Response.json({userId:'WL-BOB',engineAccess:true}));await tick();
 assert.equal(h.api.read().account.userId,'WL-BOB');assert.equal(h.api.read().verified,true);assert.equal(h.requests.length,0);
});
test('an already dispatched project response is discarded on session invalidation',async()=>{
 const h=await harness(),operation=h.api.run(h.api.list);await tick();
 h.requests.shift().resolve(Response.json({userId:'WL-ALICE',engineAccess:true}));await tick();
 const old=h.requests.shift();assert.ok(old.url.endsWith('/projects'));h.change();
 old.resolve(Response.json({projects:[{id:'secret',name:'Private Alice'}]}));await operation;await tick();
 assert.equal(h.api.read().account,null);assert.equal(h.api.read().verified,false);
 const check=h.requests.shift();check.resolve(Response.json({error:'Expired'},{status:401}));await tick();
 assert.equal(h.api.read().verified,false);
});

test('hosted account guard isolates project metadata and preserves legacy backups',()=>{
 const source=readFileSync(new URL('../js/core/project-hub.js',import.meta.url),'utf8');
 const start=source.indexOf('export function requiresHubIdentity'),end=source.indexOf('const uniqueId=',start);
 const rows=[{id:'a',ownerId:'WL-ALICE'},{id:'b',ownerId:'WL-BOB'},{id:'legacy'}],writes=[];
 const context={location:{origin:'https://warlike-engine.pages.dev'},URL,Event,document:{dispatchEvent(){}},hub:{projectId:null},safeRead:()=>structuredClone(rows),INDEX:'index',durableStorage:{setItem(key,v){writes.push([key,v]);rows.splice(0,rows.length,...JSON.parse(v))}}};
 vm.createContext(context);
 vm.runInContext(source.slice(start,end).replace(/\bexport /g,'')+';globalThis.guard={setHubIdentity,hasHubIdentity,indexed,requireOwned,unownedProjectCount,recoverUnownedProjects};',context);
 const g=context.guard;
 assert.equal(g.hasHubIdentity(),false);assert.equal(g.indexed().length,0);assert.throws(()=>g.requireOwned('a'));
 g.setHubIdentity('WL-ALICE');assert.equal(g.indexed().map(p=>p.id).join(','),'a');assert.throws(()=>g.requireOwned('b'));
 assert.equal(g.unownedProjectCount(),1);assert.equal(g.recoverUnownedProjects(),1);assert.equal(g.indexed().map(p=>p.id).join(','),'a,legacy');
 assert.equal(writes.length,1);assert.equal(writes[0][0],'index');assert.equal(rows.find(p=>p.id==='b').ownerId,'WL-BOB');
 g.setHubIdentity(null);assert.equal(g.indexed().length,0);assert.throws(()=>g.recoverUnownedProjects());
 g.setHubIdentity('WL-BOB');assert.equal(g.indexed().map(p=>p.id).join(','),'b');assert.throws(()=>g.requireOwned('legacy'));
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {encodeCloudProject,decodeCloudProject} from '../js/core/cloud-project-codec.js';

const makeProject=()=>({name:'Test privé',type:'3d',workspaces:{
 '2d':{entities:[],selected:[],game:{id:'local'}},
 '3d':{entities:[{name:'modèle',source:'é'.repeat(540000)}],selected:[1],game:{id:'local'}}}});
test('small JSON stays compatible, damaged or oversized envelopes never open',async()=>{
 const p=makeProject(),packed=await encodeCloudProject(p);
 assert.ok(Buffer.byteLength(JSON.stringify(packed))<1000000);
 assert.deepEqual(await decodeCloudProject(packed),p);
 for(const override of [{data:'bad'},{size:10},{size:2**30},{codec:'unknown'}])
  await assert.rejects(decodeCloudProject({...packed,workspaces:{...packed.workspaces,...override}}));
 p.workspaces['3d'].entities=[];
 assert.equal(await encodeCloudProject(p),p);
 assert.equal(await decodeCloudProject(p),p);
});
const id='10203040-5050-6060-7070-000000000001';
const source=readFileSync(new URL('../js/ui/private-workspace.js',import.meta.url),'utf8')
 .replace(/^import .*;\n/gm,'').replace('export async function mountPrivateWorkspace','async function mountPrivateWorkspace');
async function profile(server,initial){
 const elements=new Map(),events={},store=new Map(),timers={};
 const el=()=>({children:[],append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},querySelector:find});
 function find(key){if(!elements.has(key))elements.set(key,el());return elements.get(key)}
 const hub={projectId:initial?'a':null,projectName:'Test privé'};
 const key=()=>'warlike.hub.project.'+hub.projectId;
 const put=data=>store.set(key(),JSON.stringify(data));
 if(initial)put(initial);
 const sandbox={document:{createElement:el,head:el(),getElementById:find,addEventListener:(k,fn)=>events[k]=fn,readyState:'loading',hidden:false},
 window:{addEventListener(){}},location:{origin:'https://warlike-engine.pages.dev',protocol:'https:',hash:''},
 setHubIdentity:()=>true,unownedProjectCount:()=>0,durableStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
 sessionStorage:{getItem:()=>null},hub,setInterval:(f,t)=>timers[t]=f,queueMicrotask,URLSearchParams,structuredClone,confirm:()=>true,
 encodeCloudProject,decodeCloudProject,saveProject:()=>true,createProject:()=>hub.projectId='b',openProject:()=>true,
 fetch:async(url,options)=>{
  if(url.endsWith('/me'))return Response.json({userId:'WL-A',engineAccess:true});
  assert.equal(options.headers['X-Warlike-Engine-Account'],'WL-A');
  if(options.method==='GET')return Response.json(url.endsWith('/projects')?{projects:[{id,name:server.project.name,revision:server.revision}]}:server);
  const {project,expectedRevision}=JSON.parse(options.body);
  assert.ok(Buffer.byteLength(options.body)<1004096);
  if(options.method==='PUT'&&expectedRevision!==server.revision)return Response.json({error:'Conflict'},{status:409});
  assert.equal(options.method,server.revision?'PUT':'POST');
  Object.assign(server,{id,project,revision:server.revision+1});
  return Response.json({id,revision:server.revision});
 }};
 vm.createContext(sandbox);
 await vm.runInContext(source+'\nmountPrivateWorkspace()',sandbox);
 async function settle(){while(vm.runInContext('busy',sandbox))await new Promise(r=>setImmediate(r))}
 return {hub,find,events,settle,put,get:()=>JSON.parse(store.get(key())),timers};
}
test('independent profiles restore both slots, sync edits and reject a stale revision',async()=>{
 const server={revision:0},initial=makeProject();
 const a=await profile(server,initial);
 a.events['warlike:project-saved-manually']();await a.settle();
 assert.equal(server.revision,1);
 const b=await profile(server);
 b.events['warlike:cloud-opened']();await b.settle();
 await b.find('[data-account-projects]').children[0].children[1].onclick();
 const expected=structuredClone(initial);
 for(const slot of Object.values(expected.workspaces))slot.game.id='b';
 assert.deepEqual(b.get(),expected);
 b.timers[30000]();await b.settle();assert.equal(server.revision,1);
 expected.name='Second profil';b.put(expected);b.timers[30000]();await b.settle();
 assert.equal(server.revision,2);
 await a.find('[data-account-save]').onclick();
 assert.match(a.find('saveStatus').textContent,/Conflit/);
 assert.equal(server.revision,2);assert.equal(server.project.name,'Second profil');
 assert.deepEqual(a.get(),initial);
});

// Tags.* for JavaScript / TypeScript scripts. In the sandbox the real worker code runs,
// fed with the real snapshot, and its commands are applied with the real main-thread API
// (only the worker transport — postMessage, blob imports — is replaced). The direct binding
// is checked against the same game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';
import {tagScriptMethods} from '../js/core/object-tags.js';
import {readFileSync} from 'node:fs';

async function workerGame(ctx,scripts){
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=message=>replies.push(message);globalThis.addEventListener=(type,listener)=>{if(type==='message')handler=listener};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 const restore=()=>{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke};
 scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
 const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
 sandbox.entries=scripts.map(([entity,source])=>{const component={scriptId:'s'+entity.id,language:'javascript',source,enabled:true,values:{}};entity.webScripts=[component];return {entity,component,entityIndex:ctx.entities.indexOf(entity),source}});
 let id=0;
 const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);return reply};
 const payload=sandbox.snapshot();payload.scripts=sandbox.entries.map((e,index)=>({index,entityIndex:e.entityIndex,source:e.source,enabled:true,values:{},fields:{},started:false,awakened:false}));
 sandbox.apply(await send('prepare',payload));
 return {sandbox,restore,async frame(dt=.05){const reply=await send('update',sandbox.snapshot(dt));validateScriptReply(reply,sandbox.entries);sandbox.dt=dt;sandbox.apply(reply);return reply},errors:()=>sandbox.entries.map(e=>e.component.runtime?.error||'')};
}
let nextId=1;
const thing=(name,extra={})=>({id:nextId++,name,type:'object',x:0,y:0,w:32,h:32,...extra});
const scene=()=>{
 const hero=thing('Hero',{tags:['joueur']}),a=thing('A',{tags:['ennemis']}),b=thing('B',{tags:['ennemis','volants']}),off=thing('Off',{tags:['ennemis'],enabled:false}),gone=thing('Gone',{tags:['ennemis'],_sequenceDestroyed:true,enabled:false}),door=thing('Door',{tags:['portes']}),door2=thing('Door2',{tags:['portes']}),legacy=thing('Legacy');
 const entities=[hero,a,b,off,gone,door,door2,legacy],globals={},ctx={mode:'2d',playing:true,entities,globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
 return {hero,a,b,off,gone,door,door2,legacy,entities,globals,ctx};
};

test('sandboxed script: Tags reads the snapshot, writes reach the scene, the frame sees its own writes',async()=>{
 const s=scene();
 const game=await workerGame(s.ctx,[
  [s.hero,'export function Start(ctx){ctx.Set("has",ctx.Tags.Has("joueur")?1:0);ctx.Set("hasNot",ctx.Tags.Has("ennemis")?1:0);ctx.Set("count",ctx.Tags.Count("ennemis"));ctx.Set("none",ctx.Tags.Count("inconnu"));'
   +'ctx.Tags.Add("touché");ctx.Set("sameFrame",ctx.Tags.Has("touché")?1:0);ctx.Tags.Remove("joueur");ctx.Set("removed",ctx.Tags.Has("joueur")?1:0);'
   +'ctx.Tags.SetActive("portes",false);ctx.Set("doorsNow",ctx.Tags.Count("portes"))}'
   +'export function Update(ctx){ctx.Set("doorsNext",ctx.Tags.Count("portes"));ctx.Set("kept",ctx.Tags.Has("touché")?1:0)}'],
  [s.legacy,'export function Start(ctx){ctx.Set("legacyHas",ctx.Tags.Has("x")?1:0);ctx.Tags.Add("nouveau")}'],
 ]);
 try{
  await game.frame();await game.frame();
  assert.deepEqual(game.errors(),['','']);
  const g=s.globals;
  assert.equal(g.has,1);assert.equal(g.hasNot,0);
  assert.equal(g.count,2,'disabled and destroyed members are not counted');assert.equal(g.none,0);
  assert.equal(g.sameFrame,1);assert.equal(g.removed,0);assert.equal(g.doorsNow,0);
  assert.deepEqual(s.hero.tags,['touché']);
  assert.equal(s.door.enabled,false);assert.equal(s.door2.enabled,false);
  assert.equal(g.doorsNext,0);assert.equal(g.kept,1);
  assert.deepEqual(s.legacy.tags,['nouveau'],'an object saved without a tags array gets one');
  assert.deepEqual(s.a.tags,['ennemis']);assert.deepEqual(s.b.tags,['ennemis','volants']);
 }finally{game.restore()}
});

test('sandboxed script: a wrong Tags call stops its own script only, and sends nothing',async()=>{
 for(const [call,message] of [['ctx.Tags.Add(12)',/nom de tag entre guillemets/],['ctx.Tags.Add("")',/nom de tag entre guillemets/],['ctx.Tags.Add("__proto__")',/nom de tag entre guillemets/],['ctx.Tags.Has()',/attend un tag/],['ctx.Tags.Count("a","b")',/attend un tag/],['ctx.Tags.SetActive("portes")',/true ou false/],['ctx.Tags.SetActive("portes",1)',/true ou false/]]){
  const s=scene();
  const game=await workerGame(s.ctx,[[s.hero,'export function Start(ctx){'+call+'}'],[s.a,'export function Start(ctx){ctx.Tags.Add("ok")}']]);
  try{
   await game.frame();
   const [bad,good]=game.errors();
   assert.match(bad,message,call);assert.equal(good,'');
   assert.deepEqual(s.hero.tags,['joueur'],call);assert.deepEqual(s.a.tags,['ennemis','ok']);assert.notEqual(s.door.enabled,false);
  }finally{game.restore()}
 }
});

test('sandbox boundary: only the three tag commands cross it, and tags reach the worker cleaned',async()=>{
 const s=scene();s.a.tags=['ennemis','ennemis','   ','__proto__',7,'x'.repeat(200),...Array.from({length:30},(_,i)=>'t'+i)];
 const game=await workerGame(s.ctx,[[s.hero,'export function Start(ctx){}']]);
 try{
  const snap=game.sandbox.snapshot().entities;
  const a=snap.find(e=>e.id===s.a.id);
  assert.equal(a.tags.length,16);assert.equal(a.tags[0],'ennemis');assert.equal(a.tags[1].length,60);assert.ok(a.tags.every(t=>typeof t==='string'&&t.trim()&&t!=='__proto__'));
  assert.equal(snap.find(e=>e.id===s.gone.id).destroyed,true);
  assert.equal('tags' in snap.find(e=>e.id===s.legacy.id),false);
  const reply=name=>({commands:[{index:0,op:'call',name,args:['ennemis']}],states:[]});
  for(const name of ['Tags.Add','Tags.Remove','Tags.SetActive'])assert.doesNotThrow(()=>validateScriptReply(reply(name),game.sandbox.entries));
  for(const name of ['Tags.Has','Tags.Count','Tags.Clear','Tags.__proto__'])assert.throws(()=>validateScriptReply(reply(name),game.sandbox.entries),/interdite/);
  // A forged command with wrong arguments is refused by the main-thread API and changes nothing.
  game.sandbox.apply({commands:[{index:0,op:'call',name:'Tags.SetActive',args:['portes','non']},{index:0,op:'call',name:'Tags.Add',args:[{a:1}]}],states:[]});
  assert.notEqual(s.door.enabled,false);assert.deepEqual(s.hero.tags,['joueur']);
 }finally{game.restore()}
});

test('direct execution: the same script gives the same result as in the sandbox',async()=>{
 const {WebScriptRuntime}=await import('../js/core/web-script-runtime.js');
 const load=source=>import('data:text/javascript,'+encodeURIComponent(source)+'#'+Math.random());
 const s=scene(),source='export function Start(ctx){ctx.Set("count",ctx.Tags.Count("ennemis"));ctx.Tags.Add("touché");ctx.Set("sameFrame",ctx.Tags.Has("touché")?1:0);ctx.Tags.Remove("joueur");ctx.Tags.SetActive("portes",false);ctx.Set("doors",ctx.Tags.Count("portes"))}';
 s.hero.webScripts=[{scriptId:'js',name:'Script.js',language:'javascript',source,enabled:true,values:{}}];
 s.a.webScripts=[{scriptId:'bad',name:'Bad.js',language:'javascript',source:'export function Start(ctx){ctx.Tags.Add(12)}',enabled:true,values:{}}];
 const ctx={...s.ctx,project:{scripts:[]}},runtime=new WebScriptRuntime({load});
 await runtime.prepare(ctx);runtime.update(.05,ctx);
 assert.equal(s.hero.webScripts[0].runtime.error||'','');
 assert.equal(ctx.globals.count,2);assert.equal(ctx.globals.sameFrame,1);assert.equal(ctx.globals.doors,0);
 assert.deepEqual(s.hero.tags,['touché']);assert.equal(s.door.enabled,false);assert.equal(s.door2.enabled,false);
 assert.match(s.a.webScripts[0].runtime.error,/nom de tag entre guillemets/);assert.deepEqual(s.a.tags,['ennemis']);
 runtime.stop();
});

test('direct JS/TS binding exposes the same Tags methods as WarScript',()=>{
 const source=readFileSync(new URL('../js/core/web-script-runtime.js',import.meta.url),'utf8');
 assert.match(source,/binding\.Tags=Object\.fromEntries\(tagScriptMethods\.map\(method=>\[method,\(\.\.\.args\)=>api\.call\('Tags\.'\+method,args\)\]\)\)/);
 assert.deepEqual([...tagScriptMethods],['Has','Add','Remove','Count','SetActive']);
});

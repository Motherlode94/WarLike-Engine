// Socket.* for JavaScript / TypeScript scripts: the real sandbox worker (poses from the snapshot, Attach / Detach as
// commands checked again by the engine) and the direct binding, against the same scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';
import {applySpriteSockets2d} from '../js/core/sprite-sockets-2d.js';
import {animatedSpriteObject} from '../js/core/animated-sprites.js';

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

const SHEET={schema:'warlike.animated.sprites.v1',image:'h.png',cell:{width:64,height:64},spriteAnimation2d:{clips:[{name:'walk',fps:10,loop:true,grid:{columns:2,rows:1,sequence:[0,1],durations:[1,1]}}],activeClip:'walk'},
 sockets:{hand:{clips:{walk:[{x:48,y:32,angle:0},{x:52,y:30,angle:-30}]}}}};
const scene=()=>{const hero={...animatedSpriteObject({json:SHEET,dataUrl:'data:image/png;base64,AAAA',id:1}),name:'Hero',x:64,y:128};
 const torch={id:2,name:'Torch',type:'object',x:0,y:0,w:8,h:8,light2d:{enabled:true,lightType:'spot'}},driver={id:3,name:'Driver',type:'object',x:0,y:0,w:8,h:8};
 const entities=[hero,torch,driver];applySpriteSockets2d(entities,0,true);
 return {hero,torch,driver,entities,ctx:{mode:'2d',playing:true,entities,globals:{},keys:new Set(),pressedKeys:new Set(),signal(){},log(){}}}};
const SCRIPT='export function Start(ctx){const S=ctx.Socket;ctx.Set("exists",S.Exists(1,"hand")?1:0);ctx.Set("x",S.X(1,"hand"));ctx.Set("y",S.Y(1,"hand"));ctx.Set("rot",S.Rotation(1,"hand"));'
 +'ctx.Set("names",S.Names(1).join(","));ctx.Set("px",S.Position(1,"hand").x);S.Attach(2,1,"hand",90);ctx.Set("to",S.AttachedTo(2));'
 +'let err="";try{S.Attach(2,1,"tail")}catch(e){err=e.message}ctx.Set("err",err)}';

test('sandboxed JS/TS: Socket reads the frame drawn, Attach reaches the scene (4 arguments allowed), errors are WarScript\'s',async()=>{
 const s=scene(),game=await workerGame(s.ctx,[[s.driver,SCRIPT]]);
 try{
  await game.frame();
  assert.deepEqual(game.errors(),['']);
  const g=s.ctx.globals;assert.deepEqual([g.exists,g.x,g.y,g.rot,g.names,g.px,g.to],[1,(64+48)/64,(128+32)/64,0,'hand',(64+48)/64,1]);
  assert.match(g.err,/pas de socket « tail »/);
  assert.deepEqual(s.torch.socket2d,{enabled:true,targetId:1,socket:'hand',offset:[0,0],rotationOffset:90,followRotation:true},'the engine applied the command');
 }finally{game.restore()}
 assert.doesNotThrow(()=>validateScriptReply({commands:[{index:0,op:'call',name:'Socket.Attach',args:[2,1,'hand',90]}],states:[]},[{}]));
 assert.throws(()=>validateScriptReply({commands:[{index:0,op:'call',name:'Socket.Attach',args:[2,1,'hand',90,1]}],states:[]},[{}]),/invalide/);
 assert.throws(()=>validateScriptReply({commands:[{index:0,op:'call',name:'Socket.Detach',args:[2,1,'hand',90]}],states:[]},[{}]),/invalide/);
});

test('direct JS/TS binding: the same script gives the same result',async()=>{
 const {WebScriptRuntime}=await import('../js/core/web-script-runtime.js');
 const load=source=>import('data:text/javascript,'+encodeURIComponent(source)+'#'+Math.random());
 const s=scene();s.driver.webScripts=[{scriptId:'js',name:'S.js',language:'javascript',source:SCRIPT,enabled:true,values:{}}];
 const ctx={...s.ctx,project:{scripts:[]}},runtime=new WebScriptRuntime({load});
 await runtime.prepare(ctx);runtime.update(.05,ctx);
 assert.equal(s.driver.webScripts[0].runtime.error||'','');
 const g=ctx.globals;assert.deepEqual([g.exists,g.x,g.rot,g.names,g.to],[1,(64+48)/64,0,'hand',1]);assert.match(g.err,/pas de socket « tail »/);
 assert.equal(s.torch.socket2d.rotationOffset,90);runtime.stop();
});

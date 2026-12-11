// OnAnimatorMove and root motion read by scripts (deltaPosition, deltaRotation, velocity, ApplyBuiltinRootMotion):
// a script with OnAnimatorMove takes the root motion over, in C#, WarScript and JavaScript (isolated Worker).
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetAnimators} from '../js/core/animator-graph.js';
import {stepEntityAnimations} from '../js/core/animation-runtime.js';
import {advanceGameTime,resetGameTime} from '../js/core/game-time.js';
import {defaultAnimationRig,recordBoneKey,cacheAnimationGeometry,resetSkeletalRuntime} from '../js/core/skeletal-animation.js';
import * as api from '../js/core/animator-api.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';

const bone=(name,t=[0,0,0])=>({name,translation:t,rotation:[0,0,0,1],scale:[1,1,1],children:[]});
/** Root bone: 1 unit (64 px) along X per second of animation. */
function walker(extra={}){
 const clip={name:'Advance',duration:1,loop:true,channels:[]};recordBoneKey(clip,'root','translation',0,[0,0,0]);recordBoneKey(clip,'root','translation',1,[1,0,0]);
 cacheAnimationGeometry('move-rig',{rig:{nodes:[bone('root'),bone('mid',[1,0,0])],parents:[-1,0],skins:[],animations:[]},normalizationScale:1,normalizationCenter:[0,0,0],normalizedSize:[1,1,1]});
 return {id:1,name:'Walker',type:'mesh3d',assetId:'move-rig',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,
  animationRig:{...defaultAnimationRig(),clips:[clip],rootMotion:{enabled:true,bone:'root',axes:['x'],collision:false}},
  animatorGraph:{enabled:true,entry:'walk',parameters:[],transitions:[],states:[{id:'walk',name:'Walk',clip:'Advance',duration:1,loop:true}]},...extra};
}
const fresh=()=>{resetAnimators();resetSkeletalRuntime();resetGameTime()};

test('engine: a handled root motion is computed, not applied; ApplyBuiltinRootMotion applies it once',()=>{
 fresh();const o=walker();api.setAnimatorMoveHandler(o,'test',true);
 for(let i=0;i<5;i++){advanceGameTime(.1);stepEntityAnimations([o],.1)}
 assert.equal(o.x,0,'not applied by the engine');
 const m=api.animatorRootMotion(o);assert.ok(Math.abs(m.deltaPosition.x-.1)<1e-9,'deltaPosition: '+m.deltaPosition.x);
 assert.ok(Math.abs(m.velocity.x-1)<1e-9,'velocity = 1 unit/s');assert.deepEqual(m.deltaRotation,{x:0,y:0,z:0,w:1});
 api.callAnimator(o,'ApplyBuiltinRootMotion',[]);api.callAnimator(o,'ApplyBuiltinRootMotion',[]);
 assert.ok(Math.abs(o.x-6.4)<1e-6,'applied once: '+o.x);
 api.setAnimatorMoveHandler(o,'test',false);advanceGameTime(.1);stepEntityAnimations([o],.1);
 assert.ok(Math.abs(o.x-12.8)<1e-6,'handler gone: the engine applies again');
 o.animationRig.rootMotion.enabled=false;api.setAnimatorMoveHandler(o,'test',true);advanceGameTime(.1);stepEntityAnimations([o],.1);
 assert.ok(Math.abs(api.animatorRootMotion(o).deltaPosition.x-.1)<1e-9,'Handled by Script: computed even with applyRootMotion off');
});

const CS=`using UnityEngine;
public class Mover : MonoBehaviour {
 public float sum; public int calls;
 void OnAnimatorMove(){
  Animator a = GetComponent<Animator>();
  sum = sum + a.deltaPosition.x; calls = calls + 1;
  Vector3 p = transform.position; transform.position = p + a.deltaPosition * 2f;
 }
}`;
const WS=`public int calls;
OnAnimatorMove() {
 Set("sum", Get("sum") + Animator.GetDeltaPosition().x);
 calls = calls + 1; Set("calls", calls);
 Animator.ApplyBuiltinRootMotion(); Animator.ApplyBuiltinRootMotion();
}`;
const JS=`export function OnAnimatorMove(ctx){const d=ctx.Animator.GetDeltaPosition();ctx.Set("sum",ctx.Get("sum")+d.x);ctx.Set("calls",ctx.Get("calls")+1);ctx.Animator.ApplyBuiltinRootMotion()}`;

function runWarScript(source,unity){
 fresh();assert.equal(compileWarScript(source).ok,true,JSON.stringify(compileWarScript(source).diagnostics||''));
 const o=walker({warScripts:[{scriptId:'m',name:'Mover.wls',enabled:true,values:{},...(unity?{unityAxes:true}:{})}]});
 const globals={sum:0,calls:0},ctx={mode:'3d',entities:[o],project:{id:'move'+(unity?'cs':'ws'),scripts:[{id:'m',name:'Mover.wls',language:'warscript',source}]},globals,keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();
 for(let i=0;i<5;i++){advanceGameTime(.1);runtime.update(.1,ctx);stepEntityAnimations([o],.1,{mode:'3d'});runtime.late()}
 assert.deepEqual(runtime.errors,[]);runtime.stop();
 assert.equal(api.animatorMoveHandled(o),false,'stop gives the root motion back to the engine');
 return {o,fields:o.warScripts[0].runtime?.fields||{},globals};
}

test('C#: OnAnimatorMove gets the root motion every frame and moves the object itself (here at double speed)',()=>{
 const {o,fields}=runWarScript(CS,true);
 assert.equal(fields.calls,5);assert.ok(Math.abs(fields.sum-.5)<1e-9,'sum of deltaPosition: '+fields.sum);
 assert.ok(Math.abs(o.x-.5*64*2)<1e-6,'moved by the script only (no engine root motion on top): '+o.x);
});

test('WarScript: OnAnimatorMove + ApplyBuiltinRootMotion (called twice, applied once)',()=>{
 const {o,globals}=runWarScript(WS,false);
 assert.equal(globals.calls,5);assert.ok(Math.abs(globals.sum-.5)<1e-9);
 assert.ok(Math.abs(o.x-.5*64)<1e-6,'built-in root motion, once per frame: '+o.x);
});

test('JavaScript (isolated Worker): OnAnimatorMove in the late phase, same values as WarScript',async()=>{
 fresh();
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=m=>replies.push(m);globalThis.addEventListener=(type,l)=>{if(type==='message')handler=l};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 try{
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const o=walker(),globals={sum:0,calls:0},ctx={mode:'3d',playing:true,entities:[o],globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
  const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
  const component={scriptId:'js',language:'javascript',source:JS,enabled:true,values:{}};o.webScripts=[component];
  sandbox.entries=[{entity:o,component,entityIndex:0,source:JS}];
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);validateScriptReply(reply,sandbox.entries);sandbox.apply(reply);return reply};
  const payload=sandbox.snapshot();payload.scripts=[{index:0,entityIndex:0,source:JS,enabled:true,values:{},fields:{},started:false,awakened:false}];
  await send('prepare',payload);
  for(let i=0;i<6;i++){advanceGameTime(.1);sandbox.dt=.1;await send('update',sandbox.snapshot(.1));stepEntityAnimations([o],.1,{mode:'3d'});await send('late',sandbox.snapshot(.1))}
  assert.equal(component.runtime?.error||'','');
  // The first frame runs before the worker has said the script handles the root motion: the engine applies it once.
  assert.equal(globals.calls,6);assert.ok(Math.abs(globals.sum-.6)<1e-9,'sum: '+globals.sum);
  assert.ok(Math.abs(o.x-.6*64)<1e-6,'one root motion per frame, never two: '+o.x);
  sandbox.stop();assert.equal(api.animatorMoveHandled(o),false);
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke}
});

test('AnimatePhysics + OnAnimatorMove: one root motion per frame, whatever the number of fixed steps',()=>{
 fresh();const o=walker();o.animatorGraph.updateMode='AnimatePhysics';
 // Engine-applied: 0.5 s in frames of 0.05 s (2 or 3 fixed steps of 0.02 s each) moves 0.5 unit, never more.
 for(let i=0;i<10;i++){advanceGameTime(.05);stepEntityAnimations([o],.05)}
 assert.ok(Math.abs(o.x-32)<0.7,'engine-applied root motion not doubled: '+o.x);
 // Handled by a script: one delta per frame, summing to the same distance, ApplyBuiltinRootMotion applying it once.
 fresh();const h=walker();h.animatorGraph.updateMode='AnimatePhysics';api.setAnimatorMoveHandler(h,'test',true);let sum=0;
 for(let i=0;i<10;i++){advanceGameTime(.05);stepEntityAnimations([h],.05);sum+=api.animatorRootMotion(h).deltaPosition.x;api.callAnimator(h,'ApplyBuiltinRootMotion',[])}
 assert.ok(Math.abs(sum-.5)<.011,'deltaPosition sums to the animated time: '+sum);
 assert.ok(Math.abs(h.x-sum*64)<1e-6,'applied once per frame: '+h.x);
});

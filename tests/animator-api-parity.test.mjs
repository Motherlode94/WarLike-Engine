// The same Animator scenario written in C#, WarScript and JavaScript (run in the real isolated Worker, fed with the
// real snapshot) must read the same values: one dispatcher, one meaning, no language left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {stepAnimator,resetAnimators} from '../js/core/animator-graph.js';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';

const graph=()=>({enabled:true,entry:'@loco',parameters:[{name:'speed',type:'float',default:0}],
 machines:[{id:'loco',name:'Loco',entry:'idle'}],
 states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true,machineId:'loco'},{id:'run',name:'Run',clip:'run',duration:1,loop:true,machineId:'loco'}],
 transitions:[],layers:[{name:'UpperBody',clip:'wave',weight:1}]});
const KEYS=['h','has','lc','ln','lw','sp','nextOk','curOk','dur','inTr','pc'];

const CSHARP=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int f; public int h; public int has; public int lc; public int ln; public float lw; public float sp;
 public int nextOk; public int curOk; public float dur; public int inTr; public int pc;
 void Update(){
  Animator a = GetComponent<Animator>();
  if(f == 0){
   h = Animator.StringToHash("Base Layer.Loco.Run");
   has = a.HasState(0, h) ? 1 : 0; lc = a.layerCount; ln = a.GetLayerName(1) == "UpperBody" ? 1 : 0; pc = a.parameterCount;
   a.SetLayerWeight(1, 0.25f); lw = a.GetLayerWeight(1);
   a.SetFloat("speed", 1.0f, 0.3f, 0.05f); sp = a.GetFloat("speed");
   a.CrossFadeInFixedTime(h, 1.0f);
  }
  if(f == 2){
   nextOk = a.GetNextAnimatorStateInfo(0).fullPathHash == h ? 1 : 0;
   curOk = a.GetCurrentAnimatorStateInfo(0).fullPathHash == Animator.StringToHash("Base Layer.Loco.Idle") ? 1 : 0;
   dur = a.GetAnimatorTransitionInfo(0).duration; inTr = a.IsInTransition(0) ? 1 : 0;
  }
  f = f + 1;
 }
}`;
const WARSCRIPT=`public int f;
Update() {
 if(f == 0){
  var h = Animator.StringToHash("Base Layer.Loco.Run"); Set("h", h);
  if(Animator.HasState(0, h)){ Set("has", 1); } else { Set("has", 0); }
  Set("lc", Animator.GetLayerCount());
  if(Animator.GetLayerName(1) == "UpperBody"){ Set("ln", 1); } else { Set("ln", 0); }
  Set("pc", Animator.GetParameterCount());
  Animator.SetLayerWeight(1, 0.25); Set("lw", Animator.GetLayerWeight(1));
  Animator.SetFloat("speed", 1.0, 0.3, 0.05); Set("sp", Animator.GetFloat("speed"));
  Animator.CrossFadeInFixedTime(h, 1.0);
 }
 if(f == 2){
  if(Animator.GetNextStateInfo(0).fullPathHash == Get("h")){ Set("nextOk", 1); } else { Set("nextOk", 0); }
  if(Animator.GetCurrentStateInfo(0).fullPathHash == Animator.StringToHash("Base Layer.Loco.Idle")){ Set("curOk", 1); } else { Set("curOk", 0); }
  Set("dur", Animator.GetTransitionInfo(0).duration);
  if(Animator.IsInTransition(0)){ Set("inTr", 1); } else { Set("inTr", 0); }
 }
 f = f + 1;
}`;
const JAVASCRIPT=`let f=0;
export function Update(ctx){const A=ctx.Animator;
 if(f===0){const h=A.StringToHash("Base Layer.Loco.Run");ctx.Set("h",h);ctx.Set("has",A.HasState(0,h)?1:0);ctx.Set("lc",A.GetLayerCount());
  ctx.Set("ln",A.GetLayerName(1)==="UpperBody"?1:0);ctx.Set("pc",A.GetParameterCount());
  A.SetLayerWeight(1,0.25);ctx.Set("lw",A.GetLayerWeight(1));A.SetFloat("speed",1,0.3,0.05);ctx.Set("sp",A.GetFloat("speed"));A.CrossFadeInFixedTime(h,1)}
 if(f===2){ctx.Set("nextOk",A.GetNextStateInfo(0).fullPathHash===ctx.Get("h")?1:0);ctx.Set("curOk",A.GetCurrentStateInfo(0).fullPathHash===A.StringToHash("Base Layer.Loco.Idle")?1:0);
  ctx.Set("dur",A.GetTransitionInfo(0).duration);ctx.Set("inTr",A.IsInTransition(0)?1:0)}
 f++}`;

const actor=extra=>({id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animatorGraph:graph(),...extra});
const pick=o=>Object.fromEntries(KEYS.map(k=>[k,Number(o[k])]));

function runWarScript(source,unity){
 resetAnimators();
 assert.equal(compileWarScript(source).ok,true,JSON.stringify(compileWarScript(source)));
 const owner=actor({warScripts:[{scriptId:'p',name:'Probe.wls',enabled:true,values:{},...(unity?{unityAxes:true}:{})}]});
 const globals={},ctx={mode:'3d',entities:[owner],project:{id:'parity'+(unity?'cs':'ws'),scripts:[{id:'p',name:'Probe.wls',language:'warscript',source}]},globals,keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();
 for(let i=0;i<3;i++){stepAnimator(owner,.1);runtime.update(.05,ctx);runtime.late()}
 assert.deepEqual(runtime.errors,[]);
 return pick(unity?owner.warScripts[0].runtime.fields:globals);
}

async function runJavaScript(source){
 resetAnimators();
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=m=>replies.push(m);globalThis.addEventListener=(type,l)=>{if(type==='message')handler=l};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 try{
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const owner=actor(),globals={},ctx={mode:'3d',playing:true,entities:[owner],globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
  const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
  const component={scriptId:'js',language:'javascript',source,enabled:true,values:{}};owner.webScripts=[component];
  sandbox.entries=[{entity:owner,component,entityIndex:0,source}];
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);return reply};
  const payload=sandbox.snapshot();payload.scripts=[{index:0,entityIndex:0,source,enabled:true,values:{},fields:{},started:false,awakened:false}];
  sandbox.apply(await send('prepare',payload));
  for(let i=0;i<3;i++){stepAnimator(owner,.1);const reply=await send('update',sandbox.snapshot(.05));validateScriptReply(reply,sandbox.entries);sandbox.dt=.05;sandbox.apply(reply)}
  assert.equal(component.runtime?.error||'','');
  return pick(globals);
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke}
}

test('C#, WarScript and JavaScript read the same Animator values',async()=>{
 const cs=runWarScript(CSHARP,true),ws=runWarScript(WARSCRIPT,false),js=await runJavaScript(JAVASCRIPT);
 assert.equal(cs.has,1);assert.equal(cs.lc,2);assert.equal(cs.ln,1);assert.equal(cs.lw,.25);assert.equal(cs.pc,1);
 assert.ok(cs.sp>0&&cs.sp<1,'damped: '+cs.sp);
 assert.equal(cs.nextOk,1);assert.equal(cs.curOk,1);assert.equal(cs.dur,1);assert.equal(cs.inTr,1);
 assert.deepEqual(ws,cs,'WarScript = C#');
 assert.deepEqual(js,cs,'JavaScript (isolated Worker) = C#');
});

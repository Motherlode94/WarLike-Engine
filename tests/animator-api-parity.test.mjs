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

let currentGraph=graph,currentKeys=KEYS;
const actor=extra=>({id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animatorGraph:currentGraph(),...extra});
const pick=o=>Object.fromEntries(currentKeys.map(k=>[k,Number(o[k])]));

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

// Clips of a blend state, parameter introspection and speed — same values in the three languages.
const blendGraph=()=>({enabled:true,entry:'move',speed:1,parameters:[{name:'mix',type:'float',default:0.25},{name:'armed',type:'bool',default:true}],
 states:[{id:'move',name:'Move',clip:'walk',parameter:'mix',blend:[{clip:'walk',threshold:0},{clip:'run',threshold:1}],duration:2,loop:true}],transitions:[]});
const CLIP_KEYS=['n','w0','w1','len','loop','pc','p1bool','p0def','p1type','sp'];
const CLIP_CS=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int f; public int n; public float w0; public float w1; public float len; public int loop; public int pc; public int p1bool; public float p0def; public int p1type; public float sp;
 void Update(){
  Animator a = GetComponent<Animator>();
  if(f == 1){
   AnimatorClipInfo[] clips = a.GetCurrentAnimatorClipInfo(0);
   n = a.GetCurrentAnimatorClipInfoCount(0);
   w0 = clips[0].clip.name == "walk" ? clips[0].weight : -1f; w1 = clips[1].clip.name == "run" ? clips[1].weight : -1f;
   len = clips[0].clip.length; loop = clips[0].clip.isLooping ? 1 : 0;
   pc = a.parameters.Length; p1bool = a.GetParameter(1).defaultBool ? 1 : 0; p0def = a.GetParameter(0).defaultFloat;
   p1type = a.GetParameter(1).type == AnimatorControllerParameterType.Bool ? 1 : 0;
   a.speed = 1.5f; sp = a.speed;
  }
  f = f + 1;
 }
}`;
const CLIP_WS=`public int f;
Update() {
 if(f == 1){
  Set("n", Animator.GetCurrentClipInfoCount(0));
  if(Animator.GetCurrentClipInfo(0)[0].clip.name == "walk"){ Set("w0", Animator.GetCurrentClipInfo(0)[0].weight); } else { Set("w0", -1); }
  if(Animator.GetCurrentClipInfo(0)[1].clip.name == "run"){ Set("w1", Animator.GetCurrentClipInfo(0)[1].weight); } else { Set("w1", -1); }
  Set("len", Animator.GetCurrentClipInfo(0)[0].clip.length);
  if(Animator.GetCurrentClipInfo(0)[0].clip.isLooping){ Set("loop", 1); } else { Set("loop", 0); }
  Set("pc", Animator.GetParameterCount());
  if(Animator.GetParameter(1).defaultBool){ Set("p1bool", 1); } else { Set("p1bool", 0); }
  Set("p0def", Animator.GetParameter(0).defaultFloat);
  if(Animator.GetParameter(1).type == AnimatorControllerParameterType.Bool){ Set("p1type", 1); } else { Set("p1type", 0); }
  Animator.SetSpeed(1.5); Set("sp", Animator.GetSpeed());
 }
 f = f + 1;
}`;
const CLIP_JS=`let f=0;
export function Update(ctx){const A=ctx.Animator;
 if(f===1){const clips=A.GetCurrentClipInfo(0);ctx.Set("n",A.GetCurrentClipInfoCount(0));
  ctx.Set("w0",clips[0].clip.name==="walk"?clips[0].weight:-1);ctx.Set("w1",clips[1].clip.name==="run"?clips[1].weight:-1);
  ctx.Set("len",clips[0].clip.length);ctx.Set("loop",clips[0].clip.isLooping?1:0);ctx.Set("pc",A.GetParameters().length);
  ctx.Set("p1bool",A.GetParameter(1).defaultBool?1:0);ctx.Set("p0def",A.GetParameter(0).defaultFloat);ctx.Set("p1type",A.GetParameter(1).type==="Bool"?1:0);
  A.SetSpeed(1.5);ctx.Set("sp",A.GetSpeed())}
 f++}`;

test('clips of a blend state, parameters and speed: same values in C#, WarScript and JavaScript',async()=>{
 currentGraph=blendGraph;currentKeys=CLIP_KEYS;
 try{
  const cs=runWarScript(CLIP_CS,true),ws=runWarScript(CLIP_WS,false),js=await runJavaScript(CLIP_JS);
  assert.deepEqual(cs,{n:2,w0:.75,w1:.25,len:2,loop:1,pc:2,p1bool:1,p0def:.25,p1type:1,sp:1.5});
  assert.deepEqual(ws,cs,'WarScript = C#');
  assert.deepEqual(js,cs,'JavaScript (isolated Worker) = C#');
 }finally{currentGraph=graph;currentKeys=KEYS}
});

// Execution control — same values in the three languages (JavaScript's Update is a command run before the next frame).
const CONTROL_KEYS=['um','keep','nt','en'];
const CONTROL_CS=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int f; public int um; public int keep; public float nt; public int en;
 void Update(){
  Animator a = GetComponent<Animator>();
  if(f == 0){ a.updateMode = AnimatorUpdateMode.UnscaledTime; a.keepAnimatorStateOnDisable = false; a.Update(0.25f); }
  if(f == 1){ um = a.updateMode == AnimatorUpdateMode.UnscaledTime ? 1 : 0; keep = a.keepAnimatorStateOnDisable ? 1 : 0;
   nt = a.GetCurrentAnimatorStateInfo(0).normalizedTime; en = a.enabled ? 1 : 0; }
  f = f + 1;
 }
}`;
const CONTROL_WS=`public int f;
Update() {
 if(f == 0){ Animator.SetUpdateMode("UnscaledTime"); Animator.SetKeepStateOnDisable(false); Animator.Update(0.25); }
 if(f == 1){
  if(Animator.GetUpdateMode() == "UnscaledTime"){ Set("um", 1); } else { Set("um", 0); }
  if(Animator.GetKeepStateOnDisable()){ Set("keep", 1); } else { Set("keep", 0); }
  Set("nt", Animator.GetCurrentStateInfo(0).normalizedTime);
  if(Animator.GetEnabled()){ Set("en", 1); } else { Set("en", 0); }
 }
 f = f + 1;
}`;
const CONTROL_JS=`let f=0;
export function Update(ctx){const A=ctx.Animator;
 if(f===0){A.SetUpdateMode("UnscaledTime");A.SetKeepStateOnDisable(false);A.Update(0.25)}
 if(f===1){ctx.Set("um",A.GetUpdateMode()==="UnscaledTime"?1:0);ctx.Set("keep",A.GetKeepStateOnDisable()?1:0);ctx.Set("nt",A.GetCurrentStateInfo(0).normalizedTime);ctx.Set("en",A.GetEnabled()?1:0)}
 f++}`;

test('execution control (updateMode, keepAnimatorStateOnDisable, Update, enabled): same values in the three languages',async()=>{
 currentKeys=CONTROL_KEYS;
 try{
  const cs=runWarScript(CONTROL_CS,true),ws=runWarScript(CONTROL_WS,false),js=await runJavaScript(CONTROL_JS);
  assert.equal(cs.um,1);assert.equal(cs.keep,0);assert.equal(cs.en,1);assert.ok(Math.abs(cs.nt-.225)<1e-9,'0.1 + 0.25 + 0.1 s of a 2 s clip: '+cs.nt);
  assert.deepEqual(ws,cs,'WarScript = C#');
  assert.deepEqual(js,cs,'JavaScript (isolated Worker) = C#');
 }finally{currentKeys=KEYS}
});

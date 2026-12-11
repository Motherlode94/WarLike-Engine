// Unity Animator calls from a typed WarScript (C# syntax): hashes, Play/CrossFade in fixed time, next state, layers.
import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {stepAnimator,resetAnimators} from '../js/core/animator-graph.js';
import {stringToHash} from '../js/core/animator-api.js';

test('typed WarScript drives the Animator with Unity calls',()=>{
 const source=`using UnityEngine;
public class Probe : MonoBehaviour {
 public int runHash; public bool hasRun; public int layers; public string layerName; public float upper; public bool started;
 public bool nextIsRun; public bool fromIdle; public float progress;
 void Update(){
  Animator a = GetComponent<Animator>();
  if(!started){
   started = true;
   runHash = Animator.StringToHash("Run");
   hasRun = a.HasState(0, runHash);
   layers = a.layerCount;
   layerName = a.GetLayerName(1);
   a.SetLayerWeight(1, 0.25f);
   upper = a.GetLayerWeight(1);
   a.CrossFadeInFixedTime(runHash, 1.0f);
  } else {
   nextIsRun = a.GetNextAnimatorStateInfo(0).IsName("Run");
   fromIdle = a.GetCurrentAnimatorStateInfo(0).IsName("Base Layer.Idle");
   progress = a.GetAnimatorTransitionInfo(0).normalizedTime;
  }
 }
}`;
 const compiled=compileWarScript(source);assert.equal(compiled.ok,true,JSON.stringify(compiled));
 resetAnimators();
 const owner={id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true},{id:'run',name:'Run',clip:'run',duration:1,loop:true}],transitions:[],layers:[{name:'UpperBody',clip:'wave',weight:1}]},warScripts:[{scriptId:'probe',name:'Probe.wls',enabled:true,values:{},unityAxes:true}]};
 const ctx={mode:'3d',entities:[owner],project:{id:'anapi',scripts:[{id:'probe',name:'Probe.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();
 stepAnimator(owner,.1);runtime.update(.02,ctx);runtime.late();
 stepAnimator(owner,.1);stepAnimator(owner,.1);runtime.update(.02,ctx);runtime.late();
 assert.deepEqual(runtime.errors,[]);
 const f=owner.warScripts[0].runtime.fields;
 assert.equal(f.runHash,stringToHash('Run'));assert.equal(f.hasRun,true);
 assert.equal(f.layers,2);assert.equal(f.layerName,'UpperBody');assert.equal(f.upper,.25);
 assert.equal(f.nextIsRun,true);assert.equal(f.fromIdle,true);assert.ok(f.progress>0&&f.progress<1,String(f.progress));
});

test('CrossFade means seconds whatever the number of arguments (no silent switch to a normalized duration)',()=>{
 const source=`using UnityEngine;
public class Fade : MonoBehaviour {
 void Update(){
  Animator a = GetComponent<Animator>();
  a.CrossFade("Run", 0.5f, 0, 0.5f);
 }
}`;
 assert.equal(compileWarScript(source).ok,true);
 resetAnimators();
 const owner={id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true},{id:'run',name:'Run',clip:'run',duration:4,loop:true}],transitions:[]},warScripts:[{scriptId:'fade',name:'Fade.wls',enabled:true,values:{},unityAxes:true}]};
 const ctx={mode:'3d',entities:[owner],project:{id:'anfade',scripts:[{id:'fade',name:'Fade.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();stepAnimator(owner,.1);runtime.update(.02,ctx);runtime.late();
 assert.deepEqual(runtime.errors,[]);
 assert.equal(owner._animatorForced.fade,.5,'4 arguments: 0.5 s, not half of the 2 s Idle clip');
 assert.equal(owner._animatorForced.offset,.5,'the time offset stays normalized');
});

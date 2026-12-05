import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {stepAnimator} from '../js/core/animator-graph.js';
test('AN.13 WarScript reads the native Animator base-state snapshot',()=>{
 const source=`using UnityEngine;
public class Probe : MonoBehaviour {
 public bool named; public float progress; public float duration; public bool looping; public bool transition;
 void Update(){
  Animator a = GetComponent<Animator>();
  AnimatorStateInfo info = a.GetCurrentAnimatorStateInfo(0);
  named = info.IsName("idle");
  progress = info.normalizedTime;
  duration = info.length;
  looping = info.loop;
  transition = a.IsInTransition(0);
 }
}`;
 const compiled=compileWarScript(source);assert.equal(compiled.ok,true,JSON.stringify(compiled));
 const owner={id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true}],transitions:[]},warScripts:[{scriptId:'probe',name:'Probe.wls',enabled:true,values:{},unityAxes:true}]};
 const ctx={mode:'3d',entities:[owner],project:{id:'an13',scripts:[{id:'probe',name:'Probe.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();
 stepAnimator(owner,.1);
 runtime.update(.02,ctx);runtime.late();
 assert.deepEqual(runtime.errors,[]);
 const fields=owner.warScripts[0].runtime.fields;
 assert.equal(fields.named,true);assert.ok(Math.abs(fields.progress-.05)<1e-6);
 assert.equal(fields.duration,2);assert.equal(fields.looping,true);assert.equal(fields.transition,false);
});

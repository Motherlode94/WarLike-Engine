import {applyCsharpFrame} from '../js/core/csharp-frame.js';
import {applyGripCommand} from '../js/core/skeletal-animation.js';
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

test('AN.22 typed WarScript grip commands compile and execute',()=>{
 const source=`using UnityEngine;
public class GripProbe : MonoBehaviour {
 void Update(){
  Animator a = GetComponent<Animator>();
  a.SetGripEnabled(true);
  a.SetGripOffset(new Vector3(0.25f, 0.5f, 0.75f));
  a.SetGripRotation(new Vector3(10f, 20f, 30f));
  a.SetGripWeight(0.5f);
  a.SetGripRotationWeight(0.75f);
 }
}`;
 const compiled=compileWarScript(source);assert.equal(compiled.ok,true,JSON.stringify(compiled));
 const goal={type:'twoBone',bone:'Arm',mid:'Forearm',tip:'Hand',anchorBone:'OtherHand',target:[0,0,0],weight:1,enabled:false};
 const owner={id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animationRig:{enabled:true,clips:[],ik:[goal]},animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true}],transitions:[]},warScripts:[{scriptId:'grip',name:'GripProbe.wls',enabled:true,values:{},unityAxes:true}]};
 const ctx={mode:'3d',entities:[owner],project:{id:'an22',scripts:[{id:'grip',name:'GripProbe.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);runtime.late();
 assert.deepEqual(runtime.errors,[]);
 const actual=owner.animationRig.ik[0];assert.equal(actual.enabled,true);assert.deepEqual(actual.target,[.25,.5,.75]);assert.deepEqual(actual.gripRotation,[10,20,30]);assert.equal(actual.weight,.5);assert.equal(actual.rotationWeight,.75);
});

test('AN.22 native frame applies validated grip commands without mutating on invalid value',()=>{
 const goal={anchorBone:'RightHand',target:[0,0,0],weight:1};
 const owner={id:1,animationRig:{enabled:true,ik:[goal]}};
 applyCsharpFrame([owner],[{id:1,x:0,y:0,elevation3d:0,rotation:0,animatorCommands:[
 {method:'SetGripOffset',name:'grip',value:[1,2,3]},
 {method:'SetGripRotation',name:'grip',value:[10,20,30]},
 {method:'SetGripRotationWeight',name:'grip',value:.5},
 {method:'SetGripEnabled',name:'grip',value:false}
 ]}]);
 assert.deepEqual(goal.target,[1,2,3]);assert.deepEqual(goal.gripRotation,[10,20,30]);assert.equal(goal.rotationWeight,.5);assert.equal(goal.enabled,false);
 const before=structuredClone(goal);
 assert.throws(()=>applyGripCommand(owner,'SetGripWeight',2),/Poids IK/);
 assert.deepEqual(goal,before);
});

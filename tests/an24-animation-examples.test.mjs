import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {stepAnimator} from '../js/core/animator-graph.js';

for(const name of ['AnimatorParameters','AnimatorStateMonitor','GripSettings']){
 test('AN.24 example compiles and executes: '+name,()=>{
  const source=readFileSync(new URL('../examples/animation/'+name+'.wls',import.meta.url),'utf8');
  const compiled=compileWarScript(source);assert.equal(compiled.ok,true,JSON.stringify(compiled));
  const owner={id:1,name:'Actor',type:'object',x:0,y:0,w:64,h:64,animationRig:{enabled:true,clips:[],ik:[{type:'twoBone',bone:'Arm',mid:'Forearm',tip:'Hand',anchorBone:'OtherHand',target:[1,2,3],weight:.25,enabled:true}]},animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:'idle',duration:2,loop:true}],parameters:[{name:'pace',type:'float',default:1},{name:'active',type:'bool',default:true}],transitions:[]},warScripts:[{scriptId:'example',name:name+'.wls',enabled:true,values:{},unityAxes:true}]};
  const ctx={mode:'3d',entities:[owner],project:{id:'an24',scripts:[{id:'example',name:name+'.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
  const runtime=new WarScriptRuntime();
  stepAnimator(owner,.1);runtime.update(.02,ctx);runtime.late();
  assert.deepEqual(runtime.errors,[]);
  if(name==='AnimatorParameters'){assert.equal(owner.animatorParameters.pace,0);assert.equal(owner.animatorParameters.active,false)}
  if(name==='AnimatorStateMonitor'){const fields=owner.warScripts[0].runtime.fields;assert.equal(fields.idle,true);assert.equal(fields.duration,2);assert.equal(fields.looping,true);assert.ok(Math.abs(fields.progress-.05)<1e-6)}
  if(name==='GripSettings'){const g=owner.animationRig.ik[0];assert.equal(g.enabled,false);assert.deepEqual(g.target,[0,0,0]);assert.deepEqual(g.gripRotation,[0,0,0]);assert.equal(g.weight,1);assert.equal(g.rotationWeight,1)}
 });
}

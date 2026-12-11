// `transform.position + v` is ordinary Unity code: it used to be refused (« Opération + impossible entre ? et
// Vector3 ») because transform.position had no type in an expression. It is a Vector3, in C# as in WarScript.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

const run=(source,unity)=>{
 const o={id:1,name:'Mover',type:'object',x:0,y:0,w:64,h:64,elevation3d:0,depth3d:64,warScripts:[{scriptId:'m',name:'M.wls',enabled:true,values:{},...(unity?{unityAxes:true}:{})}]};
 const ctx={mode:'3d',entities:[o],project:{id:'tp'+(unity?1:0),scripts:[{id:'m',name:'M.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();runtime.update(.1,ctx);runtime.late();assert.deepEqual(runtime.errors,[]);return o;
};

test('C#: transform.position + / - Vector3 compiles and moves the object',()=>{
 const src=`using UnityEngine;
public class Mover : MonoBehaviour {
 void Update(){
  transform.position = transform.position + Vector3.right * 2f;
  Vector3 back = Vector3.forward + transform.position;
  transform.position = back - Vector3.forward;
 }
}`;
 const r=compileWarScript(src);assert.equal(r.ok,true,JSON.stringify(r.diagnostics));
 const o=run(src,true);assert.ok(Math.abs(o.x-128)<1e-9,'2 units to the right: '+o.x);assert.ok(Math.abs(o.y)<1e-9,'forward then back: '+o.y);
});

test('WarScript: same expression; the per-axis forms are unchanged',()=>{
 for(const body of ['transform.position = transform.position + Vector3.right;','transform.position.x += 1;']){
  const src='Update() {\n '+body+'\n}';
  const r=compileWarScript(src);assert.equal(r.ok,true,body+' '+JSON.stringify(r.diagnostics));
 }
 const o=run('Update() {\n transform.position = transform.position + Vector3.right;\n}',false);
 assert.ok(Math.abs(o.x-64)<1e-9,'one unit: '+o.x);
});

test('a wrong use is still refused at compile time, with a clear message',()=>{
 const r=compileWarScript('using UnityEngine;\npublic class M : MonoBehaviour {\n void Update(){\n  float f = transform.position + 1f;\n }\n}');
 assert.equal(r.ok,false);
});

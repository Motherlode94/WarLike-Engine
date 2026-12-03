import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
function run(mode,objects,source){
 const program=compileWarScript(source);assert.equal(program.ok,true,JSON.stringify(program.diagnostics));
 const host={id:1,name:'Query',x:-640,y:-640,w:32,h:32,warScripts:[{scriptId:'query',name:'query.wls',enabled:true,values:{},unityAxes:true}]};
 const runtime=new WarScriptRuntime(),ctx={mode,entities:[host,...objects],project:{id:'query-test',scripts:[{id:'query',name:'query.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 runtime.update(.02,ctx);runtime.late();assert.equal(runtime.errors.length,0,runtime.errors.join('\n'));return host.warScripts[0].runtime.fields;
}
test('AI.02 3D visibility respects blockers, layers and inactive ancestors',()=>{
 const wall={id:2,x:128,y:-32,w:32,h:64,depth3d:64,elevation3d:0,solid3d:true,layer:'Default'};
 const source=`using UnityEngine; public class Query : MonoBehaviour {
 public bool clear; public bool masked;
 void Start(){ clear=Physics.HasLineOfSight(new Vector3(0,.5f,0),new Vector3(4,.5f,0)); masked=Physics.HasLineOfSight(new Vector3(0,.5f,0),new Vector3(4,.5f,0),0); }
 }`;
 let f=run('3d',[wall],source);assert.equal(f.clear,false);assert.equal(f.masked,true);
 f=run('3d',[{...wall,parentId:3},{id:3,enabled:false}],source);assert.equal(f.clear,true);
});
test('AI.02 view cone is a pure angle and range query',()=>{
 const f=run('3d',[],`using UnityEngine; public class Query : MonoBehaviour {
 public bool inside; public bool outside; public bool far;
 void Start(){ inside=Physics.IsInViewCone(Vector3.zero,new Vector3(1,0,3),Vector3.forward,90,5); outside=Physics.IsInViewCone(Vector3.zero,new Vector3(3,0,1),Vector3.forward,90,5); far=Physics.IsInViewCone(Vector3.zero,new Vector3(0,0,8),Vector3.forward,90,5); }
 }`);
 assert.equal(f.inside,true);assert.equal(f.outside,false);assert.equal(f.far,false);
});
test('AI.02 2D queries share the same semantics',()=>{
 const f=run('2d',[{id:2,x:128,y:-32,w:32,h:64,solid2d:true}],`using UnityEngine; public class Query : MonoBehaviour {
 public bool clear; public bool cone;
 void Start(){ clear=Physics2D.HasLineOfSight(new Vector2(0,0),new Vector2(4,0)); cone=Physics2D.IsInViewCone(new Vector2(0,0),new Vector2(3,1),Vector2.right,90,5); }
 }`);
 assert.equal(f.clear,false);assert.equal(f.cone,true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

test('PM.11 placement radius query is read-only and excludes helpers in 2D and 3D',()=>{
 for(const mode of ['2d','3d']){
  const near={id:1,name:'Near',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0};
  const far={...near,id:2,name:'Far',x:640};
  const helper={...near,id:3,name:'Light',lightType:'point'};
  const owner={...near,id:4,name:'Query',visible:false,warScripts:[{scriptId:'q',enabled:true,values:{},unityAxes:true}]};
  const source=`using UnityEngine;
public class Query : MonoBehaviour {
 public int count;
 public string first = "";
 void Start(){
  GameObject[] found = Placement.ObjectsInRadius(new Vector3(0.5f,-1f,0.5f),2f);
  count = found.Length;
  if(count > 0) first = found[0].name;
 }
}`;
  const entities=[near,far,helper,owner],before=structuredClone(entities.slice(0,3));
  const ctx={mode,entities,project:{id:'pm11',scripts:[{id:'q',name:'Query.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
  const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();
  assert.deepEqual(rt.errors,[]);
  assert.equal(owner.warScripts[0].runtime.fields.count,1);
  assert.equal(owner.warScripts[0].runtime.fields.first,'Near');
  assert.deepEqual(entities.slice(0,3),before);
 }
});

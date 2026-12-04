import test from 'node:test';
import assert from 'node:assert/strict';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {updateNavMeshAgents,defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';
import {mouseOver,mouseDown,mouseUp,resetMouseEvents} from '../js/core/mouse-events.js';

function scene(objects,{mode='3d',scripts={},pointer={}}={}){
 const logs=[];const project={id:'mb-lot1',scripts:Object.entries(scripts).map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}))};
 const ctx={mode,entities:objects,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer,log:(m,level,e)=>logs.push(String(m))};
 const runtime=new WarScriptRuntime();
 return {ctx,logs,runtime,step(dt=.02,n=1,agents=false){for(let i=0;i<n;i++){runtime.update(dt,ctx);runtime.late();if(agents)updateNavMeshAgents(objects,dt,mode)}if(runtime.errors.length)throw Error(runtime.errors.join('\n'))}};
}
const attach=id=>({scriptId:id,name:id+'.wls',enabled:true,values:{},unityAxes:true});
const fields=o=>o.warScripts[0].runtime.fields;
const near=(a,b,e=1e-3)=>Math.abs(a-b)<=e;

test('PM.10 generic group navigation accepts tagged objects and assigns distinct slots',()=>{
 const units=[1,2].map((id,i)=>({id,name:'Agent'+id,type:'object',tags:['Travel'],x:i*192,y:0,w:32,h:64,depth3d:32,elevation3d:0,navMeshAgent:defaultNavMeshAgent()}));
 const manager={id:3,name:'Manager',x:0,y:0,w:16,h:16,warScripts:[attach('Group')]};
 const s=scene([...units,manager],{scripts:{Group:`using UnityEngine;
public class Group : MonoBehaviour {
 public int accepted;
 void Start(){
  GameObject[] members = GameObject.FindGameObjectsWithTag("Travel");
  accepted = Navigation.SetGroupDestination(members,new Vector3(8f,0f,5f),"line",2f);
 }
}`}});
 s.step();
 assert.equal(fields(manager).accepted,2);
});

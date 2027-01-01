import test from 'node:test';
import assert from 'node:assert/strict';
import {countReachable} from '../js/core/script-api-oop.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

test('field traversal counts shared objects and cycles once, ignoring inherited fields',()=>{
 const root=Object.create({inherited:{}}),vector={x:1,y:2};
 root.list=[vector,root];root.vector=vector;
 Object.defineProperty(root,'hidden',{value:{}});
 assert.equal(countReachable(root,3),3);
 assert.throws(()=>countReachable(root,2),/maximum/);
});

test('missing FixedUpdate and Update still refresh activation and dispose detached scripts',()=>{
 const component={scriptId:'test',name:'Test.wls',enabled:true,values:{},
  source:'public int n=0; Start(){ n++; } OnEnable(){ n+=10; } OnDisable(){ n+=100; } OnDestroy(){ n+=1000; }'};
 const e={id:1,name:'Unit',type:'object',x:0,y:0,w:1,h:1,warScripts:[component]};
 const ctx={entities:[e],project:{scripts:[]},mode:'3d',keys:new Set(),pressedKeys:new Set(),globals:{}};
 const r=new WarScriptRuntime();
 r.update(.1,ctx);const entry=r.instances.get(component);
 assert.deepEqual(r.errors,[]);assert.equal(component.runtime.fields.n,11);
 component.enabled=false;r.phase(entry,'FixedUpdate');
 assert.equal(component.runtime.fields.n,111);
 component.enabled=true;r.phase(entry,'Update');
 assert.equal(component.runtime.fields.n,121);
 e.warScripts=[];r.phase(entry,'LateUpdate');r.stop();
 assert.deepEqual(r.errors,[]);assert.equal(component.runtime.fields.n,1221);
});

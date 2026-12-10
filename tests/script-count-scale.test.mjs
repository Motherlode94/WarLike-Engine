import test from 'node:test';
import assert from 'node:assert/strict';
import {applyScriptSave} from '../script-editor/core.js';
import {freshGameProject,restoreGameProject,gameProject} from '../js/core/game-project.js';
import {WarScriptRuntime,inspectWarScripts} from '../js/core/war-script-runtime.js';
import {inspectWebScripts,WebScriptRuntime} from '../js/core/web-script-runtime.js';
const context=entities=>({entities,project:{scripts:[]},mode:'2d',globals:{},keys:new Set(),pressedKeys:new Set(),log(){},signal(){}});
test('1024 distinct project scripts survive JSON restore; 128 attach to one entity',()=>{
 const project=freshGameProject(),entity={id:1};
 for(let i=0;i<1024;i++){
  const result=applyScriptSave(project,{baseRevision:0,script:{id:'s'+i,name:'Script'+i+'.wls',source:'Update() {}'}},i<128?entity:null);
  assert.equal(result.ok,true);
 }
 assert.equal(entity.warScripts.length,128);
 assert.equal(project.scripts.length,1024);
 restoreGameProject(JSON.parse(JSON.stringify(project)));
 assert.deepEqual(gameProject.scripts.map(s=>s.id),project.scripts.map(s=>s.id));
});
test('128 WarScript components on one object actually execute',()=>{
 const e={id:1,name:'Scale',x:0,y:0,w:32,h:32,rotation:0,type:'object',warScripts:Array.from({length:128},(_,i)=>({scriptId:'s'+i,name:'Script'+i+'.wls',source:'public int count=0; Update(){ count++; }',enabled:true,values:{}}))};
 const ctx=context([e]),runtime=new WarScriptRuntime();
 assert.deepEqual(inspectWarScripts([e],ctx.project),[]);
 runtime.update(.02,ctx);
 assert.equal(runtime.errors.length,0);
 for(const c of e.warScripts)assert.equal(c.runtime.fields.count,1,c.scriptId);
});
test('128 JavaScript components attach, validate and execute',async()=>{
 const p=freshGameProject(),e={id:1,name:'Scale',x:0,y:0,w:32,h:32,rotation:0,type:'object'};
 for(let i=0;i<128;i++)assert.equal(applyScriptSave(p,{baseRevision:0,script:{id:'js'+i,name:'Script'+i+'.js',source:'export const fields={count:0}; export function Update(ctx){ctx.fields.count++;}'}},e).ok,true);
 assert.equal(e.webScripts.length,128);
 const ctx=context([e]);ctx.project=p;
 assert.deepEqual(inspectWebScripts([e],p),[]);
 const runtime=new WebScriptRuntime({load:source=>import('data:text/javascript,'+encodeURIComponent(source))});
 await runtime.prepare(ctx);runtime.update(.02,ctx);
 for(const c of e.webScripts)assert.equal(c.runtime.fields.count,1,c.scriptId);
 runtime.stop();
});

test('project restore preserves valid global variables and functions beyond legacy count caps',()=>{
 const previous=structuredClone(gameProject);try{
 const p=freshGameProject();p.functions=Array.from({length:96},(_,i)=>({id:'f'+i,name:'Function'+i,parameters:[]}));p.variables=Array.from({length:192},(_,i)=>({name:'var'+i,type:'number',value:i}));
 // Use a supported variable type from the shared Blueprint schema.
 return import('../js/core/blueprint-types.js').then(({variableTypes})=>{for(const v of p.variables)v.type=variableTypes[0];restoreGameProject(JSON.parse(JSON.stringify(p)));assert.deepEqual(gameProject.functions,p.functions);assert.deepEqual(gameProject.variables,p.variables)}).finally(()=>restoreGameProject(previous));
 }catch(error){restoreGameProject(previous);throw error}
});

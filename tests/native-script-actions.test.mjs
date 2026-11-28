import test from 'node:test';
import assert from 'node:assert/strict';
import {scriptActionState,scriptActionStates,createScriptApi} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {IsolatedWebScripts} from '../js/core/web-script-sandbox.js';
import {WebScriptRuntime} from '../js/core/web-script-runtime.js';
const owner=()=>({id:10,x:0,y:0,inputActions:{enabled:true,customActions:{use:'v,k'}}});
const ctx=(keys=[],previous=[],pressed=[])=>({mode:'2d',keys:new Set(keys),previousKeys:new Set(previous),pressedKeys:new Set(pressed),globals:{},project:{scripts:[]},entities:[]});
test('action edges respect aliases, held state, release and quick taps',()=>{
 const e=owner();assert.deepEqual(scriptActionState(e,'use',ctx(['v'],[],['v'])),{held:true,pressed:true,released:false});
 assert.deepEqual(scriptActionState(e,'use',ctx(['k'],['v'],['k'])),{held:true,pressed:false,released:false});
 assert.deepEqual(scriptActionState(e,'use',ctx([],['v'])),{held:false,pressed:false,released:true});
 assert.deepEqual(scriptActionState(e,'use',ctx([],[],['v'])),{held:false,pressed:true,released:true});
 assert.deepEqual(scriptActionState(e,'unknown',ctx(['v'])),{held:false,pressed:false,released:false});
});
test('script APIs read entity bindings and never mutate live input or actor data',()=>{
 const e=owner(),c=ctx(['v'],[],['v']);c.entities=[e];const before=JSON.stringify(e),api=createScriptApi(e,c,{delta:.1,elapsed:0});
 assert.equal(api.call('Input.GetAction',['use']),true);assert.equal(api.call('Input.GetActionDown',['use']),true);assert.equal(api.call('Input.GetActionUp',['use']),false);assert.equal(JSON.stringify(e),before);assert(c.keys.has('v'));
 e.inputActions.enabled=false;assert.equal(api.call('Input.GetAction',['use']),false);assert.throws(()=>api.call('Input.GetAction',[3]),/nom/);
});
test('WarScript compiles named action calls and sandbox snapshots share those states',()=>{
 assert.equal(compileWarScript('Update(){ if(Input.GetActionDown("use")){ Set("used",1); } }').ok,true);assert.equal(scriptActionStates(owner(),ctx(['v'],[],['v'])).use.pressed,true);
});
test('direct JavaScript binding exposes named actions in real callbacks',async()=>{
 const e=owner();e.webScripts=[{scriptId:'test',name:'Input.js',language:'javascript',source:'export function Update(ctx){ if(ctx.Input.GetActionDown("use"))ctx.Set("used",1); }'}];const c=ctx(['v'],[],['v']);c.entities=[e];const runtime=new WebScriptRuntime({load:s=>import('data:text/javascript,'+encodeURIComponent(s))});
 await runtime.prepare(c);runtime.update(.1,c);assert.equal(c.globals.used,1);runtime.stop();
});

test('an isolated frame held by pause retains its own input snapshot until applied',async()=>{
 const sandbox=new IsolatedWebScripts();sandbox.active=true;sandbox.entries=[];sandbox.request=async()=>({commands:[],states:[]});const c=ctx(['v'],[],['v']);
 await sandbox.phase('update',.1,c,{canApply:()=>false});c.keys.clear();c.pressedKeys.clear();assert(sandbox.held.input.keys.has('v'));assert(sandbox.held.input.pressedKeys.has('v'));
 const result=await sandbox.phase('update',.1,ctx(),{canApply:()=>true});assert.equal(result.reused,true);assert.equal(sandbox.held,null);
});

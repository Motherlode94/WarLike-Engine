import test from 'node:test';
import assert from 'node:assert/strict';
import {moveHierarchyEntities} from '../js/core/editor-hierarchy-drop.js';
import {updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';
import {attachProjectScript,attachSceneBlueprint} from '../js/core/editor-behavior-attachments.js';
const object=(id,parentId=null)=>({id,name:'Object '+id,parentId,type:'object',x:100+id*10,y:150,w:32,h:32,color:'#ffffff',unknown:{keep:42}});

test('Hierarchy drop reorders whole subtrees and moves a multiple selection atomically',()=>{
 const original=[object(1),object(2,1),object(3),object(4),object(5)];
 const before=structuredClone(original);
 const result=moveHierarchyEntities(original,[1,2,4],{targetId:3,placement:'after'});
 assert.deepEqual(result.entities.map(o=>o.id),[3,1,2,4,5]);
 assert.deepEqual(result.selected,[1,4]);
 assert.equal(result.entities.find(o=>o.id===2).parentId,1);
 assert.deepEqual(original,before);
});
test('Hierarchy center reparents, edges use the target parent and blank space restores the root',()=>{
 let items=[object(1),object(2),object(3,1)];items[0].hierarchyGroup='Décor';
 items=moveHierarchyEntities(items,[2],{targetId:3,placement:'before'}).entities;
 assert.equal(items.find(o=>o.id===2).parentId,1);
 items=moveHierarchyEntities(items,[2],{targetId:3}).entities;
 assert.equal(items.find(o=>o.id===2).parentId,3);
 items=moveHierarchyEntities(items,[2],{placement:'root'}).entities;
 assert.equal(items.find(o=>o.id===2).parentId,null);assert.equal(items.find(o=>o.id===2).hierarchyGroup,'');
});
test('Cycles, deleted sources, malformed IDs and self drops leave every entity unchanged',()=>{
 const items=[object(1),object(2,1),object(3)],before=structuredClone(items);
 for(const [ids,options] of [[[1],{targetId:2}],[[1],{targetId:1}],[[3,99],{targetId:2}],[[],{targetId:2}],[[NaN],{targetId:2}],[[3],{targetId:999}]])assert.throws(()=>moveHierarchyEntities(items,ids,options));
 assert.deepEqual(items,before);
});
test('3D reparenting preserves the world matrices of the moved object and its children',()=>{
 const items=[object(1),object(2),object(3,1),object(4,3)];
 items[0].rotation=35;items[0].scaleX=2;items[1].rotation=-40;items[1].scaleY=1.5;
 const before=updateEditorEntityHierarchy3d(structuredClone(items));
 const result=moveHierarchyEntities(items,[3],{targetId:2,mode:'3d'});
 const after=updateEditorEntityHierarchy3d(result.entities);
 for(const id of [3,4])before.get(id).forEach((value,i)=>assert(Math.abs(value-after.get(id)[i])<1e-7));
 assert.deepEqual(result.entities.find(o=>o.id===3).unknown,{keep:42});
});
const script=(name='Test.wls',id='s1')=>({id,name,source:'class Test { void Start() { Rotate(15); } }',revision:1});
test('Script drops reuse canonical bindings, isolate instances and ignore duplicate assignments',()=>{
 const project={scripts:[script()]},a=object(1),b=object(2),before=structuredClone(project);
 assert.equal(attachProjectScript(project,a,'s1'),true);
 assert.equal(a.warScripts[0].scriptId,'s1');assert.equal(a.controller2d,undefined);
 a.warScripts[0].values.speed=7;
 assert.equal(attachProjectScript(project,a,'s1'),false);assert.equal(a.warScripts[0].values.speed,7);
 attachProjectScript(project,b,'s1');assert.deepEqual(b.warScripts[0].values,{});
 assert.deepEqual(project,before);
});
test('Missing sources and unsupported languages reject without mutation; ninth script attaches',()=>{
 const project={scripts:[script('Test.py'),script('Test.js','js')]};
 const a=object(1);a.webScripts=Array.from({length:8},(_,i)=>({scriptId:String(i)}));const before=structuredClone(a);
 for(const id of ['absent','s1'])assert.throws(()=>attachProjectScript(project,a,id));
 assert.deepEqual(a,before);
 assert.equal(attachProjectScript(project,a,'js'),true);
 assert.equal(a.webScripts.length,9);
 assert.deepEqual(a.webScripts.slice(0,8),before.webScripts);
 assert.equal(a.webScripts[8].scriptId,'js');
});
test('Replacing a different C# component requires confirmation and never reuses its instance values',()=>{
 const project={scripts:[script('Test.cs')]},a=object(1);a.csharpScript={scriptId:'old',source:'old',values:{privateValue:42}};
 const before=structuredClone(a);assert.equal(attachProjectScript(project,a,'s1'),false);assert.deepEqual(a,before);
 assert.equal(attachProjectScript(project,a,'s1',{confirmReplace:()=>true}),true);assert.equal(a.csharpScript.values,undefined);assert.equal(a.csharpScript.scriptId,'s1');
});
test('Blueprint drops append an independent behavior and keep existing components and instance overrides',()=>{
 const source=object(1),target=object(2);source.sequence={name:'My behavior',event:'start',instructions:[{type:'setColor',target:-1,value:'#abcdef'}],conditions:[]};
 source.blueprintVariables=[{name:'speed',type:'number',value:2}];target.ai={enabled:false};target.blueprintOverrides={speed:8};
 assert.equal(attachSceneBlueprint(target,source),true);assert.equal(attachSceneBlueprint(target,source),false);
 source.sequence.instructions[0].value='#123456';assert.equal(target.sequence.instructions[0].value,'#abcdef');assert.equal(target.ai.enabled,false);assert.equal(target.blueprintOverrides.speed,8);
 source.sequence.name='Another';assert.equal(attachSceneBlueprint(target,source),true);assert.equal(target.sequences.length,1);
});
test('Invalid Blueprint graphs and conflicting variable definitions cannot partially change a target',()=>{
 const target=object(2);target.blueprintVariables=[{name:'speed',type:'string',value:'slow'}];const before=structuredClone(target);
 const source={sequence:{event:'start',instructions:[]},blueprintVariables:[{name:'speed',type:'number',value:2}]};
 assert.throws(()=>attachSceneBlueprint(target,source));assert.deepEqual(target,before);
 source.blueprintVariables=[];source.sequence.graph={nodes:[],links:[{from:99,to:100}]};assert.throws(()=>attachSceneBlueprint(target,source));assert.deepEqual(target,before);
});
test('Rebinding a renamed script to another executable language removes its obsolete component',()=>{
 const a=object(1);a.scripts=['s1'];a.csharpScript={scriptId:'s1',source:'old'};
 attachProjectScript({scripts:[script()]},a,'s1');assert.equal(a.csharpScript,undefined);assert.equal(a.warScripts[0].scriptId,'s1');
 attachProjectScript({scripts:[script('Test.js')]},a,'s1');assert.equal(a.warScripts.length,0);assert.equal(a.webScripts[0].scriptId,'s1');assert.deepEqual(a.scripts,['s1']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript} from '../script-editor/warscript.js';
import {inspectWarScripts,projectScriptClassNames} from '../js/core/war-script-runtime.js';
import {inspectRuntimeCompatibility} from '../js/core/runtime-capabilities.js';
import {playBlocked} from '../js/core/play-session.js';

const hero=body=>`using UnityEngine;
public class Hero : MonoBehaviour {
 void Start(){
${body}
 }
}`;
const entity=(id,scriptId)=>({id,name:'Héros '+id,type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId,name:scriptId+'.cs'}]});
const project=scripts=>({scripts:Object.entries(scripts).map(([id,source])=>({id,language:'warscript',source}))});

test('the compiled program says where each name of another script first appears',()=>{
 const program=compileWarScript(hero('  System.IO.File.WriteAllText("a","b");\n  var n = Score.total;\n  List<List<int>> grid = new List<List<int>>();'));
 assert.equal(program.ok,true);
 assert.deepEqual(program.externalRefs,{System:{line:4,column:3},Score:{line:5,column:11}});
 // Without such a name, the program stays as before (no empty field).
 assert.equal('externalRefs' in compileWarScript(hero('  Debug.Log("ok");')),false);
});

test('a .NET API is a blocking error with its line, an unknown script a warning, a known script nothing',()=>{
 const scripts={hero:hero('  System.IO.File.WriteAllText("save.txt","x");\n  Score.total = 3;\n  var m = Missing.count;'),score:'using UnityEngine;\npublic class Score : MonoBehaviour { public static int total; }'};
 const issues=inspectWarScripts([entity(7,'hero'),entity(8,'score')],project(scripts));
 assert.equal(issues.length,2,JSON.stringify(issues));
 const [dotnet,missing]=issues;
 assert.equal(dotnet.severity,'error');assert.equal(dotnet.entityId,7);
 assert.match(dotnet.message,/Héros 7 · hero\.cs : 4:3 · System\.… : API \.NET non disponible dans le jeu Web/);
 assert.equal(missing.severity,'warning');assert.equal(missing.entityId,7);
 assert.match(missing.message,/6:11 · Missing : aucun script du projet ne définit cette classe/);
 // Play and export share the same inspection: the error blocks, the warning does not.
 const compat=inspectRuntimeCompatibility([entity(7,'hero'),entity(8,'score')],{target:'web',project:project(scripts)});
 assert.ok(compat.some(i=>i.severity==='error'&&/System/.test(i.message)));
 assert.ok(compat.some(i=>i.severity==='warning'&&/Missing/.test(i.message)));
});

test('a script kept in the project but not placed in the scene (prefab) still counts as known',()=>{
 const scripts={hero:hero('  Spawner.count = 1;'),spawner:'using UnityEngine;\npublic class Spawner : MonoBehaviour { public static int count; }'};
 assert.deepEqual(inspectWarScripts([entity(1,'hero')],project(scripts)),[]);
 assert.ok(projectScriptClassNames([],project(scripts)).has('Spawner'));
});

test('Play keeps every blocking problem, not only the first',()=>{
 const issues=[{severity:'error',message:'A',entityId:1},{severity:'error',message:'B',entityId:2},{severity:'error',message:'C',entityId:null}];
 const error=playBlocked(issues);
 assert.equal(error.issues,issues);
 assert.equal(error.message,'A (+ 2 autres problèmes dans la Console)');
 assert.equal(playBlocked(issues.slice(0,1)).message,'A');
});

test('a corrupted save (warScripts: [null]) is still reported, not a crash',()=>{
 const broken={id:3,name:'Cassé',type:'object',x:0,y:0,w:1,h:1,warScripts:[null,{scriptId:'hero',name:'hero.cs'}]};
 const scripts={hero:hero('  Debug.Log("ok");')};
 assert.doesNotThrow(()=>projectScriptClassNames([broken],project(scripts)));
 const issues=inspectWarScripts([broken],project(scripts));
 assert.ok(issues.length>=1&&issues.every(i=>i.entityId===3),JSON.stringify(issues));
 assert.doesNotThrow(()=>inspectRuntimeCompatibility([broken],{target:'web',project:project(scripts)}));
});

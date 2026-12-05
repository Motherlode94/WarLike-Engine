import test from 'node:test';
import assert from 'node:assert/strict';
import {convertCSharpToWarScript} from '../script-editor/csharp-to-warscript.js';
import {createCSharpWebCopy,csharpConversionHint} from '../js/core/csharp-web-copy.js';
import {editorServices} from '../js/core/editor-services.js';
import {inspectRuntimeCompatibility,csharpWebVerdict} from '../js/core/runtime-capabilities.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {freshGameProject} from '../js/core/game-project.js';

const unity=body=>`using UnityEngine;
using System.Collections.Generic;
public class Mover : MonoBehaviour {
    public float speed = 2f;
    void Update() {
${body}
    }
}`;
const MOVER=unity('        transform.Translate(speed * Time.deltaTime, 0f, 0f);');
const entity=source=>({id:4,type:'object',name:'Caisse',x:0,y:0,w:32,h:32,color:'#ffffff',csharpScript:{name:'Mover',source,values:{speed:3},enabled:true}});

test('Unity-style C# is checked by the WarScript compiler and converts as is',()=>{
 const result=convertCSharpToWarScript(MOVER);
 assert.equal(result.ok,true,JSON.stringify(result.diagnostics));
 assert.equal(result.className,'Mover');
 assert.ok(result.source.endsWith(MOVER),'the code is kept unchanged');
 // APIs that the old allow-list refused but WarScript runs (physics query, collections).
 assert.equal(convertCSharpToWarScript(unity('        if (Physics.Raycast(transform.position, transform.forward, out RaycastHit hit)) Debug.Log(hit.distance);\n        var seen = new List<int>();')).ok,true);
});

test('Unity-style C# that cannot run on the Web is refused at its line, with the reason',()=>{
 const cases=[
  [unity('        System.IO.File.WriteAllText("a", "b");'),6,9,/API \.NET non disponible dans le jeu Web : System/],
  ['using UnityEngine;\nusing System.IO;\npublic class A : MonoBehaviour { void Update(){} }',2,1,/Import non disponible dans le jeu Web : System\.IO/],
  ['using UnityEngine;\nusing UnityEditor;\npublic class A : MonoBehaviour { void Update(){} }',2,1,/UnityEditor/],
  [unity('        speed = speed + ;'),6,25,/Identifiant attendu/],
  [unity('        Unknown.Call();'),6,9,/inconnue : Unknown/]
 ];
 for(const [source,line,column,message] of cases){const r=convertCSharpToWarScript(source);
  assert.equal(r.ok,false,source);assert.equal(r.diagnostics[0].line,line,source);assert.equal(r.diagnostics[0].column,column,source+' '+JSON.stringify(r.diagnostics));assert.match(r.diagnostics[0].message,message)}
});

test('the WarLike.Runtime dialect keeps its own conversion rules',()=>{
 assert.equal(convertCSharpToWarScript('using System; using WarLike.Runtime; public sealed class W : MonoBehaviour { void Update(){ transform.Translate(1,0,0); } }').ok,true);
 assert.equal(convertCSharpToWarScript('using WarLike.Runtime; public class A:MonoBehaviour {void Update(){Signal("x");}}').ok,false);
});

test('the exported player says why without the converter; the editor adds the way out',()=>{
 assert.equal(editorServices.enabled,false);
 assert.equal(inspectRuntimeCompatibility([entity(MOVER)])[0].message,'Caisse · script Mover : le C# (.NET) ne s’exécute pas dans le jeu Web ; seul Play C# natif (local, sans export Web) le compile.');
 // What js/editor.js installs.
 editorServices.csharpConversionHint=csharpConversionHint;
});

test('Play/export diagnostic says whether the Inspector conversion works, or which line prevents it',()=>{
 const [ok]=inspectRuntimeCompatibility([entity(MOVER)]);
 assert.equal(ok.severity,'error');assert.equal(ok.entityId,4);
 assert.match(ok.message,/^Caisse · script Mover : le C# \(\.NET\) ne s’exécute pas dans le jeu Web.*Conversion possible : Inspector › Script C# › « Convertir et utiliser WarScript Web »\.$/);
 const [bad]=inspectRuntimeCompatibility([entity(unity('        System.IO.File.Delete("x");'))]);
 assert.match(bad.message,/Conversion impossible telle quelle — 6:9 · API \.NET non disponible dans le jeu Web : System\.…\. Réécris cette partie en WarScript\.$/);
 assert.deepEqual(inspectRuntimeCompatibility([entity(MOVER)],{target:'native'}),[],'native Play still compiles it');
 assert.deepEqual(inspectRuntimeCompatibility([{...entity(MOVER),csharpScript:{...entity(MOVER).csharpScript,enabled:false}}]),[],'a disabled C# original (after conversion) is not reported');
});

test('the diagnostic reads the project’s saved C# script first, like the conversion does',()=>{
 const project=freshGameProject();project.scripts=[{id:'cs1',name:'Mover.cs',language:'csharp',source:unity('        System.IO.File.Delete("x");')}];
 const e={...entity(MOVER),csharpScript:{...entity(MOVER).csharpScript,scriptId:'cs1'}};
 assert.match(inspectRuntimeCompatibility([e],{project})[0].message,/Conversion impossible/);
 const inlineOnly={...entity(''),csharpScript:{name:'Empty',scriptId:'cs1',source:''}};
 assert.equal(inspectRuntimeCompatibility([inlineOnly],{project}).length,1,'a script stored only in the project is reported too');
 assert.equal(csharpWebVerdict(MOVER).includes('Conversion possible'),true);
});

test('converted Unity C# runs in the Web runtime with the Inspector values',()=>{
 const project=freshGameProject();project.runtimeBackend='native';
 const copied=createCSharpWebCopy(entity(MOVER),project);
 assert.equal(copied.entity.csharpScript.enabled,false);assert.equal(copied.project.runtimeBackend,'web');
 assert.deepEqual(inspectRuntimeCompatibility([copied.entity],{project:copied.project}),[]);
 const items=[structuredClone(copied.entity)],runtime=new WarScriptRuntime();
 runtime.update(.5,{entities:items,project:copied.project,mode:'2d',globals:{},keys:new Set()});
 assert.deepEqual(runtime.errors,[]);assert.ok(items[0].x>0,'moved: x='+items[0].x);runtime.stop();
});

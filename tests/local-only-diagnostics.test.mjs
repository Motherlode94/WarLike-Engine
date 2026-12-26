// Priority 5 — what only runs on the author's PC is announced, never silently dropped, and never blocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLocalOnlyScripts,inspectRuntimeCompatibility} from '../js/core/runtime-capabilities.js';
import {nativeFallbackIssue} from '../js/core/native-3d.js';
import {prepareGameDefinition} from '../js/core/game-build.js';
import {freshGameProject} from '../js/core/game-project.js';

const scripts=[{id:'py',name:'outil.py',language:'python',source:'print(1)'},{id:'cc',name:'calcul.cpp',language:'cpp',source:'int main(){}'},
 {id:'h',name:'calcul.c',language:'c',source:''},{id:'ws',name:'Jeu.wls',language:'warscript',source:''},{id:'js',name:'jeu.js',language:'javascript',source:''}];
const entities=[{id:1,name:'Porte',type:'object',x:0,y:0,w:10,h:10,scripts:['py']},{id:2,name:'Mur',type:'object',x:20,y:0,w:10,h:10}];

test('Python, C and C++ project scripts are warnings; WarScript and JavaScript are not mentioned',()=>{
 const issues=inspectLocalOnlyScripts({scripts},entities);
 assert.deepEqual(issues.map(i=>[i.severity,i.code,i.entityId]),[['warning','SCRIPT_LOCAL_ONLY',1],['warning','SCRIPT_LOCAL_ONLY',null],['warning','SCRIPT_LOCAL_ONLY',null]]);
 assert.match(issues[0].message,/^Porte · outil\.py : Python s’exécute seulement sur ce PC/);
 assert.match(issues[1].message,/^calcul\.cpp : C\+\+ s’exécute seulement sur ce PC.*WarScript ou en JavaScript/);
 assert.match(issues[2].message,/^calcul\.c : C s’exécute/);
});
test('a project without such scripts, or without scripts at all, reports nothing',()=>{
 assert.deepEqual(inspectLocalOnlyScripts({scripts:scripts.slice(3)},entities),[]);
 assert.deepEqual(inspectLocalOnlyScripts({},entities),[]);assert.deepEqual(inspectLocalOnlyScripts(null),[]);
 assert.deepEqual(inspectRuntimeCompatibility(entities,{project:{scripts}}),[],'the per-scene check is unchanged: nothing blocks');
});
test('the Web export carries the warnings once for the whole project and is not refused',()=>{
 const project={...freshGameProject(),id:'p5',title:'P5',scripts};
 project.scenes=[{id:project.activeSceneId,name:'Menu',entities:[]},{id:'niveau',name:'Niveau',entities:[{...entities[1],id:9,scripts:['cc']}]}];
 const built=prepareGameDefinition({entities,camera:{x:0,y:0,zoom:1},mode:'2d',project});
 const local=built.issues.filter(i=>i.code==='SCRIPT_LOCAL_ONLY');
 assert.deepEqual(local.map(i=>[i.severity,i.entityId]),[['warning',1],['warning',9],['warning',null]]);
 assert.equal(built.issues.some(i=>i.severity==='error'),false);
});
test('the C++ / WASM accelerator is only reported when its load failed',()=>{
 assert.equal(nativeFallbackIssue(),null,'not loaded yet: nothing to say');
});

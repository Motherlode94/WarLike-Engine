import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAndAddScript} from '../js/ui/component-browser.js';

test('Add Component › New script creates a MonoBehaviour WarScript named after the class and attaches it',()=>{
 const project={scripts:[]},owner={id:7,name:'Hero'};
 const made=createAndAddScript(owner,'PlayerMove',project);
 assert.equal(made.name,'PlayerMove.wls');assert.equal(project.scripts.length,1);
 assert.match(project.scripts[0].source,/public class PlayerMove : MonoBehaviour/);
 assert.equal(owner.warScripts.length,1);assert.equal(owner.warScripts[0].scriptId,made.id);assert.equal(owner.warScripts[0].unityAxes,true,'Unity axes for a MonoBehaviour class');
 assert.equal(createAndAddScript(owner,'  Enemy.cs ',project).name,'Enemy.wls','extension and spaces ignored');
});

test('New script follows Unity’s naming rules',()=>{
 const project={scripts:[{id:'a',name:'Door.wls',source:'',revision:1}]},owner={id:1};
 assert.throws(()=>createAndAddScript(owner,'',project),/nom/);
 assert.throws(()=>createAndAddScript(owner,'2Fast',project),/classe C#/);
 assert.throws(()=>createAndAddScript(owner,'My Script',project),/classe C#/);
 assert.throws(()=>createAndAddScript(owner,'door',project),/existe déjà/);
 owner.warScripts=Array.from({length:8},(_,i)=>({scriptId:'s'+i}));
 assert.throws(()=>createAndAddScript(owner,'Ninth',project),/8 WarScripts/);
 assert.equal(project.scripts.length,1,'nothing created on error');
});

test('the popup has Unity’s layout: search with magnifier, band, New script, keyboard',()=>{
 const source=readFileSync(new URL('../js/ui/component-browser.js',import.meta.url),'utf8');
 for(const piece of ["'Component'","'Search'","'New Script'","'New script'","'Create and Add'","ArrowRight","ArrowLeft","Backspace","unity-component-search-icon"])assert.ok(source.includes(piece),piece);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/css\/add-component-unity\.css/);
});

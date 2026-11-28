import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {state} from '../js/core/state.js';
import {unityDuplicateName,duplicateEntitySubtrees} from '../js/core/scene-graph-v2.js';
import {createSceneItem,setCreationPivot} from '../js/core/editor-create-catalog.js';

test('duplicates are named like Unity: Name (1), (2)… and children keep their names',()=>{
 assert.equal(unityDuplicateName('Cube',new Set(['Cube'])),'Cube (1)');
 assert.equal(unityDuplicateName('Cube (1)',new Set(['Cube','Cube (1)'])),'Cube (2)');
 assert.equal(unityDuplicateName('Cube',new Set(['Cube','Cube (1)','Cube (3)'])),'Cube (2)');
 const scene=[{id:1,name:'Tank',x:10,y:20,parentId:null},{id:2,name:'Turret',x:10,y:20,parentId:1}];
 const copy=duplicateEntitySubtrees(scene,[1],3,{offset:0});
 assert.deepEqual(copy.entities.slice(2).map(o=>[o.name,o.x,o.y,o.parentId]),[['Tank (1)',10,20,null],['Turret',10,20,3]]);
 assert.equal(scene[0].name,'Tank','original untouched');
});

test('editor duplicates in place and only once per Ctrl+D',()=>{
 assert.match(readFileSync(new URL('../js/core/scene.js',import.meta.url),'utf8'),/duplicateEntitySubtrees\(state\.entities,state\.selected,state\.nextId,\{offset:0\}\)/);
 assert.match(readFileSync(new URL('../js/editor.js',import.meta.url),'utf8'),/if\(!e\.defaultPrevented&&\(e\.ctrlKey\|\|e\.metaKey\)&&e\.key\.toLowerCase\(\)==='d'/);
});

test('new GameObjects are created at the Scene view pivot when the editor provides one',()=>{
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing},originalDocument=globalThis.document;
 const element=()=>({replaceChildren(){},append(){},classList:{toggle(){},add(){},remove(){}},setAttribute(){},addEventListener(){}});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null};
 try{
  Object.assign(state,{entities:[],selected:[],nextId:1,playing:false});
  setCreationPivot(()=>({x:500,y:300}));
  assert.ok(createSceneItem('empty'));
  const o=state.entities[0];
  assert.deepEqual([o.x+o.w/2,o.y+(o.depth3d||o.h)/2],[500,300]);
  setCreationPivot(null);
  assert.ok(createSceneItem('empty'));
  assert.notDeepEqual([state.entities[1].x,state.entities[1].y],[o.x,o.y],'without a provider the historical placement is kept');
 }finally{setCreationPivot(null);Object.assign(state,saved);globalThis.document=originalDocument}
});

test('Unity play-mode shortcuts: Ctrl+P play, Ctrl+Shift+P pause, Ctrl+Alt+P step',()=>{
 const menu=readFileSync(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8');
 const desk=readFileSync(new URL('../js/ui/desktop-interactions.js',import.meta.url),'utf8');
 assert.match(desk,/!event\.shiftKey&&!event\.altKey&&key==='p'/);
 assert.match(menu,/byId\(event\.altKey\?'editorStep':'editorPause'\)\?\.click\(\)/);
});

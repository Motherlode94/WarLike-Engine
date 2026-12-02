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

test('new objects are named like Unity: "Cube", then "Cube (1)"',()=>{
 const saved={entities:state.entities,selected:state.selected,nextId:state.nextId,playing:state.playing},originalDocument=globalThis.document;
 const element=()=>({replaceChildren(){},append(){},classList:{toggle(){},add(){},remove(){}},setAttribute(){},addEventListener(){}});
 globalThis.document={querySelector:element,querySelectorAll:()=>[],createElement:element,dispatchEvent(){},getElementById:()=>null};
 try{
  Object.assign(state,{entities:[],selected:[],nextId:7,playing:false});
  createSceneItem('empty');createSceneItem('empty');assert.equal(createSceneItem('character'),false,'a removed kit creates nothing');
  assert.deepEqual(state.entities.map(o=>o.name),['GameObject','GameObject (1)']);
 }finally{Object.assign(state,saved);globalThis.document=originalDocument}
});

test('Transform Scale is size ÷ reference size, without rewriting stored sizes',async()=>{
 const {scaleOf,sizeForScale,scaleBase}=await import('../js/core/transform-scale.js');
 const cube={assetId:'primitive-cube',w:64,h:128,depth3d:32};
 assert.deepEqual(scaleOf(cube,'3d'),{w:1,h:2,depth3d:.5});
 assert.equal(sizeForScale(cube,'3d','w',3),192);
 assert.throws(()=>sizeForScale(cube,'3d','w',0));
 const plane={w:640,h:16,depth3d:640,scaleBase:{w:640,h:16,depth3d:640}};
 assert.deepEqual(scaleOf(plane,'3d'),{w:1,h:1,depth3d:1});
 const hero={assetId:'character-hero',w:96,h:200,depth3d:80};
 assert.deepEqual(scaleOf(hero,'3d'),{w:2,h:2,depth3d:2});
 assert.deepEqual(scaleBase({w:10,h:10},'2d'),{w:64,h:64});
 assert.deepEqual(cube,{assetId:'primitive-cube',w:64,h:128,depth3d:32},'read-only');
});

test('Unity Transform tool (Y) exists in 2D and 3D',async()=>{
 const {hitGizmo2d}=await import('../js/core/gizmos-2d.js');
 const box=[{x:0,y:0,w:0,h:0}];
 assert.equal(hitGizmo2d({x:50,y:0},box,'transform'),'x');
 assert.equal(hitGizmo2d({x:0,y:-50},box,'transform'),'y');
 assert.equal(hitGizmo2d({x:40,y:40},box,'transform'),'uniform');
 assert.equal(hitGizmo2d({x:-104,y:0},box,'transform'),'rotate');
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(html,/data-tool="transform"[^>]*>✣ Y</);
 assert.match(readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8'),/y:'transform'/);
 assert.match(readFileSync(new URL('../js/core/gizmos-3d.js',import.meta.url),'utf8'),/data-gizmo-mode':'rotate'/);
});

test('Unity Console: Collapse, Clear on Play, Error Pause, search and per-level counts',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ws=readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8');
 for(const id of ['consoleCollapse','consoleClearOnPlay','consoleErrorPause','consoleSearch','consoleInfoCount','consoleWarnCount','consoleErrorCount'])assert.match(html,new RegExp('id="'+id+'"'),id);
 assert.match(ws,/CONSOLE_PREFS='warlike\.console\.prefs\.v1'/);
 assert.doesNotMatch(ws,/localStorage\.(clear|removeItem)\(/);
 assert.match(ws,/level==='error'&&consolePrefs\.errorPause&&state\.playing/);
});

test('editor Pause freezes without the game pause menu; a game pause still shows it',async()=>{
 const {gameSession,setGamePhase,resetGameSession}=await import('../js/core/game-session.js');
 resetGameSession();setGamePhase('paused');gameSession.editorPause=true;
 setGamePhase('playing');assert.equal(gameSession.editorPause,false,'resuming clears the editor pause');
 const flow=readFileSync(new URL('../js/runtime/ui/game-flow-ui.js',import.meta.url),'utf8');
 assert.match(flow,/!\(gameSession\.phase==='paused'&&gameSession\.editorPause\)/);
 resetGameSession();
});

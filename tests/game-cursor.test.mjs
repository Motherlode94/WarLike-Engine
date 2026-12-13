import test from 'node:test';
import assert from 'node:assert/strict';
import {gameCursor,normalizeGameCursor,resetGameCursor,setGameCursor,gameCursorCss,gameCursorActive,setPointerSceneOnly} from '../js/core/pointer-state.js';
import {freshGameProject,restoreGameProject,gameProject} from '../js/core/game-project.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

test('cursor default, hotspot bounds, unknown asset and visibility',()=>{
 assert.deepEqual(normalizeGameCursor(),{assetId:'',hotspotX:0,hotspotY:0,visible:true});
 assert.deepEqual(normalizeGameCursor({assetId:'cursor-test',hotspotX:-5,hotspotY:300,visible:false}),{assetId:'cursor-test',hotspotX:0,hotspotY:127,visible:false});
 assert.equal(normalizeGameCursor({assetId:'url("bad")'}).assetId,'');
 assert.equal(gameCursorCss({assetId:'cursor-test',hotspotX:4,hotspotY:6},id=>id==='cursor-test'?'./assets/cursor.png':''),'url("./assets/cursor.png") 4 6, auto');
 assert.equal(gameCursorCss({assetId:'missing'},()=>''),'');
 assert.equal(gameCursorCss({visible:false},()=>assert.fail('hidden cursor should not resolve assets')),'none');
 assert.equal(gameCursorActive(false),false);
 try{setPointerSceneOnly(()=>true);assert.equal(gameCursorActive(true),false)}finally{setPointerSceneOnly(()=>false)}
});
test('runtime override and reset do not mutate authored project',()=>{
 const previous=structuredClone(gameProject);
 try{
  const p={...freshGameProject(),cursor:{assetId:'cursor-default',hotspotX:2,hotspotY:3,visible:true}};
  restoreGameProject(JSON.parse(JSON.stringify(p)));
  resetGameCursor(gameProject.cursor);
  setGameCursor('cursor-other',{x:8,y:9});gameCursor.visible=false;
  assert.equal(gameProject.cursor.assetId,'cursor-default');assert.equal(gameProject.cursor.visible,true);
  assert.throws(()=>setGameCursor('https://example.com/a.png',{x:0,y:0}),/invalide/);
  resetGameCursor(gameProject.cursor);assert.deepEqual(gameCursor,p.cursor);
  setGameCursor(null,{x:0,y:0});assert.equal(gameCursor.assetId,'');
  assert.deepEqual(restoreGameProject({version:1}).cursor,normalizeGameCursor());
 }finally{restoreGameProject(previous);resetGameCursor()}
});
test('WarScript can change asset and visibility using cursor API',()=>{
 const source=`using UnityEngine;
public class CursorDemo : MonoBehaviour {
 public bool hidden;
 void Start() {
  Cursor.SetCursor("cursor-test", new Vector2(4f, 6f));
  Cursor.visible = false;
  hidden = !Cursor.visible;
 }
}`;
 const entity={id:1,name:'Cursor',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'cursor',name:'CursorDemo.wls',enabled:true,unityAxes:true,values:{}}]};
 const ctx={mode:'2d',entities:[entity],project:{id:'cursor-test',scripts:[{id:'cursor',name:'CursorDemo.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set()};
 const r=new WarScriptRuntime();
 try{resetGameCursor();r.update(.02,ctx);assert.deepEqual(r.errors,[]);assert.deepEqual(gameCursor,{assetId:'cursor-test',hotspotX:4,hotspotY:6,visible:false});assert.equal(entity.warScripts[0].runtime.fields.hidden,true)}
 finally{r.stop();resetGameCursor()}
});


import {readFileSync} from 'node:fs';
test('Project settings keep all three sections out of the clipped dock toolbar',()=>{
 const source=readFileSync(new URL('../js/ui/project-create-browser.js',import.meta.url),'utf8');
 const start=source.indexOf('export function mountProjectSettingsDialog'),end=source.indexOf('export function mountProjectCreateBrowser',start);
 const listeners={};
 const node=tag=>({tag,children:[],open:false,append(...children){this.children.push(...children)},setAttribute(){},showModal(){this.open=true},close(){this.open=false}});
 const doc={createElement:node,body:node('body'),addEventListener(type,fn){listeners[type]=fn}};
 const toolbar=node('toolbar'),sections=['fonts','mixer','cursor'].map(node);
 const mount=new Function('document',source.slice(start,end).replace('export ','')+'\nreturn mountProjectSettingsDialog')(doc);
 const dialog=mount(toolbar,sections);
 assert.equal(toolbar.children.length,1);
 assert.equal(toolbar.children[0].tag,'button');
 assert.equal(doc.body.children[0],dialog);
 assert.deepEqual(dialog.children.slice(1),sections);
 toolbar.children[0].onclick();assert.equal(dialog.open,true);
 dialog.children[0].children[1].onclick();assert.equal(dialog.open,false);
 toolbar.children[0].onclick();listeners['warlike:project-opened']();assert.equal(dialog.open,false);
 toolbar.children[0].onclick();listeners['warlike:hub-auth']();assert.equal(dialog.open,false);
 assert.match(source,/mountProjectSettingsDialog\(toolbar,\[fonts,mixer,cursor\]\)/);
 assert.doesNotMatch(source,/toolbar\.append\((fonts|mixer|cursor)\)/);
});

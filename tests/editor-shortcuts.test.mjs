import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {EDITOR_SHORTCUTS,nudgeSelection2d} from '../js/ui/editor-shortcuts.js';
import {state} from '../js/core/state.js';
import {workspace} from '../js/core/workspaces.js';

test('the shortcuts table has no key bound twice',()=>{
 const seen=new Map();
 for(const [group,items] of EDITOR_SHORTCUTS)for(const [keys,label] of items)for(const key of keys.split(' · ')){assert.ok(!seen.has(key),key+' : '+seen.get(key)+' / '+label);seen.set(key,label)}
 for(const key of ['Z','X','Ctrl+Shift+V','Alt+1','Alt+7','Shift+Espace','Flèches','?'])assert.ok(seen.has(key),key);
});

test('every menu shortcut is listed in the shortcuts window',async()=>{
 const menubar=await readFile(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8');
 const listed=new Set(EDITOR_SHORTCUTS.flatMap(([,items])=>items.flatMap(([keys])=>keys.split(' · '))));
 const keys=[...menubar.matchAll(/key:'([^']+)'/g)].map(m=>m[1]);
 assert.ok(keys.length>30);for(const key of keys)assert.ok(listed.has(key),'missing in the window: '+key);
});

test('arrows nudge the 2D selection, children follow their parent once, one undo step each',async()=>{
 const previousDocument=globalThis.document,panel={replaceChildren(){},append(){}};
 globalThis.document={querySelector:sel=>sel==='#history'?panel:sel==='#undo'||sel==='#redo'?{disabled:false}:null,createElement:()=>({classList:{toggle(){}},onclick:null,textContent:''}),dispatchEvent(){return true}};
 try{
 workspace.mode='2d';state.playing=false;
 state.entities=[{id:1,name:'P',x:0,y:0,w:10,h:10},{id:2,name:'C',parentId:1,x:20,y:0,w:10,h:10},{id:3,name:'O',x:50,y:50,w:10,h:10}];
 state.selected=[1,2];
 assert.equal(nudgeSelection2d(10,0),true);
 assert.deepEqual(state.entities.map(o=>[o.x,o.y]),[[10,0],[30,0],[50,50]]);
 nudgeSelection2d(0,-1);assert.deepEqual(state.entities.map(o=>[o.x,o.y]),[[10,-1],[30,-1],[50,50]]);
 state.playing=true;assert.equal(nudgeSelection2d(1,0),false);state.playing=false;
 workspace.mode='3d';assert.equal(nudgeSelection2d(1,0),false);workspace.mode='2d';
 const {undo}=await import('../js/core/history.js');undo();assert.deepEqual(state.entities.map(o=>[o.x,o.y]),[[10,0],[30,0],[50,50]],'undo reverts one nudge');
 }finally{globalThis.document=previousDocument}
});

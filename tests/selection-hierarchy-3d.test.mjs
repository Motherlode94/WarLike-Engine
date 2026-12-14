import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ancestorChain,selectionParents,selectionDescendants,hasSelectionParent,hasSelectionChildren,climbSelection} from '../js/core/selection-hierarchy-3d.js';

// 1 root ─ 2 ─ 3 ─ 4 ; 5 root ─ 6 ; 7 alone
const scene=()=>[{id:1},{id:2,parentId:1},{id:3,parentId:2},{id:4,parentId:3},{id:5},{id:6,parentId:5},{id:7}];

test('ancestor chains stop at roots, unknown parents and cycles',()=>{
 const e=scene();
 assert.deepEqual(ancestorChain(e,4),[4,3,2,1]);assert.deepEqual(ancestorChain(e,7),[7]);assert.deepEqual(ancestorChain(e,99),[]);
 assert.deepEqual(ancestorChain([{id:1,parentId:2},{id:2,parentId:1}],1),[1,2],'a cycle ends the walk');
 assert.deepEqual(ancestorChain([{id:1,parentId:42}],1),[1],'unknown parent');
});

test('select parent replaces each object by its parent and keeps roots',()=>{
 const e=scene();
 assert.deepEqual(selectionParents(e,[4]),[3]);
 assert.deepEqual(selectionParents(e,[4,6,7]),[3,5,7]);
 assert.deepEqual(selectionParents(e,[2,3]),[1,2],'siblings in a chain each go up one level');
 assert.deepEqual(selectionParents(e,[3,4]),[2,3]);
 assert.deepEqual(selectionParents(e,[4,3,3]),[2,3],'no duplicates, entity order');
 assert.deepEqual(selectionParents(e,[99]),[]);
 assert.equal(hasSelectionParent(e,[1,5,7]),false);assert.equal(hasSelectionParent(e,[1,6]),true);
});

test('select children matches the former loop and handles cycles',()=>{
 const e=scene();
 // The historical implementation, verbatim.
 const legacy=ids=>{const set=new Set(ids);let grew=true;while(grew){grew=false;for(const o of e)if(o.parentId!=null&&set.has(o.parentId)&&!set.has(o.id)){set.add(o.id);grew=true}}return e.filter(o=>set.has(o.id)).map(o=>o.id)};
 for(const ids of [[1],[2],[5],[7],[1,5],[4],[3,6],[]])assert.deepEqual(selectionDescendants(e,ids),legacy(ids),JSON.stringify(ids));
 assert.deepEqual(selectionDescendants([{id:1,parentId:2},{id:2,parentId:1}],[1]),[1,2]);
 assert.equal(hasSelectionChildren(e,[7]),false);assert.equal(hasSelectionChildren(e,[5]),true);
});

test('double-click climbs one level at a time, then returns to the object',()=>{
 const e=scene();let state=null,selected=[4],t=1000;
 const step=()=>{const r=climbSelection(e,4,selected,state,t);state=r.state;selected=r.ids;t+=300;return selected[0]};
 assert.equal(step(),3,'first double-click: parent');
 selected=[4];assert.equal(step(),2,'the clicks re-select the leaf; the cycle still climbs');
 selected=[4];assert.equal(step(),1);
 selected=[4];assert.equal(step(),4,'past the root: back to the object');
 selected=[4];assert.equal(step(),3);
 // an old cycle expires
 state={leafId:4,levelId:2,time:0};selected=[4];assert.equal(climbSelection(e,4,selected,state,5000).ids[0],3);
 // a different object starts over
 assert.equal(climbSelection(e,6,[6],{leafId:4,levelId:2,time:4990},5000).ids[0],5);
 // a root has nowhere to climb: selection is untouched
 assert.deepEqual(climbSelection(e,7,[7],null,0).ids,[7]);
 assert.deepEqual(climbSelection(e,7,[1,2],null,0).ids,[7],'a root that was not selected becomes the selection');
});

test('the editor wires Shift+P, the menu entries and the double-click',()=>{
 const menu=readFileSync(new URL('../js/ui/unity-menubar.js',import.meta.url),'utf8');
 assert.match(menu,/action\('Sélectionner le parent',\(\)=>selectParent\(\),\(\)=>hasParent\(\),\{key:'Shift\+P'\}\)/);
 assert.match(menu,/action\('Sélectionner le parent',selectParent,hasParent\)/,'hierarchy context menu');
 assert.match(menu,/key==='p'&&!flying/);
 assert.match(readFileSync(new URL('../js/ui/editor-shortcuts.js',import.meta.url),'utf8'),/\['Shift\+P','Sélectionner le parent'\]/);
 const cam=readFileSync(new URL('../js/core/viewport-3d-editor-camera.js',import.meta.url),'utf8');
 assert.match(cam,/addEventListener\('dblclick'/);assert.match(cam,/!editorViewActive\(\)\|\|state\.playing/,'never in Play or the Game view');
});

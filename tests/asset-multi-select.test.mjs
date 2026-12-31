// Project window: several files and folders selected, filed and moved together.
import test from 'node:test';
import assert from 'node:assert/strict';
import {clickSelection,splitItems,assetItem,folderItem} from '../js/ui/asset-multi-select.js';
import {createFolder,emptyAssetFolders,moveItems,folderPath} from '../js/core/asset-user-folders.js';
const order=['f:a','f:b','a:p::1','a:p::2','a:p::3'];
test('click, Ctrl and Shift, as in a file explorer',()=>{
 let r=clickSelection(new Set(['f:a']),'a:p::1',order);assert.deepEqual([...r.selected],['a:p::1']);
 r=clickSelection(r.selected,'f:b',order,{toggle:true,anchor:r.anchor});assert.deepEqual([...r.selected].sort(),['a:p::1','f:b']);
 assert.deepEqual([...clickSelection(r.selected,'a:p::1',order,{toggle:true,anchor:r.anchor}).selected],['f:b']);
 const back=clickSelection(new Set(['a:p::3']),'f:b',order,{range:true,anchor:'a:p::3'});assert.deepEqual([...back.selected],['f:b','a:p::1','a:p::2','a:p::3'],'a range goes both ways');assert.equal(back.anchor,'a:p::3','the anchor stays');
 assert.deepEqual([...clickSelection(new Set(),'f:a',order,{range:true,anchor:'gone'}).selected],['f:a'],'no anchor: one item');
 assert.deepEqual(splitItems([folderItem('a'),assetItem('p::1')]),{assets:['p::1'],folders:['a']});
});
test('moveItems: all or nothing; a folder takes its sub-folders; files move directly into a project folder',()=>{
 let m=emptyAssetFolders();const add=(name,parent=null)=>{const r=createFolder(m,name,parent);assert.ok(r.ok,r.error);m=r.model;return r.id};
 const a=add('A'),b=add('B',a),c=add('C'),d=add('D');
 const r=moveItems(m,{assets:['p::1','p::2'],folders:[a,b,d]},c);assert.ok(r.ok);assert.equal(r.folders,2,'B moves with A');assert.equal(folderPath(r.model,b),'C / A / B');assert.deepEqual(r.model.items,{'p::1':c,'p::2':c});
 const before=JSON.stringify(m);assert.equal(moveItems(m,{assets:['p::1'],folders:[d,a]},b).ok,false,'A cannot go into its own sub-folder');assert.equal(JSON.stringify(m),before);
 const s=moveItems(m,{assets:['p::1'],folders:[a]},'project-scripts');assert.ok(s.ok);assert.equal(folderPath(s.model,b),'Scripts / A / B');assert.deepEqual(s.model.items,{'p::1':'project-scripts'});
 assert.deepEqual(moveItems(r.model,{assets:['p::1'],folders:[a]},null).model.items,{'p::2':c},'the root releases a file');
});

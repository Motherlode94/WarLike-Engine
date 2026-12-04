// Drag-and-drop parity with the Unity manual (Hierarchy, Create prefabs):
// asset → Hierarchy, GameObject → Project (prefab), Set as first / last sibling.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setSiblingEdge,canSetSibling} from '../js/core/editor-sibling-order.js';
import {dropAssetInHierarchy,entityFromLibraryAsset,draggedRoots} from '../js/ui/asset-hierarchy-drop.js';
import {catalog} from '../js/assets/catalog.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const scene=()=>[{id:1,name:'Parent',x:0,y:0,w:10,h:10},{id:2,name:'A',parentId:1,x:0,y:0,w:10,h:10},{id:3,name:'B',parentId:1,x:0,y:0,w:10,h:10,keep:{legacy:true}},{id:4,name:'B child',parentId:3,x:0,y:0,w:10,h:10},{id:5,name:'C',parentId:1,x:0,y:0,w:10,h:10},{id:6,name:'Root',x:0,y:0,w:10,h:10}];
const order=entities=>entities.filter(o=>o.parentId===1).map(o=>o.name).join(',');

test('Set as first / last sibling moves the object with its children, only among parented objects',()=>{
 const before=scene();
 assert.equal(canSetSibling(before,[6],'first'),false,'Unity: not available without a parent');
 assert.equal(canSetSibling(before,[2],'first'),false,'already first');assert.equal(canSetSibling(before,[5],'last'),false,'already last');
 const first=setSiblingEdge(before,[3],'first');
 assert.equal(first.changed,true);assert.equal(order(first.entities),'B,A,C');
 const ids=first.entities.map(o=>o.id);assert.equal(ids.indexOf(4),ids.indexOf(3)+1,'the child travels with its parent');
 assert.deepEqual(first.entities.find(o=>o.id===3).keep,{legacy:true},'unknown data preserved');
 assert.equal(first.entities.length,before.length);assert.equal(order(before),'A,B,C','input scene is not mutated');
 const last=setSiblingEdge(first.entities,[3],'last');assert.equal(order(last.entities),'A,C,B');
 const many=setSiblingEdge(before,[3,5],'first');assert.equal(order(many.entities),'B,C,A','multi-selection keeps its relative order');
 assert.equal(setSiblingEdge(before,[2,6],'last').changed,false,'mixed parents are refused');
 assert.equal(first.entities.every(o=>o.parentId===before.find(b=>b.id===o.id).parentId),true,'no parent changed');
});

test('library asset dropped on the Hierarchy creates the object, as a child on a row',()=>{
 const id3d='primitive-cube',base=scene();
 const root=dropAssetInHierarchy(base,7,id3d,{mode:'3d'});
 assert.equal(root.entities.length,base.length+1);assert.equal(root.nextId,8);assert.deepEqual(root.selected,[7]);
 assert.equal(root.entity.assetId,id3d);assert.equal(root.entity.parentId??null,null);
 const child=dropAssetInHierarchy(base,7,id3d,{mode:'3d',parentId:3});
 assert.equal(child.entities.find(o=>o.id===7).parentId,3);
 const again=dropAssetInHierarchy(root.entities,8,id3d,{mode:'3d'});
 assert.notEqual(again.entity.name,root.entity.name,'Unity-style unique name');
 let placed=0;dropAssetInHierarchy(base,7,id3d,{mode:'3d',place:()=>placed++});assert.equal(placed,1,'placed at the Scene view pivot');
 assert.throws(()=>dropAssetInHierarchy(base,7,'no-such-asset',{mode:'3d'}),/Asset absent/);
 assert.throws(()=>dropAssetInHierarchy(base,7,id3d,{mode:'3d',parentId:99}),/Parent/);
 assert.equal(base.length,6,'a refused drop leaves the scene untouched');
 const sprite=catalog[0];const o=entityFromLibraryAsset(sprite.id,9,'2d');
 assert.deepEqual([o.type,o.assetId,o.w,o.h],['prefab',sprite.id,sprite.width,sprite.height],'same format as a Scene view drop');
 assert.equal(entityFromLibraryAsset(sprite.id,9,'3d'),null,'a 2D asset is refused in a 3D project');
});

test('dragging a parent with its child to the Project window makes one prefab root',()=>{
 assert.deepEqual(draggedRoots(scene(),[3,4,6]).map(o=>o.id),[3,6]);
});

test('editor wiring: drop targets, shared prefab command, context menu',()=>{
 const drop=read('js/ui/asset-hierarchy-drop.js'),menu=read('js/ui/unity-menubar.js'),prefabs=read('js/ui/inspector-prefabs.js');
 assert.match(drop,/closest\?\.\('#objects'\)/);assert.match(drop,/closest\?\.\('#projectPanel'\)/);
 assert.match(drop,/payload\.context!==context\(\)/,'a drag from another scene is refused');
 assert.match(prefabs,/export function createLinkedPrefab/);assert.equal(prefabs.match(/savePrefabHierarchy\(owner/g).length,2,'one shared creation path + Save composition');
 assert.match(read('js/ui/project-create-browser.js'),/installAssetHierarchyDrops\(\)/);
 for(const entry of ['Placer en premier frère','Placer en dernier frère'])assert.ok(menu.includes("'"+entry+"'"),entry);
 assert.doesNotMatch(menu,/state\.entities\s*=/);
 assert.doesNotMatch(drop,/localStorage\.(clear|removeItem)/);
});

test('asset creation rejects an occupied ID without mutating the scene',()=>{
 const base=scene(),before=structuredClone(base);
 assert.throws(()=>dropAssetInHierarchy(base,3,'primitive-cube',{mode:'3d'}),/Identifiants/);
 assert.deepEqual(base,before);
});

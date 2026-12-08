import test from 'node:test';
import assert from 'node:assert/strict';
import {captureEditorTransforms,restoreEditorTransforms} from '../js/core/editor-transform-snapshot.js';

test('cancellation restores selected subtrees, matrices and absent transform fields only',()=>{
 const all=[{id:1,x:10,w:20},{id:2,parentId:1,x:30,worldMatrix3d:Array(16).fill(1),metadata:{keep:true}},{id:3,parentId:2,x:40},{id:4,x:50}];
 const before=structuredClone(all),saved=captureEditorTransforms(all,[1,2]);
 all[0].x=100;all[0].rotation=45;all[1].worldMatrix3d[0]=9;all[2].x=200;all[3].x=300;all[1].metadata.note='outside transform';
 restoreEditorTransforms(all,saved);
 assert.deepEqual(all[0],before[0]);assert.deepEqual(all[2],before[2]);assert.deepEqual(all[1].worldMatrix3d,before[1].worldMatrix3d);
 assert.equal(all[1].metadata.note,'outside transform');assert.equal(all[3].x,300);
 const restored=structuredClone(all);restoreEditorTransforms(all,saved);assert.deepEqual(all,restored);
});

test('rollback cannot resurrect removed objects or overwrite another project with reused ids',()=>{
 const old={id:1,x:10},saved=captureEditorTransforms([old],[1]),replacement={id:1,x:500};
 restoreEditorTransforms([replacement],saved);assert.deepEqual(replacement,{id:1,x:500});
 restoreEditorTransforms([],saved);
});

test('subtree traversal terminates for stale ids, duplicate selection and a malformed cycle',()=>{
 const a={id:1,parentId:2,x:10},b={id:2,parentId:1,x:20};
 const snapshot=captureEditorTransforms([a,b],[1,1,99]);assert.equal(snapshot.length,2);
 a.x=30;b.x=40;restoreEditorTransforms([a,b],snapshot);assert.deepEqual([a.x,b.x],[10,20]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {planEditorCreation} from '../js/core/editor-creation-plan.js';
test('creation preserves existing objects and selects the new root',()=>{
 const existing=[{id:1}],created=[{id:2},{id:3,parentId:2}];
 assert.deepEqual(planEditorCreation(existing,4,created,2),{entities:[...existing,...created],nextId:4,selected:[2]});
 assert.equal(existing.length,1);
});
test('creation rejects duplicate IDs, missing root and invalid counter',()=>{
 for(const [items,root,next] of [[[{id:1}],1,2],[[{id:2},{id:2}],2,3],[[{id:2}],3,4],[[{id:2}],2,2]]){
  assert.throws(()=>planEditorCreation([{id:1}],next,items,root));
 }
});
test('creation rejects scene overflow',()=>{
 assert.throws(()=>planEditorCreation(Array.from({length:10000},(_,i)=>({id:i+1})),10002,[{id:10001}],10001));
});

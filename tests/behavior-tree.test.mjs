import test from 'node:test';
import assert from 'node:assert/strict';
import {createBehaviorTree,TreeStatus as S} from '../js/core/behavior-tree.js';
const root={id:'root',kind:'sequence',children:[{id:'a',kind:'condition',key:'ready'},{id:'b',kind:'action',key:'work'}]};
test('sequence resumes running child',()=>{let calls=0,checks=0;const t=createBehaviorTree(root,{condition:()=>{checks++;return true},action:()=>++calls===1?S.RUNNING:S.SUCCESS});assert.equal(t.tick(),S.RUNNING);assert.equal(t.tick(),S.SUCCESS);assert.equal(checks,1);});
test('false condition prevents action',()=>{const t=createBehaviorTree(root,{action:()=>{throw Error('unexpected')}});assert.equal(t.tick(),S.FAILURE);});
test('duplicate IDs rejected',()=>{assert.throws(()=>createBehaviorTree({...root,children:[root.children[0],root.children[0]]}));});

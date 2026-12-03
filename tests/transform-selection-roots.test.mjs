import test from 'node:test';
import assert from 'node:assert/strict';
import {transformSelectionRoots} from '../js/core/input.js';
test('selected descendants are not transformed twice',()=>{const e=[{id:1},{id:2,parentId:1},{id:3,parentId:2},{id:4}];assert.deepEqual(transformSelectionRoots(e,[3,1,2,4]),[1,4]);assert.deepEqual(transformSelectionRoots(e,[3,2]),[2]);assert.deepEqual(transformSelectionRoots(e,[3,4,99]),[3,4]);});

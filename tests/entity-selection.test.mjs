import test from 'node:test';
import assert from 'node:assert/strict';
import {queryEntitiesInRect,combineEntitySelection} from '../js/core/entity-selection.js';
const e=[{id:1,x:0,y:0,w:4,h:4},{id:2,x:3,y:3,w:4,h:4},{id:3,x:0,y:0,w:2,h:2,enabled:false}];
test('intersection and containment differ',()=>{assert.deepEqual(queryEntitiesInRect(e,{x:0,y:0,w:5,h:5}),[1,2]);assert.deepEqual(queryEntitiesInRect(e,{x:5,y:5,w:-5,h:-5},{contained:true}),[1]);});
test('filters and custom projection',()=>{assert.deepEqual(queryEntitiesInRect(e,{x:0,y:0,w:10,h:10},{filter:o=>o.id===2}),[2]);});
test('selection set operations are immutable',()=>{const a=[1,2];assert.deepEqual(combineEntitySelection(a,[2,3],'toggle'),[1,3]);assert.deepEqual(a,[1,2]);});

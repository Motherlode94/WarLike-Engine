import test from 'node:test';
import assert from 'node:assert/strict';
import {hierarchyClickSelection,resetHierarchyAnchor} from '../js/core/hierarchy-selection.js';

test('Hierarchy: click, Ctrl / Cmd and Shift select as in Unity', () => {
 resetHierarchyAnchor();const rows=[1,2,3,4,5,6];
 let s=hierarchyClickSelection([],2,rows);assert.deepEqual(s,[2]);
 s=hierarchyClickSelection(s,5,rows,{range:true});assert.deepEqual(s,[2,3,4,5],'Shift: the range from the last click');
 s=hierarchyClickSelection(s,1,rows,{range:true});assert.deepEqual(s,[1,2],'the anchor stays on 2');
 s=hierarchyClickSelection(s,6,rows,{toggle:true});assert.deepEqual(s,[1,2,6],'Ctrl adds');
 s=hierarchyClickSelection(s,1,rows,{toggle:true});assert.deepEqual(s,[2,6],'Ctrl removes');
 s=hierarchyClickSelection(s,4,rows,{toggle:true,range:true});assert.deepEqual(s,[2,6,1,3,4],'Ctrl + Shift adds the range from the last click (1) to 4');
});
test('Hierarchy: Shift with no anchor on screen selects only the clicked object', () => {
 resetHierarchyAnchor();
 assert.deepEqual(hierarchyClickSelection([9],3,[1,2,3],{range:true}),[3]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {activeGizmoObject3d} from '../js/core/scene-editing-3d-tools.js';

test('active gizmo uses selection order across differently rotated objects and reordered storage',()=>{
 const a={id:1,rotation:0},b={id:2,rotation:90};
 assert.equal(activeGizmoObject3d([a,b],[1,2]),b);
 assert.equal(activeGizmoObject3d([b,a],[1,2]),b);
 assert.equal(activeGizmoObject3d([a,b],[2,1]),a);
});

test('removed or excluded active candidates fall back to the last surviving selection',()=>{
 const a={id:1},b={id:2};
 assert.equal(activeGizmoObject3d([a,b],[1,2,99]),b);
 assert.equal(activeGizmoObject3d([a],[1,2]),a);
 assert.equal(activeGizmoObject3d([a,b],[]),null);
 assert.equal(activeGizmoObject3d([a,b],[99]),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {roadGizmoSpline} from '../js/core/gizmos-3d.js';
import {createRoadSpline} from '../js/core/gaia-road-spline.js';
test('road gizmo edits spline in metres without mutating source',()=>{
 const road=createRoadSpline([{x:0,z:0},{x:4,z:0}]);
 assert.deepEqual(roadGizmoSpline(road,{axis:'z',mode:'move',amount:2}).points,[{x:0,z:2},{x:4,z:2}]);
 assert.deepEqual(road.points,[{x:0,z:0},{x:4,z:0}]);
 assert.equal(roadGizmoSpline(road,{axis:'y',mode:'move',amount:20}).elevationOffset,10);
 const rotated=roadGizmoSpline(road,{axis:'y',mode:'rotate',angle:90,pivot:[0,0,0]});
 assert.ok(Math.abs(rotated.points[1].x)<1e-8);
 assert.ok(Math.abs(rotated.points[1].z-4)<1e-8);
 assert.throws(()=>roadGizmoSpline(road,{axis:'x',mode:'scale'}));
});

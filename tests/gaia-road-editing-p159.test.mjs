// #159 — Road Editor: actions behind the Inspector card (move a point, remove one, move the whole road, height over
// Gaia), the footprint kept in step, and the streetscape settings shared by the Gaia toolbar and the Inspector.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadSpline,roadSplineEntity,editRoadSpline,setRoadEntitySpline,roadFootprint} from '../js/core/gaia-road-spline.js';
import {ROAD_STREETSCAPE_FIELDS,setRoadStreetscape} from '../js/core/gaia-road-streetscape.js';

const road=()=>createRoadSpline([{x:-6,z:-1},{x:0,z:-2},{x:3,z:-4}],{width:6});

test('road edits: translate, remove (two points stay), elevation, all checked', () => {
 const r=road();
 assert.deepEqual(editRoadSpline(r,{action:'translate',dx:2,dz:-1}).points,[{x:-4,z:-2},{x:2,z:-3},{x:5,z:-5}]);
 assert.deepEqual(r.points[0],{x:-6,z:-1},'the original is not touched');
 const two=editRoadSpline(r,{action:'remove',index:1});assert.equal(two.points.length,2);
 assert.throws(()=>editRoadSpline(two,{action:'remove',index:0}),/two control points/);
 assert.throws(()=>editRoadSpline(r,{action:'remove',index:9}),/control point/);
 assert.equal(editRoadSpline(r,{action:'elevation',elevationOffset:.4}).elevationOffset,.4);
 assert.throws(()=>editRoadSpline(r,{action:'elevation',elevationOffset:20}),/geometry/);
 assert.throws(()=>editRoadSpline(r,{action:'translate',dx:NaN}),/translation/);
});

test('road entity: footprint follows every edit (64 units per metre)', () => {
 const e=roadSplineEntity(5,road());assert.deepEqual({x:e.x,y:e.y,w:e.w,h:e.h},roadFootprint(road()));
 setRoadEntitySpline(e,editRoadSpline(e.roadSpline,{action:'translate',dx:10,dz:0}));
 assert.equal(e.x,(-6+10-3)*64);assert.equal(e.w,(3-(-6)+6)*64);assert.equal(e.roadSpline.points[0].x,4);
 assert.throws(()=>setRoadEntitySpline(e,{schema:'x'}),/Invalid/);
});

test('streetscape settings: one list, limits enforced, unchanged value reported', () => {
 assert.deepEqual(ROAD_STREETSCAPE_FIELDS.map(f=>f.key),['sidewalkWidth','curbHeight','stripeWidth']);
 const e=roadSplineEntity(5,road());
 assert.equal(setRoadStreetscape(e,'sidewalkWidth',2.5),true);assert.equal(e.roadStreetscape3d.sidewalkWidth,2.5);
 assert.equal(setRoadStreetscape(e,'sidewalkWidth',2.5),false,'unchanged');assert.equal(setRoadStreetscape(e,'curbHeight',.12),false,'default');
 assert.equal(setRoadStreetscape(e,'curbHeight',9),false,'out of range');assert.equal(e.roadStreetscape3d.curbHeight,undefined);
 assert.throws(()=>setRoadStreetscape(e,'laser',1),/Unknown/);
});

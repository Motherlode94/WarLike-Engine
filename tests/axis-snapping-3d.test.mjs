// MAN.05: corner, edge and surface snapping of the move handle, without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import {drawnBoxCorners3d,boxSnapFeature3d,axisSnapDistance3d} from '../js/core/scene-graph-v2.js';

const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-9,`${label} ${a} ≠ ${b}`);
const box=(x,y,z,w=1,h=1,d=1)=>({x,y,z,w,h,d}),corners=(b,o={})=>drawnBoxCorners3d(o,b);
test('corners of a box: turned, then through the hierarchy correction',()=>{
 const flat=corners(box(2,1,3,4,2,6));assert.equal(flat.length,8);near(Math.min(...flat.map(p=>p[0])),0);near(Math.max(...flat.map(p=>p[2])),6);
 near(Math.max(...corners(box(0,0,0),{rotation:45}).map(p=>p[0])),Math.SQRT1_2);
 const moved=corners(box(0,0,0),{worldMatrix3d:[2,0,0,0,0,1,0,0,0,0,1,0,5,0,0,1],matrixReference3d:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]});near(Math.max(...moved.map(p=>p[0])),6);
});
test('a primitive gives its corners and edges only within the radius',()=>{
 const c=corners(box(0,0,0)),hit={point:[.5,.42,.45],normal:[1,0,0]};
 assert.deepEqual(boxSnapFeature3d(hit,c,'vertex').point,[.5,.5,.5]);
 const edge=boxSnapFeature3d({...hit,point:[.5,.45,.1]},c,'edge');edge.point.forEach((v,i)=>near(v,[.5,.5,.1][i]));assert.equal(edge.snapKind,'edge');
 const far={point:[.5,0,0],normal:[1,0,0]};assert.equal(boxSnapFeature3d(far,c,'vertex'),far);assert.equal(boxSnapFeature3d(far,c,'grid'),far);
});
test('surface: contact on the visible side, from both directions; a surface parallel to the axis is not reached',()=>{
 const c=corners(box(0,.5,0));
 near(axisSnapDistance3d(c,[1,0,0],{point:[3,1,0],normal:[-1,0,0]},'surface'),2.5);
 near(axisSnapDistance3d(c,[1,0,0],{point:[-3,1,0],normal:[1,0,0]},'surface'),-2.5);
 near(axisSnapDistance3d(c,[0,1,0],{point:[0,2,0],normal:[0,1,0]},'surface'),2,'on top');
 assert.equal(axisSnapDistance3d(c,[1,0,0],{point:[3,0,0],normal:[0,1,0]},'surface'),null);assert.equal(axisSnapDistance3d(c,[1,0,0],null,'surface'),null);
});
test('corner and edge: the nearest corner of the object comes level; without a feature the pointer decides',()=>{
 const c=corners(box(0,.5,0)),hit={point:[4,2,0],snapKind:'vertex'};
 near(axisSnapDistance3d(c,[0,1,0],hit,'vertex',.9),1,'top level');near(axisSnapDistance3d(c,[0,1,0],hit,'vertex',1.8),2,'base level');
 assert.equal(axisSnapDistance3d(c,[0,1,0],{point:[4,2,0]},'vertex',.9),null);assert.equal(axisSnapDistance3d(c,[0,1,0],hit,'edge',.9),null);
});

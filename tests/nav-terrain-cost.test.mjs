import test from 'node:test';
import assert from 'node:assert/strict';
import {findPath} from '../js/core/pathfinding.js';
import {navSurfaceFactor,navTravelFactor,navTravelCost} from '../js/core/nav-mesh-agent.js';
const terrain=(paint,heights=Array(9).fill(0))=>({elevation3d:0,terrainHeightfield:{schema:'warlike.terrain.heightfield.v1',resolution:3,size:4,height:4,offsetX:0,offsetZ:0,heights,paint:Array(9).fill(paint)}});
test('NAV.07 surface slows movement and unknown surfaces keep legacy speed',()=>{
 const a={x:0,y:0},b={x:64,y:0};
 assert.equal(navSurfaceFactor([terrain('snow')],a),.55);
 assert.equal(navTravelFactor([terrain('sand')],a,b),.65);
 assert.equal(navSurfaceFactor([terrain('unknown')],a),1);
 assert.equal(navSurfaceFactor([],a),1);
 assert.ok(navTravelCost([terrain('mud')],a,b)>navTravelCost([terrain('grass')],a,b));
});
test('NAV.07 slope increases traversal cost',()=>{
 const t=terrain('grass',[0,.2,.4,0,.2,.4,0,.2,.4]);
 assert.ok(navTravelCost([t],{x:-64,y:0},{x:64,y:0})>1);
});
test('NAV.07 weighted A* chooses a longer but cheaper route',()=>{
 const a={x:16,y:16},b={x:144,y:16};
 const cost=(p,q)=>p.y===16&&q.y===16?10:1;
 const path=findPath(a,b,[],{cellSize:32,edgeCost:cost});
 assert.ok(path.length>0);assert.ok(path.some(p=>p.y!==16));assert.deepEqual(path.at(-1),b);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpatialIndex3d} from '../js/core/spatial-index-3d.js';
test('radius exact filtering after broadphase',()=>{const a={id:1,x:0,y:0,w:8,h:8},b={id:2,x:50,y:50,w:8,h:8};assert.deepEqual(createSpatialIndex3d([a,b]).queryRadius({x:0,y:0},20).map(h=>h.entity.id),[1]);});
test('nearest query uses bounds and optional altitude',()=>{const a={id:1,x:0,y:0,w:8,h:8,elevation3d:4},b={id:2,x:10,y:0,w:8,h:8};const i=createSpatialIndex3d([a,b]);assert.equal(i.queryRadius({x:0,y:0,z:0},30,{vertical:true,limit:1})[0].entity,b);});
test('invalid radius rejected, filters honored',()=>{const i=createSpatialIndex3d([{id:1,x:0,y:0}]);assert.throws(()=>i.queryRadius({x:0,y:0},-1));assert.deepEqual(i.queryRadius({x:0,y:0},10,{filter:()=>false}),[]);});

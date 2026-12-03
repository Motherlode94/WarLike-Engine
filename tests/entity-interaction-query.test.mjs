import test from 'node:test';
import assert from 'node:assert/strict';
import {queryEntityInteraction} from '../js/core/interaction-range.js';
const a={id:1,x:0,y:0,w:32,h:32},b={id:2,x:128,y:0,w:32,h:32};
test('explicit query returns metric distance without requiring gameplay components',()=>{assert.deepEqual(queryEntityInteraction(a,b,[a,b],{mode:'2d',maxDistance:2}),{distance:2,blocked:false,inRange:true,accessible:true});});
test('range and obstruction can be queried independently',()=>{const wall={id:3,x:64,y:0,w:32,h:64,solid2d:true};const r=queryEntityInteraction(a,b,[a,b,wall],{mode:'2d',maxDistance:3});assert.equal(r.inRange,true);assert.equal(queryEntityInteraction(a,b,[a,b,wall],{mode:'2d',maxDistance:3,checkObstruction:false}).blocked,false);assert.equal(queryEntityInteraction(a,b,[a,b],{mode:'2d',maxDistance:1}).accessible,false);});
test('invalid inputs rejected without mutation',()=>{const before=JSON.stringify(a);assert.equal(queryEntityInteraction(a,a,[a]),null);assert.equal(queryEntityInteraction(a,b,[a,b],{maxDistance:-1}),null);assert.equal(JSON.stringify(a),before);});

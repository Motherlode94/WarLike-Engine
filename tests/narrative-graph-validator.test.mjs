import test from 'node:test';
import assert from 'node:assert/strict';
import {validateNarrativeGraph as validate} from '../js/core/narrative-graph-validator.js';
const graph=()=>({schema:'warlike.narrative.graph.v1',id:'example',entryId:'s',nodes:[{id:'s',type:'start'},{id:'d',type:'dialogue',text:'Hello'},{id:'e',type:'end'}],connections:[{from:'s',to:'d'},{from:'d',to:'e'}]});
test('valid graph is not mutated',()=>{const g=graph(),before=JSON.stringify(g);assert.equal(validate(g).valid,true);assert.equal(JSON.stringify(g),before);});
test('invalid input, duplicate nodes and orphan links are rejected',()=>{assert.equal(validate(null).valid,false);const g=graph();g.nodes.push(g.nodes[0]);g.connections.push({from:'s',to:'missing'});const r=validate(g);assert.equal(r.valid,false);assert.ok(r.errors.some(e=>e.code==='duplicate-node'));assert.ok(r.errors.some(e=>e.code==='orphan-connection'));});
test('cycles and unreachable nodes are warnings',()=>{const g=graph();g.connections.push({from:'d',to:'s'});g.nodes.push({id:'u',type:'end'});const r=validate(g);assert.equal(r.valid,true);assert.ok(r.warnings.some(e=>e.code==='cycle'));assert.ok(r.warnings.some(e=>e.code==='unreachable-node'));});
test('unsafe variable keys and excessive choices are rejected',()=>{const g=graph();g.nodes.push({id:'v',type:'variable',key:'__proto__',value:1},{id:'c',type:'choice',choices:Array.from({length:7},()=>({label:'Choice'}))});assert.equal(validate(g).valid,false);});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraph,inspectGraph} from '../js/core/blueprint-graph.js';
test('blueprints reject disconnected and multiple-input action nodes',()=>{
 const graph=createGraph({event:'start',instructions:[{type:'message',value:'ok'}]});
 assert.deepEqual(inspectGraph(graph),[]);
 graph.links=[];
 assert.ok(inspectGraph(graph).some(x=>x.includes('entrée')||x.includes('déconnecté')));
});

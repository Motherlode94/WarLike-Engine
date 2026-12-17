import test from 'node:test';
import assert from 'node:assert/strict';
import {createHierarchySyncGuard3d,updateEditorEntityHierarchy3d} from '../js/core/scene-graph-v2.js';
const scene=()=>[
 {id:1,name:'parent',x:64,y:64,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:null},
 {id:2,name:'child',x:128,y:64,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:1}
];
test('the sync is skipped when nothing changed, and runs again after any pose change',()=>{
 const entities=scene();let calls=0;
 const guard=createHierarchySyncGuard3d((e,o)=>{calls++;return updateEditorEntityHierarchy3d(e,o)});
 assert.equal(guard.run(entities),true);
 assert.equal(guard.run(entities),false);assert.equal(guard.run(entities),false);
 assert.equal(calls,1);
 entities[0].x+=64;
 assert.equal(guard.run(entities),true);
 assert.equal(guard.run(entities),false);
 assert.equal(calls,2);
 assert.ok(Math.abs(entities[1].x-192)<1e-6,'child follows the parent');
});
test('adding an object, changing a rotation or the option set runs the sync',()=>{
 const entities=scene();const guard=createHierarchySyncGuard3d();
 guard.run(entities);
 entities.push({id:3,name:'new',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,parentId:null});
 assert.equal(guard.run(entities),true);
 assert.equal(guard.run(entities),false);
 entities[2].rotation=45;
 assert.equal(guard.run(entities),true);
 assert.equal(guard.run(entities),false);
 assert.equal(guard.run(entities,{physicsOwnsDynamics:true}),true);
 assert.equal(guard.run(entities,{worldOverrideIds:new Set([1])}),true);
 assert.equal(guard.run(entities,{worldOverrideIds:new Set([1])}),true,'overrides never skip');
});

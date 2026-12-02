import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultInputActions,resolveInputKeys,inspectInputActions} from '../js/core/input-actions.js';
import {readFileSync} from 'node:fs';
import {componentChoices,addObjectComponent,removeObjectComponent,resetObjectComponent} from '../js/core/component-definitions.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
import {inspectRuntimeCompatibility} from '../js/core/runtime-capabilities.js';

const actor=(id,x=0,y=0)=>({id,name:'Actor'+id,type:'mesh3d',x,y,w:32,h:64,depth3d:32,elevation3d:0,collision3d:true});
test('P2 Input Actions: additional and replacement bindings affect only the controlled object',()=>{
 const a=actor(1);a.inputActions={...defaultInputActions(),forward:'i',jump:'j',replaceDefaults:true};
 const physical=new Set(['i','j']);
 const mapped=resolveInputKeys(a,physical);
 assert.equal(mapped.has('w'),true);
 assert.equal(mapped.has('space'),true);
 assert.deepEqual([...physical],['i','j'],'physical input must remain unchanged');
 assert.equal(resolveInputKeys(a,new Set(['w'])).has('w'),false,'replacement disables legacy forward for this actor');
 const b=actor(2);
 assert.equal(resolveInputKeys(b,new Set(['w'])).has('w'),true,'no mapping leaves controls untouched');
 assert.deepEqual(inspectInputActions(a.inputActions),[]);
 assert.ok(inspectInputActions({...a.inputActions,forward:';'}).length);
});
test('P2: Input Actions and NavMesh components are data components, not prefabs',()=>{
 for(const mode of ['2d','3d'])assert.ok(componentChoices(mode).some(d=>d.id==='inputActions'));
 assert.ok(componentChoices('3d').some(d=>d.id==='navMeshObstacle'));
 const a=actor(3);
 for(const id of ['inputActions','navMeshObstacle'])assert.equal(addObjectComponent(a,id,'3d'),true);
 assert.equal(a.type,'mesh3d');
 a.inputActions.forward='i';
 const snapshot=structuredClone(a);
 const restored=runtimeEntities(canonicalScene([a]))[0];
 for(const id of ['inputActions','navMeshObstacle'])assert.deepEqual(restored[id],a[id]);
 assert.deepEqual(a,snapshot,'serialization cannot modify authored entity');
 assert.equal(resetObjectComponent(a,'inputActions'),true);
 assert.equal(a.inputActions.forward,'w,z,arrowup');
 assert.equal(removeObjectComponent(a,'navMeshObstacle'),true);
});



import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectorSnapshot,changedInspectorPaths} from '../js/ui/inspector-reactivity.js';

test('unchanged selected data has no invalidation and snapshots never mutate it',()=>{
 const objects=[{id:1,x:4,rigidbody3d:{mass:3,enabled:false},unknown:{keep:['a',7]}}],before=JSON.stringify(objects);
 const a=inspectorSnapshot(objects),b=inspectorSnapshot(objects);
 assert.deepEqual(changedInspectorPaths(a,b),[]);assert.equal(JSON.stringify(objects),before);
 assert.deepEqual(a.paths.get(objects[0].rigidbody3d),[0,'rigidbody3d']);
});
test('a scalar change identifies its exact property and leaves unrelated components alone',()=>{
 const objects=[{id:1,x:4,rigidbody3d:{mass:3,enabled:false}}],a=inspectorSnapshot(objects);
 objects[0].rigidbody3d.mass=9;
 assert.deepEqual(changedInspectorPaths(a,inspectorSnapshot(objects)),[{path:[0,'rigidbody3d','mass'],replacement:false,structural:false}]);
});
test('equal-valued replacement data still invalidates callbacks bound to old objects',()=>{
 const objects=[{id:1,rigidbody3d:{mass:3}}],a=inspectorSnapshot(objects);
 objects[0].rigidbody3d={mass:3};
 assert.deepEqual(changedInspectorPaths(a,inspectorSnapshot(objects)),[{path:[0,'rigidbody3d'],replacement:true,structural:false}]);
});
test('component removal, addition and scalar type changes are structural',()=>{
 const objects=[{id:1,rigidbody3d:{mass:3}}],a=inspectorSnapshot(objects);
 delete objects[0].rigidbody3d;
 assert.ok(changedInspectorPaths(a,inspectorSnapshot(objects)).some(c=>c.structural&&c.replacement&&c.path[1]==='rigidbody3d'));
 const b=inspectorSnapshot(objects);objects[0].collider3d={shape:'box'};
 assert.ok(changedInspectorPaths(b,inspectorSnapshot(objects)).some(c=>c.structural&&c.path[1]==='collider3d'));
 const c=inspectorSnapshot(objects);objects[0].id='1';
 assert.ok(changedInspectorPaths(c,inspectorSnapshot(objects)).some(c=>c.structural&&c.path[1]==='id'));
});
test('runtime caches do not invalidate authoring cards, including script collections',()=>{
 const objects=[{id:1,_frame:1,webScripts:[{scriptId:'test',values:{speed:4},runtime:{time:1}}]}],a=inspectorSnapshot(objects);
 objects[0]._frame=2;objects[0].webScripts[0].runtime.time=7;
 assert.deepEqual(changedInspectorPaths(a,inspectorSnapshot(objects)),[]);
 objects[0].webScripts[0].values.speed=8;
 assert.ok(changedInspectorPaths(a,inspectorSnapshot(objects)).some(c=>c.path[1]==='webScripts'));
});
test('empty objects and serialized arrays cannot alias string properties',()=>{
 const objects=[{id:1,a:{},b:[]}],before=inspectorSnapshot(objects);objects[0].a='{}';objects[0].b='[]';
 const changes=changedInspectorPaths(before,inspectorSnapshot(objects));
 assert.ok(changes.some(c=>c.path[1]==='a'&&c.structural));assert.ok(changes.some(c=>c.path[1]==='b'&&c.structural));
});

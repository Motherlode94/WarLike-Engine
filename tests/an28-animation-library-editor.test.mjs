import test from 'node:test';
import assert from 'node:assert/strict';
import {animationSceneModelIds} from '../js/ui/project-create-browser.js';

test('AN.28 catalogue scans unique current-scene model IDs without changing the scene',()=>{
 const scene=[{id:1,model3dId:'model-a'},{id:2,model3dId:'model-a'},{id:3,model3dId:'model-b'},{id:4},{id:5,model3dId:''},{id:6,model3dId:123}];
 const before=structuredClone(scene);
 assert.deepEqual(animationSceneModelIds(scene),['model-a','model-b']);
 assert.deepEqual(scene,before);
 assert.deepEqual(animationSceneModelIds([]),[]);
});

test('AN.28 includes registered GLB assetId fallback without treating primitive assets as models',()=>{
 const registered=id=>['legacy-glb','other-glb'].includes(id);
 const scene=[{assetId:'legacy-glb'},{model3dId:'legacy-glb'},{assetId:'primitive-cube'},{model3dId:'explicit-missing',assetId:'other-glb'},{assetId:'other-glb'}];
 assert.deepEqual(animationSceneModelIds(scene,registered),['legacy-glb','explicit-missing','other-glb']);
});

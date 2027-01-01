import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseAnimatedLod3d,compatibleAnimatedLod3d} from '../js/core/instancing-3d.js';
test('hysteresis and explicit opt-in',()=>{
 const levels=[{modelId:'low',maxRadiusPixels:20},{modelId:'medium',maxRadiusPixels:50}];
 assert.equal(chooseAnimatedLod3d(undefined,10),null);
 assert.equal(chooseAnimatedLod3d(levels,100),null);
 assert.equal(chooseAnimatedLod3d(levels,40),'medium');
 assert.equal(chooseAnimatedLod3d(levels,52,'medium'),'medium');
 assert.equal(chooseAnimatedLod3d(levels,56,'medium'),null);
 assert.equal(chooseAnimatedLod3d(levels,17,'medium'),'low');
});
test('reject incompatible skeleton and non-reduced mesh',()=>{
 const master={rig:{nodes:[{name:'root'}],parents:[-1],skins:[]},normalizationCenter:[0,0,0],normalizationScale:1,normalizedSize:[1,1,1],triangleCount:100};
 const lod=structuredClone(master);lod.triangleCount=20;
 assert.equal(compatibleAnimatedLod3d(master,lod),true);
 lod.rig.nodes[0].name='other';
 assert.equal(compatibleAnimatedLod3d(master,lod),false);
 assert.equal(compatibleAnimatedLod3d(master,master),false);
});

test('static LOD stays resident when only its master is in the scene',async()=>{
 const {unusedModelBuffers3d}=await import('../js/core/instancing-3d.js');
 const cache=new Map([['building',{lastUsedFrame:0}],['far',{lastUsedFrame:0}],['other',{lastUsedFrame:0}]]);
 const object={model3dId:'building',lodGroup:{staticLevels:[{modelId:'far',maxRadiusPixels:48}]}};
 assert.deepEqual(unusedModelBuffers3d(cache,[object],400),['other']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {planPosedDraws3d,packPose3d,posedSphere3d,compatibleAnimatedLod3d,catalogPoseGeometry3d} from '../js/core/instancing-3d.js';
const part=(i,extra={})=>({vertices:new Float32Array(18),materialName:'steel',alphaMode:'OPAQUE',motion:{nodeIndex:i},...extra});
const master={rig:{nodes:[{},{}],parents:new Int32Array([-1,0]),skins:[]},parts:[part(0)],triangleCount:15,normalizationScale:2,normalizationCenter:[0,1,1],normalizedSize:[1,1,1]};
test('catalog decimation can change extrema but never the bind pose or parent tree',()=>{
 const lod=structuredClone(master);
 lod.triangleCount=8;
 assert.ok(compatibleAnimatedLod3d(master,lod));
 lod.rig.parents=[-1,0];
 assert.ok(compatibleAnimatedLod3d(master,lod));
 lod.normalizationCenter=[0,1,.97];
 assert.equal(compatibleAnimatedLod3d(master,lod),false);
 const geometry=catalogPoseGeometry3d(master,lod);
 assert.deepEqual(geometry.normalizationCenter,master.normalizationCenter);
 assert.equal(lod.normalizationCenter[2],.97);
 assert.equal(catalogPoseGeometry3d(master,{...lod,triangleCount:16}),null);
 assert.equal(catalogPoseGeometry3d(master,{...lod,parts:[{}]}),null);
 for(const change of [{parents:[-1,-1]},{nodes:[{name:'other'},{}]},{skins:[{}]}])
  assert.equal(catalogPoseGeometry3d(master,{...lod,rig:{...lod.rig,...change}}),null);
});
test('rigid pieces pack only after posing and have separate object buffers',()=>{
 const parts=[part(0),part(1,{materialName:'glass',alphaMode:'BLEND'}),part(2)];
 const [group,single]=planPosedDraws3d(parts);
 assert.deepEqual(group.indices,[0,2]);assert.deepEqual(single.indices,[1]);
 const pose=parts.map((p,i)=>new Float32Array(18).fill(i+1));
 const buffers=[],first=packPose3d(group,pose,buffers);
 assert.deepEqual([...first],[...pose[0],...pose[2]]);
 pose[2].fill(42);
 const second=packPose3d(group,pose,[]);
 assert.equal(first[18],3);assert.equal(second[18],42);
 assert.equal(packPose3d(group,pose,buffers),first);assert.equal(first[18],42);
});
test('posed packing groups by full material signature, textured and skinned included',()=>{
 const texture={};
 // Same signature packs even when skinned, textured, or differently named:
 // after posing, only the material decides the draw.
 const plan=planPosedDraws3d([
  part(1,{texture,texcoords:new Float32Array(6),motion:{joints:[]}}),
  part(2,{texture,texcoords:new Float32Array(6),materialName:'other',motion:{skinIndex:0}}),
  part(3,{texture,texcoords:new Float32Array(6)})]);
 assert.deepEqual(plan.map(g=>g.indices),[[0,1,2]]);
 // Any material difference keeps draws separate; BLEND never packs.
 for(const patch of [{alphaMode:'MASK'},{alphaMode:'BLEND'},{texture:{}},{texcoords:new Float32Array(6)},
   {vertexColors:new Float32Array(12)},{materialMaps:{normal:{texture:{}}}},{roughness:.5},{metallic:1},{color:[1,0,0,1]}])
  assert.equal(planPosedDraws3d([part(1),part(2,patch)]),null,JSON.stringify(Object.keys(patch)));
});
test('shadow bound includes scaled animated vertices, excluding normals',()=>{
 const sphere=posedSphere3d([[1,0,0,99,0,0],[-3,4,0,0,1,0]],[2,3,4],[2,2,1]);
 assert.deepEqual(sphere.c,[2,3,4]);assert.ok(sphere.r>10&&sphere.r<10.01);
 assert.equal(posedSphere3d([[NaN,0,0,1,1,1]],[0,0,0],[1,1,1]),null);
});

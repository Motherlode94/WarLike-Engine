import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {importedModels3d} from '../js/assets/real-models-3d.js';
import {retargetImportedHumanoidBatch} from '../js/core/humanoid-glb-transfer.js';
import {defaultAnimatorGraph} from '../js/core/animator-graph.js';

test('AN.06 transfers multiple real clips atomically and preserves the Animator',async()=>{
 const id='an06-real-source',target='an06-real-target';
 const install=async(id,path)=>{
  const bytes=await readFile(new URL('../'+path,import.meta.url));
  importedModels3d.set(id,{id,name:id,shape:'glb',file:new File([bytes],id+'.glb',{type:'model/gltf-binary'})});
 };
 try{
  await install(id,'assets/free/quaternius/universal-animation-library/ual1-standard.glb');
  await install(target,'assets/free/quaternius/universalanimationlibrary2/ual2-standard.glb');
  const owner={model3dId:target,animatorGraph:defaultAnimatorGraph()};
  const graph=structuredClone(owner.animatorGraph);
  const a={sourceModelId:id,sourceClipName:'Walk_Formal_Loop',name:'Walk A',fps:10};
  const b={...a,name:'Walk B',translateHips:false};
  await assert.rejects(()=>retargetImportedHumanoidBatch(owner,[a,{...b,sourceClipName:'Missing'}]),/absent|ambigu/);
  assert.equal(owner.animationRig,undefined);
  const result=await retargetImportedHumanoidBatch(owner,[a,b]);
  assert.equal(result.length,2);
  assert.deepEqual(owner.animationRig.clips.map(c=>c.name),['Walk A','Walk B']);
  assert.deepEqual(owner.animatorGraph,graph);
  assert.ok(owner.animationRig.clips[0].channels.some(c=>c.path==='translation'));
  assert.ok(!owner.animationRig.clips[1].channels.some(c=>c.path==='translation'));
  const before=structuredClone(owner);
  await assert.rejects(()=>retargetImportedHumanoidBatch(owner,[a]),/remplacement explicite/);
  assert.deepEqual(owner,before);
 }finally{importedModels3d.delete(id);importedModels3d.delete(target)}
});

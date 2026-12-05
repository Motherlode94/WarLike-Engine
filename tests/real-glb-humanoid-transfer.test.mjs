import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGlb,importedModels3d} from '../js/assets/real-models-3d.js';
import {listRealGlbAnimationClips,retargetImportedHumanoidClip,registerLocalAnimationSource} from '../js/core/humanoid-glb-transfer.js';
import {compileSkeletalClip,sampleEntityRigPose,prepareSkeletalAssets,skeletalClips} from '../js/core/skeletal-animation.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';
import {prepareGameDefinition} from '../js/core/game-build.js';
import {defaultAnimatorGraph,stepAnimator,animatorPoseOptions} from '../js/core/animator-graph.js';
const id='local-ual-real-rig-test';
async function installRealRig(){
 const file=await readFile(new URL('../assets/free/quaternius/universal-animation-library/ual1-standard.glb',import.meta.url));
 const buffer=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
 const geometry=parseGlb(buffer);
 importedModels3d.set(id,{id,name:'UAL Standard real GLB',shape:'glb',file:new File([buffer],'ual1-standard.glb',{type:'model/gltf-binary'})});
 return geometry;
}
test('real GLB humanoid animation retarget survives scene serialization and Web game export',async()=>{
 const rig=await installRealRig();
 try{
  const source=await listRealGlbAnimationClips(id);
  const realWalk=source.find(c=>c.name==='Walk_Formal_Loop');
  assert(realWalk?.duration>0);
  const owner={id:1,name:'Mon personnage GLB',type:'mesh3d',model3dId:id,
   x:0,y:0,w:64,h:128,depth3d:64,elevation3d:0,playable3d:true,
   animatorGraph:defaultAnimatorGraph()};
  const graphBefore=structuredClone(owner.animatorGraph);
  const transferred=await retargetImportedHumanoidClip(owner,{
   sourceModelId:id,sourceClipName:realWalk.name,name:'Marche importée',fps:20
  });
  assert(transferred.channels>=15);
  assert.deepEqual(owner.animatorGraph,graphBefore,'Authored Animator Graph must not be silently replaced');
  assert.deepEqual((await prepareSkeletalAssets([owner])),undefined);
  const compiled=compileSkeletalClip(rig.rig,owner.animationRig.clips[0]);
  const p0=deformGlbParts(rig,sampleRigPose(rig.rig,compiled,0));
  const p1=deformGlbParts(rig,sampleRigPose(rig.rig,compiled,.27));
  assert(p0.some((part,i)=>part.some((x,j)=>Math.abs(x-p1[i][j])>.005)),'Real deformed GLB vertices must move');
  assert.deepEqual(runtimeEntities(canonicalScene([owner]))[0].animationRig,owner.animationRig);
  const exported=prepareGameDefinition({entities:[owner],mode:'3d'});
  const saved=exported.project.scenes.find(s=>s.id===exported.project.activeSceneId).entities[0];
  assert.deepEqual(saved.animationRig,owner.animationRig);
  assert.deepEqual(saved.animatorGraph,graphBefore);
  // Runtime Play retrieves the actual compiled target clip when a state requests it.
  owner.animatorGraph.states[0].clip='Marche importée';
  owner.animatorGraph.states[0].blend=null;
  for(let i=0;i<3;i++)stepAnimator(owner,.1,{mode:'3d'});
  const options=animatorPoseOptions(owner._animatorFrame,rig.rig.animations);
  const pose=sampleEntityRigPose(owner,rig,options);
  assert(pose.nodes.every(n=>n.rotation.every(Number.isFinite)));
  assert(skeletalClips(owner,rig.rig).some(c=>c.name==='Marche importée'));
 }finally{importedModels3d.delete(id)}
});
test('incomplete real Kenney rig refuses humanoid transfer without mutating an authored scene',async()=>{
 const file=await readFile(new URL('../assets/free/kenney/mini-characters/character-male-a.glb',import.meta.url));
 const buffer=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
 const kenney='local-kenney-real-rig-test';
 importedModels3d.set(kenney,{id:kenney,name:'Kenney mini',shape:'glb',file:new File([buffer],'character-male-a.glb',{type:'model/gltf-binary'})});
 await installRealRig();
 try{
  const owner={id:1,name:'Kenney',model3dId:kenney,animationRig:{enabled:true,clips:[],activeClip:''}};
  const before=structuredClone(owner);
  await assert.rejects(()=>retargetImportedHumanoidClip(owner,{
    sourceModelId:id,sourceClipName:'Walk_Formal_Loop'
  }),/Transfert humanoïde impossible/);
  assert.deepEqual(owner,before);
 }finally{importedModels3d.delete(id);importedModels3d.delete(kenney)}
});
test('existing retargeted animation is never overwritten without explicit approval',async()=>{
 await installRealRig();
 try{
  const o={id:1,name:'Actor',model3dId:id};
  await retargetImportedHumanoidClip(o,{sourceModelId:id,sourceClipName:'Walk_Formal_Loop',name:'Walk'});
  const before=structuredClone(o);
  await assert.rejects(()=>retargetImportedHumanoidClip(o,{sourceModelId:id,sourceClipName:'Walk_Formal_Loop',name:'Walk'}),/remplacement explicite/);
  assert.deepEqual(o,before);
 }finally{importedModels3d.delete(id)}
});

test('two distinct real Quaternius GLB humanoid rigs retarget a source walk onto target skeleton',async()=>{
 const sourceId='local-real-ual1-cross',targetId='local-real-ual2-cross';
 const read=async file=>{
  const bytes=await readFile(new URL('../'+file,import.meta.url));
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 };
 const [sourceBuffer,targetBuffer]=await Promise.all([
  read('assets/free/quaternius/universal-animation-library/ual1-standard.glb'),
  read('assets/free/quaternius/universalanimationlibrary2/ual2-standard.glb')
 ]);
 importedModels3d.set(sourceId,{id:sourceId,name:'UAL 1',shape:'glb',file:new File([sourceBuffer],'ual1-standard.glb')});
 importedModels3d.set(targetId,{id:targetId,name:'UAL 2',shape:'glb',file:new File([targetBuffer],'ual2-standard.glb')});
 try{
  const target=parseGlb(targetBuffer);
  const owner={id:7,name:'Mon vrai personnage UAL 2',type:'mesh3d',model3dId:targetId,
   x:0,y:0,w:100,h:170,depth3d:100,playable3d:true};
  const result=await retargetImportedHumanoidClip(owner,{
   sourceModelId:sourceId,sourceClipName:'Walk_Formal_Loop',name:'Marche vraie UAL1 vers UAL2',fps:20
  });
  assert(result.channels>=15);
  const compiled=compileSkeletalClip(target.rig,owner.animationRig.clips[0]);
  const zero=deformGlbParts(target,sampleRigPose(target.rig,compiled,0));
  const moving=deformGlbParts(target,sampleRigPose(target.rig,compiled,.3));
  assert(zero.some((part,i)=>part.some((n,j)=>Math.abs(n-moving[i][j])>.005)),
   'The TARGET UAL2 skinned vertices must move under UAL1 source animation');
  assert.deepEqual(runtimeEntities(canonicalScene([owner]))[0].animationRig,owner.animationRig);
  const exported=prepareGameDefinition({entities:[owner],mode:'3d'});
  assert.deepEqual(exported.project.scenes[0].entities[0].animationRig,owner.animationRig);
 }finally{importedModels3d.delete(sourceId);importedModels3d.delete(targetId)}
});

test('AN.18 real animation data without mesh or skin can retarget but cannot become a render model',async()=>{
 const raw=await readFile(new URL('../assets/free/quaternius/universal-animation-library/ual1-standard.glb',import.meta.url));
 const jsonLength=raw.readUInt32LE(12);
 const json=JSON.parse(raw.subarray(20,20+jsonLength).toString('utf8'));
 delete json.meshes;delete json.skins;
 for(const node of json.nodes){delete node.mesh;delete node.skin;}
 const body=Buffer.from(JSON.stringify(json),'utf8'),padding=(4-body.length%4)%4;
 const chunk=Buffer.concat([body,Buffer.alloc(padding,32)]);
 const tail=raw.subarray(20+jsonLength);
 const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);
 header.writeUInt32LE(20+chunk.length+tail.length,8);header.writeUInt32LE(chunk.length,12);header.writeUInt32LE(0x4e4f534a,16);
 const packed=Buffer.concat([header,chunk,tail]),buffer=packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength);
 assert.throws(()=>parseGlb(buffer),/sans géométrie/);
 const source=await registerLocalAnimationSource(new File([buffer],'animation-only.glb'));
 assert(!importedModels3d.has(source.id));
 assert((await listRealGlbAnimationClips(source.id)).some(c=>c.name==='Walk_Formal_Loop'));
 const target=await installRealRig();
 try{
  const owner={model3dId:id};
  const result=await retargetImportedHumanoidClip(owner,{sourceModelId:source.id,sourceClipName:'Walk_Formal_Loop',fps:10});
  assert(result.channels>=15);
  const compiled=compileSkeletalClip(target.rig,owner.animationRig.clips[0]);
  const a=deformGlbParts(target,sampleRigPose(target.rig,compiled,0));
  const b=deformGlbParts(target,sampleRigPose(target.rig,compiled,.3));
  assert(a.some((part,i)=>part.some((v,j)=>Math.abs(v-b[i][j])>.005)));
 }finally{importedModels3d.delete(id)}
});

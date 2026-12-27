import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexedStaticCorners3d,compactAnimatedStream3d,drawMeshTriangles3d,identityAffineForInstancing3d,unusedModelBuffers3d,createInstanceBatches3d} from '../js/core/instancing-3d.js';
import {parseGlb} from '../js/assets/real-models-3d.js';

const v=(x,y)=>[x,y,0,0,0,1];
const base={vertices:new Float32Array([...v(0,0),...v(1,0),...v(1,1),...v(0,0),...v(1,1),...v(0,1)]),texture:{},texcoords:new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1])};
function verifyExpanded(part,index){
 for(const [stream,stride] of [[part.vertices,6],[part.vertexColors,4],[part.texcoords,2],...Object.values(part.materialMaps||{}).map(m=>[m.texcoords,2])]){
  if(!stream)continue;
  const packed=compactAnimatedStream3d(stream,index.corners,stride);
  const a=new Uint32Array(stream.buffer,stream.byteOffset,stream.length),b=new Uint32Array(packed.buffer,packed.byteOffset,packed.length);
  for(let i=0;i<index.indices.length;i++)for(let k=0;k<stride;k++)assert.equal(b[index.indices[i]*stride+k],a[i*stride+k]);
 }
}
test('lossless static indexing preserves triangle order and every attribute bit',()=>{
 const part={...base,vertexColors:new Float32Array(24).fill(.25),materialMaps:{normal:{texcoords:base.texcoords.slice()},emissive:{texcoords:base.texcoords.slice()}}};
 const index=indexedStaticCorners3d(part);
 assert.equal(index.corners.length,4);assert.deepEqual([...index.indices],[0,1,2,0,2,3]);assert.ok(index.indexedBytes<index.expandedBytes);verifyExpanded(part,index);
});
test('normals, UV seams, vertex colours and signed zero cannot be merged',()=>{
 for(const changed of [
  {...base,vertices:base.vertices.map((x,i)=>i===18?-0:x)},
  {...base,vertices:base.vertices.map((x,i)=>i===21?.2:x)},
  {...base,texcoords:base.texcoords.map((x,i)=>i===6?.5:x)},
  {...base,materialMaps:{normal:{texcoords:base.texcoords.map((x,i)=>i===6?.5:x)}}},
  {...base,vertexColors:new Float32Array(24).map((_,i)=>i===12?1:0)}
 ]){
  const idx=indexedStaticCorners3d(changed);assert.equal(idx?.corners.length,5);verifyExpanded(changed,idx);
 }
});
test('no saving, malformed attribute, animated geometry: retain old path',()=>{
 const unique={vertices:new Float32Array([...v(0,0),...v(1,0),...v(1,1)])};
 assert.equal(indexedStaticCorners3d(unique),null);
 assert.equal(indexedStaticCorners3d({...base,texcoords:new Float32Array(3)}),null);
 assert.equal(indexedStaticCorners3d({...base,motion:{indices:[0,1,2,0,2,3]}}),null);
});
test('32 bit indices only when supported; 16 bit boundary is safe',()=>{
 const n=66000,vertices=new Float32Array(n*2*6);
 for(let i=0;i<n*2;i++){vertices[i*6]=i%n;vertices[i*6+5]=1}
 const part={vertices};
 assert.equal(indexedStaticCorners3d(part),null);
 const idx=indexedStaticCorners3d(part,{uint32:true});
 assert.ok(idx.indices instanceof Uint32Array);assert.equal(idx.corners.length,n);verifyExpanded(part,idx);
});
test('WebGL indexed and non-indexed single and instanced dispatch, including uint32',()=>{
 const calls=[],gl={ELEMENT_ARRAY_BUFFER:1,TRIANGLES:4,UNSIGNED_SHORT:2,UNSIGNED_INT:3,bindBuffer:(...a)=>calls.push(['bind',...a]),drawElements:(...a)=>calls.push(['elements',...a]),drawArrays:(...a)=>calls.push(['arrays',...a])},ext={drawElementsInstancedANGLE:(...a)=>calls.push(['instancedElements',...a]),drawArraysInstancedANGLE:(...a)=>calls.push(['instancedArrays',...a])};
 const mesh={indexBuffer:'indices',indexCount:600,count:100,indexType:gl.UNSIGNED_INT};
 drawMeshTriangles3d(gl,mesh,ext,500);drawMeshTriangles3d(gl,mesh);drawMeshTriangles3d(gl,{count:60},ext,20);drawMeshTriangles3d(gl,{count:60});
 assert.deepEqual(calls,[['bind',1,'indices'],['instancedElements',4,600,3,0,500],['bind',1,'indices'],['elements',4,600,3,0],['instancedArrays',4,0,60,20],['arrays',4,0,60]]);
});
test('500 copies of two static meshes still batch into two draws',()=>{
 const meshes=[{count:24,indexCount:36,indexBuffer:{}},{count:40,indexCount:60,indexBuffer:{}}],batch=createInstanceBatches3d();
 for(let i=0;i<500;i++)batch.add(meshes[i%2],.7,0,true,false,[i,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{});
 assert.deepEqual(batch.list().map(b=>b.count),[250,250]);
});
test('identity hierarchy allowed but real affine transforms and invalid matrices are not',()=>{
 const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
 assert.equal(identityAffineForInstancing3d(null),true);assert.equal(identityAffineForInstancing3d(I),true);
 for(const [i,n] of [[4,.3],[0,2],[12,3],[5,NaN]]){const m=I.slice();m[i]=n;assert.equal(identityAffineForInstancing3d(m),false)}
 assert.equal(identityAffineForInstancing3d([1]),false);
});
test('residency preserves active, hidden, queued LOD and recent preview models',()=>{
 const cache=new Map(['active','hidden','lod','newPreview','unused','shared','loading','error'].map(id=>[id,{lastUsedFrame:id==='newPreview'?990:10}]));
 const objects=[{model3dId:'active',lodGroup:{animatedLevels:[{modelId:'lod'}]}},{assetId:'hidden',enabled:false},{assetId:'shared'},{model3dId:'shared'},{lodGroup:{animatedLevels:{bad:true}}}];
 assert.deepEqual(unusedModelBuffers3d(cache,objects,1000),['unused','loading','error']);
 assert.equal(cache.size,8,'policy does not mutate live cache');
});
test('real repository GLBs: no vertex attribute changes, positive GPU buffer savings',()=>{
 let before=0,after=0,parts=0;
 for(const path of ['tree-pine-small.glb','truck-green.glb']){
  const url=path.startsWith('tree')?new URL('../assets/free/kenney/platformer-kit/'+path,import.meta.url):new URL('../assets/free/kenney/retro-urban-kit/'+path,import.meta.url);
  const data=parseGlb(Uint8Array.from(readFileSync(url)).buffer);
  for(const part of data.parts){const idx=indexedStaticCorners3d(part);if(!idx)continue;verifyExpanded(part,idx);before+=idx.expandedBytes;after+=idx.indexedBytes;parts++}
 }
 assert.ok(parts>=2);assert.ok(after<before);
 console.log('Real GLB vertex/index allocation:',{parts,before,after,saved:before-after,percent:Math.round((1-after/before)*1000)/10});
});
test('renderer sends indexed meshes down the shared draw helper, tracks GPU buffer use, and avoids shader changes',()=>{
 const src=readFileSync(new URL('../js/core/viewport-3d-renderer.js',import.meta.url),'utf8');
 assert.match(src,/indexedStaticCorners3d\(part,\{uint32:uint32Indices\}\)/);
 assert.match(src,/drawMeshTriangles3d\(gl,mesh,instancedArrays,count\)/);
 assert.match(src,/view3d\.modelGpuStats=/);
 assert.match(src,/unusedModelBuffers3d\(realGlbBuffers,state.entities,nativeFrame\)/);
 assert.match(src,/identityAffineForInstancing3d\(correction\)/);
});

test('posed batches require the exact same vertex array, not just the same GLB',()=>{
 const mesh={indexCount:600,indexBuffer:{}},poseA=new Float32Array(24),poseB=poseA.slice(),batch=createInstanceBatches3d();
 const add=(pose,color=[1,1,1,1],shadow=true)=>batch.add(mesh,.7,0,shadow,false,[0,0,0],[1,1,1],[0,0,0,1],color,()=>{},false,pose);
 add(poseA);add(poseA,[.5,1,1,1]);add(poseB);add(null);add(poseA,[1,1,1,1],false);
 assert.deepEqual(batch.list().map(b=>[b.vertices,b.count]),[[poseA,2],[poseB,1],[null,1],[poseA,1]]);
});
test('only simple exact Animator samples can share; custom IK and masks are excluded',async()=>{
 const {simpleSharedPoseSample3d}=await import('../js/core/instancing-3d.js');
 const sample={clip:{name:'Idle'},weight:1,time:0,loop:true},opt={samples:[sample],layers:[]};
 assert.equal(simpleSharedPoseSample3d({},opt),sample);
 for(const owner of [{animationRig:{}},{animationPreview:true},{animatorPreview:true}])assert.equal(simpleSharedPoseSample3d(owner,opt),null);
 for(const options of [{...opt,footIK:1},{...opt,previous:{}},{...opt,layers:[{}]},{...opt,samples:[{...sample,mirror:true}]},{...opt,samples:[sample,sample]}])assert.equal(simpleSharedPoseSample3d({},options),null);
});
test('Iron Defiance real soldier/SUV/helicopter: exact shared pose and draw grouping',async()=>{
 const {sampleRigPose,deformGlbParts}=await import('../js/core/gltf-animation.js');
 const {sampleEntityRigPose}=await import('../js/core/skeletal-animation.js');
 const {createExactPoseCache3d,simpleSharedPoseSample3d}=await import('../js/core/instancing-3d.js');
 let partCount=0,instanceCount=0,unbatchedDraws=0,batchDraws=0;
 for(const path of ['military/fluvia-commander.glb','civilian-vehicles/luxury-suv.glb','military-aircraft/transport-helicopter.glb']){
  const data=parseGlb(Uint8Array.from(readFileSync(new URL('../assets/free/warlike/'+path,import.meta.url))).buffer,{allowStaticRig:!path.startsWith('military/')});
  assert.ok(data.rig);const clip=data.rig.animations[0];assert.ok(clip,path);
  const options={samples:[{clip,weight:1,time:0,loop:true}],layers:[]};
  const sample=simpleSharedPoseSample3d({},options);assert.ok(sample);
  const cache=createExactPoseCache3d();const build=()=>{const pose=sampleRigPose(data.rig,null,0,options);return {pose,vertices:deformGlbParts(data,pose)}};
  const direct=deformGlbParts(data,sampleEntityRigPose({},data,options,[]));
  const shared=cache.get(data,sample.clip,sample.time,sample.loop,null,1,build);
  assert.deepEqual(shared.vertices,direct,'same vertices as the original entity-specific sampler');
  const batch=createInstanceBatches3d(),meshes=data.parts.map((_,i)=>({id:i}));
  for(let i=0;i<100;i++){
   const same=cache.get(data,sample.clip,sample.time,sample.loop,null,1,build);
   assert.equal(same,shared);
   for(let j=0;j<meshes.length;j++){
    // The renderer batches only opaque/masked parts, never blended ones.
    if(data.parts[j].alphaMode==='BLEND')continue;
    batch.add(meshes[j],.7,0,true,false,[i,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{},false,same.vertices[j]);
    unbatchedDraws++;
   }
  }
  assert.ok(batch.list().length<=meshes.length);
  assert.ok(batch.list().every(b=>b.count===100));
  batchDraws+=batch.list().length;partCount+=meshes.length;instanceCount+=100;
 }
 assert.equal(instanceCount,300);
 assert.ok(batchDraws<unbatchedDraws);
 console.log('Exact-pose opaque draw submission (one pass, no GPU timings):',{partCount,instanceCount,unbatchedDraws,batchDraws});
});

test('300 distinct resident model identities are not accidentally batched or evicted',()=>{
 const cache=new Map(),objects=[],batches=createInstanceBatches3d();
 for(let i=0;i<300;i++){
  const id='distinct-'+i,mesh={indexCount:36,indexBuffer:{id}};
  cache.set(id,{lastUsedFrame:0});objects.push({model3dId:id});
  batches.add(mesh,.7,0,true,false,[i,0,0],[1,1,1],[0,0,0,1],[1,1,1,1],()=>{});
 }
 assert.equal(batches.list().length,300,'different meshes require separate submissions');
 assert.equal(unusedModelBuffers3d(cache,objects,1000).length,0,'all 300 referenced models stay resident');
 assert.equal(unusedModelBuffers3d(cache,objects.slice(0,100),1000).length,200,'removed model allocations can be reclaimed');
});

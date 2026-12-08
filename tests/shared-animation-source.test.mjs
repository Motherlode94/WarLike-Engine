import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {bindSharedAnimationRig,sharedAnimationSource} from '../js/core/shared-animation-source.js';
import {sampleRigPose,deformGlbParts,identityMatrix} from '../js/core/gltf-animation.js';
import {parseGlb,getModelGeometry,importedModels3d} from '../js/assets/real-models-3d.js';
import {warlikeMilitaryModels3d} from '../js/assets/warlike-military.js';
import {gameRuntimeModels,gameRuntimeFiles} from '../js/core/game-build.js';
const node=(name,children=[],translation=[0,0,0])=>({name,children,translation,rotation:[0,0,0,1],scale:[1,1,1]});
const rig=()=>({nodes:[node('root',[1]),node('bone',[],[0,1,0])],parents:new Int32Array([-1,0]),skins:[{joints:[1],inverseBinds:[identityMatrix()]}],animations:[{name:'Walk',duration:1,channels:[{node:1,path:'translation',times:new Float32Array([0,1]),values:new Float32Array([0,1,0,1,1,0]),components:3,interpolation:'LINEAR'}]}]});
const target=()=>({nodes:[node('bone',[],[0,1,0]),node('root',[0]),node('mesh')],parents:new Int32Array([1,-1,-1]),skins:[{joints:[0],inverseBinds:[identityMatrix()]}],animations:[]});
test('shared animation remaps indices, shares keyframes, preserves target geometry and samples the same pose',()=>{
 const s=rig(),t=target(),r=bindSharedAnimationRig(s,t);
 assert.equal(r.nodes,t.nodes);assert.equal(r.skins,t.skins);assert.equal(r.animations[0].channels[0].node,0);
 assert.equal(r.animations[0].channels[0].values,s.animations[0].channels[0].values);
 assert.equal(r.animations[0].channels[0].times,s.animations[0].channels[0].times);
 assert.equal(s.animations[0].channels[0].node,1);assert.deepEqual(t.animations,[]);
 for(const time of [0,.25,.5,.75,1])assert.deepEqual(Array.from(sampleRigPose(r,r.animations[0],time,{loop:false}).world[0]),Array.from(sampleRigPose(s,s.animations[0],time,{loop:false}).world[1]));
});
test('rejects missing and ambiguous bones, mismatched rest pose and hierarchy, and embedded target clips',()=>{
 const s=rig();
 for(const mutate of [t=>t.nodes[0].name='other',t=>t.nodes[2].name='bone',t=>t.nodes[0].translation=[0,2,0],t=>t.parents[0]=-1,t=>t.skins[0].joints=[2],t=>t.animations=s.animations]){
  const t=target();mutate(t);assert.throws(()=>bindSharedAnimationRig(s,t),/Animations partagées/);
 }
});
const asset=(id,extra={})=>({id,name:id,category:'Characters',shape:'glb',url:'./assets/free/warlike/'+id+'.glb',...extra});
test('source references are explicit, bundled, direct and non-cyclic',()=>{
 const s=asset('source'),t=asset('target',{animationSourceId:'source'}),lookup=id=>id==='source'?s:null;
 assert.equal(sharedAnimationSource(t,lookup),s);
 assert.equal(sharedAnimationSource(s,lookup),null);
 assert.throws(()=>sharedAnimationSource({...t,animationSourceId:'target'},lookup));
 assert.throws(()=>sharedAnimationSource(t,()=>null));
 assert.throws(()=>sharedAnimationSource(t,()=>({...s,animationSourceId:'target'})));
 assert.throws(()=>sharedAnimationSource(t,()=>({...s,url:'https://example.com/a.glb'})));
});
function removeAnimations(buffer){
 const input=Buffer.from(buffer),view=new DataView(input.buffer,input.byteOffset,input.byteLength);
 const n=view.getUint32(12,true),json=JSON.parse(input.subarray(20,20+n).toString());delete json.animations;
 const j=Buffer.from(JSON.stringify(json)),pad=(4-j.length%4)%4,bin=input.subarray(20+n),out=Buffer.alloc(20+j.length+pad+bin.length,32);
 input.copy(out,0,0,12);out.writeUInt32LE(out.length,8);out.writeUInt32LE(j.length+pad,12);out.writeUInt32LE(0x4e4f534a,16);j.copy(out,20);bin.copy(out,20+j.length+pad);return out;
}
test('real soldier GLB without embedded clips loads through model cache, deforms identically and exports its source dependency',{timeout:30000},async()=>{
 const donor=warlikeMilitaryModels3d.find(a=>a.category==='Characters'&&a.taxonomy?.role==='rifleman');
 assert.ok(donor);const raw=await readFile(new URL('../'+donor.url.slice(2),import.meta.url)),stripped=removeAnimations(raw);
 const bytes=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
 const original=parseGlb(bytes(raw)),bare=parseGlb(bytes(stripped));assert.ok(original.rig.animations.length>=12);assert.equal(bare.rig.animations.length,0);
 const source=asset('p05-lod-shared-test-source'),lod=asset('p05-lod-shared-test-target',{animationSourceId:source.id});
 const others=[1,2].map(n=>asset('p05-lod-shared-test-target-'+n,{animationSourceId:source.id}));
 const targets=[lod,...others];
 const fetchBefore=globalThis.fetch,counts=new Map();
 importedModels3d.set(source.id,source);for(const target of targets)importedModels3d.set(target.id,target);
 try{
  globalThis.fetch=async url=>{
   const id=String(url).endsWith(source.url.slice(1))?source.id:targets.find(target=>String(url).endsWith(target.url.slice(1)))?.id;
   assert.ok(id,'unexpected fetch '+url);counts.set(id,(counts.get(id)||0)+1);return new Response(id===source.id?raw:stripped);
  };
  // More targets than queue slots; do not pre-load the donor, which could mask a deadlock.
  const [g,again,...additional]=await Promise.all([getModelGeometry(lod.id),getModelGeometry(lod.id),...others.map(target=>getModelGeometry(target.id))]);
  const s=await getModelGeometry(source.id);
  for(const [index,other] of additional.entries()){
   assert.equal(other.rig.animations[0].channels[0].values,s.rig.animations[0].channels[0].values);
   assert.equal(counts.get(others[index].id),1);
  }
  assert.equal(g,again);assert.equal(counts.get(source.id),1);assert.equal(counts.get(lod.id),1);
  assert.deepEqual(g.rig.animations.map(c=>c.name),original.rig.animations.map(c=>c.name));
  assert.equal(g.rig.animations[0].channels[0].values,s.rig.animations[0].channels[0].values);
  const walk=g.rig.animations.find(c=>c.name==='Walk'),ref=original.rig.animations.find(c=>c.name==='Walk');assert.ok(walk&&ref);
  for(const phase of [0,.25,.5,.75]){
   const actual=deformGlbParts(g,sampleRigPose(g.rig,walk,walk.duration*phase)),expected=deformGlbParts(original,sampleRigPose(original.rig,ref,ref.duration*phase));
   assert.deepEqual(actual,expected);
  }
  const data={project:{scenes:[{entities:[{model3dId:lod.id}]}]}};
  assert.deepEqual(new Set(gameRuntimeModels(data).map(a=>a.id)),new Set([source.id,lod.id]));
  assert.deepEqual(new Set(gameRuntimeFiles([source.url.slice(2),lod.url.slice(2)],data)),new Set([source.url.slice(2),lod.url.slice(2)]));
 }finally{globalThis.fetch=fetchBefore;importedModels3d.delete(source.id);for(const target of targets)importedModels3d.delete(target.id)}
});

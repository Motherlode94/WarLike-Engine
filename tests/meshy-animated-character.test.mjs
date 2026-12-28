// MESHY.AN.01 — the animated characters derived from the rigged Meshy masters.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';

const root=new URL('../',import.meta.url),animated=models.filter(a=>a.sourceVariant==='animated');
const bytes=url=>readFileSync(new URL(url.slice(2),root));
const json=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
const binary=b=>{const n=b.readUInt32LE(12);return b.subarray(20+n+8)};
const image=b=>{const doc=json(b),view=doc.bufferViews[doc.images[0].bufferView],bin=binary(b);return bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const load=async url=>{const b=bytes(url);return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};

test('each animated character is derived from an untouched master and keeps its texture bytes',()=>{
 assert.equal(animated.length,17);
 for(const entry of animated){
  const master=models.find(a=>a.id===entry.derivedFrom);assert.ok(master,entry.id);const decimated=master.sourceVariant==='rigged'; // else a statue rigged by our own tool, pictures resized
  const file=bytes(entry.url),info=json(file).asset.extras.warlikeAnimation,source=bytes(master.sourceUrl||master.url);
  assert.equal(info.schema,'warlike.meshy-animated.v1');
  assert.equal(info.masterSha256,sha(source),entry.id+' was built from the current master');
  if(decimated)assert.equal(sha(image(file)),sha(image(source)),entry.id+' embeds the master texture unchanged');
  if(decimated)assert.equal(info.textureSha256,sha(image(file)));
  assert.deepEqual(info.clips,entry.animationClips);
  assert.ok(file.length<25*1024*1024);
 }
});

test('the engine Avatar maps the animated character as a skinned T-pose humanoid with sockets',async()=>{
 for(const entry of animated){
  const g=await load(entry.url),avatar=createHumanoidAvatar(g.rig),report=inspectHumanoidRestPose(g.rig,avatar);
  assert.deepEqual(report.errors,[],entry.id);assert.deepEqual(report.warnings,[],entry.id);assert.equal(report.pose,'t-pose',entry.id);assert.ok(report.skinned,entry.id);
  assert.deepEqual((g.rig.sockets||[]).map(s=>s.name),entry.rig.sockets);
  assert.equal(g.triangleCount,entry.triangles);assert.ok(g.triangleCount<20000,entry.id+' stays light: '+g.triangleCount);
  // The static mesh and the skinned rest pose are the same shape: no jump when an animation starts.
  const rest=deformGlbParts(g,sampleRigPose(g.rig,null,0))[0],fixed=g.parts[0].vertices;let gap=0;
  for(let i=0;i<fixed.length;i++)gap=Math.max(gap,Math.abs(fixed[i]-rest[i]));
  assert.ok(gap<1e-4,entry.id+' rest pose equals the static mesh ('+gap+')');
 }
});

test('the clips are picked by the Animator states and keep the body on the ground',async()=>{
 for(const entry of animated){
  const g=await load(entry.url),clips=g.rig.animations,clip=name=>clips.find(c=>c.name===name);
  const soldier=entry.animatorController==='warlike-soldier-controller';
  assert.deepEqual(clips.map(c=>c.name),entry.animationClips);assert.equal(clips.length,soldier?19:12);
  for(const [state,name] of [['idle','Idle'],['walk','Walk'],['run','Sprint'],['jump','Jump'],['attack','Attack'],['death','Death']])assert.equal(resolveAnimationClip(clips,state)?.name,name);
  const metres=(v,a)=>v*g.normalizationScale+g.normalizationCenter[a];
  const body=(c,phase)=>{const v=deformGlbParts(g,sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}))[0],min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
   for(let i=0;i<v.length;i+=6)for(let a=0;a<3;a++){const x=metres(v[i+a],a);assert.ok(Number.isFinite(x));min[a]=Math.min(min[a],x);max[a]=Math.max(max[a],x)}return {min,max}};
  const bone=(c,phase,name)=>{const pose=sampleRigPose(g.rig,c,c.duration*phase,{loop:false});return pose.world[g.rig.nodes.findIndex(n=>n.name===name)][13]};
  const rest=body(null,0),ground=rest.min[1],height=rest.max[1]-rest.min[1];
  assert.ok(height>1.7&&height<1.9,entry.id+' height '+height);
  for(const name of ['Idle','Walk','Crouch','Sit','Attack','Aim','Carry','Interact','Death'])for(const phase of [0,.2,.4,.6,.8,1])
   assert.ok(Math.abs(body(clip(name),phase).min[1]-ground)<.02,entry.id+' '+name+' stays on the ground at '+phase);
  // Jump_Air is relative to the airborne entity. Physics supplies the vertical trajectory.
  if(soldier){
   const air=clip('Jump_Air'),y=bone(air,0,'Hips');
   for(const phase of [.25,.5,.75,1])assert.ok(Math.abs(bone(air,phase,'Hips')-y)<1e-5,entry.id+' no double jump elevation');
  }
  const groundedMotion=soldier?['Run','Sprint','Jump','Sprint_Rifle','Land']:['Run','Sprint','Jump'];
  for(const name of groundedMotion)for(const phase of [0,.25,.5,.75,1])assert.ok(body(clip(name),phase).min[1]-ground>-.02,entry.id+' '+name+' never sinks');
  const idle=body(clip('Idle'),.3);assert.ok(idle.max[0]-idle.min[0]<1.2,entry.id+' idle arms down');
  assert.ok(bone(clip('Crouch'),0,'Head')<bone(clip('Idle'),0,'Head')-.25,entry.id+' crouch is lower');
  assert.ok(body(clip('Jump'),.5).min[1]-ground>.25,entry.id+' jump leaves the ground');
  assert.ok(bone(clip('Death'),1,'Head')-ground<.45&&bone(clip('Death'),1,'Hips')-ground<.45,entry.id+' death ends lying down');
  for(const name of ['Idle','Walk','Run','Sprint']){const a=sampleRigPose(g.rig,clip(name),0,{loop:false}),z=sampleRigPose(g.rig,clip(name),clip(name).duration,{loop:false});
   let gap=0;for(let i=0;i<g.rig.nodes.length;i++)for(const k of [12,13,14])gap=Math.max(gap,Math.abs(a.world[i][k]-z.world[i][k]));assert.ok(gap<.01,entry.id+' '+name+' loops ('+gap+')')}
 }
});

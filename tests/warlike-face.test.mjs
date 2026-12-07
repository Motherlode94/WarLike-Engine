import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {warlikeCharacterModels3d} from '../js/assets/warlike-characters.js';
import {warlikeMilitaryModels3d} from '../js/assets/warlike-military.js';
import {FACE_BONES,FACE_CLIP_NAMES} from '../scripts/assets/warlike-characters/face.mjs';

const load=async entry=>{const b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const sample=[...warlikeCharacterModels3d.filter(e=>['warlike-character-civilian-man','warlike-character-civilian-woman','warlike-character-soldier','warlike-character-knight'].includes(e.id)),
 ...warlikeMilitaryModels3d.filter(e=>['warlike-military-hexa-officer','warlike-military-boreal-rifleman','warlike-military-jade-special','warlike-military-coalition-pilot'].includes(e.id))];
const node=(g,name)=>g.rig.nodes.findIndex(n=>n.name===name),clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name);
const worldY=(g,clip,phase,name,options={})=>sampleRigPose(g.rig,clip,clip?clip.duration*phase:0,{loop:false,...options}).world[node(g,name)][13];

test('every character with a face has the seven face bones under the head and the expression clips',async()=>{
 assert.equal(sample.length,8);
 for(const entry of [...warlikeCharacterModels3d,...warlikeMilitaryModels3d.filter(e=>e.category==='Characters')]){
  if(entry.id==='warlike-character-robot'){assert.equal(entry.faceExpressions,undefined,'the robot has no face');continue}
  assert.deepEqual(entry.faceExpressions,FACE_CLIP_NAMES,entry.id);for(const name of FACE_CLIP_NAMES)assert.ok(entry.animationClips.includes(name),entry.id+' '+name)}
 for(const entry of sample){const g=await load(entry),head=node(g,'mixamorig:Head');
  for(const bone of FACE_BONES){const i=node(g,bone);assert.ok(i>=0,entry.id+' '+bone);assert.equal(g.rig.parents[i],head,entry.id+' '+bone+' is a child of the head')}
  // Extra bones do not disturb the humanoid Avatar (Mixamo retargeting).
  const report=inspectHumanoidRestPose(g.rig,createHumanoidAvatar(g.rig));assert.deepEqual(report.errors,[],entry.id);assert.deepEqual(report.warnings,[],entry.id);
  // The Animator still finds the body clips by state, never a face clip.
  for(const state of ['idle','walk','attack','death'])assert.ok(!resolveAnimationClip(g.rig.animations,state).name.startsWith('Face_'),entry.id+' '+state)}
});

test('an expression clip authors face bones only, so a layer leaves the body motion alone',async()=>{
 for(const entry of sample){const g=await load(entry),face=new Set(FACE_BONES.map(b=>node(g,b)));
  for(const name of FACE_CLIP_NAMES){const clip=clipOf(g,name);assert.ok(clip,entry.id+' '+name);assert.ok(clip.channels.length>0);
   for(const channel of clip.channels)assert.ok(face.has(channel.node),entry.id+' '+name+' moves '+g.rig.nodes[channel.node].name)}
  // Walk with Face_Angry as an Animator layer: every body bone is where Walk alone puts it; the brow is lowered.
  const walk=clipOf(g,'Walk'),alone=sampleRigPose(g.rig,walk,.4,{loop:true}),layered=sampleRigPose(g.rig,walk,.4,{loop:true,layers:[{clip:clipOf(g,'Face_Angry'),time:.4,loop:false,weight:1,mode:'override'}]});
  for(const [i,n] of g.rig.nodes.entries())if(!n.name.startsWith('Face_'))assert.deepEqual([...layered.world[i]].map(v=>+v.toFixed(5)),[...alone.world[i]].map(v=>+v.toFixed(5)),entry.id+' '+n.name);
  const brow=node(g,'Face_BrowL');assert.ok(layered.world[brow][13]<alone.world[brow][13]-.002,entry.id+' angry lowers the brow');
  // Half weight, half way.
  const half=sampleRigPose(g.rig,walk,.4,{loop:true,layers:[{clip:clipOf(g,'Face_Angry'),time:.4,loop:false,weight:.5,mode:'override'}]});
  assert.ok(Math.abs((half.world[brow][13]-alone.world[brow][13])-(layered.world[brow][13]-alone.world[brow][13])/2)<5e-4,entry.id+' the layer weight sets the intensity')}
});

test('expressions move what they should: blink closes the eyes, surprise opens the mouth, a smile lifts the corners',async()=>{
 for(const entry of sample){const g=await load(entry),rest=name=>worldY(g,null,0,name),at=(clip,phase,name)=>worldY(g,clipOf(g,clip),phase,name);
  assert.ok(at('Face_Blink',.5,'Face_LidL')<rest('Face_LidL')-.01,entry.id+' blink closes the left eye');assert.ok(at('Face_Blink',.5,'Face_LidR')<rest('Face_LidR')-.01);
  assert.ok(Math.abs(at('Face_Blink',1,'Face_LidL')-rest('Face_LidL'))<1e-4,entry.id+' and opens again');
  assert.ok(at('Face_EyesClosed',1,'Face_LidL')<rest('Face_LidL')-.01);
  assert.ok(at('Face_Surprised',1,'Face_Jaw')<rest('Face_Jaw')-.008&&at('Face_Surprised',1,'Face_BrowL')>rest('Face_BrowL')+.005,entry.id+' surprised');
  assert.ok(at('Face_Happy',1,'Face_MouthL')>rest('Face_MouthL')+.004&&at('Face_Happy',1,'Face_MouthR')>rest('Face_MouthR')+.004,entry.id+' happy');
  assert.ok(at('Face_Sad',1,'Face_MouthL')<rest('Face_MouthL')-.004,entry.id+' sad');
  for(const bone of FACE_BONES)assert.ok(Math.abs(at('Face_Neutral',1,bone)-rest(bone))<1e-5,entry.id+' neutral is the rest face');
  // Life in the body clips: Idle blinks once per loop, Death ends with the eyes closed.
  const idle=clipOf(g,'Idle'),death=clipOf(g,'Death'),lidAt=(clip,phase)=>{const ch=clip.channels.find(c=>c.node===node(g,'Face_LidL')&&c.path==='translation');assert.ok(ch,entry.id+' '+clip.name+' has a lid track');
   const pose=sampleRigPose(g.rig,clip,clip.duration*phase,{loop:false}),head=pose.world[node(g,'mixamorig:Head')],lid=pose.world[node(g,'Face_LidL')];
   // Lid offset along the head's own up axis.
   const d=[lid[12]-head[12],lid[13]-head[13],lid[14]-head[14]];return d[0]*head[4]+d[1]*head[5]+d[2]*head[6]};
  const open=lidAt(idle,.1);assert.ok(lidAt(idle,.5)<open-.01,entry.id+' idle blinks');assert.ok(Math.abs(lidAt(idle,.9)-open)<1e-4);
  assert.ok(lidAt(death,1)<lidAt(death,0)-.01,entry.id+' death closes the eyes');
 }
});

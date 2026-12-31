import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {compileSkeletalClip} from '../js/core/skeletal-animation.js';
import {retargetTacticalClipsToNation,inspectTacticalNationClips} from '../js/core/tactical-nation-animations.js';

async function load(path){
 const bytes=await readFile(new URL('../'+path,import.meta.url));
 return parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
}

test('Tactical CrouchWalk and turns retarget onto a real nation soldier skeleton',async()=>{
 const source=await load('assets/free/warlike/tactical-pack/modern-infantry-soldier.glb');
 const target=await load('assets/free/warlike/realistic-assets/characters/nations/drc-soldier/drc-soldier_animated.glb');
 const clips=retargetTacticalClipsToNation(source.rig,target.rig);
 assert.deepEqual(inspectTacticalNationClips(clips),[]);
 assert.deepEqual(clips.map(c=>[c.name,c.loop]),[['CrouchWalk',true],['TurnLeft',false],['TurnRight',false]]);
 for(const clip of clips){
  assert.ok(clip.channels.some(c=>/thumb|index/i.test(c.bone)),clip.name+' doigts fermés');
  const compiled=compileSkeletalClip(target.rig,clip);
  for(const time of [0,clip.duration/2,clip.duration]){
   const pose=sampleRigPose(target.rig,compiled,time);
   assert.ok(pose.nodes.every(n=>n.rotation.every(Number.isFinite)),clip.name+' pose finie');
   assert.ok(deformGlbParts(target,pose).every(part=>part.every(Number.isFinite)),clip.name+' sommets finis');
  }
 }
});

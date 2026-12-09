import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {realModels3d} from '../js/assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {sampleRigPose,deformGlbParts,resolveAnimationClip} from '../js/core/gltf-animation.js';
import {warlikeCharacterModels3d} from '../js/assets/warlike-characters.js';
import {CHARACTERS} from '../scripts/assets/warlike-characters/characters.mjs';
import {CLIP_NAMES} from '../scripts/assets/warlike-characters/animations.mjs';

const load=async entry=>{const b=readFileSync(new URL('../'+entry.url.slice(2),import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const bounds=(g,clip,phase)=>{const pose=sampleRigPose(g.rig,clip,clip?clip.duration*phase:0,{loop:false}),parts=deformGlbParts(g,pose),min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];
 for(const v of parts)for(let i=0;i<v.length;i+=6)for(let a=0;a<3;a++){const x=v[i+a]*g.normalizationScale+g.normalizationCenter[a];assert.ok(Number.isFinite(x));min[a]=Math.min(min[a],x);max[a]=Math.max(max[a],x)}return {min,max}};

test('the character GLB files and their catalog are up to date with their recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-characters.mjs','--check'],{cwd:new URL('..',import.meta.url)});
 assert.deepEqual(warlikeCharacterModels3d.map(e=>e.id),CHARACTERS.map(c=>'warlike-character-'+c.id));
 for(const e of warlikeCharacterModels3d)assert.ok(realModels3d.includes(e),e.id+' is in the 3D catalog');
 const atlas=JSON.parse(readFileSync(new URL('../assets/free/warlike/characters/previews/atlas.json',import.meta.url),'utf8')).items;
 for(const c of CHARACTERS)assert.ok(atlas[c.id+'.webp'],c.id+' has a thumbnail');
});

test('every character is a skinned humanoid in T-pose that the engine Avatar maps without errors',async()=>{
 for(const entry of warlikeCharacterModels3d){const g=await load(entry);
  const avatar=createHumanoidAvatar(g.rig),report=inspectHumanoidRestPose(g.rig,avatar);
  assert.deepEqual(report.errors,[],entry.id);assert.deepEqual(report.warnings,[],entry.id);assert.equal(report.pose,'t-pose',entry.id);assert.ok(report.skinned,entry.id);
  for(const name of g.rig.nodes.map(n=>n.name).filter(n=>/^mixamorig:/.test(n)))assert.match(name,/^mixamorig:[A-Z][A-Za-z0-9_]+$/);
  for(const socket of entry.rig.sockets)assert.ok(g.rig.nodes.some(n=>n.name===socket),entry.id+' socket '+socket);
  assert.ok(entry.triangles<8000,entry.id+' stays light enough for dozens on screen ('+entry.triangles+')');
  assert.ok(entry.rig.garments.includes('Body'));
 }
});

test('the twelve shared clips are present, picked by the Animator and keep the body sane',async()=>{
 for(const entry of warlikeCharacterModels3d){const g=await load(entry),clips=g.rig.animations.filter(c=>!c.name.startsWith('Face_'));
  assert.deepEqual(clips.map(c=>c.name),CLIP_NAMES);assert.equal(CLIP_NAMES.length,12);
  for(const [state,name] of [['idle','Idle'],['walk','Walk'],['jump','Jump'],['attack','Attack'],['death','Death']])assert.equal(resolveAnimationClip(clips,state)?.name,name);
  const rest=bounds(g,null,0),height=rest.max[1]-rest.min[1],clip=n=>clips.find(c=>c.name===n);
  assert.ok(height>1.6&&height<2.45,entry.id+' height '+height);
  const idle=bounds(g,clip('Idle'),.3);assert.ok(idle.min[1]>-.03,entry.id+' idle feet on the ground');assert.ok(idle.max[0]-idle.min[0]<1.2,entry.id+' idle arms down');
  // Bone heights (tools and hats held up do not count).
  const bone=(c,phase,name)=>{const pose=sampleRigPose(g.rig,c,c.duration*phase,{loop:false}),i=g.rig.nodes.findIndex(n=>n.name==='mixamorig:'+name);return pose.world[i][13]};
  const restHead=bone(clip('Idle'),0,'Head');
  assert.ok(bone(clip('Crouch'),0,'Head')<restHead-.25,entry.id+' crouch is lower');
  assert.ok(Math.min(bone(clip('Jump'),.6,'LeftFoot'),bone(clip('Jump'),.6,'RightFoot'))>.25,entry.id+' jump leaves the ground');
  assert.ok(bone(clip('Death'),1,'Head')<.45&&bone(clip('Death'),1,'Hips')<.45,entry.id+' death ends lying down');
  for(const c of clips)for(const phase of [0,.5,1])bounds(g,c,phase);
 }
});

test('the soldier holds his rifle like a shooter: stock in the shoulder, barrel ahead, left hand on the handguard',async()=>{
 const {RIFLE_POSES}=await import('../scripts/assets/warlike-characters/animations.mjs');
 const {forward,handPoint,handDir,RIFLE}=await import('../scripts/assets/warlike-characters/rifle-grip.mjs');
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const check=(hold,{butt,barrel,tolerance})=>{const fk=forward({armDown:74,grip:55,...RIFLE_POSES[hold]});
  assert.ok(dist(handPoint(fk,'Right',RIFLE.butt),butt)<.03,hold+' stock in the shoulder');
  const axis=handDir(fk,'Right',RIFLE.axis),n=Math.hypot(...barrel);assert.ok(dist(axis,barrel.map(v=>v/n))<tolerance,hold+' barrel direction');
  assert.ok(handDir(fk,'Right',RIFLE.up)[1]>.5,hold+' rifle upright');
  const a=handPoint(fk,'Right',RIFLE.guardFrom),b=handPoint(fk,'Right',RIFLE.guardTo),palm=handPoint(fk,'Left',[.075,-.03,0]);
  const near=Math.min(...[0,.25,.5,.75,1].map(t=>dist(palm,a.map((v,i)=>v+(b[i]-v)*t))));assert.ok(near<.1,hold+' left hand on the handguard ('+near.toFixed(3)+')');};
 check('aim',{butt:[-.13,1.45,.09],barrel:[.03,0,1],tolerance:.05});
 check('ready',{butt:[-.13,1.4,.1],barrel:[.12,-.5,.86],tolerance:.15});
 const soldier=CHARACTERS.find(c=>c.id==='soldier');assert.equal(soldier.grip,'rifle');
});

test('arms down, the shoulders stay round: nothing pokes above the shoulder line (right side, free of straps)',async()=>{
 for(const id of ['civilian-man','civilian-woman','nurse','police-officer']){const entry=warlikeCharacterModels3d.find(e=>e.id==='warlike-character-'+id),g=await load(entry);
  const clip=g.rig.animations.find(c=>c.name==='Idle'),pose=sampleRigPose(g.rig,clip,0,{loop:false}),parts=deformGlbParts(g,pose);
  const arm=g.rig.nodes.findIndex(n=>n.name==='mixamorig:RightArm'),jy=pose.world[arm][13],jx=pose.world[arm][12];let top=-1;
  for(const v of parts)for(let i=0;i<v.length;i+=6){const p=[0,1,2].map(a=>v[i+a]*g.normalizationScale+g.normalizationCenter[a]);
   if(p[0]<0&&Math.abs(Math.abs(p[0])-Math.abs(jx))<.045&&Math.abs(p[2])<.1&&p[1]<jy+.2)top=Math.max(top,p[1])}
  assert.ok(top<jy+.06,id+' shoulder top '+(top-jy).toFixed(3)+' m above the joint');
 }
});

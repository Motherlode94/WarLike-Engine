import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspectAnimatorGraph,stepAnimator,setAnimatorParameter,setAnimatorTrigger} from '../js/core/animator-graph.js';
import {canLinkInfantry,linkInfantry,infantrySet} from '../js/core/infantry-animator.js';
import {animatorWire} from '../js/ui/animator-wires.js';
import {warlikeWeaponAnimationModels3d} from '../js/assets/warlike-weapon-animations.js';
import {createHumanoidAvatar,retargetHumanoidClip} from '../js/core/humanoid-avatar.js';
import {readAnimationRig} from '../js/core/gltf-animation.js';

const file=path=>readFileSync(new URL('../assets/free/warlike/'+path,import.meta.url));
const template=JSON.parse(file('tactical-pack/prefabs/modern_infantry_soldier.json')).components.animatorGraph;
// Read just the float channels of the two shipping GLBs, without a WebGL context.
function readRig(path){
 const b=file(path),end=20+b.readUInt32LE(12),json=JSON.parse(b.toString('utf8',20,end));
 return readAnimationRig(json,id=>{
  const a=json.accessors[id],v=json.bufferViews[a.bufferView],components={VEC3:3,VEC4:4,SCALAR:1,MAT4:16}[a.type];
  assert.equal(a.componentType,5126);assert.ok(!v.byteStride);
  return {components,count:a.count,data:new Float32Array(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),components*a.count)};
 });
}
const rig=readRig('tactical-pack/modern-infantry-soldier.glb'),source=readRig('animations/weapon-animations.glb');
const library=warlikeWeaponAnimationModels3d.find(m=>m.id===infantrySet.library);
const motions=new Map(rig.animations.map(c=>[c.name,c]));
for(const [key,original] of Object.entries(library.animationSets[infantrySet.set].clips)){
 const clip=source.animations.find(c=>c.name===original),name=library.animationAliases[key]||key;
 motions.set(name,{...clip,name});
}
const create=()=>linkInfantry(template,[...motions.values()]);
const actor=()=>({animatorGraph:JSON.parse(JSON.stringify(create())),id:1,x:0,y:0,grounded3d:true});
function advance(o,speed=0,frames=18){
 for(let i=0;i<frames;i++){o.x+=speed*64/60;stepAnimator(o,1/60)}
 return o._animatorFrame.clip;
}
test('all rifle motions transfer to the shipping Tactical Pack skeleton',()=>{
 for(const name of Object.values(library.animationSets.Rifle.clips)){
  const fitted=retargetHumanoidClip(source,rig,source.animations.find(c=>c.name===name),createHumanoidAvatar(source),createHumanoidAvatar(rig),{fps:20});
  assert.ok(fitted.channels.length>0);
  assert.ok(fitted.channels.every(c=>c.keys.length&&c.keys.every(k=>k.value.every(Number.isFinite))));
 }
});
test('15 reachable states, unmodified original IDs and no silent replacement',()=>{
 const original=JSON.stringify(template),graph=create();
 assert.deepEqual(inspectAnimatorGraph(graph),[]);assert.equal(graph.states.length,15);
 assert.equal(JSON.stringify(template),original);assert.equal(canLinkInfantry(graph),false);
 assert.throws(()=>linkInfantry(graph,[...motions.values()]));
 assert.throws(()=>linkInfantry(template,rig.animations));
 const seen=new Set([graph.entry,'*']);
 for(const id of seen)for(const t of graph.transitions)if(t.from===id)seen.add(t.to);
 for(const s of graph.states){assert.ok(seen.has(s.id));assert.equal(s.duration,motions.get(s.clip).duration)}
 for(const s of template.states)assert.ok(graph.states.find(t=>t.id===s.id));
});
test('movement drives idle, walk, run, sprint, crouch and aim with hysteresis',()=>{
 const o=actor();assert.equal(advance(o),'Idle');
 for(const [speed,clip] of [[2,'Walk'],[4,'Run'],[7,'Sprint_Rifle'],[5.8,'Sprint_Rifle'],[0,'Idle']])assert.equal(advance(o,speed),clip);
 for(const [key,a,b] of [['crouch','Crouch','CrouchWalk'],['aim','Aim','Aim_Walk']]){
  setAnimatorParameter(o,key,true);assert.equal(advance(o),a);assert.equal(advance(o,2),b);
  setAnimatorParameter(o,key,false);assert.equal(advance(o),'Idle');
 }
});
test('one-shot triggers are consumed and completion returns to locomotion or aim',()=>{
 for(const [key,clip] of Object.entries({shoot:'Attack',reload:'Reload',turnLeft:'TurnLeft',turnRight:'TurnRight',jump:'Jump',interact:'Interact',hit:'Hit'})){
  const o=actor(),aim=key==='shoot'||key==='reload';
  setAnimatorParameter(o,'aim',aim);advance(o);setAnimatorTrigger(o,key);
  assert.equal(advance(o,0,1),clip);assert.equal(o.animatorParameters[key],false);
  assert.equal(advance(o,0,Math.ceil(motions.get(clip).duration*60)+20),aim?'Aim':'Idle');
 }
});
test('edges are directional and bypass intermediate states',()=>{
 const a={x:20,y:60},b={x:276,y:60},c={x:532,y:60};
 assert.notEqual(animatorWire(a,b),animatorWire(b,a));
 assert.match(animatorWire(a,c,[a,b,c]),/ V /);
 assert.notEqual(animatorWire(a,c,[a,b,c]),animatorWire(a,c,[a,b,c],1));
 assert.doesNotMatch(animatorWire(a,a),/NaN|undefined/);
});

import {militaryClips,makeMilitaryClip} from '../js/core/military-clips.js';
import {sampleRigPose} from '../js/core/gltf-animation.js';
test('Tactical Pack specialist clips animate the soldier, close loops and clear the floor',()=>{
 assert.equal(new Set(militaryClips.map(c=>c.name)).size,36);
 const before=JSON.stringify(rig.nodes);
 for(const {name,loop} of militaryClips){
  const clip=makeMilitaryClip(rig,name);
  assert.equal(clip.loop,loop);
  const channels=clip.channels.map(({path,bone,keys,interpolation})=>{
   const node=rig.nodes.findIndex(n=>n.name===bone);
   assert.ok(node>=0);
   if(loop)assert.deepEqual(keys[0].value,keys.at(-1).value,name);
   for(const [i,k] of keys.entries()){
    if(i)assert.ok(k.time>keys[i-1].time);
    assert.ok(k.value.every(Number.isFinite));
    if(path==='rotation')assert.ok(Math.abs(Math.hypot(...k.value)-1)<1e-6);
   }
   return {node,path,interpolation,components:path==='rotation'?4:3,times:keys.map(k=>k.time),values:keys.flatMap(k=>k.value)};
  });
  assert.ok(channels.some(c=>c.path==='rotation'&&new Set(c.values).size>3),name);
  for(let i=0;i<=60;i++){
   const {world}=sampleRigPose(rig,{...clip,channels},clip.duration*i/60,{loop:false});
   for(const matrix of world.slice(1))assert.ok(matrix[13]>=0,name);
  }
 }
 assert.equal(JSON.stringify(rig.nodes),before);
 assert.throws(()=>makeMilitaryClip(rig,'Absent'));
 assert.throws(()=>makeMilitaryClip({nodes:[]},'Radio'));
});

test('injury and surrender transitions share exact endpoints with their loops',()=>{
 const endpoint=(name,i)=>makeMilitaryClip(rig,name).channels.map(c=>c.keys.at(i).value);
 for(const chain of [['FallWounded','Downed','RecoverWounded'],['RaiseHands','Surrender','LowerHands']]){
  assert.deepEqual(endpoint(chain[0],-1),endpoint(chain[1],0));
  assert.deepEqual(endpoint(chain[1],-1),endpoint(chain[2],0));
 }
});
test('paired evacuation poses share timing and keep the carrier hands near the passenger knees',()=>{
 const sample=(name)=>{
  const clip=makeMilitaryClip(rig,name);
  const channels=clip.channels.map(c=>({node:rig.nodes.findIndex(n=>n.name===c.bone),path:c.path,
   interpolation:c.interpolation,components:c.path==='rotation'?4:3,times:c.keys.map(k=>k.time),values:c.keys.flatMap(k=>k.value)}));
  return {...clip,channels};
 };
 for(const suffix of ['Idle','Walk']){
  const a=sample('BackCarry'+suffix),b=sample('Carried'+suffix);
  assert.equal(a.duration,b.duration);assert.ok(a.loop&&b.loop);
  for(let i=0;i<30;i++){
   const time=i*a.duration/30,carrier=sampleRigPose(rig,a,time),passenger=sampleRigPose(rig,b,time);
   for(const side of ['L','R']){
    const hand=carrier.world[rig.nodes.findIndex(n=>n.name==='Hand_'+side)];
    const knee=passenger.world[rig.nodes.findIndex(n=>n.name==='LowerLeg_'+side)];
    const gap=Math.hypot(hand[12]-knee[12],hand[13]-knee[13],hand[14]-knee[14]+.30);
    assert.ok(gap<.15,suffix+' '+side+' '+gap);
   }
  }
 }
});

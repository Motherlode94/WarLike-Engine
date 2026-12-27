// MESHY.AN.02 — the 16 nation and faction soldiers: one skeleton, one Animator, clips in step with the real movement.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeRealisticModels3d,warlikeRealisticAnimatorControllers} from '../js/assets/warlike-realistic-assets.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {createHumanoidAvatar,inspectHumanoidRestPose} from '../js/core/humanoid-avatar.js';
import {inspectAnimatorGraph,stepAnimator,setAnimatorParameter,setAnimatorTrigger,resetAnimators} from '../js/core/animator-graph.js';
const soldiers=warlikeRealisticModels3d.filter(a=>a.animatorController==='warlike-soldier-controller'),load=m=>{const b=readFileSync(new URL('../'+m.url,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
test('same bones, sockets and clips on every soldier; the original model is still there',()=>{
 assert.equal(soldiers.length,16);const first=soldiers[0];
 for(const m of soldiers){const g=load(m),names=g.rig.nodes.filter(n=>!/soldier|rifleman|commando|mercenary|insurgent|crew/.test(n.name||'')).map(n=>n.name);assert.deepEqual(m.animationClips,first.animationClips);assert.deepEqual(m.rig,first.rig);assert.ok(m.rig.sockets.includes('Socket_Weapon'));
  assert.deepEqual(g.rig.animations.map(a=>a.name),m.animationClips);assert.ok(names.includes('RightHand')&&names.includes('Socket_Weapon'));const rest=inspectHumanoidRestPose(g.rig,createHumanoidAvatar(g.rig));assert.equal(rest.pose,'t-pose',m.id);assert.deepEqual(rest.errors,[]);
  assert.ok(warlikeRealisticModels3d.some(a=>a.id===m.derivedFrom&&a.sourceVariant!=='animated'));
  // No face stretched across the body in the poses that move the arms and legs most.
  const area=v=>{let worst=0;for(const p of v)for(let i=0;i<p.length;i+=18)for(const [a,b] of [[0,6],[6,12],[12,0]])worst=Math.max(worst,Math.hypot(p[i+a]-p[i+b],p[i+a+1]-p[i+b+1],p[i+a+2]-p[i+b+2]));return worst},rest0=area(deformGlbParts(g,sampleRigPose(g.rig,null,0)));
  for(const clip of ['Run','Aim','Crouch','Death']){const e=area(deformGlbParts(g,sampleRigPose(g.rig,g.rig.animations.find(a=>a.name===clip),.3)));assert.ok(e<rest0*2.6,m.id+' '+clip+' '+e+' / '+rest0)}
 }
});
test('Socket_Weapon points straight ahead while aiming',()=>{
 for(const m of soldiers){const g=load(m),pose=sampleRigPose(g.rig,g.rig.animations.find(a=>a.name==='Aim'),.5),w=pose.world[g.rig.nodes.findIndex(n=>n.name==='Socket_Weapon')],l=Math.hypot(w[8],w[9],w[10]);assert.ok(w[10]/l>.99,m.id+' '+[w[8],w[9],w[10]]);assert.ok(w[5]/l>.98)}
});
test('one shared Animator: speed drives the walk, armed or not; aim, shoot, crouch, death',()=>{
 assert.equal(warlikeRealisticAnimatorControllers.length,1);const graph=warlikeRealisticAnimatorControllers[0].graph;assert.deepEqual(inspectAnimatorGraph(graph),[]);for(const m of soldiers)assert.deepEqual(m.nativePrefab.components.animatorGraph,graph);
 resetAnimators();const o={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,hp:100,animatorGraph:structuredClone(graph)},run=(s,v=0)=>{for(let i=0;i<s*60;i++){o.y+=v*64/60;stepAnimator(o,1/60,{mode:'3d'})}},clip=()=>o._animatorFrame.samples.toSorted((a,b)=>b.weight-a.weight)[0].clip;
 run(.2);assert.equal(clip(),'Idle');run(.5,2.2);assert.equal(clip(),'Walk');run(.5,5.5);assert.equal(clip(),'Run');run(.3);assert.equal(clip(),'Idle');
 setAnimatorParameter(o,'armed',true);run(.4);assert.equal(clip(),'Idle_Rifle');run(.5,2.2);assert.equal(clip(),'Walk_Rifle');run(.3);setAnimatorParameter(o,'aim',true);run(.4);assert.equal(clip(),'Aim');setAnimatorTrigger(o,'shoot');run(.1);assert.equal(clip(),'Attack');run(2);assert.equal(clip(),'Aim');
 setAnimatorParameter(o,'aim',false);run(.4);setAnimatorParameter(o,'crouch',true);run(.4);assert.equal(clip(),'Crouch_Rifle');o.hp=0;run(.5);assert.equal(clip(),'Death');
});

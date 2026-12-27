// Combat clips of the Tactical Pack soldiers, on the real GLBs and with the engine's own pose sampling and Animator.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {inspectAnimatorGraph,stepAnimator,setAnimatorParameter,setAnimatorTrigger,resetAnimators} from '../js/core/animator-graph.js';
const soldiers=warlikeOriginalModels3d.filter(m=>m.pack==='tactical-pack'&&m.tacticalFamily==='Characters'),load=m=>{const b=readFileSync(new URL('../'+m.url,import.meta.url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const BASE=['Idle','Walk','Run','Sprint','Crouch','CrouchWalk','Jump','TurnLeft','TurnRight','Interact'];
/** Lowest and highest point of the deformed body, in heights of the standing soldier. */
const span=(g,name,t)=>{let lo=9,hi=-9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,g.rig.animations.find(a=>a.name===name),t,{loop:false})))for(let i=1;i<v.length;i+=6){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}return [lo,hi]};
test('every soldier keeps its ten clips and gains its combat clips',()=>{
 assert.equal(soldiers.length,7);
 for(const m of soldiers){const g=load(m),names=g.rig.animations.map(a=>a.name),crew=/crew/.test(m.id);assert.deepEqual(names,[...BASE,...(crew?['Attack','Hit','Death']:['Aim','Shoot','Reload','Hit','Death'])],m.id);assert.equal(g.rig.nodes.some(n=>n.name==='Weapon'),!crew,m.id);
  const [floor]=span(g,'Idle',0),[deadLow,deadHigh]=span(g,'Death',1.6),[hit]=span(g,'Hit',.1),[aim]=span(g,crew?'Attack':'Aim',.3);
  assert.ok(Math.abs(deadLow-floor)<.015,m.id+' lies on the ground '+(deadLow-floor));assert.ok(deadHigh-deadLow<.5,m.id+' is down '+(deadHigh-deadLow));for(const y of [hit,aim])assert.ok(Math.abs(y-floor)<.03,m.id+' feet '+(y-floor));
 }
});
test('Animator of a soldier taken from the library: walk, aim, shoot, reload, hit, death',()=>{
 const at=o=>o._animatorFrame.name;
 for(const m of soldiers){resetAnimators();const crew=/crew/.test(m.id),o={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,hp:100,animatorGraph:structuredClone(m.nativePrefab.components.animatorGraph)};assert.deepEqual(inspectAnimatorGraph(o.animatorGraph),[],m.id);
  const run=(s,v=0)=>{for(let i=0;i<s*60;i++){o.y+=v*64/60;stepAnimator(o,1/60,{mode:'3d'})}};
  run(.3);assert.equal(at(o),'Locomotion');run(.5,2.2);assert.equal(o._animatorFrame.samples.toSorted((a,b)=>b.weight-a.weight)[0].clip,'Walk',m.id);run(.3);
  if(!crew){setAnimatorParameter(o,'aim',true);run(.3);assert.equal(at(o),'Aim');setAnimatorTrigger(o,'shoot');run(.1);assert.equal(at(o),'Shoot');run(1.2);assert.equal(at(o),'Aim');setAnimatorTrigger(o,'reload');run(.5);assert.equal(at(o),'Reload');run(2.4);assert.equal(at(o),'Aim');setAnimatorParameter(o,'aim',false);run(.4)}
  else{setAnimatorTrigger(o,'attack');run(.1);assert.equal(at(o),'Attack');run(1)}
  assert.equal(at(o),'Locomotion',m.id);setAnimatorTrigger(o,'hit');run(.1);assert.equal(at(o),'Hit');run(.8);assert.equal(at(o),'Locomotion');o.hp=0;run(3);assert.equal(at(o),'Death');
 }
});

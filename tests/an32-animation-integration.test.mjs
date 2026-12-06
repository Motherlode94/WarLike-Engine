import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {stepAnimator,animatorPoseOptions} from '../js/core/animator-graph.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {attachProjectScript} from '../js/core/editor-behavior-attachments.js';
import {canonicalScene,runtimeEntities} from '../js/core/scene-contract.js';

test('AN.32 independent animated actors use reusable project scripts and real GLB poses',()=>{
 const bytes=readFileSync(new URL('../assets/free/quaternius/universal-animation-library/ual1-standard.glb',import.meta.url));
 const geometry=parseGlb(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 const rig=geometry.rig,clip=rig.animations.find(c=>c.name==='Walk_Formal_Loop');
 assert(clip?.duration>0);
 const source=readFileSync(new URL('../examples/animation/AnimatorStateMonitor.wls',import.meta.url),'utf8');
 const project={id:'an32',scripts:[{id:'monitor',name:'AnimatorStateMonitor.wls',source,revision:1}]};
 const actors=Array.from({length:3},(_,i)=>({id:i+1,name:'Actor '+i,type:'object',x:i*128,y:0,w:64,h:128,animatorGraph:{enabled:true,entry:'idle',states:[{id:'idle',name:'Idle',clip:clip.name,duration:clip.duration,loop:true}],transitions:[]}}));
 for(const actor of actors)assert.equal(attachProjectScript(project,actor,'monitor'),true);
 const restored=runtimeEntities(canonicalScene(actors));
 assert.equal(restored.length,3);
 for(const actor of restored){assert.equal(actor.warScripts[0].scriptId,'monitor');assert.deepEqual(actor.animatorGraph,actors[actor.id-1].animatorGraph);}
 for(const [i,actor] of restored.entries())for(let j=0;j<=i;j++)stepAnimator(actor,.1);
 const context={mode:'3d',entities:restored,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const runtime=new WarScriptRuntime();runtime.update(.02,context);runtime.late();assert.deepEqual(runtime.errors,[]);
 const progress=restored.map(o=>o.warScripts[0].runtime.fields.progress);
 assert(progress[0]<progress[1]&&progress[1]<progress[2]);
 assert(restored.every(o=>o.warScripts[0].runtime.fields.idle));
 const poses=restored.map(o=>{const sample=animatorPoseOptions(o._animatorFrame,rig.animations).samples[0];assert.equal(sample.clip.name,clip.name);return deformGlbParts(geometry,sampleRigPose(rig,sample.clip,sample.time))});
 assert(poses[0].some((part,i)=>part.some((v,j)=>Math.abs(v-poses[2][i][j])>.0001)));
 assert.equal(project.scripts[0].source,source);
});

// OnAnimatorIK and the script IK API (SetIKPosition/Rotation/Weight, hints, SetLookAt…) solved on a humanoid avatar,
// in C#, WarScript and JavaScript (isolated Worker), as Unity's IK pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultAnimationRig,cacheAnimationGeometry,resetSkeletalRuntime,sampleEntityRigPose,modelToWorld} from '../js/core/skeletal-animation.js';
import {resetAnimators} from '../js/core/animator-graph.js';
import {stepEntityAnimations} from '../js/core/animation-runtime.js';
import {advanceGameTime,resetGameTime} from '../js/core/game-time.js';
import * as api from '../js/core/animator-api.js';
import {toEuler} from '../js/core/script-api-unity.js';
import {rotationQuaternion3d} from '../js/core/collider-3d.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {compileWarScript} from '../script-editor/warscript.js';
import {scriptWorkerMain} from '../js/core/web-script-worker.js';
import {IsolatedWebScripts,validateScriptReply} from '../js/core/web-script-sandbox.js';

const node=(name,t)=>({name,translation:t,rotation:[0,0,0,1],scale:[1,1,1],children:[]});
// Hips → Spine → (Head, L_Up → L_Low → L_Hand): a left arm stretched along +X.
const rig={nodes:[node('Hips',[0,1,0]),node('Spine',[0,.4,0]),node('Head',[0,.5,0]),node('L_Up',[.2,.3,0]),node('L_Low',[.3,0,0]),node('L_Hand',[.3,0,0])],parents:[-1,0,1,1,3,4],skins:[],animations:[]};
const geometry={rig,normalizationScale:1,normalizationCenter:[0,1,0],normalizedSize:[1,2,1]};
const avatar={schema:'warlike.avatar.v1',enabled:true,bones:{hips:'Hips',spine:'Spine',head:'Head',leftUpperArm:'L_Up',leftLowerArm:'L_Low',leftHand:'L_Hand'}};
function actor(extra={}){
 cacheAnimationGeometry('ik-rig',geometry);
 return {id:1,name:'Hero',type:'mesh3d',assetId:'ik-rig',x:0,y:0,w:64,h:128,depth3d:64,elevation3d:0,rotation:0,
  animationRig:{...defaultAnimationRig(),avatar},animatorGraph:{enabled:true,entry:'idle',parameters:[],transitions:[],states:[{id:'idle',name:'Idle',clip:'none',duration:1,loop:true}]},...extra};
}
const fresh=()=>{resetAnimators();resetSkeletalRuntime();resetGameTime();advanceGameTime(.02)};
const world=(o,name)=>{const pose=sampleEntityRigPose(o,geometry,{},[o]),i=rig.nodes.findIndex(n=>n.name===name);return modelToWorld(o,geometry,Array.from(pose.world[i].slice(12,15)))};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

test('SetIKPosition brings the hand to a reachable target; the weight blends; the IK expires when the script stops',()=>{
 fresh();const o=actor(),rest=world(o,'L_Hand');
 const target={x:rest[0]-.25,y:rest[1]+.25,z:rest[2]+.1};
 api.callAnimator(o,'SetIKPosition',['LeftHand',target]);api.callAnimator(o,'SetIKPositionWeight',[{$enum:'AvatarIKGoal',value:'LeftHand'},1]);
 assert.ok(dist(world(o,'L_Hand'),[target.x,target.y,target.z])<1e-3,'hand on the target');
 assert.equal(api.callAnimator(o,'GetIKPositionWeight',['LeftHand']),1);
 api.callAnimator(o,'SetIKPositionWeight',['LeftHand',.5]);
 const half=dist(world(o,'L_Hand'),rest);assert.ok(half>.05&&dist(world(o,'L_Hand'),[target.x,target.y,target.z])>.01,'half weight: in between');
 advanceGameTime(.02);assert.ok(dist(world(o,'L_Hand'),rest)>.05,'still set the next frame (JavaScript commands arrive a frame later)');
 advanceGameTime(.02);assert.ok(dist(world(o,'L_Hand'),rest)<1e-9,'expired: the pose is released');
 assert.throws(()=>api.callAnimator(o,'SetIKPosition',['LeftWing',target]),/AvatarIKGoal inconnu/);
});

test('SetIKRotation orients the hand like an object with that transform.rotation; SetLookAt turns the head',()=>{
 fresh();const o=actor();
 const rest=world(o,'L_Hand');api.callAnimator(o,'SetIKPosition',['LeftHand',{x:rest[0],y:rest[1],z:rest[2]}]);api.callAnimator(o,'SetIKPositionWeight',['LeftHand',1]);
 // A Unity rotation of 90° about Y: the hand must end up with the engine rotation an object gets from the same value.
 const q={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2},e=toEuler(q),expected=rotationQuaternion3d({rotationX3d:e.x,rotation:e.y,rotationZ3d:e.z});
 // q and −q are the same rotation.
 const got=api.scriptQuaternionToEngine(q),same=got[0]*expected.x+got[1]*expected.y+got[2]*expected.z+got[3]*expected.w;assert.ok(Math.abs(same)>1-1e-9,'same conversion as the script API '+same);
 api.callAnimator(o,'SetIKRotation',['LeftHand',q]);api.callAnimator(o,'SetIKRotationWeight',['LeftHand',1]);
 const pose=sampleEntityRigPose(o,geometry,{},[o]),r=pose.rotations[5],d=Math.abs(r[0]*expected.x+r[1]*expected.y+r[2]*expected.z+r[3]*expected.w);
 assert.ok(d>1-1e-6,'hand rotation = target ('+d+')');
 // Look-at: the head turns toward a point on its right.
 const head=world(o,'Head');api.callAnimator(o,'SetLookAtPosition',[{x:head[0]+3,y:head[1],z:head[2]}]);api.callAnimator(o,'SetLookAtWeight',[1]);
 const turned=sampleEntityRigPose(o,geometry,{},[o]).rotations[2];assert.ok(Math.abs(turned[3])<.999,'head turned');
});

test('C#: OnAnimatorIK(layerIndex) runs after the animation step for the base layer and the « IK Pass » layers',()=>{
 fresh();
 const src=`using UnityEngine;
public class Reach : MonoBehaviour {
 public int calls; public int layers;
 void OnAnimatorIK(int layerIndex){
  Animator a = GetComponent<Animator>();
  calls = calls + 1; layers = layers + layerIndex;
  a.SetIKPosition(AvatarIKGoal.LeftHand, new Vector3(0.3f, 2.0f, 0.6f));
  a.SetIKPositionWeight(AvatarIKGoal.LeftHand, 1f);
 }
}`;
 assert.equal(compileWarScript(src).ok,true,JSON.stringify(compileWarScript(src).diagnostics));
 const o=actor({warScripts:[{scriptId:'r',name:'Reach.wls',enabled:true,values:{},unityAxes:true}]});
 o.animatorGraph.layers=[{name:'Upper',clip:'none',weight:1,ikPass:true}];
 const ctx={mode:'3d',entities:[o],project:{id:'ik',scripts:[{id:'r',name:'Reach.wls',language:'warscript',source:src}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);stepEntityAnimations([o],.02,{mode:'3d'});rt.late();
 assert.deepEqual(rt.errors,[]);
 const f=o.warScripts[0].runtime.fields;assert.equal(f.calls,2,'base layer + IK Pass layer');assert.equal(f.layers,1);
 assert.ok(dist(world(o,'L_Hand'),[.3,2,.6])<1e-3,'hand on the target');
});

test('JavaScript (isolated Worker): OnAnimatorIK(ctx, layerIndex) in the late phase, the hand reaches the same target',async()=>{
 fresh();
 const JS=`export function OnAnimatorIK(ctx,layer){ctx.Set("layer",layer);ctx.Animator.SetIKPosition("LeftHand",{x:0.3,y:2.0,z:0.6});ctx.Animator.SetIKPositionWeight("LeftHand",1);ctx.Set("read",ctx.Animator.GetIKPositionWeight("LeftHand"))}`;
 const saved={self:globalThis.self,postMessage:globalThis.postMessage,addEventListener:globalThis.addEventListener,Blob:globalThis.Blob,create:URL.createObjectURL,revoke:URL.revokeObjectURL};
 const replies=[];let handler=null;
 globalThis.self=globalThis;globalThis.postMessage=m=>replies.push(m);globalThis.addEventListener=(type,l)=>{if(type==='message')handler=l};
 globalThis.Blob=class extends saved.Blob{constructor(parts,options){super(parts,options);this.source=parts.join('')}};
 URL.createObjectURL=blob=>'data:text/javascript,'+encodeURIComponent(blob.source);URL.revokeObjectURL=()=>{};
 try{
  scriptWorkerMain();assert.deepEqual(replies.shift(),{ready:true});
  const o=actor(),globals={},ctx={mode:'3d',playing:true,entities:[o],globals,keys:new Set(),pressedKeys:new Set(),signal(){},log(){}};
  const sandbox=new IsolatedWebScripts();sandbox.ctx=ctx;
  const component={scriptId:'js',language:'javascript',source:JS,enabled:true,values:{}};o.webScripts=[component];
  sandbox.entries=[{entity:o,component,entityIndex:0,source:JS}];
  let id=0;const send=async(type,payload)=>{await handler({data:{id:++id,type,payload}});const reply=replies.shift();assert.equal(reply.ok,true,reply.error);validateScriptReply(reply,sandbox.entries);sandbox.apply(reply);return reply};
  const payload=sandbox.snapshot();payload.scripts=[{index:0,entityIndex:0,source:JS,enabled:true,values:{},fields:{},started:false,awakened:false}];
  await send('prepare',payload);
  await send('update',sandbox.snapshot(.02));stepEntityAnimations([o],.02,{mode:'3d'});await send('late',sandbox.snapshot(.02));
  assert.equal(component.runtime?.error||'','');assert.equal(globals.layer,0);assert.equal(globals.read,1,'reads back what it set');
  assert.ok(dist(world(o,'L_Hand'),[.3,2,.6])<1e-3,'hand on the target');
 }finally{globalThis.self=saved.self;globalThis.postMessage=saved.postMessage;globalThis.addEventListener=saved.addEventListener;globalThis.Blob=saved.Blob;URL.createObjectURL=saved.create;URL.revokeObjectURL=saved.revoke}
});

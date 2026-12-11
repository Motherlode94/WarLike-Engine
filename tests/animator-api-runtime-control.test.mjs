// Animator execution control: enabled, updateMode (UnscaledTime keeps animating while Time.timeScale pauses the game),
// keepAnimatorStateOnDisable (neutral by default), applyRootMotion, manual Animator.Update(dt).
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetAnimators} from '../js/core/animator-graph.js';
import {stepEntityAnimations,resetAnimationRuntime} from '../js/core/animation-runtime.js';
import {gameTime,advanceGameTime,resetGameTime} from '../js/core/game-time.js';
import * as api from '../js/core/animator-api.js';

const actor=()=>({id:1,x:0,y:0,elevation3d:0,animatorGraph:{enabled:true,entry:'idle',parameters:[{name:'mix',type:'float',default:0}],
 states:[{id:'idle',name:'Idle',clip:'idle',duration:1,loop:true},{id:'run',name:'Run',clip:'run',duration:1,loop:true}],transitions:[]}});
const frame=(o,real,events=[])=>{const dt=advanceGameTime(real);stepEntityAnimations([o],dt,{onEvent:e=>events.push(e.value)});return events};

test('UnscaledTime keeps animating while Time.timeScale = 0; Normal stays frozen',()=>{
 resetAnimators();resetGameTime();const normal=actor(),unscaled={...actor(),id:2};
 api.callAnimator(unscaled,'SetUpdateMode',['UnscaledTime']);
 assert.equal(api.callAnimator(unscaled,'GetUpdateMode',[]),'UnscaledTime');
 frame(normal,.1);frame(unscaled,.1);
 gameTime.scale=0;
 const n0=normal._animatorFrame.stateTime,u0=unscaled._animatorFrame.stateTime;
 for(let i=0;i<5;i++){const dt=advanceGameTime(.05);stepEntityAnimations([normal,unscaled],dt)}
 assert.equal(normal._animatorFrame.stateTime,n0,'Normal: paused with the game');
 assert.ok(unscaled._animatorFrame.stateTime>u0+.2,'UnscaledTime: still animating');
 api.callAnimator(unscaled,'SetUpdateMode',[{$enum:'AnimatorUpdateMode',value:'Normal'}]);
 assert.equal(unscaled.animatorGraph.updateMode,undefined,'Normal is the default: nothing stored');
 assert.throws(()=>api.callAnimator(unscaled,'SetUpdateMode',['Fixed']),/Normal, AnimatePhysics ou UnscaledTime/);
 resetGameTime();
});

test('switched off and on: the state is kept by default (as before); keepAnimatorStateOnDisable = false starts again',()=>{
 for(const keep of [undefined,false]){
  resetAnimators();resetGameTime();const o=actor();
  if(keep===false)api.callAnimator(o,'SetKeepStateOnDisable',[false]);
  frame(o,.05);api.callAnimator(o,'Play',['Run']);frame(o,.05);api.callAnimator(o,'SetFloat',['mix',.5]);
  assert.equal(o._animatorFrame.stateId,'run');
  api.callAnimator(o,'SetEnabled',[false]);frame(o,.05);assert.equal(api.callAnimator(o,'GetEnabled',[]),false);
  api.callAnimator(o,'SetEnabled',[true]);frame(o,.05);
  if(keep===undefined){assert.equal(o._animatorFrame.stateId,'run','kept');assert.equal(api.callAnimator(o,'GetFloat',['mix']),.5)}
  else{assert.equal(o._animatorFrame.stateId,'idle','restarted from the entry state');assert.equal(api.callAnimator(o,'GetFloat',['mix']),0,'parameters back to default')}
 }
});

test('applyRootMotion switches the rig root motion; refused without a root bone',()=>{
 const o=actor();
 assert.equal(api.callAnimator(o,'GetApplyRootMotion',[]),false);
 assert.throws(()=>api.callAnimator(o,'SetApplyRootMotion',[true]),/root motion/);
 o.animationRig={enabled:true,clips:[],rootMotion:{enabled:false,bone:'Hips',axes:['x','z'],collision:true}};
 api.callAnimator(o,'SetApplyRootMotion',[true]);assert.equal(o.animationRig.rootMotion.enabled,true);
 assert.equal(api.callAnimator(o,'GetApplyRootMotion',[]),true);
 api.callAnimator(o,'SetApplyRootMotion',[false]);assert.equal(o.animationRig.rootMotion.enabled,false);
});

test('Animator.Update(dt) steps the Animator now and sends its events where a normal frame does',()=>{
 resetAnimators();resetGameTime();const o=actor(),events=[];
 frame(o,.05,events);events.length=0;
 const before=o._animatorFrame.stateTime;
 api.callAnimator(o,'SetEnabled',[false]);// the usual pattern: disabled, driven by hand
 api.callAnimator(o,'Update',[.25]);
 assert.ok(Math.abs(o._animatorFrame.stateTime-before-.25)<1e-9,'advanced by exactly dt');
 api.callAnimator(o,'SetEnabled',[true]);api.callAnimator(o,'Play',['Run']);api.callAnimator(o,'Update',[.01]);
 assert.deepEqual(events,['animation:idle:exit','animation:run:enter'],'events reach the Play loop sink');
 assert.throws(()=>api.callAnimator(o,'Update',[5]),/0 à 1 seconde/);
});

// ---- Animator.Update(dt) during normal frames: one progression, one root motion, events once ------------------------
import {defaultAnimationRig,recordBoneKey,cacheAnimationGeometry,resetSkeletalRuntime} from '../js/core/skeletal-animation.js';
const bone=(name,t=[0,0,0])=>({name,translation:t,rotation:[0,0,0,1],scale:[1,1,1],children:[]});
function walker(){
 // Root bone moves 1 unit (64 px) along X per second of animation; the clip carries an event at 0.5.
 const clip={name:'Advance',duration:1,loop:true,channels:[]};recordBoneKey(clip,'root','translation',0,[0,0,0]);recordBoneKey(clip,'root','translation',1,[1,0,0]);
 cacheAnimationGeometry('update-rig',{rig:{nodes:[bone('root'),bone('mid',[1,0,0])],parents:[-1,0],skins:[],animations:[]},normalizationScale:1,normalizationCenter:[0,0,0],normalizedSize:[1,1,1]});
 return {id:7,type:'mesh3d',assetId:'update-rig',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,
  animationRig:{...defaultAnimationRig(),clips:[clip],rootMotion:{enabled:true,bone:'root',axes:['x'],collision:false}},
  animatorGraph:{enabled:true,entry:'walk',parameters:[],transitions:[],states:[{id:'walk',name:'Walk',clip:'Advance',duration:1,loop:true,events:[{time:.5,type:'signal',value:'step'}]}]}};
}
/** One Play frame: script Update, the loop's animation step, then LateUpdate. */
function playFrame(o,dt,{update,late}={},events=[]){
 advanceGameTime(dt);update?.();
 stepEntityAnimations([o],dt,{onEvent:e=>events.push(e.value)});late?.();return events;
}
const fresh=()=>{resetAnimators();resetSkeletalRuntime();resetGameTime();return walker()};

test('normal frames: root motion = animation time advanced (reference)',()=>{
 const o=fresh();for(let i=0;i<10;i++)playFrame(o,.05);
 assert.ok(Math.abs(o.x-.5*64)<1e-6,'0.5 s → 32 px: '+o.x);
});

test('Update(dt) in script Update on an active Animator replaces the frame step: no double progression, no double root motion',()=>{
 const o=fresh(),events=[];
 for(let i=0;i<10;i++)playFrame(o,.05,{update:()=>api.callAnimator(o,'Update',[.1])},events);
 assert.ok(Math.abs(o.x-1*64)<1e-6,'10 × 0.1 s = 1 s → 64 px (not 1.5 s): '+o.x);
 assert.equal(events.filter(e=>e==='step').length,1,'the event at 0.5 s fires once');
});

test('Update(dt) in LateUpdate after the frame step only adds the time beyond it; root motion applied once next frame',()=>{
 const o=fresh(),events=[];
 for(let i=0;i<10;i++)playFrame(o,.05,{late:()=>api.callAnimator(o,'Update',[.1])},events);
 playFrame(o,0);// lets the last LateUpdate progression reach the root motion
 assert.ok(Math.abs(o.x-1*64)<1e-6,'each frame advances max(0.05, 0.1) = 0.1 s → 64 px: '+o.x);
 assert.equal(events.filter(e=>e==='step').length,1);
});

test('disabled Animator driven by Update(dt) in large steps: root motion of every slice is applied, once',()=>{
 const o=fresh(),events=[];o.animatorGraph.enabled=false;
 playFrame(o,.05);// the loop does not step a disabled Animator
 assert.equal(o.x,0);
 for(let i=0;i<3;i++)playFrame(o,.05,{update:()=>api.callAnimator(o,'Update',[.35])},events);
 assert.ok(Math.abs(o.x-1.05*64)<1e-6,'3 × 0.35 s (4 slices each) → 67.2 px: '+o.x);
 assert.equal(events.filter(e=>e==='step').length,1);
});

test('Update(0) evaluates without advancing and does not skip the frame step',()=>{
 const o=fresh();
 for(let i=0;i<10;i++)playFrame(o,.05,{update:()=>api.callAnimator(o,'Update',[0])});
 assert.ok(Math.abs(o.x-.5*64)<1e-6,'same as normal frames: '+o.x);
});

test('AnimatePhysics advances in the fixed steps of FixedUpdate (0.02 s), as many per frame as FixedUpdate runs',()=>{
 resetAnimators();resetSkeletalRuntime();resetGameTime();resetAnimationRuntime();
 const physics=actor(),normal={...actor(),id:2},events=[];
 physics.animatorGraph.states[0].events=[{time:.5,type:'signal',value:'half'}];
 api.callAnimator(physics,'SetUpdateMode',['AnimatePhysics']);assert.equal(api.callAnimator(physics,'GetUpdateMode',[]),'AnimatePhysics');
 // 60 FPS: some frames have no fixed step, some one; the total follows the fixed clock.
 const frames=[];for(let i=0;i<30;i++){const dt=advanceGameTime(1/60);const before=physics._animatorFrame?.stateTime??0;stepEntityAnimations([physics,normal],dt,{onEvent:e=>events.push(e.value)});frames.push(+((physics._animatorFrame?.stateTime??0)-before).toFixed(6))}
 assert.ok(frames.some(d=>d===0)&&frames.some(d=>Math.abs(d-.02)<1e-9),'frames without and with a fixed step: '+frames.join(','));
 assert.ok(frames.every(d=>Math.abs(d/.02-Math.round(d/.02))<1e-6),'only whole 0.02 s steps');
 const fixedTime=physics._animatorFrame.stateTime,normalTime=normal._animatorFrame.stateTime;
 assert.ok(Math.abs(normalTime-.5)<1e-9,'Normal: 30 × 1/60 = 0.5 s');
 assert.ok(Math.abs(fixedTime-Math.floor(.5/.02+1e-6)*.02)<1e-9,'AnimatePhysics: whole fixed steps of the elapsed time: '+fixedTime);
 assert.equal(events.filter(e=>e==='half').length,1,'events once');
 // Time.timeScale = 0 pauses the fixed cycle too.
 gameTime.scale=0;const held=physics._animatorFrame.stateTime;for(let i=0;i<5;i++){const dt=advanceGameTime(1/60);stepEntityAnimations([physics],dt)}
 assert.equal(physics._animatorFrame.stateTime,held);resetGameTime();
});

// ---- cullingMode: what the renderers drew decides (render-visibility.js) ----------------------------------------------
import {beginVisibilityFrame,markRendered,renderedRecently,resetRenderVisibility} from '../js/core/render-visibility.js';
test('render visibility: nothing drawn yet = visible; two passes of one frame = one frame; one frame of lag',()=>{
 resetRenderVisibility();const a={},b={};
 assert.equal(renderedRecently(a),true,'before any frame: visible');
 beginVisibilityFrame(100);markRendered(a);beginVisibilityFrame(100);// Game pass of the same frame
 assert.equal(renderedRecently(a),true);assert.equal(renderedRecently(b),false);
 beginVisibilityFrame(116);assert.equal(renderedRecently(a),false,'a frame drawn without it: culled');
 markRendered(a);assert.equal(renderedRecently(a),true,'drawn again');
 resetRenderVisibility();
});

test('cullingMode: CullCompletely stops an Animator nothing draws (state, events, root motion); the others go on',()=>{
 resetAnimators();resetSkeletalRuntime();resetGameTime();resetAnimationRuntime();resetRenderVisibility();
 const always=walker(),complete={...walker(),id:8},update={...walker(),id:9},events=[];
 complete.animatorGraph={...complete.animatorGraph,states:[{...complete.animatorGraph.states[0],events:[{time:.05,type:'signal',value:'tick'}]}]};
 api.callAnimator(complete,'SetCullingMode',['CullCompletely']);api.callAnimator(update,'SetCullingMode',[{$enum:'AnimatorCullingMode',value:'CullUpdateTransforms'}]);
 assert.equal(api.callAnimator(complete,'GetCullingMode',[]),'CullCompletely');
 assert.throws(()=>api.callAnimator(complete,'SetCullingMode',['Never']),/AlwaysAnimate, CullUpdateTransforms ou CullCompletely/);
 let now=0;const frame=(drawn)=>{const dt=advanceGameTime(.1);stepEntityAnimations([always,complete,update],dt,{onEvent:e=>events.push(e.value)});beginVisibilityFrame(now+=16);for(const o of drawn)markRendered(o)};
 frame([always,complete,update]);frame([always,complete,update]);// drawn: everything advances
 const t=complete._animatorFrame.stateTime,x=complete.x;
 for(let i=0;i<5;i++)frame([]);// off screen for 5 frames
 assert.ok(Math.abs(complete._animatorFrame.stateTime-(t+.1))<1e-9,'one frame of lag, then stopped: '+complete._animatorFrame.stateTime);
 assert.ok(Math.abs(complete.x-(x+6.4))<1e-6,'no root motion while culled: '+complete.x);
 assert.ok(Math.abs(always.x-7*6.4)<1e-6&&Math.abs(update.x-7*6.4)<1e-6,'AlwaysAnimate and CullUpdateTransforms keep moving');
 frame([complete]);frame([complete]);
 assert.ok(complete._animatorFrame.stateTime>t+.15,'drawn again: it goes on');
 assert.equal(events.filter(e=>e==='tick').length,1,'events not replayed');
 resetRenderVisibility();
});

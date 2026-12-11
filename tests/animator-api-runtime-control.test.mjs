// Animator execution control: enabled, updateMode (UnscaledTime keeps animating while Time.timeScale pauses the game),
// keepAnimatorStateOnDisable (neutral by default), applyRootMotion, manual Animator.Update(dt).
import test from 'node:test';
import assert from 'node:assert/strict';
import {resetAnimators} from '../js/core/animator-graph.js';
import {stepEntityAnimations} from '../js/core/animation-runtime.js';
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
 assert.throws(()=>api.callAnimator(unscaled,'SetUpdateMode',['AnimatePhysics']),/Normal ou UnscaledTime/);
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

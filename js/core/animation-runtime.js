import {stepSkeletalAnimation,resetSkeletalRuntime} from './skeletal-animation.js';
import {stepAnimator,resetAnimators} from './animator-graph.js';
import {stepAnimationClip,resetAnimationClips} from './animation-clips.js';
import {controllerMode2d} from './physics-2d.js';
import {animatorRuntimeHooks,animatorKeepsStateOnDisable,animatorUpdateMode,rebindAnimator} from './animator-api.js';
import {gameTime} from './game-time.js';
export function resetAnimationRuntime(){resetAnimators();resetAnimationClips();resetSkeletalRuntime()}
const animatorWasOn=new WeakMap();
export function stepEntityAnimations(entities,dt,{mode='3d',preview=false,visualOnly=false,onEvent=()=>{}}={}){
 if(!preview){animatorRuntimeHooks.mode=mode;animatorRuntimeHooks.onEvent=onEvent;}
 for(const owner of entities){
  if(owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  if(!preview&&!visualOnly)stepAnimationClip(owner,dt,{onEvent});
  if(owner.animatorGraph&&(!preview||owner.animatorPreview)){
   // Switched back on: the state is kept unless the Animator asks to start again (keepAnimatorStateOnDisable = false).
   const on=owner.animatorGraph.enabled!==false;if(!preview&&on&&animatorWasOn.get(owner)===false&&!animatorKeepsStateOnDisable(owner))rebindAnimator(owner);
   if(!preview)animatorWasOn.set(owner,owner.animatorGraph.enabled!==false);
   // UnscaledTime: the Animator follows real time, so it keeps moving while Time.timeScale pauses the game.
   const step=!preview&&animatorUpdateMode(owner)==='UnscaledTime'?gameTime.unscaledDelta:dt;
   stepAnimator(owner,step,{mode,preview,parameters:mode==='2d'&&controllerMode2d(owner,entities)==='topDown'?{grounded:true}:{},onEvent});
  }
  if(!preview&&!visualOnly)stepSkeletalAnimation(owner,dt,{entities,mode});
 }
}

import {stepSkeletalAnimation,resetSkeletalRuntime} from './skeletal-animation.js';
import {stepAnimator,resetAnimators} from './animator-graph.js';
import {stepAnimationClip,resetAnimationClips} from './animation-clips.js';
import {controllerMode2d} from './physics-2d.js';
import {animatorStateChange} from './animator-api.js';
export function resetAnimationRuntime(){resetAnimators();resetAnimationClips();resetSkeletalRuntime()}
export function stepEntityAnimations(entities,dt,{mode='3d',preview=false,visualOnly=false,onEvent=()=>{}}={}){
 for(const owner of entities){
  if(owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  if(!preview&&!visualOnly)stepAnimationClip(owner,dt,{onEvent});
  if(owner.animatorGraph&&(!preview||owner.animatorPreview))stepAnimator(owner,dt,{mode,preview,parameters:mode==='2d'&&controllerMode2d(owner,entities)==='topDown'?{grounded:true}:{},onEvent});
  if(owner.animatorGraph&&!preview&&!visualOnly){const change=animatorStateChange(owner);if(change){if(change.exited)onEvent({type:'signal',value:'animator:exit:'+change.exited},owner);onEvent({type:'signal',value:'animator:enter:'+change.entered},owner)}}
  if(!preview&&!visualOnly)stepSkeletalAnimation(owner,dt,{entities,mode});
 }
}

import {stepSkeletalAnimation,resetSkeletalRuntime} from './skeletal-animation.js';
import {stepAnimator,resetAnimators} from './animator-graph.js';
import {stepAnimationClip,resetAnimationClips} from './animation-clips.js';
import {controllerMode2d} from './physics-2d.js';
import {animatorRuntimeHooks,animatorKeepsStateOnDisable,animatorUpdateMode,animatorCullingMode,rebindAnimator,animatorAutoStep,ANIMATOR_FIXED_STEP} from './animator-api.js';
import {renderedRecently} from './render-visibility.js';
import {gameTime} from './game-time.js';
export function resetAnimationRuntime(){resetAnimators();resetAnimationClips();resetSkeletalRuntime();physicsClock=0}
// The fixed cycle of FixedUpdate (0.02 s steps, counted from the same clamped frame time as the script runtimes):
// AnimatePhysics Animators advance in these steps, as many per frame as FixedUpdate runs.
let physicsClock=0;
function fixedStepsThisFrame(dt){physicsClock+=Math.min(.1,Math.max(0,Number(dt)||0));let steps=0;while(physicsClock>=ANIMATOR_FIXED_STEP-1e-8){physicsClock-=ANIMATOR_FIXED_STEP;steps++}return steps}
const animatorWasOn=new WeakMap();
export function stepEntityAnimations(entities,dt,{mode='3d',preview=false,visualOnly=false,onEvent=()=>{}}={}){
 if(!preview){animatorRuntimeHooks.mode=mode;animatorRuntimeHooks.onEvent=onEvent;animatorRuntimeHooks.entities=entities;}
 const fixedSteps=preview?0:fixedStepsThisFrame(dt);
 for(const owner of entities){
  if(owner.enabled===false||owner.sequenceEnabled===false||owner._sequenceDestroyed)continue;
  // CullCompletely: an Animator nothing has drawn does not advance (state, events, root motion) until it is drawn again.
  if(!preview&&owner.animatorGraph&&animatorCullingMode(owner)==='CullCompletely'&&!renderedRecently(owner))continue;
  if(!preview&&!visualOnly)stepAnimationClip(owner,dt,{onEvent});
  if(owner.animatorGraph&&(!preview||owner.animatorPreview)){
   // Switched back on: the state is kept unless the Animator asks to start again (keepAnimatorStateOnDisable = false).
   const on=owner.animatorGraph.enabled!==false;if(!preview&&on&&animatorWasOn.get(owner)===false&&!animatorKeepsStateOnDisable(owner))rebindAnimator(owner);
   if(!preview)animatorWasOn.set(owner,owner.animatorGraph.enabled!==false);
   // UnscaledTime: the Animator follows real time, so it keeps moving while Time.timeScale pauses the game.
   const step=!preview&&animatorUpdateMode(owner)==='UnscaledTime'?gameTime.unscaledDelta:dt;
   const options={mode,preview,parameters:mode==='2d'&&controllerMode2d(owner,entities)==='topDown'?{grounded:true}:{},onEvent};
   if(preview)stepAnimator(owner,step,options);
   else if(animatorUpdateMode(owner)==='AnimatePhysics'){for(let i=0;i<fixedSteps;i++)animatorAutoStep(owner,ANIMATOR_FIXED_STEP,options)}
   else animatorAutoStep(owner,step,options);
  }
  if(!preview&&!visualOnly)stepSkeletalAnimation(owner,dt,{entities,mode});
  // Time not used by a root motion (2D, no rig, root motion off) is not kept for later: no jump when it is switched on.
  if(!preview&&owner._animatorRootPending)owner._animatorRootPending=0;
 }
}

// Unity Animator API on top of the Animator state machine (animator-graph.js), for 2D, 2.5D and 3D:
//   Animator.StringToHash, every call by name or by hash, Play / PlayInFixedTime (state, layer, time),
//   CrossFade (normalized duration) / CrossFadeInFixedTime (seconds), SetFloat with damping,
//   GetCurrentAnimatorStateInfo / GetNextAnimatorStateInfo / GetAnimatorTransitionInfo (Unity's meaning:
//   during a transition « current » is the source state, « next » the destination), layers (count, name,
//   index, weight), HasState, parameters, Rebind.
// The same functions serve C# (script-api-unity.js), WarScript and JavaScript (war-script-runtime.js), so the three
// languages cannot drift apart.
// Paths follow the sub-machines of AN.02 (machines with parentId, states with machineId):
//   « Base Layer.Locomotion.Ground.Run ». Every read by layer goes through animatorLayerMachine() — the one place that
//   AN.03 (a state machine per layer) extends.
// Generic engine tool: no gameplay here (WL-ENGINE-001).
import {scriptFacingMirrored} from './facing.js';
import {playAnimatorState,setAnimatorParameter,getAnimatorParameter,setAnimatorTrigger,resetAnimatorTrigger,animatorBlendSamples,setAnimatorSpeed,stepAnimator} from './animator-graph.js';
import {machineAncestors} from './animator-advanced.js';
import {gameTime} from './game-time.js';

const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const BASE_LAYER='Base Layer';

// ---- Hashes ------------------------------------------------------------------------------------------------------
const CRC=(()=>{const t=new Int32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c}return t})();
/**
 * Animator.StringToHash: a stable hash of the name — the CRC-32 of its UTF-8 bytes kept to 26 bits (0…67 108 863), so
 * that it stays under the 1e8 bound of script data and passes everywhere a script number goes (the JavaScript
 * sandbox, fields, saves). Values differ from Unity's numbers; scripts compare hashes with StringToHash, as in Unity.
 * @param {string} text
 */
export function stringToHash(text){
 let c=-1;for(const byte of new TextEncoder().encode(String(text??'')))c=CRC[(c^byte)&255]^(c>>>8);
 return ((c^-1)>>>6);
}
const hashCache=new Map();
const hashOf=text=>{let h=hashCache.get(text);if(h===undefined){h=stringToHash(text);if(hashCache.size<4096)hashCache.set(text,h)}return h};

// ---- Layers and their state machines ---------------------------------------------------------------------------
const layers=owner=>Array.isArray(owner?.animatorGraph?.layers)?owner.animatorGraph.layers:[];
const layerLabel=(l,i)=>String(l?.name||('Layer '+i));
/**
 * The state machine of a layer and its live frame. Layer 0 is the graph itself. Today the other layers play a clip
 * (no machine: graph null). AN.03 gives a layer its own machine: a layer carrying `states` (or `stateMachine.states`)
 * is read like the base layer, with its frame in owner._animatorFrame.layers[i-1].frame (same shape as the base frame).
 * @param {any} owner @param {number} index
 * @returns {{index:number,name:string,graph:any,frame:any,layer:any}|null}
 */
export function animatorLayerMachine(owner,index){
 const g=owner?.animatorGraph;if(!g)return null;const i=Math.trunc(n(index,-1));
 if(i===0||i===-1)return {index:0,name:BASE_LAYER,graph:g,frame:owner._animatorFrame||null,layer:null};
 const l=layers(owner)[i-1];if(!l)return null;
 const own=Array.isArray(l.stateMachine?.states)?l.stateMachine:Array.isArray(l.states)?l:null;
 return {index:i,name:layerLabel(l,i),graph:own,frame:own?owner._animatorFrame?.layers?.[i-1]?.frame??null:null,layer:l};
}

// ---- States: names, hierarchical paths and hashes ------------------------------------------------------------------
const statesOf=g=>Array.isArray(g?.states)?g.states:[];
const machineLabel=(g,id)=>String((Array.isArray(g?.machines)?g.machines:[]).find(m=>m?.id===id)?.name||id);
const nameOf=s=>String(s?.name||s?.id||'');
/** Unity's full path of a state: layer, enclosing sub-machines (outermost first), state. @param {any} g @param {any} state */
export function animatorStatePath(g,state,layerName=BASE_LAYER){
 const chain=machineAncestors(g,state.id).reverse();
 return [layerName,...chain.map(id=>machineLabel(g,id)),nameOf(state)].join('.');
}
/** Everything a state answers to: id, name, full path by names and by ids. */
function stateKeys(g,state,layerName){
 const chain=machineAncestors(g,state.id).reverse();
 return [...new Set([state.id,nameOf(state),animatorStatePath(g,state,layerName),[layerName,...chain,state.id].join('.')].filter(Boolean))];
}
/**
 * The state a name, an id, a full path or a hash designates, in a layer's machine (Unity accepts names, paths and
 * hashes; a path tells apart two states of the same name in different sub-machines).
 * @param {any} owner @param {string|number} key
 */
export function animatorStateFor(owner,key,layer=0){
 const m=animatorLayerMachine(owner,layer);if(!m?.graph)return null;const list=statesOf(m.graph);
 if(typeof key==='number')return list.find(s=>stateKeys(m.graph,s,m.name).some(k=>hashOf(k)===(key|0)))||null;
 const wanted=String(key??'');if(!wanted)return null;
 return list.find(s=>s.id===wanted)||list.find(s=>stateKeys(m.graph,s,m.name).includes(wanted))||null;
}
/** The parameter a name or a hash designates (declared, or already set). @param {any} owner @param {string|number} key */
export function animatorParameterName(owner,key){
 if(typeof key!=='number')return String(key??'');
 const names=[...(owner?.animatorGraph?.parameters||[]).map(p=>p?.name),...Object.keys(owner?.animatorParameters||{}),...Object.keys(owner?._animatorFrame?.parameters||{})];
 return names.find(name=>typeof name==='string'&&hashOf(name)===(key|0))??'';
}
/** Animator.HasState(layer, stateID). @param {any} owner @param {number} layer @param {number} hash */
export const animatorHasState=(owner,layer,hash)=>!!animatorStateFor(owner,Number(hash)|0,layer);
export const animatorParameterCount=owner=>(owner?.animatorGraph?.parameters||[]).length;

// ---- Parameters --------------------------------------------------------------------------------------------------
/**
 * Animator.SetFloat(name or hash, value[, dampTime, deltaTime]): with a damp time the parameter moves towards the
 * value like Unity's damper (critically damped, one step of deltaTime per call); otherwise it is set at once.
 */
export function setAnimatorFloat(owner,key,value,dampTime=null,deltaTime=null){
 const name=animatorParameterName(owner,key);if(!name||!Number.isFinite(value))return false;
 if(dampTime==null||!(dampTime>0)||!(deltaTime>0))return setAnimatorParameter(owner,name,value);
 const store=owner._animatorDamp??=Object.create(null),current=n(owner.animatorParameters&&Object.hasOwn(owner.animatorParameters,name)?owner.animatorParameters[name]:getAnimatorParameter(owner,name)),velocity=n(store[name]);
 // Mathf.SmoothDamp with smoothTime = dampTime.
 const omega=2/dampTime,x=omega*deltaTime,exp=1/(1+x+.48*x*x+.235*x*x*x),change=current-value,temp=(velocity+omega*change)*deltaTime;
 let next=value+(change+temp)*exp;store[name]=(velocity-omega*temp)*exp;
 if((value-current>0)===(next>value)){next=value;store[name]=0}
 return setAnimatorParameter(owner,name,next);
}
export const setAnimatorBool=(owner,key,value)=>{const name=animatorParameterName(owner,key);return !!name&&setAnimatorParameter(owner,name,value===true)};
export const setAnimatorInteger=(owner,key,value)=>{const name=animatorParameterName(owner,key);return !!name&&Number.isFinite(value)&&setAnimatorParameter(owner,name,Math.trunc(value))};
export const setAnimatorTriggerBy=(owner,key)=>{const name=animatorParameterName(owner,key);return !!name&&setAnimatorTrigger(owner,name)};
export const resetAnimatorTriggerBy=(owner,key)=>{const name=animatorParameterName(owner,key);return !!name&&resetAnimatorTrigger(owner,name)};
/** GetFloat/GetBool/GetInteger: a value set this frame is read back at once, as in Unity. */
export const getAnimatorValue=(owner,key)=>{const name=animatorParameterName(owner,key);return owner?.animatorParameters&&Object.hasOwn(owner.animatorParameters,name)?owner.animatorParameters[name]:getAnimatorParameter(owner,name)};

// ---- Playing states ----------------------------------------------------------------------------------------------
const lengthOf=s=>Math.max(.05,n(s?.duration,1));
// Unity-style -1 resolves the first matching machine in layer order. Legacy
// WarLike overloads without a layer continue to target Base Layer explicitly.
function playbackTarget(owner,key,layer=-1){
 if(!Number.isInteger(layer)||layer<-1)return null;
 const indices=layer===-1?Array.from({length:animatorLayerCount(owner)},(_,i)=>i):[layer];
 for(const index of indices){const machine=animatorLayerMachine(owner,index),state=animatorStateFor(owner,key,index);if(machine?.graph&&state)return {machine,state};}
 return null;
}
/**
 * Play(state, layer = -1, normalizedTime = 0) and PlayInFixedTime(state, layer, fixedTime): jump to the state now,
 * at that time (normalized, or seconds for the fixed-time variant). -1 finds the first matching machine.
 */
export function playAnimator(owner,key,{layer=-1,time=0,fixed=false}={}){
 const target=playbackTarget(owner,key,layer);if(!target)return false;const {machine,state}=target;
 const offset=fixed?n(time)/lengthOf(state):n(time);
 return playAnimatorState(owner,state.id,null,{layer:machine.index,fade:0,offset:clamp(offset-Math.floor(offset)*(state.loop===false?0:1),0,1)});
}
/**
 * CrossFade(state, normalizedTransitionDuration, layer, normalizedTimeOffset) — the duration is a fraction of the
 * current state's length, as in Unity — and CrossFadeInFixedTime(state, seconds, layer, fixedTimeOffset).
 */
export function crossFadeAnimatorUnity(owner,key,duration,{layer=-1,offset=0,fixed=false}={}){
 const target=playbackTarget(owner,key,layer);if(!target)return false;const {machine,state}=target;
 const currentId=machine.frame?.stateId,current=statesOf(machine.graph).find(s=>s.id===currentId)||null;
 const seconds=fixed?n(duration,.25):n(duration,.25)*lengthOf(current);
 const start=fixed?n(offset)/lengthOf(state):n(offset);
 return playAnimatorState(owner,state.id,null,{layer:machine.index,fade:clamp(seconds,0,3),offset:clamp(start,0,1)});
}

// ---- State and transition information (Unity semantics) ----------------------------------------------------------
const EMPTY_STATE={stateId:'',name:'',fullPath:'',tag:'',normalizedTime:0,length:0,loop:false,speed:0,speedMultiplier:1,shortNameHash:0,fullPathHash:0,nameHash:0,tagHash:0};
function stateInfo(g,state,time,speed,layerName){
 if(!state)return {...EMPTY_STATE};
 const length=lengthOf(state),name=nameOf(state),fullPath=animatorStatePath(g,state,layerName),tag=typeof state.tag==='string'?state.tag:'';
 return {stateId:state.id,name,fullPath,tag,normalizedTime:length?time/length:0,length,loop:state.loop!==false,speed:n(state.speed,1),speedMultiplier:n(speed,1),
  shortNameHash:hashOf(name),fullPathHash:hashOf(fullPath),nameHash:hashOf(fullPath),tagHash:tag?hashOf(tag):0};
}
const inTransition=frame=>!!frame?.inTransition&&!!frame.previous;
/**
 * GetCurrentAnimatorStateInfo / GetNextAnimatorStateInfo: during a transition the current state is the source and
 * the next state the destination; outside a transition « next » is empty (all zero), as in Unity.
 * A layer without a state machine (before AN.03) reports its clip as its state.
 * @param {any} owner @param {'current'|'next'} which
 */
export function animatorStateInfoUnity(owner,which='current',layer=0){
 const m=animatorLayerMachine(owner,layer);if(!m)return {...EMPTY_STATE};
 if(!m.graph){
  const clip=String(m.layer?.clip||'');if(which==='next'||!clip||!owner._animatorFrame)return {...EMPTY_STATE};
  const path=m.name+'.'+clip;
  return {...EMPTY_STATE,stateId:clip,name:clip,fullPath:path,normalizedTime:n(owner._animatorFrame.layerTime),length:1,loop:true,speed:n(m.layer.speed,1),shortNameHash:hashOf(clip),fullPathHash:hashOf(path),nameHash:hashOf(path)};
 }
 const frame=m.frame;if(!frame)return {...EMPTY_STATE};
 const destination=statesOf(m.graph).find(s=>s.id===frame.stateId)||null;
 if(inTransition(frame))return which==='next'?stateInfo(m.graph,destination,n(frame.stateTime),frame.speed,m.name):stateInfo(m.graph,frame.previous.state,n(frame.previous.time),frame.speed,m.name);
 return which==='next'?{...EMPTY_STATE}:stateInfo(m.graph,destination,n(frame.stateTime),frame.speed,m.name);
}
/** AnimatorStateInfo.IsName: the state's name, id or full path. */
export const stateInfoIsName=(info,name)=>!!info?.stateId&&[info.stateId,info.name,info.fullPath].includes(String(name));
export const stateInfoIsTag=(info,tag)=>!!info?.tag&&info.tag===String(tag);
const EMPTY_TRANSITION={normalizedTime:0,duration:0,nameHash:0,fullPathHash:0,userNameHash:0,anyState:false,durationUnit:'Fixed'};
/** GetAnimatorTransitionInfo(layer): progress, duration and origin of the running transition, or an empty one. */
export function animatorTransitionInfoUnity(owner,layer=0){
 const m=animatorLayerMachine(owner,layer),frame=m?.frame;
 if(!m?.graph||!inTransition(frame))return {...EMPTY_TRANSITION};
 const from=frame.previous.state,to=statesOf(m.graph).find(s=>s.id===frame.stateId),t=frame.transitionIndex>=0?m.graph.transitions?.[frame.transitionIndex]:null;
 return {normalizedTime:clamp(n(frame.blend),0,1),duration:n(frame.transitionDuration),nameHash:hashOf(nameOf(from)+' -> '+nameOf(to)),
  fullPathHash:hashOf(animatorStatePath(m.graph,from,m.name)+' -> '+(to?animatorStatePath(m.graph,to,m.name):'')),userNameHash:t?.name?hashOf(String(t.name)):0,anyState:t?.from==='*',durationUnit:'Fixed'};
}

// ---- Layers ------------------------------------------------------------------------------------------------------
export const animatorLayerCount=owner=>owner?.animatorGraph?1+layers(owner).length:0;
export const animatorLayerName=(owner,index)=>{const i=Math.trunc(n(index,-1));if(i===0)return BASE_LAYER;const l=layers(owner)[i-1];return l?layerLabel(l,i):''};
export const animatorLayerIndex=(owner,name)=>{const wanted=String(name);if(wanted===BASE_LAYER)return 0;const i=layers(owner).findIndex((l,k)=>layerLabel(l,k+1)===wanted);return i<0?-1:i+1};
/** The base layer always weighs 1 (Unity). */
export const getAnimatorLayerWeight=(owner,index)=>{const i=Math.trunc(n(index,-1));if(i===0)return 1;const l=layers(owner)[i-1];return l?n(l.weight,1):0};
export function setAnimatorLayerWeight(owner,index,weight){
 const i=Math.trunc(n(index,-1));if(i===0)return true;const l=layers(owner)[i-1];if(!l||!Number.isFinite(weight))return false;
 l.weight=clamp(weight,0,1);return true;
}

// ---- Clips and parameters -------------------------------------------------------------------------------------------
/**
 * GetCurrentAnimatorClipInfo / GetNextAnimatorClipInfo: the clips a state is playing and their blend weights (a blend
 * tree gives several). Current is the source state during a transition, next the destination (empty otherwise), as in
 * Unity. A clip's length is its state's duration, the length the engine plays it with. A layer without a state
 * machine (before AN.03) reports its clip with weight 1.
 * @param {any} owner @param {'current'|'next'} which
 * @returns {{clip:{name:string,length:number,isLooping:boolean},weight:number}[]}
 */
export function animatorClipInfo(owner,which='current',layer=0){
 const m=animatorLayerMachine(owner,layer);if(!m)return [];
 if(!m.graph){const clip=String(m.layer?.clip||'');return which==='current'&&clip&&owner._animatorFrame?[{clip:{name:clip,length:1,isLooping:true},weight:1}]:[]}
 const frame=m.frame;if(!frame)return [];
 let state=null,params=frame.parameters||{};
 if(inTransition(frame)){if(which==='next')state=statesOf(m.graph).find(s=>s.id===frame.stateId);else{state=frame.previous.state;params=frame.previous.parameters||params}}
 else if(which==='current')state=statesOf(m.graph).find(s=>s.id===frame.stateId);
 if(!state)return [];
 return animatorBlendSamples(state,params).filter(sample=>sample.clip&&!sample.rest&&sample.weight>0)
  .map(sample=>({clip:{name:String(sample.clip),length:lengthOf(state),isLooping:state.loop!==false},weight:n(sample.weight)}));
}
const PARAMETER_TYPES=/** @type {Record<string,string>} */({float:'Float',int:'Int',bool:'Bool',trigger:'Trigger'});
/** Animator.parameters / GetParameter(index): a declared parameter, Unity's AnimatorControllerParameter. @param {any} owner @param {number} index */
export function animatorParameterInfo(owner,index){
 const p=(owner?.animatorGraph?.parameters||[])[Math.trunc(n(index,-1))];if(!p||typeof p.name!=='string')return null;
 const d=p.default;
 return {name:p.name,nameHash:hashOf(p.name),type:PARAMETER_TYPES[p.type]||'Float',defaultFloat:typeof d==='number'?d:0,defaultInt:typeof d==='number'?Math.trunc(d):0,defaultBool:d===true};
}
export const animatorParameterInfos=owner=>(owner?.animatorGraph?.parameters||[]).map((_,i)=>animatorParameterInfo(owner,i)).filter(Boolean);

// ---- Execution control: enabled, root motion, update mode, state kept on disable, manual Update -----------------------
/**
 * Animator update modes: Normal follows Time.timeScale once per frame; AnimatePhysics advances in the fixed steps of
 * FixedUpdate (Time.fixedDeltaTime = 0.02 s, as many per frame as FixedUpdate runs); UnscaledTime follows real time
 * and keeps animating when the game is paused.
 */
export const ANIMATOR_UPDATE_MODES=Object.freeze(['Normal','AnimatePhysics','UnscaledTime']);
export const ANIMATOR_FIXED_STEP=.02;
/**
 * Animator culling modes (Unity's AnimatorCullingMode). AlwaysAnimate (default): always. CullUpdateTransforms: the
 * state machine, its events and the root motion go on when nothing draws the object; the pose is not built (the
 * renderer does not draw it). CullCompletely: nothing advances, root motion included, until the object is drawn again.
 */
export const ANIMATOR_CULLING_MODES=Object.freeze(['AlwaysAnimate','CullUpdateTransforms','CullCompletely']);
export const animatorCullingMode=owner=>{const m=owner?.animatorGraph?.cullingMode;return ANIMATOR_CULLING_MODES.includes(m)?m:'AlwaysAnimate'};
/** The Play loop's event sink and mode, so that Animator.Update(dt) sends its events where a normal frame does. */
export const animatorRuntimeHooks={mode:'3d',onEvent:(/** @type {any} */_event,/** @type {any} */_owner)=>{},
 /** @type {any[]} */entities:[],/** Set by skeletal-animation.js: applies a root motion as the engine does. */applyRootMotion:(/** @type {any} */_owner,/** @type {any} */_motion,/** @type {any[]} */_entities)=>{}};
export const animatorUpdateMode=owner=>{const m=owner?.animatorGraph?.updateMode;return m==='UnscaledTime'||m==='AnimatePhysics'?m:'Normal'};
/** Neutral by default: an Animator switched off and on keeps its state, as WarLike always did; false resets it (Unity's default). */
export const animatorKeepsStateOnDisable=owner=>owner?.animatorGraph?.keepAnimatorStateOnDisable!==false;
export const animatorAppliesRootMotion=owner=>owner?.animationRig?.rootMotion?.enabled===true;
/**
 * Animator.applyRootMotion: switches the root motion of the model's animation rig (its bone and axes are set in the
 * Animation Rig). Without a rig root motion, there is nothing to apply: refused.
 */
export function setAnimatorRootMotion(owner,on){
 const root=owner?.animationRig?.rootMotion;if(!root||typeof root!=='object')return false;
 if(on===true&&!root.bone)return false;root.enabled=on===true;return true;
}

// ---- One progression per frame ---------------------------------------------------------------------------------------
/**
 * Per frame, an Animator advances once. The Play loop's automatic step and Animator.Update(dt) share one budget:
 *  - Update(dt) before the automatic step (script Update) replaces it: the frame advances by dt;
 *  - Update(dt) after it (LateUpdate) only adds what goes beyond the time already advanced: the frame advances by
 *    max(automatic step, dt) — time cannot go back, and nothing is counted twice;
 *  - a disabled Animator is not stepped by the loop: Update(dt) is its only progression (the Unity pattern).
 * Every step adds the animation time it advanced to owner._animatorRootPending, which the root motion consumes in one
 * go: root motion follows the time really advanced, never twice, never lost between steps.
 */
/**
 * Does the Animator drive the model's pose (and its root motion)? When enabled, or when a disabled Animator has been
 * driven by hand with Update(dt): it then keeps showing its last evaluation, as in Unity. A disabled Animator never
 * updated by hand leaves the pose to the rig's own clip, as before.
 * @param {any} owner
 */
export const animatorDrivesPose=owner=>!!owner?.animatorGraph&&!!owner._animatorFrame&&(owner.animatorGraph.enabled!==false||owner._animatorDrivenByHand===true);
const frameUse=new WeakMap();
function useOf(owner){let u=frameUse.get(owner);if(!u||u.frame!==gameTime.frame){u={frame:gameTime.frame,auto:0,manual:false};frameUse.set(owner,u)}return u}
function stepCounted(owner,dt,options){
 const result=stepAnimator(owner,dt,options);
 if(result&&owner._animatorFrame)owner._animatorRootPending=(Number(owner._animatorRootPending)||0)+(Number(owner._animatorFrame.delta)||0);
 return result;
}
/** The Play loop's step of an Animator (animation-runtime.js): skipped when Update(dt) already advanced it this frame. */
export function animatorAutoStep(owner,dt,options){
 const u=useOf(owner);if(u.manual)return null;
 const result=stepCounted(owner,dt,options);if(result)u.auto+=dt;return result;
}
function manualUpdate(owner,dt){
 const g=owner.animatorGraph,off=g.enabled===false,u=useOf(owner);let apply=dt;
 if(!off&&u.auto>0){apply=Math.max(0,dt-u.auto);u.auto=Math.max(0,u.auto-dt)}
 if(dt>0)u.manual=true;
 // As in Unity, Update evaluates even a disabled Animator (driven by hand); steps of at most 0.1 s, the engine's frame bound.
 if(off){g.enabled=true;owner._animatorDrivenByHand=true}
 try{let left=apply;do{const step=Math.min(.1,left);stepCounted(owner,step,{mode:animatorRuntimeHooks.mode,onEvent:animatorRuntimeHooks.onEvent});left-=step}while(left>1e-9)}
 finally{if(off)g.enabled=false}
}

// ---- Root motion seen by scripts: OnAnimatorMove, deltaPosition, deltaRotation --------------------------------------
/**
 * A script defining OnAnimatorMove takes the root motion over (Unity's « Handled by Script »): the engine computes it
 * but does not apply it; the script reads deltaPosition / deltaRotation and moves the object itself, or calls
 * ApplyBuiltinRootMotion(). Each script runtime says whether it has such an active script on the object.
 * @param {any} owner @param {string} source @param {boolean} on
 */
export function setAnimatorMoveHandler(owner,source,on){if(!owner)return;if(on)(owner._animatorMoveBy??={})[source]=true;else if(owner._animatorMoveBy){delete owner._animatorMoveBy[source];if(!Object.keys(owner._animatorMoveBy).length)delete owner._animatorMoveBy}}
export const animatorMoveHandled=owner=>!!owner?._animatorMoveBy&&Object.values(owner._animatorMoveBy).some(Boolean);
/** This frame's root motion: world movement (Unity units: x, height, depth) and yaw in degrees; zero without one. */
export function animatorRootMotion(owner){
 const m=owner?._animatorRootMotion,p=m?.position||[0,0,0],yaw=n(m?.yaw),dt=n(m?.dt),r=yaw*Math.PI/360;
 return {deltaPosition:{x:n(p[0]),y:n(p[1]),z:n(p[2])},deltaRotation:{x:0,y:Math.sin(scriptFacingMirrored()?r:-r)+0,z:0,w:Math.cos(r)},yaw,dt,
  velocity:dt>0?{x:n(p[0])/dt,y:n(p[1])/dt,z:n(p[2])/dt}:{x:0,y:0,z:0},angularVelocity:{x:0,y:dt>0?yaw*Math.PI/180/dt:0,z:0}};
}
/** Animator.ApplyBuiltinRootMotion: applies this frame's root motion as the engine would have (collisions included). */
export function applyBuiltinRootMotion(owner){
 const m=owner?._animatorRootMotion;if(!m||m.applied)return false;m.applied=true;
 animatorRuntimeHooks.applyRootMotion(owner,m,animatorRuntimeHooks.entities);return true;
}

/** Animator.Rebind: the state machine starts again from its entry state, parameters back to their defaults. */
export function rebindAnimator(owner){
 if(!owner?.animatorGraph)return false;
 owner.animatorGraph={...owner.animatorGraph};// a new graph object: the state machine restarts (animator-graph.js)
 delete owner.animatorParameters;delete owner._animatorDamp;delete owner._animatorForced;delete owner._animatorFrame;return true;
}


// ---- One dispatcher for C#, WarScript and JavaScript ---------------------------------------------------------------
/** Returned by callAnimator for a method it does not serve (the caller goes on with its own). */
export const ANIMATOR_NOT_HANDLED=Symbol('animatorNotHandled');
const FORBIDDEN=['constructor','prototype','__proto__'];
/** A state: a name, an id, a full path (up to 200 characters) or a hash. */
const stateKeyOk=v=>typeof v==='number'?Number.isFinite(v):typeof v==='string'&&!!v&&v.length<=200&&!FORBIDDEN.includes(v);
/** A parameter: a name (as before: 80 characters, no reserved word) or a hash. */
function parameterKey(owner,v){
 if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Nom de variable ou de signal invalide.');const name=animatorParameterName(owner,v);if(!name)throw Error('Paramètre Animator absent pour ce hash.');return name}
 if(typeof v!=='string'||!v||v.length>80||FORBIDDEN.includes(v))throw Error('Nom de variable ou de signal invalide.');return v;
}
const layerArg=v=>v===undefined?-1:Math.trunc(Number(v));
const finite=(...values)=>values.every(v=>v===undefined||Number.isFinite(v));
function layerOf(owner,v,method){
 const l=v===undefined?0:Math.trunc(Number(v));
 if(!Number.isFinite(l)||l<0||l>=animatorLayerCount(owner))throw Error('Animator.'+method+' : couche '+v+' absente.');return l;
}
const stateMissing=key=>Error('État Animator absent : '+key);
/**
 * Every Animator call of the three scripting languages, with one meaning:
 *  - Play(state) / Play(state, seconds held) — WarLike; Play(state, layer, normalizedTime) — Unity (3 arguments, or a hash).
 *  - CrossFade(state, seconds, normalizedOffset) — WarLike; CrossFade(state, seconds, layer, normalizedOffset) (4 arguments,
 *    or a hash). The duration is in seconds in every form (the 4-argument form included).
 *  - PlayInFixedTime(state, layer, seconds) and CrossFadeInFixedTime(state, seconds, layer, secondsOffset) — Unity.
 *  - StringToHash, HasState(layer, state), Set/Get parameters by name or hash (SetFloat with dampTime and deltaTime),
 *    GetCurrentStateInfo / GetNextStateInfo / GetTransitionInfo (layer), IsInTransition(layer), GetNormalizedTime(layer),
 *    GetLayerCount / GetLayerName / GetLayerIndex / GetLayerWeight / SetLayerWeight, GetParameterCount, Rebind.
 * States are named by id, name, full path (« Base Layer.Machine.State ») or hash. Errors are thrown with a message.
 * @param {any} owner @param {string} method @param {any[]} args
 */
export function callAnimator(owner,method,args=[]){
 if(!owner?.animatorGraph)throw Error('Composant Animator absent.');
 if(ikMethods.has(method))return ikCall(owner,method,args);
 switch(method){
  case 'StringToHash':return stringToHash(String(args[0]??''));
  case 'Play':{
   const unity=args.length===3||typeof args[0]==='number';
   if(args.length<1||args.length>3||!stateKeyOk(args[0])||!finite(...args.slice(1)))throw Error(unity?'Animator.Play attend un état, une couche et un temps normalisé.':'Animator.Play attend un état et une durée facultative.');
   if(unity){if(!playAnimator(owner,args[0],{layer:layerArg(args[1]),time:args[2]??0}))throw stateMissing(args[0]);return null}
   const state=animatorStateFor(owner,args[0],0);if(!state||!playAnimatorState(owner,state.id,args[1]))throw stateMissing(args[0]);return null;
  }
  case 'CrossFade':{
   const unity=args.length===4||typeof args[0]==='number';
   if(args.length<1||args.length>4||!stateKeyOk(args[0])||!finite(...args.slice(1)))throw Error('Animator.CrossFade attend un état, une durée et un décalage facultatifs.');
   const layer=unity?layerArg(args[2]):0,offset=unity?args[3]??0:args[2]??0,target=playbackTarget(owner,args[0],layer);
   if(!target||!crossFadeAnimatorUnity(owner,target.state.id,args[1]??.25,{layer:target.machine.index,offset:n(offset)*lengthOf(target.state),fixed:true}))throw stateMissing(args[0]);return null;
  }
  case 'PlayInFixedTime':case 'CrossFadeInFixedTime':{
   if(args.length<1||args.length>4||!stateKeyOk(args[0])||!finite(...args.slice(1)))throw Error('Animator.'+method+' attend un état, puis '+(method==='PlayInFixedTime'?'une couche et des secondes.':'des secondes, une couche et un décalage en secondes.'));
   const ok=method==='PlayInFixedTime'?playAnimator(owner,args[0],{layer:layerArg(args[1]),time:args[2]??0,fixed:true}):crossFadeAnimatorUnity(owner,args[0],args[1]??.25,{layer:layerArg(args[2]),offset:args[3]??0,fixed:true});
   if(!ok)throw stateMissing(args[0]);return null;
  }
  case 'HasState':return animatorHasState(owner,args[0],args[1]);
  case 'SetFloat':case 'SetInteger':case 'SetBool':{
   const valid=method==='SetBool'?typeof args[1]==='boolean':method==='SetInteger'?Number.isInteger(args[1]):typeof args[1]==='number'&&Number.isFinite(args[1]);
   const damped=method==='SetFloat'&&args.length===4;
   if(!(args.length===2||damped)||!valid||damped&&!finite(args[2],args[3]))throw Error('Paramètre Animator ou type incompatible.');
   const name=parameterKey(owner,args[0]);
   const ok=damped?setAnimatorFloat(owner,name,args[1],args[2],args[3]):setAnimatorParameter(owner,name,args[1]);
   if(!ok)throw Error('Paramètre Animator ou type incompatible.');return null;
  }
  case 'SetTrigger':case 'ResetTrigger':{
   if(args.length!==1)throw Error(method+' attend un nom de paramètre.');
   if(!(method==='SetTrigger'?setAnimatorTrigger:resetAnimatorTrigger)(owner,parameterKey(owner,args[0])))throw Error('Trigger Animator invalide.');return null;
  }
  case 'GetFloat':case 'GetInteger':case 'GetBool':{
   if(args.length!==1)throw Error(method+' attend un nom de paramètre.');
   const value=getAnimatorValue(owner,parameterKey(owner,args[0]));
   return method==='GetBool'?value===true:method==='GetInteger'?Math.trunc(Number(value)||0):Number(value)||0;
  }
  case 'GetParameterCount':return animatorParameterCount(owner);
  case 'GetCurrentStateInfo':return animatorStateInfoUnity(owner,'current',layerOf(owner,args[0],method));
  case 'GetNextStateInfo':return animatorStateInfoUnity(owner,'next',layerOf(owner,args[0],method));
  case 'GetTransitionInfo':return animatorTransitionInfoUnity(owner,layerOf(owner,args[0],method));
  case 'IsInTransition':{const m=animatorLayerMachine(owner,layerOf(owner,args[0],method));return !!m?.graph&&inTransition(m.frame)}
  case 'GetLayerCount':return animatorLayerCount(owner);
  case 'GetLayerName':return animatorLayerName(owner,args[0]);
  case 'GetLayerIndex':return animatorLayerIndex(owner,args[0]);
  case 'GetLayerWeight':return getAnimatorLayerWeight(owner,args[0]);
  case 'SetLayerWeight':if(args.length!==2||!setAnimatorLayerWeight(owner,args[0],args[1]))throw Error('Animator.SetLayerWeight attend une couche et un poids entre 0 et 1.');return null;
  case 'Rebind':rebindAnimator(owner);return null;
  case 'GetCurrentClipInfo':return animatorClipInfo(owner,'current',layerOf(owner,args[0],method));
  case 'GetNextClipInfo':return animatorClipInfo(owner,'next',layerOf(owner,args[0],method));
  case 'GetCurrentClipInfoCount':return animatorClipInfo(owner,'current',layerOf(owner,args[0],method)).length;
  case 'GetNextClipInfoCount':return animatorClipInfo(owner,'next',layerOf(owner,args[0],method)).length;
  case 'GetParameter':{const info=animatorParameterInfo(owner,args[0]);if(!info)throw Error('Animator.GetParameter : paramètre '+args[0]+' absent.');return info}
  case 'GetParameters':return animatorParameterInfos(owner);
  case 'GetDeltaPosition':return animatorRootMotion(owner).deltaPosition;
  case 'GetDeltaRotation':return animatorRootMotion(owner).deltaRotation;
  case 'GetVelocity':return animatorRootMotion(owner).velocity;
  case 'GetAngularVelocity':return animatorRootMotion(owner).angularVelocity;
  case 'ApplyBuiltinRootMotion':applyBuiltinRootMotion(owner);return null;
  case 'GetEnabled':return owner.animatorGraph.enabled!==false;
  case 'SetEnabled':if(typeof args[0]!=='boolean')throw Error('Animator.SetEnabled attend un booléen.');owner.animatorGraph.enabled=args[0];return null;
  case 'GetApplyRootMotion':return animatorAppliesRootMotion(owner);
  case 'SetApplyRootMotion':if(typeof args[0]!=='boolean')throw Error('Animator.applyRootMotion attend un booléen.');if(!setAnimatorRootMotion(owner,args[0]))throw Error('Animator.applyRootMotion : aucun root motion configuré (os racine) dans l’Animation Rig.');return null;
  case 'GetUpdateMode':return animatorUpdateMode(owner);
  case 'SetUpdateMode':{const mode=typeof args[0]==='object'&&args[0]?String(args[0].value):String(args[0]);if(!ANIMATOR_UPDATE_MODES.includes(mode))throw Error('Animator.updateMode : Normal, AnimatePhysics ou UnscaledTime.');if(mode==='Normal')delete owner.animatorGraph.updateMode;else owner.animatorGraph.updateMode=mode;return null}
  case 'GetCullingMode':return animatorCullingMode(owner);
  case 'SetCullingMode':{const mode=typeof args[0]==='object'&&args[0]?String(args[0].value):String(args[0]);if(!ANIMATOR_CULLING_MODES.includes(mode))throw Error('Animator.cullingMode : AlwaysAnimate, CullUpdateTransforms ou CullCompletely.');if(mode==='AlwaysAnimate')delete owner.animatorGraph.cullingMode;else owner.animatorGraph.cullingMode=mode;return null}
  case 'GetKeepStateOnDisable':return animatorKeepsStateOnDisable(owner);
  case 'SetKeepStateOnDisable':if(typeof args[0]!=='boolean')throw Error('Animator.keepAnimatorStateOnDisable attend un booléen.');owner.animatorGraph.keepAnimatorStateOnDisable=args[0];return null;
  case 'Update':{
   if(args.length!==1||!Number.isFinite(args[0])||args[0]<0||args[0]>1)throw Error('Animator.Update attend une durée de 0 à 1 seconde.');
   manualUpdate(owner,args[0]);return null;
  }
  case 'GetSpeed':return n(owner.animatorGraph.speed,1);
  case 'SetSpeed':if(args.length!==1||!setAnimatorSpeed(owner,args[0]))throw Error('Animator.SetSpeed attend une vitesse de 0 à 10.');return null;
 }
 return ANIMATOR_NOT_HANDLED;
}

// ---- Read-only view for isolated JavaScript (the Worker cannot call the engine) ------------------------------------
/**
 * What the reads of a JavaScript Animator need, computed here each frame by the same functions as C# and WarScript:
 * the Worker answers GetCurrentStateInfo, HasState, GetFloat… from it, without a logic of its own.
 * @param {any} owner
 */
export function animatorScriptView(owner){
 const g=owner?.animatorGraph;if(!g)return null;
 const frame=owner._animatorFrame,count=animatorLayerCount(owner),params={};
 for(const p of Array.isArray(g.parameters)?g.parameters:[])if(typeof p?.name==='string')params[p.name]=getAnimatorValue(owner,p.name);
 for(const [k,v] of Object.entries(owner.animatorParameters||{}))params[k]=v;
 const parameterHashes={};for(const name of Object.keys(params))parameterHashes[String(hashOf(name))]=name;
 const layerViews=[];
 for(let i=0;i<count;i++){
  const m=animatorLayerMachine(owner,i);
  const stateHashes=m?.graph?statesOf(m.graph).flatMap(s=>stateKeys(m.graph,s,m.name).map(hashOf)):[];
  layerViews.push({name:animatorLayerName(owner,i),weight:getAnimatorLayerWeight(owner,i),current:animatorStateInfoUnity(owner,'current',i),next:animatorStateInfoUnity(owner,'next',i),
   transition:animatorTransitionInfoUnity(owner,i),currentClips:animatorClipInfo(owner,'current',i),nextClips:animatorClipInfo(owner,'next',i),inTransition:!!m?.graph&&inTransition(m.frame),stateHashes:[...new Set(stateHashes)].slice(0,512)});
 }
 return {speed:n(g.speed,1),parameterCount:animatorParameterCount(owner),parameters:params,parameterHashes,damp:{...(owner._animatorDamp||{})},
  // Animator.IsName and GetNormalizedTime keep their WarLike meaning: the state the Animator is in (or entering).
  parametersInfo:animatorParameterInfos(owner),
  rootMotion:animatorRootMotion(owner),ikLayers:animatorIkLayers(owner),
  enabled:g.enabled!==false,applyRootMotion:animatorAppliesRootMotion(owner),updateMode:animatorUpdateMode(owner),cullingMode:animatorCullingMode(owner),keepStateOnDisable:animatorKeepsStateOnDisable(owner),
  stateId:String(frame?.stateId||''),stateName:String(frame?.name||''),normalizedTime:n(frame?.normalizedTime),layers:layerViews};
}

// ---- Unity types for C# and WarScript ------------------------------------------------------------------------------
const clipNative=c=>({$native:'AnimatorClipInfo',clip:{$native:'AnimationClip',...c.clip},weight:c.weight});
const parameterNative=p=>({$native:'AnimatorControllerParameter',...p,type:{$enum:'AnimatorControllerParameterType',value:p.type}});
/**
 * The value of a dispatcher call as C# and WarScript see it: Unity's types (AnimatorStateInfo, AnimatorClipInfo[]…).
 * JavaScript gets the plain values. One wrapping for both languages, so they cannot drift apart.
 * @param {string} method @param {any} value
 */
export function animatorScriptValue(method,value){
 switch(method){
  case 'GetCurrentStateInfo':case 'GetNextStateInfo':return {$native:'AnimatorStateInfo',...value};
  case 'GetTransitionInfo':return {$native:'AnimatorTransitionInfo',...value};
  case 'GetCurrentClipInfo':case 'GetNextClipInfo':return {$list:'AnimatorClipInfo',fixed:true,items:value.map(clipNative)};
  case 'GetParameter':return parameterNative(value);
  case 'GetParameters':return {$list:'AnimatorControllerParameter',fixed:true,items:value.map(parameterNative)};
 }
 return value;
}

// ---- Inverse kinematics from scripts: OnAnimatorIK, SetIKPosition, SetLookAt… -----------------------------------------
/** Unity's AvatarIKGoal and AvatarIKHint, mapped to the humanoid avatar's chains (humanoid-avatar.js). */
export const IK_GOALS=Object.freeze({LeftHand:['leftUpperArm','leftLowerArm','leftHand'],RightHand:['rightUpperArm','rightLowerArm','rightHand'],LeftFoot:['leftUpperLeg','leftLowerLeg','leftFoot'],RightFoot:['rightUpperLeg','rightLowerLeg','rightFoot']});
export const IK_HINTS=Object.freeze({LeftElbow:'LeftHand',RightElbow:'RightHand',LeftKnee:'LeftFoot',RightKnee:'RightFoot'});
/**
 * IK values a script sets (in OnAnimatorIK, as in Unity), stamped with the frame: they hold for that frame and the next
 * one (JavaScript commands arrive a frame later), then expire — a script that stops setting them releases the pose.
 * @param {any} owner
 */
function ikOf(owner){
 let ik=owner._animatorIk;if(!ik||typeof ik!=='object')ik=owner._animatorIk={goals:{},hints:{},lookAt:null};
 return ik;
}
const fresh=entry=>!!entry&&gameTime.frame-entry.frame<=1;
const enumValue=(v,table,what)=>{const name=typeof v==='object'&&v?String(v.value):String(v);if(!Object.hasOwn(table,name))throw Error(what+' inconnu : '+name+'.');return name};
const vec3=(v,what)=>{if(!v||![v.x,v.y,v.z].every(Number.isFinite))throw Error(what+' attend un Vector3.');return {x:v.x,y:v.y,z:v.z}};
const quat=(v,what)=>{if(!v||![v.x,v.y,v.z,v.w].every(Number.isFinite))throw Error(what+' attend un Quaternion.');const l=Math.hypot(v.x,v.y,v.z,v.w)||1;return {x:v.x/l,y:v.y/l,z:v.z/l,w:v.w/l}};
const weight=(v,what)=>{if(!Number.isFinite(v))throw Error(what+' attend un poids.');return clamp(v,0,1)};
/** The IK the pose applies this frame (skeletal-animation.js): fresh goals and look-at only. @param {any} owner */
export function animatorScriptIk(owner){
 const ik=owner?._animatorIk;if(!ik)return null;
 const goals=Object.entries(ik.goals).filter(([,g])=>fresh(g)&&(g.positionWeight>0||g.rotationWeight>0)).map(([name,g])=>{
  const hint=Object.entries(IK_HINTS).find(([,goal])=>goal===name)?.[0],h=hint&&fresh(ik.hints[hint])&&ik.hints[hint].weight>0?ik.hints[hint]:null;
  return {name,chain:IK_GOALS[name],position:g.position,positionWeight:g.positionWeight,rotation:g.rotation,rotationWeight:g.rotationWeight,hint:h?.position??null};
 });
 const lookAt=fresh(ik.lookAt)&&ik.lookAt.weight>0&&ik.lookAt.position?ik.lookAt:null;
 return goals.length||lookAt?{goals,lookAt}:null;
}
function ikCall(owner,method,args){
 const ik=ikOf(owner),frame=gameTime.frame;
 const goalEntry=name=>ik.goals[name]&&ik.goals[name].frame===frame?ik.goals[name]:(ik.goals[name]={frame,position:ik.goals[name]?.position??{x:0,y:0,z:0},positionWeight:0,rotation:ik.goals[name]?.rotation??{x:0,y:0,z:0,w:1},rotationWeight:0});
 switch(method){
  case 'SetIKPosition':goalEntry(enumValue(args[0],IK_GOALS,'AvatarIKGoal')).position=vec3(args[1],method);return null;
  case 'SetIKPositionWeight':goalEntry(enumValue(args[0],IK_GOALS,'AvatarIKGoal')).positionWeight=weight(args[1],method);return null;
  case 'SetIKRotation':goalEntry(enumValue(args[0],IK_GOALS,'AvatarIKGoal')).rotation=quat(args[1],method);return null;
  case 'SetIKRotationWeight':goalEntry(enumValue(args[0],IK_GOALS,'AvatarIKGoal')).rotationWeight=weight(args[1],method);return null;
  case 'GetIKPosition':return {...(ik.goals[enumValue(args[0],IK_GOALS,'AvatarIKGoal')]?.position??{x:0,y:0,z:0})};
  case 'GetIKPositionWeight':{const g=ik.goals[enumValue(args[0],IK_GOALS,'AvatarIKGoal')];return fresh(g)?g.positionWeight:0}
  case 'GetIKRotation':return {...(ik.goals[enumValue(args[0],IK_GOALS,'AvatarIKGoal')]?.rotation??{x:0,y:0,z:0,w:1})};
  case 'GetIKRotationWeight':{const g=ik.goals[enumValue(args[0],IK_GOALS,'AvatarIKGoal')];return fresh(g)?g.rotationWeight:0}
  case 'SetIKHintPosition':{const name=enumValue(args[0],IK_HINTS,'AvatarIKHint');const h=ik.hints[name]?.frame===frame?ik.hints[name]:(ik.hints[name]={frame,position:{x:0,y:0,z:0},weight:0});h.position=vec3(args[1],method);return null}
  case 'SetIKHintPositionWeight':{const name=enumValue(args[0],IK_HINTS,'AvatarIKHint');const h=ik.hints[name]?.frame===frame?ik.hints[name]:(ik.hints[name]={frame,position:ik.hints[name]?.position??{x:0,y:0,z:0},weight:0});h.weight=weight(args[1],method);return null}
  case 'GetIKHintPosition':return {...(ik.hints[enumValue(args[0],IK_HINTS,'AvatarIKHint')]?.position??{x:0,y:0,z:0})};
  case 'GetIKHintPositionWeight':{const h=ik.hints[enumValue(args[0],IK_HINTS,'AvatarIKHint')];return fresh(h)?h.weight:0}
  case 'SetLookAtPosition':{const l=ik.lookAt?.frame===frame?ik.lookAt:(ik.lookAt={frame,position:null,weight:0,bodyWeight:0,headWeight:1,eyesWeight:0,clampWeight:.5});l.position=vec3(args[0],method);return null}
  case 'SetLookAtWeight':{
   // SetLookAtWeight(weight, bodyWeight = 0, headWeight = 1, eyesWeight = 0, clampWeight = 0.5), as in Unity.
   const l=ik.lookAt?.frame===frame?ik.lookAt:(ik.lookAt={frame,position:ik.lookAt?.position??null,weight:0,bodyWeight:0,headWeight:1,eyesWeight:0,clampWeight:.5});
   l.weight=weight(args[0],method);l.bodyWeight=args[1]===undefined?0:weight(args[1],method);l.headWeight=args[2]===undefined?1:weight(args[2],method);
   l.eyesWeight=args[3]===undefined?0:weight(args[3],method);l.clampWeight=args[4]===undefined?.5:weight(args[4],method);return null;
  }
 }
 return ANIMATOR_NOT_HANDLED;
}
const ikMethods=new Set(['SetIKPosition','SetIKPositionWeight','SetIKRotation','SetIKRotationWeight','GetIKPosition','GetIKPositionWeight','GetIKRotation','GetIKRotationWeight','SetIKHintPosition','SetIKHintPositionWeight','GetIKHintPosition','GetIKHintPositionWeight','SetLookAtPosition','SetLookAtWeight']);
export const isAnimatorIkMethod=method=>ikMethods.has(method);
/** Layers whose OnAnimatorIK runs: the base layer, and the layers marked « IK Pass » (Unity). @param {any} owner */
export const animatorIkLayers=owner=>owner?.animatorGraph?[0,...(owner.animatorGraph.layers||[]).map((l,i)=>l?.ikPass===true?i+1:-1).filter(i=>i>0)]:[];
/**
 * A script quaternion (Unity, as transform.rotation) to the engine's model rotation [x, y, z, w]: through the Euler angles
 * the script API gives an object (toEuler in script-api-unity.js), then the engine's own composition (collider-3d.js),
 * so an IK rotation equal to some object's transform.rotation points the bone exactly like that object.
 * @param {{x:number,y:number,z:number,w:number}} q
 */
export function scriptQuaternionToEngine(q){
 const l=Math.hypot(q.x,q.y,q.z,q.w)||1,m={x:q.x/l,y:q.y/l,z:q.z/l,w:q.w/l};
 if(!scriptFacingMirrored())return [m.x,m.y,m.z,m.w]; // the script quaternion is the drawn one (ORIENT.01)
 const sinX=clamp(2*(m.w*m.x-m.y*m.z),-1,1),ex=Math.asin(sinX);let ey,ez;
 if(Math.abs(sinX)<.9999){ey=Math.atan2(2*(m.w*m.y+m.x*m.z),1-2*(m.x*m.x+m.y*m.y));ez=Math.atan2(2*(m.w*m.z+m.x*m.y),1-2*(m.x*m.x+m.z*m.z))}
 else{ey=Math.atan2(-2*(m.x*m.z-m.w*m.y),1-2*(m.y*m.y+m.z*m.z));ez=0}
 // rotationQuaternion3d({rotationX3d:ex, rotation:ey, rotationZ3d:ez}) — Y(−yaw)·X·Z, the renderer's clockwise yaw.
 const x=ex/2,y=-ey/2,z=ez/2,a=Math.sin(x),b=Math.sin(y),c=Math.sin(z),A=Math.cos(x),B=Math.cos(y),C=Math.cos(z);
 return [B*a*C+b*A*c,b*A*C-B*a*c,B*A*c-b*a*C,B*A*C+b*a*c];
}

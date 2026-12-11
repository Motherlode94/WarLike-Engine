// Unity Animator API on top of the Animator state machine (animator-graph.js), for 2D, 2.5D and 3D:
//   Animator.StringToHash, every call by name or by hash, Play / PlayInFixedTime (state, layer, time),
//   CrossFade (normalized duration) / CrossFadeInFixedTime (seconds), SetFloat with damping,
//   GetCurrentAnimatorStateInfo / GetNextAnimatorStateInfo / GetAnimatorTransitionInfo (Unity's meaning:
//   during a transition « current » is the source state, « next » the destination), layers (count, name,
//   index, weight), HasState, parameters, Rebind.
// Generic engine tool: no gameplay here (WL-ENGINE-001).
import {playAnimatorState,setAnimatorParameter,getAnimatorParameter,setAnimatorTrigger,resetAnimatorTrigger} from './animator-graph.js';

const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const BASE_LAYER='Base Layer';

// ---- Hashes ------------------------------------------------------------------------------------------------------
const CRC=(()=>{const t=new Int32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c}return t})();
/** Animator.StringToHash: a stable 32-bit signed hash of the name (CRC-32 of its UTF-8 bytes). @param {string} text */
export function stringToHash(text){
 let c=-1;for(const byte of new TextEncoder().encode(String(text??'')))c=CRC[(c^byte)&255]^(c>>>8);
 return (c^-1)|0;
}
const hashCache=new Map();
const hashOf=text=>{let h=hashCache.get(text);if(h===undefined){h=stringToHash(text);if(hashCache.size<4096)hashCache.set(text,h)}return h};

// ---- Names and hashes → states and parameters ----------------------------------------------------------------------
const states=owner=>Array.isArray(owner?.animatorGraph?.states)?owner.animatorGraph.states:[];
/** Names a state answers to: its id, its name, and their « Base Layer. » full paths. */
const stateNames=s=>[...new Set([s.id,s.name].filter(v=>typeof v==='string'&&v))].flatMap(v=>[v,BASE_LAYER+'.'+v]);
/** The state a name, a full path or a hash designates (Unity accepts all three). @param {any} owner @param {string|number} key */
export function animatorStateFor(owner,key){
 if(typeof key==='number')return states(owner).find(s=>stateNames(s).some(name=>hashOf(name)===(key|0)))||null;
 const name=String(key??'');const short=name.startsWith(BASE_LAYER+'.')?name.slice(BASE_LAYER.length+1):name;
 return states(owner).find(s=>s.id===short||s.name===short)||null;
}
/** The parameter a name or a hash designates (declared, or already set). @param {any} owner @param {string|number} key */
export function animatorParameterName(owner,key){
 if(typeof key!=='number')return String(key??'');
 const names=[...(owner?.animatorGraph?.parameters||[]).map(p=>p?.name),...Object.keys(owner?.animatorParameters||{}),...Object.keys(owner?._animatorFrame?.parameters||{})];
 return names.find(name=>typeof name==='string'&&hashOf(name)===(key|0))??'';
}
/** Animator.HasState(layer, stateID). @param {any} owner @param {number} layer @param {number} hash */
export const animatorHasState=(owner,layer,hash)=>n(layer)===0&&!!animatorStateFor(owner,hash|0);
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
/**
 * Play(state, layer = -1, normalizedTime = 0) and PlayInFixedTime(state, layer, fixedTime): jump to the state now,
 * at that time (normalized, or seconds for the fixed-time variant). Layer 0 or -1 (the state machine).
 */
export function playAnimator(owner,key,{layer=-1,time=0,fixed=false}={}){
 if(![0,-1].includes(Math.trunc(n(layer,-1))))return false;
 const state=animatorStateFor(owner,key);if(!state)return false;
 const offset=fixed?n(time)/lengthOf(state):n(time);
 return playAnimatorState(owner,state.id,null,{fade:0,offset:clamp(offset-Math.floor(offset)*(state.loop===false?0:1),0,1)});
}
/**
 * CrossFade(state, normalizedTransitionDuration, layer, normalizedTimeOffset) — the duration is a fraction of the
 * current state's length, as in Unity — and CrossFadeInFixedTime(state, seconds, layer, fixedTimeOffset).
 */
export function crossFadeAnimatorUnity(owner,key,duration,{layer=-1,offset=0,fixed=false}={}){
 if(![0,-1].includes(Math.trunc(n(layer,-1))))return false;
 const state=animatorStateFor(owner,key);if(!state)return false;
 const currentId=owner?._animatorFrame?.stateId,current=states(owner).find(s=>s.id===currentId)||null;
 const seconds=fixed?n(duration,.25):n(duration,.25)*lengthOf(current);
 const start=fixed?n(offset)/lengthOf(state):n(offset);
 return playAnimatorState(owner,state.id,null,{fade:clamp(seconds,0,3),offset:clamp(start,0,1)});
}

// ---- State and transition information (Unity semantics) ----------------------------------------------------------
const EMPTY_STATE={stateId:'',name:'',tag:'',normalizedTime:0,length:0,loop:false,speed:0,speedMultiplier:1,shortNameHash:0,fullPathHash:0,nameHash:0,tagHash:0};
function stateInfo(state,time,speed){
 if(!state)return {...EMPTY_STATE};
 const length=lengthOf(state),name=String(state.name||state.id),tag=typeof state.tag==='string'?state.tag:'';
 return {stateId:state.id,name,tag,normalizedTime:length?time/length:0,length,loop:state.loop!==false,speed:n(state.speed,1),speedMultiplier:n(speed,1),
  shortNameHash:hashOf(name),fullPathHash:hashOf(BASE_LAYER+'.'+name),nameHash:hashOf(BASE_LAYER+'.'+name),tagHash:tag?hashOf(tag):0};
}
const inTransition=frame=>!!frame?.inTransition&&!!frame.previous;
/**
 * GetCurrentAnimatorStateInfo / GetNextAnimatorStateInfo for layer 0: during a transition the current state is the
 * source and the next state the destination; outside a transition « next » is empty (all zero), as in Unity.
 * @param {any} owner @param {'current'|'next'} which
 */
export function animatorStateInfoUnity(owner,which='current',layer=0){
 const frame=owner?._animatorFrame;if(!frame)return {...EMPTY_STATE};
 if(n(layer)>0){const l=frame.layers?.[n(layer)-1];if(!l||which==='next')return {...EMPTY_STATE};return {...EMPTY_STATE,stateId:String(l.clip||''),name:String(l.clip||''),normalizedTime:n(frame.layerTime),length:1,loop:true,speed:n(l.speed,1),shortNameHash:hashOf(String(l.clip||'')),fullPathHash:hashOf(String(l.name||'Layer '+layer)+'.'+String(l.clip||'')),nameHash:hashOf(String(l.name||'Layer '+layer)+'.'+String(l.clip||''))}}
 const destination=states(owner).find(s=>s.id===frame.stateId)||null;
 if(inTransition(frame)){
  if(which==='next')return stateInfo(destination,n(frame.stateTime),frame.speed);
  return stateInfo(frame.previous.state,n(frame.previous.time),frame.speed);
 }
 return which==='next'?{...EMPTY_STATE}:stateInfo(destination,n(frame.stateTime),frame.speed);
}
/** AnimatorStateInfo.IsName: the state's name, id or full path. */
export const stateInfoIsName=(info,name)=>!!info?.stateId&&[info.stateId,info.name,BASE_LAYER+'.'+info.name,BASE_LAYER+'.'+info.stateId].includes(String(name));
export const stateInfoIsTag=(info,tag)=>!!info?.tag&&info.tag===String(tag);
/** GetAnimatorTransitionInfo(0): progress of the running transition, or an empty one. */
export function animatorTransitionInfoUnity(owner,layer=0){
 const frame=owner?._animatorFrame;
 if(n(layer)!==0||!inTransition(frame))return {normalizedTime:0,duration:0,nameHash:0,fullPathHash:0,userNameHash:0,anyState:false,durationUnit:'Fixed'};
 const graph=owner.animatorGraph,from=String(frame.previous.state?.name||frame.previous.state?.id||''),to=String(frame.name||frame.stateId||''),t=frame.transitionIndex>=0?graph?.transitions?.[frame.transitionIndex]:null;
 return {normalizedTime:clamp(n(frame.blend),0,1),duration:n(frame.transitionDuration),nameHash:hashOf(from+' -> '+to),fullPathHash:hashOf(BASE_LAYER+'.'+from+' -> '+BASE_LAYER+'.'+to),userNameHash:t?.name?hashOf(String(t.name)):0,anyState:t?.from==='*',durationUnit:'Fixed'};
}

// ---- Layers ------------------------------------------------------------------------------------------------------
const layers=owner=>Array.isArray(owner?.animatorGraph?.layers)?owner.animatorGraph.layers:[];
export const animatorLayerCount=owner=>owner?.animatorGraph?1+layers(owner).length:0;
export const animatorLayerName=(owner,index)=>{const i=Math.trunc(n(index,-1));if(i===0)return BASE_LAYER;const l=layers(owner)[i-1];return l?String(l.name||('Layer '+i)):''};
export const animatorLayerIndex=(owner,name)=>{const wanted=String(name);if(wanted===BASE_LAYER)return 0;const i=layers(owner).findIndex((l,k)=>String(l?.name||('Layer '+(k+1)))===wanted);return i<0?-1:i+1};
/** The base layer always weighs 1 (Unity). */
export const getAnimatorLayerWeight=(owner,index)=>{const i=Math.trunc(n(index,-1));if(i===0)return 1;const l=layers(owner)[i-1];return l?n(l.weight,1):0};
export function setAnimatorLayerWeight(owner,index,weight){
 const i=Math.trunc(n(index,-1));if(i===0)return true;const l=layers(owner)[i-1];if(!l||!Number.isFinite(weight))return false;
 l.weight=clamp(weight,0,1);return true;
}

/** Animator.Rebind: the state machine starts again from its entry state, parameters back to their defaults. */
export function rebindAnimator(owner){
 if(!owner?.animatorGraph)return false;
 owner.animatorGraph={...owner.animatorGraph};// a new graph object: the state machine restarts (animator-graph.js)
 delete owner.animatorParameters;delete owner._animatorDamp;delete owner._animatorForced;delete owner._animatorFrame;return true;
}

// ---- State callbacks (StateMachineBehaviour OnStateEnter / OnStateExit) ------------------------------------------
const lastStates=new WeakMap();
/**
 * After a step: the state the Animator left and the one it entered, if it changed (or entered its first state).
 * The runtime turns them into signals « animator:exit:<state> » and « animator:enter:<state> » that Blueprints,
 * sequences and scripts can listen to, like Unity's StateMachineBehaviour callbacks.
 * @param {any} owner @returns {{entered:string,exited:string}|null}
 */
export function animatorStateChange(owner){
 const id=owner?._animatorFrame?.stateId;if(!id)return null;
 const before=lastStates.get(owner);if(before?.id===id&&before.graph===owner.animatorGraph)return null;
 lastStates.set(owner,{id,graph:owner.animatorGraph});
 const name=s=>String(states(owner).find(x=>x.id===s)?.name||s||'');
 return {entered:name(id),exited:before&&before.graph===owner.animatorGraph?name(before.id):''};
}
export const resetAnimatorStateChanges=owner=>{lastStates.delete(owner)};

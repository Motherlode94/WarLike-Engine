import {inspectTransformMask} from './animation-mask.js';
import {humanoidMasks} from './humanoid-avatar.js';
import {blendSamples2d,machineAncestors,resolveMachineState,inspectMachines,transitionOrigins} from './animator-advanced.js';
import {animationEventsBetween} from './animation-clips.js';
import {resolveAnimationClip} from './gltf-animation.js';
const n=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const condition=(parameter,value,operator='==')=>({parameter,operator,value});
// 3D: the Animator's « grounded » ignores short hops that are not a jump or a fall. A Rigidbody that bounces
// a few centimetres on landing (restitution) is briefly off the ground; without this every landing played
// « jump » then « fall ». It counts as airborne when it moves vertically faster than `speed` m/s, or stays in
// the air longer than `time` s (like GroundedOffset / FallTimeout in Unity's Starter Assets). Physics
// (IsGrounded, grounded3d) is unchanged; the time in the air is also given to graphs as « airTime ». A falling
// body whose descent stops has landed, even if the physics reports the contact one frame late.
export const ANIMATOR_AIRBORNE_3D=Object.freeze({speed:2.5,time:.25});
export function defaultAnimatorGraph(){
 const states=[['motion','Locomotion','idle',true],['jump','Saut','jump',false],['fall','Chute','fall',true],['attack','Attaque','attack',false],['cast','Pouvoir','attack',false],['flight','Vol','fly',true],['death','Mort','death',false]].map(([id,name,clip,loop],i)=>({id,name,clip,loop,speed:1,duration:id==='cast'?.55:id==='attack'?.4:1,x:i?400+((i-1)%2)*270:70,y:i?45+Math.floor((i-1)/2)*145:240,events:[]}));
 states[0].blend=[{clip:'idle',threshold:0},{clip:'walk',threshold:4.2},{clip:'run',threshold:7}];states[0].parameter='speed';
 const transitions=[['death',[condition('dead',true)]],['cast',[condition('casting',true)]],['attack',[condition('attacking',true)]],['flight',[condition('flight',true)]],['jump',[condition('grounded',false),condition('vertical',0,'>')]],['fall',[condition('grounded',false)]]].map(([to,conditions])=>({from:'*',to,conditions:to==='death'?conditions:[condition('dead',false),...conditions],blend:.18}));
 for(const from of ['attack','cast'])transitions.push({from,to:'motion',conditions:[condition('attacking',false),condition('casting',false)],hasExitTime:true,exitTime:1,blend:.18});
 for(const from of ['jump','fall','flight','death'])transitions.push({from,to:'motion',conditions:[condition('grounded',true),condition('flight',false),condition('dead',false)],blend:.18});
 return {enabled:true,entry:'motion',states,transitions,layers:[],parameters:[]};
}
const safeParameter=name=>typeof name==='string'&&/^[-a-zA-Z0-9_]{1,40}$/.test(name)&&!['__proto__','constructor','prototype'].includes(name);
const layerMachine=layer=>layer?.stateMachine??(Array.isArray(layer?.states)?layer:null);
// Validation is a full graph walk with regex/Set allocations; running it for
// every soldier every frame was pure hot-loop cost. Cache by graph identity
// plus a structural fingerprint so editor edits still revalidate.
const inspectCache=new WeakMap();
export function inspectAnimatorGraphCached(graph){
 if(!graph||typeof graph!=='object')return inspectAnimatorGraph(graph);
 const fingerprint=[graph.entry,graph.states?.length,graph.transitions?.length,graph.parameters?.length,graph.layers?.length,graph.masks?.length,
  graph.states?.map(state=>state?.id).join(','),graph.transitions?.map(t=>t?.from+'>'+t?.to).join(',')].join('|');
 const hit=inspectCache.get(graph);
 if(hit&&hit.fingerprint===fingerprint)return hit.errors;
 const errors=inspectAnimatorGraph(graph);
 inspectCache.set(graph,{fingerprint,errors});
 return errors;
}
export function inspectAnimatorGraph(graph,allowLayers=true){
 if(!graph||!Array.isArray(graph.states)||!Array.isArray(graph.transitions))return ['Graphe Animator invalide.'];if(!graph.states.length||graph.states.length>32||graph.transitions.length>96)return ['Limite : 32 états et 96 transitions.'];
 const ids=new Set(),errors=[];
 if(graph.masks!=null&&(!Array.isArray(graph.masks)||graph.masks.length>16||new Set(graph.masks.map(m=>m?.id)).size!==graph.masks.length))errors.push('Bibliothèque de masques invalide.');
 for(const resource of Array.isArray(graph.masks)?graph.masks:[]){if(!resource||!safeParameter(resource.id)||typeof resource.name!=='string'||!resource.name||resource.name.length>100)errors.push('Ressource masque invalide.');else errors.push(...inspectTransformMask(resource.mask));}
 for(const layer of Array.isArray(graph.layers)?graph.layers:[]){if(!layer)continue;if(layer.transformMask)errors.push(...inspectTransformMask(layer.transformMask));if(layer.maskId&&!graph.masks?.some(m=>m.id===layer.maskId))errors.push('Ressource masque absente.');if(layer.spriteComposite!=null&&typeof layer.spriteComposite!=='boolean'||layer.weightParameter&&!safeParameter(layer.weightParameter)||layer.syncPhase!=null&&typeof layer.syncPhase!=='boolean'||layer.referenceClip!=null&&(typeof layer.referenceClip!=='string'||layer.referenceClip.length>160)||layer.referenceTime!=null&&(!Number.isFinite(layer.referenceTime)||layer.referenceTime<0||layer.referenceTime>1))errors.push('Pilotage de couche ou référence additive invalide.');}

 for(const s of graph.states){
  if(!s||typeof s.id!=='string'||!s.id||s.id.length>80||ids.has(s.id)){errors.push('Identifiant d’état vide ou dupliqué.');continue}ids.add(s.id);
  if(typeof s.clip!=='string'||s.clip.length>160||(!s.clip&&s.motionNone!==true))errors.push('Clip d’état absent.');
  if(s.motionNone!=null&&typeof s.motionNone!=='boolean'||s.motionNone===true&&(s.clip!==''||s.blend?.length||s.blend2d?.length))errors.push('État sans Motion invalide.');
  if(s.duration!=null&&(!Number.isFinite(s.duration)||s.duration<.05||s.duration>3600)||s.speed!=null&&(!Number.isFinite(s.speed)||s.speed<.05||s.speed>4))errors.push('Durée ou vitesse d’état invalide.');
  // Unity Animation State: Speed (Parameter), Motion Time (Parameter), Cycle Offset (Parameter).
  if(['speedParameter','timeParameter','cycleOffsetParameter'].some(key=>s[key]!=null&&s[key]!==''&&!safeParameter(s[key]))||s.cycleOffset!=null&&(!Number.isFinite(s.cycleOffset)||s.cycleOffset<0||s.cycleOffset>1))errors.push('Paramètre de vitesse, Motion Time ou Cycle Offset invalide.');
  // Unity Animation State: Mirror (Parameter), Foot IK.
  if(s.mirror!=null&&typeof s.mirror!=='boolean'||s.footIK!=null&&typeof s.footIK!=='boolean'||s.mirrorParameter!=null&&s.mirrorParameter!==''&&!safeParameter(s.mirrorParameter))errors.push('Mirror ou Foot IK invalide.');
  if(s.events!=null&&(!Array.isArray(s.events)||s.events.length>32||s.events.some(e=>!e||!Number.isFinite(e.time)||e.time<0||e.time>1||!['signal','fx','sound'].includes(e.type)||typeof e.value!=='string'||e.value.length>100)))errors.push('Événements Animator invalides.');
  if(s.blend2d!=null&&(!Array.isArray(s.blend2d)||s.blend2d.length<1||s.blend2d.length>16||s.blend2d.some(p=>!p||typeof p.clip!=='string'||!p.clip||!Number.isFinite(p.x)||!Number.isFinite(p.y))||new Set(s.blend2d.map(p=>p?.x+':'+p?.y)).size!==s.blend2d.length||!safeParameter(s.parameterX)||!safeParameter(s.parameterY)))errors.push('Mélange 2D invalide.');
  if(s.blend!=null){if(!Array.isArray(s.blend)||s.blend.length>16||s.blend.some(p=>!p||typeof p.clip!=='string'||!p.clip||!Number.isFinite(p.threshold))||new Set(s.blend.map(p=>p?.threshold)).size!==s.blend.length||s.parameter!=null&&!safeParameter(s.parameter))errors.push('Mélange 1D invalide : clips, seuils distincts et paramètre attendus.');}
 }
 const machineErrors=inspectMachines(graph);errors.push(...machineErrors);if(!resolveMachineState(graph,graph.entry))errors.push('État d’entrée absent.');
 // Repeated sub-machine endpoints need resolution only once per validation.
 // No cache survives a call, so in-place graph edits remain immediately visible.
 const knownMachines=new Map();
 const known=id=>{
  if(ids.has(id))return true;
  if(typeof id!=='string'||!id.startsWith('@'))return false;
  if(!knownMachines.has(id))knownMachines.set(id,!!resolveMachineState(graph,id));
  return knownMachines.get(id);
 };
 for(const layer of Array.isArray(graph.layers)?graph.layers:[])if(layer?.avatarMask&&!humanoidMasks.includes(layer.avatarMask))errors.push('Masque humanoïde de couche inconnu.');
 for(const t of graph.transitions){
  if(!t||!known(t.to)||t.from!=='*'&&!known(t.from))errors.push('Transition vers un état absent.');
  if(t?.scopeMachineId!=null&&(t.from!=='*'||typeof t.scopeMachineId!=='string'||!Array.isArray(graph.machines)||!graph.machines.some(m=>m?.id===t.scopeMachineId)))errors.push('Portée Any State invalide.');
  if(!Array.isArray(t?.conditions)||t.conditions.length>12||t.conditions.some(c=>!c||!safeParameter(c.parameter)||!['==','!=','>','>=','<','<=','trigger'].includes(c.operator||'==')||c.operator!=='trigger'&&!['number','string','boolean'].includes(typeof c.value)||typeof c.value==='number'&&!Number.isFinite(c.value)))errors.push('Conditions de transition invalides.');
  if(t?.interruptionSource!=null&&!transitionOrigins.includes(t.interruptionSource))errors.push('Source d’interruption invalide.');
  if(t?.blend!=null&&(!Number.isFinite(t.blend)||t.blend<0||t.blend>3)||t?.hasExitTime&&(!Number.isFinite(t.exitTime)||t.exitTime<0||t.exitTime>100)||t?.offset!=null&&(!Number.isFinite(t.offset)||t.offset<0||t.offset>1))errors.push('Fondu, temps de sortie ou décalage invalide.');
 }
 if(!allowLayers&&graph.layers?.length)errors.push('Une couche Animator ne peut pas contenir d’autres couches.');
 if(allowLayers)for(const l of Array.isArray(graph.layers)?graph.layers:[]){const own=layerMachine(l);if(own){if(own===graph||own.layers?.length||own.parameters?.length)errors.push('Machine de couche invalide : paramètres partagés, sans couches imbriquées.');else errors.push(...inspectAnimatorGraph(own,false).map(e=>'Couche '+(l.name||l.clip||'')+' : '+e));}}
 if(graph.layers!=null&&(!Array.isArray(graph.layers)||graph.layers.length>4||graph.layers.some(l=>!l||typeof l.clip!=='string'||l.mode!=null&&!['override','additive'].includes(l.mode)||l.speed!=null&&(!Number.isFinite(l.speed)||l.speed<.05||l.speed>4)||l.offset!=null&&(!Number.isFinite(l.offset)||l.offset<0||l.offset>1)||!Number.isFinite(l.weight)||l.weight<0||l.weight>1||l.bones!=null&&(!Array.isArray(l.bones)||l.bones.length>32||l.bones.some(b=>typeof b!=='string'||b.length>160)))))errors.push('Couches Animator invalides.');
 if(graph.speed!=null&&(!Number.isFinite(graph.speed)||graph.speed<0||graph.speed>10))errors.push('Vitesse de l’Animator invalide (0 à 10).');
 if(graph.parameters!=null&&(!Array.isArray(graph.parameters)||graph.parameters.length>32||new Set(graph.parameters.map(p=>p?.name)).size!==graph.parameters.length||graph.parameters.some(p=>!p||!safeParameter(p.name)||!['float','int','bool','trigger','string'].includes(p.type)||(['float','int'].includes(p.type)?!Number.isFinite(p.default)||p.type==='int'&&!Number.isInteger(p.default):['bool','trigger'].includes(p.type)?typeof p.default!=='boolean':typeof p.default!=='string'))))errors.push('Paramètres Animator invalides.');
 return [...new Set(errors)];
}
export function animatorBlendSamples(state,parameters){
 if(state.motionNone===true)return [{clip:'',rest:true,weight:1}];
 if(state.blend2d?.length)return blendSamples2d(state.blend2d,n(parameters[state.parameterX]),n(parameters[state.parameterY]));
 const points=(state.blend||[]).filter(p=>p&&typeof p.clip==='string'&&Number.isFinite(Number(p.threshold))).sort((a,b)=>a.threshold-b.threshold).slice(0,16);
 if(!points.length)return [{clip:state.clip||'idle',weight:1}];const value=n(parameters[state.parameter||'speed']);if(value<=points[0].threshold)return [{clip:points[0].clip,weight:1}];if(value>=points.at(-1).threshold)return [{clip:points.at(-1).clip,weight:1}];
 const upper=points.findIndex(p=>p.threshold>=value),a=points[upper-1],b=points[upper],weight=clamp((value-a.threshold)/(b.threshold-a.threshold),0,1);return [{clip:a.clip,weight:1-weight},{clip:b.clip,weight}];
}
const matches=(c,p)=>{if(c.operator==='trigger')return p[c.parameter]===true;const a=p[c.parameter];if(a===undefined||typeof a==='number'&&!Number.isFinite(Number(c.value)))return false;const b=typeof a==='number'?n(c.value):typeof a==='boolean'?c.value===true||c.value==='true':String(c.value);switch(c.operator){case '!=':return a!==b;case '>':return a>b;case '>=':return a>=b;case '<':return a<b;case '<=':return a<=b;default:return a===b}};
// Mirror: the state's checkbox, or the parameter when one is named (true, or a number other than 0).
/** The state a graph rests in before anything happens: the entry, then the transitions that its own default parameters
 * already allow (`armed` true by default: the armed state). What the Scene view shows. @param {any} graph */
export function restingAnimatorState(graph){
 let current=graph.states.find(s=>s.id===graph.entry)||graph.states[0];if(!current)return null;
 const declared=new Map((graph.parameters||[]).filter(p=>p.type==='bool').map(p=>[p.name,p.default===true])),seen=new Set();
 while(!seen.has(current.id)){seen.add(current.id);const next=(graph.transitions||[]).find(t=>t.from===current.id&&!t.hasExitTime&&t.conditions?.length&&t.conditions.every(c=>declared.has(c.parameter)&&(c.operator||'==')==='=='&&c.value===declared.get(c.parameter))),to=next&&graph.states.find(s=>s.id===next.to);if(!to||seen.has(to.id))break;current=to}
 return current;
}
export const animatorStateMirrored=(state,parameters={})=>{if(!state)return false;if(state.mirrorParameter){const v=parameters?.[state.mirrorParameter];return v===true||v==='true'||typeof v==='number'&&v!==0}return state.mirror===true};
// 2D: Mirror flips the sprite for as long as the state plays, on top of the object's own flip.
export const spriteFlipX2d=o=>!!o?.flipX!==(o?._animatorFrame?.mirror===true);
// Editor preview and Play are separate evaluations: separate tracks, separate
// frames (_animatorPreviewFrame vs _animatorFrame), separate forced states and
// preview consumes triggers only in its own parameter store and never fires
// gameplay events or touches the Play parameter store. Previewing a state
// in the Scene view must not move, consume or reset what Play will run.
let tracks=new WeakMap(),layerTracks=new WeakMap(),previewTracks=new WeakMap(),previewLayerTracks=new WeakMap();
export function resetAnimators(){tracks=new WeakMap();layerTracks=new WeakMap();previewTracks=new WeakMap();previewLayerTracks=new WeakMap()}
export function clearAnimatorPreview(owner){if(!owner)return;previewTracks.delete(owner);previewLayerTracks.delete(owner);delete owner._animatorPreviewFrame;delete owner._animatorPreviewForced;delete owner._animatorPreviewParameters}
// Commands and stepping address the same per-instance child graph.
function layerTrackStore(owner,preview=false){const graph=owner.animatorGraph,stores=preview?previewLayerTracks:layerTracks;let store=stores.get(owner);if(!store||store.graph!==graph){store={graph,children:new Map()};stores.set(owner,store);}return store;}
function layerTrackOwner(owner,layer,preview=false){const own=layerMachine(layer);if(!own)return null;const store=layerTrackStore(owner,preview);let child=store.children.get(layer);if(!child||child.animatorGraph!==own){child={animatorGraph:own};store.children.set(layer,child);}return child;}
export function noteAnimatorAction(owner,action='attack',duration=.45){owner._animatorAction={action:String(action).slice(0,40),remaining:clamp(n(duration,.45),.05,10)}}
export function findAnimatorTransition(graph,stateId,sourceIds,accept){
 // Read only within this evaluation: edits made before the next tick are visible.
 const transitions=graph.transitions;
 let activeMachines;
 for(const t of transitions){
  if(t.from!=='*')continue;
  if(t.scopeMachineId&&!(activeMachines??=machineAncestors(graph,stateId)).includes(t.scopeMachineId))continue;
  if(accept(t))return t;
 }
 for(const id of sourceIds){
  let ancestors;
  for(const t of transitions){
   if(t.from==='*')continue;
   if(t.from!==id&&!(t.from?.startsWith('@')&&(ancestors??=machineAncestors(graph,id)).includes(t.from.slice(1))))continue;
   if(accept(t))return t;
  }
 }
 return undefined;
}
function stepSingleAnimator(owner,dt,{mode='3d',preview=false,parameters={},onEvent=()=>{},clockScale=1,signalPrefix='animation:'}={}){
 const graph=owner.animatorGraph;if(owner.enabled===false||!graph||graph.enabled===false||inspectAnimatorGraphCached(graph).length)return null;const frame=clamp(n(dt),0,.1),stores=preview?previewTracks:tracks;let track=stores.get(owner);const initializing=!track||track.graph!==graph||!graph.states.some(s=>s.id===track.id);if(initializing){track={graph,id:resolveMachineState(graph,graph.entry),time:0,elapsed:0,blend:1,lastX:n(owner.x),lastY:n(owner.y),lastZ:n(owner.elevation3d),previous:null,serial:0};stores.set(owner,track)}
 const action=owner._animatorAction;const speed=frame?Math.hypot(n(owner.x)-track.lastX,n(owner.y)-track.lastY)/(64*frame):0,vertical=frame?(n(owner.elevation3d)-track.lastZ)/frame:0;
 const declared=Object.fromEntries((graph.parameters||[]).map(p=>[p.name,p.default]));
 const localYaw=n(owner.rotation)*Math.PI/180,vx=frame?(n(owner.x)-track.lastX)/(64*frame):0,vz=frame?(n(owner.y)-track.lastY)/(64*frame):0;
 const touching=mode==='2d'?owner.controller2d?.mode==='topDown'||owner.grounded2d!==false:owner.grounded3d!==false;
 // A body that was falling and now moves up bounced off something below, even when physics reports the
 // contact a frame late (it bounced off within one step): for the Animator, it landed.
 // « Falling » is remembered until the body rises or is on the ground: a frame without any movement
 // between the fall and the bounce (contact resolved, nothing moved) does not hide the fall.
 const landed=mode!=='2d'&&!touching&&frame>0&&track.falling===true&&vertical>0;
 track.air=touching||landed?0:n(track.air)+frame;
 if(frame>0)track.falling=!touching&&(vertical<-1||track.falling===true&&vertical<=0);
 const onGround=touching||landed||mode!=='2d'&&track.air<=ANIMATOR_AIRBORNE_3D.time&&Math.abs(vertical)<=ANIMATOR_AIRBORNE_3D.speed;
 const p={...declared,airTime:track.air,moveX:vx*Math.cos(localYaw)+vz*Math.sin(localYaw),moveY:-vx*Math.sin(localYaw)+vz*Math.cos(localYaw),speed:Math.min(60,speed),vertical,grounded:onGround,flight:!!owner.heroState?.flight,dead:n(owner.stats?.health??owner.hp,100)<=0,casting:!!action&&action.remaining>0&&action.action!=='attack',attacking:!!action&&action.remaining>0&&action.action==='attack',action:action?.action||'',...owner.animatorParameters,...(preview?owner._animatorPreviewParameters:{}),...parameters};
 if(preview){p.moveX=n(graph.previewX);p.moveY=n(graph.previewY);p.speed=n(graph.previewSpeed,4.2);p.grounded=true;p.vertical=0}
 const emit=preview?()=>{}:onEvent;
 const resolveEntry=id=>resolveMachineState(graph,id,rule=>rule.conditions.every(c=>matches(c,p)));
 if(initializing){track.id=resolveEntry(graph.entry);emit({type:'signal',value:signalPrefix+track.id+':enter'},owner);for(const id of machineAncestors(graph,track.id).reverse())emit({type:'signal',value:signalPrefix+'machine:'+id+':enter'},owner)}
 // Animator.speed scales the whole controller; a state's Speed can be multiplied by a parameter.
 const animatorSpeed=clamp(n(graph.speed,1),0,10)*clockScale,tick=frame*animatorSpeed;
 const rate=s=>animatorSpeed*clamp(n(s.speed,1),.05,4)*(s.speedParameter?clamp(n(p[s.speedParameter],1),0,10):1);
 const forced=preview?owner._animatorPreviewForced:owner._animatorForced;let current=graph.states.find(s=>s.id===track.id)||graph.states[0];
 const durationOf=s=>Math.max(.05,n(s.duration,1)),projected=track.time+frame*rate(current);
 const exitReady=t=>{if(!t.hasExitTime)return true;const prior=track.previous,source=prior&&(t.from===prior.state.id||t.from?.startsWith('@')&&machineAncestors(graph,prior.state.id).includes(t.from.slice(1)))?prior.state:current,elapsed=source===current?track.time:prior.time,duration=durationOf(source),after=elapsed+frame*rate(source),at=t.exitTime;if(source.loop!==false&&at<1)return animationEventsBetween([{time:at}],elapsed,after,duration,{loop:true,normalized:true}).length>0;return after/duration+1e-9>=at;};
 const active=track.previous&&track.blend<1?track.transition:null,source=active?.interruptionSource??'current';
 const sourceIds=!active?[track.id]:source==='none'?[]:source==='current'?[active.from]:source==='next'?[track.id]:source==='nextThenCurrent'?[track.id,active.from]:[active.from,track.id];
 // Any State remains first; interruption sources retain their original order.
 const transition=findAnimatorTransition(graph,track.id,sourceIds,t=>(!active||t.from==='*'||!active.orderedInterruption||graph.transitions.indexOf(t)<active.index)&&exitReady(t)&&t.conditions.every(c=>matches(c,p))&&(resolveEntry(t.to)!==track.id||t.canTransitionToSelf));
 const forcing=!p.dead&&forced?.remaining>0&&graph.states.some(s=>s.id===forced.stateId),next=forcing?forced.stateId:resolveEntry(transition?.to)||track.id;
 if(next!==track.id||forcing&&forced.restart||!forcing&&transition?.canTransitionToSelf){
  const oldMachines=machineAncestors(graph,track.id),newMachines=machineAncestors(graph,next);for(const id of oldMachines.filter(id=>!newMachines.includes(id)))emit({type:'signal',value:signalPrefix+'machine:'+id+':exit'},owner);for(const id of newMachines.filter(id=>!oldMachines.includes(id)).reverse())emit({type:'signal',value:signalPrefix+'machine:'+id+':enter'},owner);
  const composite=track.previous&&track.blend<1?[...(track.previous.composite||animatorBlendSamples(track.previous.state,track.previous.parameters).map(s=>({...s,time:track.previous.time,loop:track.previous.state.loop!==false,...(animatorStateMirrored(track.previous.state,track.previous.parameters)?{mirror:true}:{})}))).map(s=>({...s,weight:s.weight*(1-track.blend)})),...animatorBlendSamples(current,p).map(s=>({...s,time:track.time,loop:current.loop!==false,weight:s.weight*track.blend,...(animatorStateMirrored(current,p)?{mirror:true}:{})}))]:null;
  if(composite){composite.sort((a,b)=>b.weight-a.weight);composite.splice(32);const total=composite.reduce((sum,s)=>sum+s.weight,0)||1;for(const sample of composite)sample.weight/=total;}
  track.transition={from:track.id,index:graph.transitions.indexOf(transition),interruptionSource:transition?.interruptionSource??'current',orderedInterruption:transition?.orderedInterruption===true};
  track.previous={state:current,time:track.time,parameters:track.parameters||p,composite,footIK:track.footIK||0};track.id=next;current=graph.states.find(s=>s.id===next);
  track.time=forcing?(forced.offset||0)*durationOf(current):clamp(n(transition?.offset),0,1)*durationOf(current);track.blend=0;track.duration=clamp(n(forcing?forced.fade??transition?.blend:transition?.blend,.18),0,3)*(!forcing&&transition?.fixedDuration===false?durationOf(track.previous.state):1);track.serial++;
  if(forcing)forced.restart=false;
  else if(preview){owner._animatorPreviewParameters??={};for(const c of transition?.conditions||[])if(c.operator==='trigger')owner._animatorPreviewParameters[c.parameter]=false;}
  else for(const c of transition?.conditions||[])if(c.operator==='trigger'){owner.animatorParameters??={};owner.animatorParameters[c.parameter]=false;}
  // State exit, in the same naming as the state and machine signals: the state left, then the state entered.
  emit({type:'signal',value:signalPrefix+track.previous.state.id+':exit'},owner);
  emit({type:'signal',value:signalPrefix+next+':enter'},owner);
 }
 track.elapsed+=tick;const before=track.time;track.time+=frame*rate(current);track.blend=track.duration?Math.min(1,track.blend+tick/track.duration):1;const duration=durationOf(current);
 if(track.previous){track.previous.time+=frame*rate(track.previous.state);for(const sample of track.previous.composite||[])sample.time+=tick;if(track.blend>=1)track.previous=null;}
 for(const event of animationEventsBetween(current.events,before,track.time,duration,{loop:current.loop!==false,normalized:true}))emit(event,owner);
 if(forced){forced.remaining=Math.max(0,forced.remaining-frame);if(!forced.remaining){if(preview)delete owner._animatorPreviewForced;else delete owner._animatorForced;}}
 // Motion Time (Parameter) drives the pose directly; Cycle Offset shifts the state time and does not affect Motion Time.
 const motionTime=current.timeParameter?clamp(n(p[current.timeParameter]),0,1)*duration:null;
 const cycleOffset=clamp(n(current.cycleOffsetParameter?p[current.cycleOffsetParameter]:current.cycleOffset),0,1)*duration;
 const playTime=motionTime??track.time+cycleOffset;
 // Foot IK fades with the transition, like the poses do.
 const footIK=(current.footIK===true?1:0)*track.blend+(track.previous?n(track.previous.footIK)*(1-track.blend):0);track.footIK=footIK;
 const samples=animatorBlendSamples(current,p);const evaluated={source:preview?'preview':'play',...(animatorStateMirrored(current,p)?{mirror:true}:{}),...(footIK>0?{footIK}:{}),stateId:current.id,name:current.name,clip:current.clip,samples,time:playTime,stateTime:track.time,speed:animatorSpeed,inTransition:!!track.previous&&track.blend<1,transitionDuration:track.previous&&track.blend<1?n(track.duration):0,transitionIndex:track.previous&&track.blend<1&&track.transition?n(track.transition.index,-1):-1,layerTime:track.elapsed,delta:motionTime==null?frame*rate(current):0,machinePath:machineAncestors(graph,current.id),normalizedTime:playTime/duration,duration,loop:current.loop!==false,blend:track.blend,previous:track.previous,parameters:p,layers:(graph.layers||[]).slice(0,4).map(l=>({...l,...(l.maskId?{transformMask:graph.masks.find(m=>m.id===l.maskId).mask}:{})}))};
 if(mode==='2d'&&!preview&&current.motionNone!==true)owner.animation=samples.reduce((a,b)=>a.weight>b.weight?a:b).clip;
 if(action&&!preview){action.remaining=Math.max(0,action.remaining-frame);if(!action.remaining)delete owner._animatorAction}
 if(preview)owner._animatorPreviewFrame=evaluated;else owner._animatorFrame=evaluated;
 track.lastX=n(owner.x);track.lastY=n(owner.y);track.lastZ=n(owner.elevation3d);track.parameters=p;return evaluated;
}
// All layers sample the same parameter snapshot. A consumed Trigger is cleared
// on the real owner after evaluation, so layer order cannot hide it from another layer.
export function stepAnimator(owner,dt,{mode='3d',preview=false,parameters={},onEvent=()=>{}}={}){
 const frame=stepSingleAnimator(owner,dt,{mode,preview,parameters,onEvent});if(!frame)return frame;
 const graph=owner.animatorGraph;if(!graph.layers?.some(l=>layerMachine(l))) {(preview?previewLayerTracks:layerTracks).delete(owner);return frame;}
 const store=layerTrackStore(owner,preview);
 const keep=new Set();
 for(const [i,layer] of graph.layers.entries()){
  const own=layerMachine(layer);if(!own)continue;keep.add(layer);
  const child=layerTrackOwner(owner,layer,preview);
  if(layer.enabled===false||own.enabled===false){frame.layers[i].frame=null;continue;}
  child.animatorParameters={...frame.parameters};child._animatorPreviewParameters={};
  const sampled=stepSingleAnimator(child,dt,{mode,preview,parameters:{},clockScale:frame.speed*(own===layer?1:n(layer.speed,1)),signalPrefix:'animation:layer:'+(i+1)+':',onEvent:event=>onEvent(event,owner)});
  frame.layers[i].frame=sampled;
  for(const key of Object.keys(frame.parameters))if(frame.parameters[key]===true&&(child.animatorParameters[key]===false||child._animatorPreviewParameters?.[key]===false)){
   if(preview){owner._animatorPreviewParameters??={};owner._animatorPreviewParameters[key]=false;}
   else{owner.animatorParameters??={};owner.animatorParameters[key]=false;}
  }
 }
 for(const layer of store.children.keys())if(!keep.has(layer))store.children.delete(layer);
 return frame;
}
// Phase locking is a pose-sampling option, not a second Animator update.
// It never rewrites state clocks, transition progress, triggers or event time.
export function animatorPosePhase(frame){
 const time=n(frame?.normalizedTime);
 return frame?.loop===false?clamp(time,0,1):((time%1)+1)%1;
}
function phaseLockedSamples(samples,phase){
 return samples.map(sample=>sample.clip?{...sample,time:phase*Math.max(0,n(sample.clip.duration)),loop:false}:sample);
}
export function animatorPoseOptions(frame,clips,mapping={}){
 // A mirrored sample is flagged; nothing is added to the others, so poses of older graphs are sampled exactly as before.
 const convert=(samples,time,loop,mirror=false)=>samples.map(s=>({clip:s.rest===true?null:resolveAnimationClip(clips,s.clip,mapping),...(s.rest===true?{rest:true}:{}),weight:s.weight,time,loop,...(mirror||s.mirror===true?{mirror:true}:{})})).filter(s=>s.clip||s.rest);
 const samples=convert(frame.samples,frame.time,frame.loop,frame.mirror===true),previous=frame.previous?{samples:frame.previous.composite?frame.previous.composite.flatMap(s=>convert([s],s.time,s.loop)):convert(animatorBlendSamples(frame.previous.state,frame.previous.parameters),frame.previous.time,frame.previous.state.loop!==false,animatorStateMirrored(frame.previous.state,frame.previous.parameters))}:null;
 const layers=(frame.layers||[]).filter(l=>l.enabled!==false&&(!layerMachine(l)||l.frame)).map(l=>{const clip=resolveAnimationClip(clips,l.clip,mapping),reference=l.referenceClip?resolveAnimationClip(clips,l.referenceClip,mapping):null;if(l.referenceClip&&!reference)throw Error('Clip de référence additif absent : '+l.referenceClip);const machine=l.frame?animatorPoseOptions(l.frame,clips,mapping):null;if(machine&&l.syncPhase===true){const phase=animatorPosePhase(frame);machine.samples=phaseLockedSamples(machine.samples,phase);if(machine.previous)machine.previous={...machine.previous,samples:phaseLockedSamples(machine.previous.samples,phase)};}return {...l,clip,weight:l.weight*(l.weightParameter?clamp(n(frame.parameters?.[l.weightParameter]),0,1):1),referenceClip:reference,referenceTime:n(l.referenceTime)*n(reference?.duration),time:(l.syncPhase?n(frame.normalizedTime)*n(clip?.duration):(frame.layerTime??frame.time))*n(l.speed,1)+n(l.offset)*n(clip?.duration),...(machine?{samples:machine.samples,previous:machine.previous,blend:machine.blend}:{})}}).filter(l=>l.samples?.length||l.clip&&!layerMachine(l));return {samples,previous,blend:frame.blend,layers,loop:frame.loop,...(frame.footIK>0?{footIK:frame.footIK}:{})};
}

export function playAnimatorState(owner,stateId,duration=null,{fade=null,offset=0,layer=0}={}){if(!owner?.animatorGraph||!Number.isInteger(layer)||layer<0)return false;const target=layer===0?owner:layerTrackOwner(owner,owner.animatorGraph.layers?.[layer-1]);const state=target?.animatorGraph?.states?.find(s=>s.id===stateId);if(!state)return false;target._animatorForced={stateId,restart:true,fade,offset:clamp(n(offset),0,1),remaining:Math.max(.05,Math.min(10,n(duration??state.duration??1,1)))};return true}
export function playAnimatorPreviewState(owner,stateId,duration=null,{fade=null,offset=0,layer=0}={}){if(!owner?.animatorGraph||!Number.isInteger(layer)||layer<0)return false;const target=layer===0?owner:layerTrackOwner(owner,owner.animatorGraph.layers?.[layer-1],true);const state=target?.animatorGraph?.states?.find(s=>s.id===stateId);if(!state)return false;target._animatorPreviewForced={stateId,restart:true,fade,offset:clamp(n(offset),0,1),remaining:Math.max(.05,Math.min(10,n(duration??state.duration??1,1)))};return true}
export function setAnimatorPreviewParameter(owner,key,value){if(!safeParameter(key)||!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value))return false;owner._animatorPreviewParameters??={};owner._animatorPreviewParameters[key]=value;return true}
export function setAnimatorParameter(owner,key,value){if(!safeParameter(key)||!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value))return false;const declaration=owner.animatorGraph?.parameters?.find(p=>p.name===key);if(declaration&&(['float','int'].includes(declaration.type)?typeof value!=='number'||declaration.type==='int'&&!Number.isInteger(value):['bool','trigger'].includes(declaration.type)?typeof value!=='boolean':typeof value!=='string'))return false;owner.animatorParameters??={};owner.animatorParameters[key]=value;return true}

export const setAnimatorTrigger=(owner,key)=>setAnimatorParameter(owner,key,true);
export const resetAnimatorTrigger=(owner,key)=>setAnimatorParameter(owner,key,false);

// Script API (Unity Animator): parameter getters, state info, speed and CrossFade.
export function getAnimatorParameter(owner,key){
 if(!safeParameter(key))return undefined;
 const live=owner?._animatorFrame?.parameters;if(live&&Object.hasOwn(live,key))return live[key];
 if(owner?.animatorParameters&&Object.hasOwn(owner.animatorParameters,key))return owner.animatorParameters[key];
 return owner?.animatorGraph?.parameters?.find(p=>p.name===key)?.default;
}
// GetCurrentAnimatorStateInfo: null until the Animator has produced a frame.
export function animatorStateInfo(owner){
 const f=owner?._animatorFrame;if(!f)return null;
 return {stateId:f.stateId,name:f.name,normalizedTime:f.normalizedTime,length:f.duration,loop:f.loop,speed:f.speed,inTransition:f.inTransition===true};
}
export function animatorPreviewStateInfo(owner){const f=owner?._animatorPreviewFrame;if(!f)return null;return {stateId:f.stateId,name:f.name,normalizedTime:f.normalizedTime,length:f.duration,loop:f.loop,speed:f.speed,inTransition:f.inTransition===true}}
export const animatorIsName=(owner,name)=>{const info=animatorStateInfo(owner);return !!info&&(info.stateId===name||info.name===name)};
export function setAnimatorSpeed(owner,value){if(!owner?.animatorGraph||!Number.isFinite(value)||value<0||value>10)return false;owner.animatorGraph.speed=value;return true}
// CrossFade(state, duration): blend to a state over a fixed duration in seconds.
export function crossFadeAnimator(owner,stateId,fade=.25,offset=0){
 const state=owner?.animatorGraph?.states?.find(s=>s.id===stateId||s.name===stateId);if(!state)return false;
 return playAnimatorState(owner,state.id,null,{fade:clamp(n(fade,.25),0,3),offset:clamp(n(offset),0,1)});
}

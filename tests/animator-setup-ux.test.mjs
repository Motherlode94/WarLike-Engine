import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnoseAnimator,animatorSetupSteps,addClipState,skeletonCompatibility,transferClipBetweenModels} from '../js/core/animator-setup.js';
import {stepAnimator,playAnimatorState,playAnimatorPreviewState,setAnimatorPreviewParameter,clearAnimatorPreview,resetAnimators,animatorStateInfo,animatorPreviewStateInfo} from '../js/core/animator-graph.js';
import {createAnimatorControllerAsset,assignAnimatorControllerToMany} from '../js/core/animator-controller-assets.js';
import {applyNativeAnimationDrop,createNativeAnimationAsset} from '../js/core/native-animation-assets.js';

const rigOf=names=>({nodes:names.map(name=>({name,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]})),
 parents:names.map((_,i)=>i-1),skins:[{joints:names.map((_,i)=>i)}],animations:[]});
const clip=(name,bones)=>({name,duration:1,loop:true,channels:bones.map(bone=>({bone,path:'rotation',interpolation:'LINEAR',keys:[{time:0,value:[0,0,0,1]},{time:1,value:[0,0,0,1]}]}))});
const graph=()=>({enabled:true,entry:'idle',parameters:[{name:'fire',type:'trigger',default:false}],
 states:[
  {id:'idle',name:'Repos',clip:'Idle',loop:true,speed:1,duration:1,x:0,y:0,events:[]},
  {id:'shoot',name:'Tir',clip:'Shoot_Missing',loop:false,speed:1,duration:.5,x:220,y:0,events:[{time:.5,type:'signal',value:'shot'}]}
 ],
 transitions:[{from:'idle',to:'shoot',conditions:[{parameter:'fire',operator:'trigger',value:true}],blend:.1}],
 layers:[]});

test('P0 diagnostics: missing clip and missing bone name the state and clip',()=>{
 const issues=diagnoseAnimator({graph:graph(),
  clips:[clip('Idle',['Hips','Spine','GhostBone'])],
  bones:['Hips','Spine','Spine']});
 const missingClip=issues.find(i=>i.kind==='missing-clip');
 assert.equal(missingClip.stateName,'Tir');
 assert.equal(missingClip.clip,'Shoot_Missing');
 assert.match(missingClip.message,/Tir.*Shoot_Missing/);
 const missingBone=issues.find(i=>i.kind==='missing-bone');
 assert.equal(missingBone.bone,'GhostBone');
 assert.equal(missingBone.stateName,'Repos');
 assert.ok(issues.some(i=>i.kind==='ambiguous-bone'&&i.bone==='Spine'));
});

test('P0 diagnostics: pattern fallback is a warning, exact clip is clean',()=>{
 const g=graph();g.states[1].clip='Idle_Loop';
 const issues=diagnoseAnimator({graph:g,clips:[clip('Idle',['Hips']),clip('Idle_Loop',['Hips'])],bones:['Hips']});
 assert.equal(issues.filter(i=>i.severity==='error').length,0);
 const g2=graph();g2.states[0].clip='idle';
 const fallback=diagnoseAnimator({graph:g2,clips:[clip('Idle',['Hips'])],bones:['Hips']});
 assert.ok(fallback.some(i=>i.kind==='clip-fallback'&&i.severity==='warning'));
});

test('P0 wizard steps follow model, clips, states, validation, preview',()=>{
 const empty=animatorSetupSteps({owner:{},graph:null,clips:[],bones:[]});
 assert.equal(empty.next,'model');
 const ready=animatorSetupSteps({owner:{model3dId:'soldier'},graph:graph(),
  clips:[clip('Idle',['Hips']),clip('Shoot_Missing',['Hips'])],bones:['Hips']});
 assert.deepEqual(ready.steps.slice(0,4).map(s=>s.done),[true,true,true,true]);
 assert.equal(ready.next,'preview');
 const broken=animatorSetupSteps({owner:{model3dId:'soldier'},graph:graph(),
  clips:[clip('Idle',['Hips'])],bones:['Hips']});
 assert.equal(broken.next,'validation');
 assert.ok(broken.errors>=1);
});

test('P0 preview never drives Play: frames, triggers, events and forced state stay separate',()=>{
 resetAnimators();
 const owner={x:0,y:0,elevation3d:0,animatorGraph:graph(),animatorParameters:{fire:true}};
 const events=[];
 // Preview first, with the trigger armed: it must not consume it nor fire.
 const previewFrame=stepAnimator(owner,.05,{preview:true,onEvent:e=>events.push(e)});
 assert.equal(previewFrame.source,'preview');
 assert.equal(owner._animatorFrame,undefined);
 assert.equal(owner.animatorParameters.fire,true,'preview must not consume the Play trigger');
 assert.equal(events.length,0,'preview must not fire gameplay events');
 assert.equal(animatorStateInfo(owner),null);
 assert.equal(animatorPreviewStateInfo(owner).stateId,'shoot');
 // Forcing a state in preview does not force Play.
 clearAnimatorPreview(owner);
 assert.equal(playAnimatorPreviewState(owner,'shoot'),true);
 stepAnimator(owner,.05,{preview:true});
 assert.equal(owner._animatorForced,undefined);
 // Play then starts from its own track and consumes the trigger itself.
 const playFrame=stepAnimator(owner,.05,{onEvent:e=>events.push(e)});
 assert.equal(playFrame.source,'play');
 assert.equal(playFrame.stateId,'shoot');
 assert.equal(owner.animatorParameters.fire,false);
 assert.ok(events.some(e=>e.value==='animation:shoot:enter'));
 // Previewing again does not rewind or replace the Play frame.
 const playTime=owner._animatorFrame.time;
 stepAnimator(owner,.05,{preview:true});
 assert.equal(owner._animatorFrame.time,playTime);
 assert.notEqual(owner._animatorPreviewFrame,owner._animatorFrame);
});

test('P0 preview parameters are isolated from Play parameters',()=>{
 resetAnimators();
 const owner={x:0,y:0,elevation3d:0,animatorGraph:graph(),animatorParameters:{}};
 setAnimatorPreviewParameter(owner,'fire',true);
 const frame=stepAnimator(owner,.05,{preview:true});
 assert.equal(frame.stateId,'shoot');
 assert.deepEqual(owner.animatorParameters,{});
 const play=stepAnimator(owner,.05,{});
 assert.equal(play.stateId,'idle','Play must not inherit the preview trigger');
});

test('P1 drag-and-drop clip state creation validates and stays unique',()=>{
 const g=graph();
 const state=addClipState(g,'Idle',{duration:2,x:10,y:20});
 assert.equal(state.clip,'Idle');assert.equal(state.duration,2);
 const again=addClipState(g,'Idle',{});
 assert.notEqual(again.id,state.id);
 assert.throws(()=>addClipState(g,''),/Clip manquant/);
});

test('P1 one Controller assigns to several soldiers with independent clones',()=>{
 const project={animatorControllers:[]};
 const source={id:1,name:'Source',animatorGraph:graph()};
 const asset=createAnimatorControllerAsset(project,source,{shared:true});
 const soldiers=[{id:2,name:'Soldat A'},{id:3,name:'Soldat B',animatorGraph:graph()}];
 let confirmations=0;
 const result=assignAnimatorControllerToMany(project,soldiers,asset.id,{
  confirmReplace:replacing=>{confirmations++;assert.equal(replacing.length,1);return true}});
 assert.equal(confirmations,1,'one confirmation for the whole selection');
 assert.equal(result.assigned.length,2);
 soldiers[0].animatorGraph.states[0].name='Modifié';
 assert.notEqual(soldiers[1].animatorGraph.states[0].name,'Modifié');
 assert.notEqual(asset.graph.states[0].name,'Modifié');
 // Refused replacement changes nothing.
 const before=structuredClone(soldiers[1].animatorGraph);
 const refused=assignAnimatorControllerToMany(project,[soldiers[1]],asset.id,{confirmReplace:()=>false});
 assert.equal(refused.assigned.length,0);
 assert.deepEqual(soldiers[1].animatorGraph,before);
 assert.throws(()=>assignAnimatorControllerToMany(project,[],asset.id),/au moins un/);
});

test('P2 compatible skeletons transfer directly, incompatible are refused by name',()=>{
 const source=rigOf(['Hips','Spine','LeftArm']);
 const compatible=rigOf(['mixamorig:Hips','mixamorig:Spine','mixamorig:LeftArm']);
 const moved=transferClipBetweenModels(source,compatible,clip('Wave',['Hips','LeftArm']),{name:'Wave · transféré'});
 assert.deepEqual(moved.channels.map(c=>c.bone),['mixamorig:Hips','mixamorig:LeftArm']);
 const incompatible=rigOf(['Hips','Tail']);
 const check=skeletonCompatibility(source,incompatible,clip('Wave',['Hips','LeftArm']));
 assert.equal(check.compatible,false);
 assert.deepEqual(check.missing,['LeftArm']);
 assert.throws(()=>transferClipBetweenModels(source,incompatible,clip('Wave',['LeftArm'])),/LeftArm.*refusé/s);
});

test('P2 native clip drop uses direct transfer on compatible models and refuses missing bones',()=>{
 const project={nativeAnimationAssets:[]};
 const asset=createNativeAnimationAsset(project,clip('Wave',['Hips','LeftArm']),'model-a');
 const owner={id:9,name:'Soldat',model3dId:'model-b'};
 const target=rigOf(['mixamorig:Hips','mixamorig:LeftArm']);
 const source=rigOf(['Hips','LeftArm']);
 const result=applyNativeAnimationDrop(project,owner,asset.id,target,{sourceRig:source,addState:true});
 assert.equal(result.state.clip,result.clip.name);
 assert.deepEqual(result.clip.channels.map(c=>c.bone),['mixamorig:Hips','mixamorig:LeftArm']);
 // Same model but a bone vanished from the skeleton: explicit refusal.
 const owner2={id:10,name:'Soldat 2',model3dId:'model-a'};
 assert.throws(()=>applyNativeAnimationDrop(project,owner2,asset.id,rigOf(['Hips']),{addState:true}),
  /LeftArm/);
 assert.equal(owner2.animatorGraph,undefined,'refusal must not create a partial graph');
});

test('P0 preview trigger is consumed in the preview store only (Any State self-transition advances)',()=>{
 resetAnimators();
 const g=graph();
 g.transitions=[{from:'*',to:'shoot',canTransitionToSelf:true,conditions:[{parameter:'fire',operator:'trigger',value:true}],blend:.1}];
 const owner={x:0,y:0,animatorGraph:g,animatorParameters:{fire:true}};
 setAnimatorPreviewParameter(owner,'fire',true);
 let frame;
 for(let i=0;i<4;i++)frame=stepAnimator(owner,.1,{preview:true});
 assert.equal(frame.stateId,'shoot');
 assert.ok(frame.stateTime>.35,'preview advances instead of restarting every tick: '+frame.stateTime);
 assert.equal(owner._animatorPreviewParameters.fire,false,'consumed in preview store');
 assert.equal(owner.animatorParameters.fire,true,'Play trigger untouched');
 assert.equal(owner._animatorFrame,undefined,'no Play frame written by preview');
});

test('P2 same bone names with a different rest pose are not direct-transfer compatible',()=>{
 const source=rigOf(['Hips','LeftArm']);
 const differentRest=rigOf(['Hips','LeftArm']);
 differentRest.nodes[1].translation=[0,.45,0];
 const check=skeletonCompatibility(source,differentRest,clip('Wave',['LeftArm']));
 assert.equal(check.compatible,false);
 assert.deepEqual(check.restMismatch,['LeftArm']);
 assert.match(check.reason,/pose de repos différente.*LeftArm/);
 assert.throws(()=>transferClipBetweenModels(source,differentRest,clip('Wave',['LeftArm'])),/pose de repos différente.*refusé/s);
 const sameRest=rigOf(['mixamorig:Hips','mixamorig:LeftArm']);
 assert.equal(skeletonCompatibility(source,sameRest,clip('Wave',['LeftArm'])).compatible,true);
});

// Animator state · Mirror and Foot IK (Unity « Animation State » properties).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleRigPose,mirrorRigNodes,rigMirrorMap,mirroredBoneName,nodeMatrix,multiplyMatrices} from '../js/core/gltf-animation.js';
import {defaultAnimatorGraph,inspectAnimatorGraph,stepAnimator,animatorPoseOptions,resetAnimators,animatorStateMirrored,spriteFlipX2d} from '../js/core/animator-graph.js';
import {sampleEntityRigPose,applyAnimatorFootIk,poseFromNodes,modelToWorld} from '../js/core/skeletal-animation.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const quat=(axis,degrees)=>{const a=degrees*Math.PI/360,s=Math.sin(a),l=Math.hypot(...axis);return [axis[0]/l*s,axis[1]/l*s,axis[2]/l*s,Math.cos(a)]};
const bone=(name,translation,rotation=[0,0,0,1],children=[])=>({name,translation,rotation,scale:[1,1,1],children});
const rigOf=nodes=>{const parents=new Int32Array(nodes.length).fill(-1);nodes.forEach((n,i)=>n.children.forEach(c=>parents[c]=i));return {nodes,parents,skins:[],animations:[]}};
const key=(node,path,values,times=[0,1])=>({node,path,times:new Float32Array(times),values:new Float32Array(values),components:path==='rotation'?4:3,interpolation:'LINEAR'});
const at=(pose,i)=>Array.from(pose.world[i].slice(12,15));
const gap=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));

// A small character. The right arm is authored in another local frame than the left
// (turned half a turn), as exporters often do: Mirror must not depend on that.
const upperBody=()=>rigOf([bone('Hips',[0,1,0],[0,0,0,1],[1,6,8]),bone('Spine',[0,.3,0],[0,0,0,1],[2,4]),
 bone('LeftArm',[.2,.2,0],[0,0,0,1],[3]),bone('LeftHand',[.3,0,0]),bone('RightArm',[-.2,.2,0],quat([0,1,0],180),[5]),bone('RightHand',[.3,0,0]),
 bone('thigh_l',[.1,0,0],quat([0,0,1],180),[7]),bone('foot_l',[0,.9,0]),bone('thigh_r',[-.1,0,0],quat([0,0,1],180),[9]),bone('foot_r',[0,.9,0])]);
// Left arm raised and twisted, left leg forward, hips shifted to the left and turned.
const wave={name:'wave',duration:1,channels:[key(2,'rotation',[0,0,0,1,...quat([1,2,3],70)]),key(6,'rotation',[...quat([0,0,1],180),.2588,0,.9659,0]),key(0,'translation',[0,1,0,.25,1.1,.05]),key(0,'rotation',[0,0,0,1,...quat([0,1,0],30)])]};

test('Mirror: every bone takes the reflected motion of its counterpart',()=>{
 const rig=upperBody(),map=rigMirrorMap(rig);
 assert.deepEqual(Array.from(map),[0,1,4,5,2,3,8,9,6,7],'arms and legs are paired, centre bones mirror themselves');
 const plain=sampleRigPose(rig,wave,1,{loop:false}),mirrored=sampleRigPose(rig,wave,1,{loop:false,mirror:true});
 for(let i=0;i<rig.nodes.length;i++){const a=at(mirrored,i),b=at(plain,map[i]);assert.ok(gap(a,[-b[0],b[1],b[2]])<1e-6,rig.nodes[i].name+' is the reflection of '+rig.nodes[map[i]].name)}
 // The left hand was raised; mirrored, the right hand is, at the reflected place, and the left one rests.
 assert.ok(at(plain,3)[1]>1.8&&at(mirrored,5)[1]>1.8&&at(mirrored,3)[1]<1.65);assert.ok(Math.abs(at(mirrored,0)[0]+.25)<1e-6,'the sideways shift of the hips is reflected too');
 // Mirrored twice: the original pose. A rest pose: unchanged.
 const twice=poseFromNodes(rig,mirrorRigNodes(rig,mirrored.nodes));for(let i=0;i<rig.nodes.length;i++)assert.ok(gap(at(twice,i),at(plain,i))<1e-6);
 const rest=sampleRigPose(rig,null,0),restMirrored=sampleRigPose(rig,null,0,{mirror:true});for(let i=0;i<rig.nodes.length;i++)assert.ok(gap(at(rest,i),at(restMirrored,i))<1e-6);
 // Without the flag the pose is exactly the plain composition of the sampled bones.
 const again=sampleRigPose(rig,wave,1,{loop:false,mirror:false});assert.deepEqual(again.nodes,plain.nodes);
 const hand=multiplyMatrices(multiplyMatrices(multiplyMatrices(nodeMatrix(plain.nodes[0]),nodeMatrix(plain.nodes[1])),nodeMatrix(plain.nodes[2])),nodeMatrix(plain.nodes[3]));assert.ok(gap(Array.from(hand.slice(12,15)),at(plain,3))<1e-6);
 // Scale is kept from the counterpart; authored nodes are never modified.
 const before=JSON.stringify(rig.nodes);sampleRigPose(rig,wave,.5,{mirror:true});assert.equal(JSON.stringify(rig.nodes),before);
});

test('Mirror: bone names of the usual conventions, explicit pairs for the others',()=>{
 const expected={LeftArm:'RightArm','mixamorig:RightUpLeg':'mixamorig:LeftUpLeg',thigh_l:'thigh_r',upperarm_r:'upperarm_l',L_Hand:'R_Hand','Arm.L.001':'Arm.R.001',ArmL:'ArmR','Bip01 L Thigh':'Bip01 R Thigh',leftFoot:'rightFoot',rightHandIndex1:'leftHandIndex1','DEF-forearm.L':'DEF-forearm.R',CC_Base_L_Upperarm:'CC_Base_R_Upperarm'};
 for(const [name,other] of Object.entries(expected)){assert.equal(mirroredBoneName(name),other,name);assert.equal(mirroredBoneName(other),name,other)}
 for(const centre of ['Spine','Head','Root','pelvis','Lower','control','Collar',''])assert.equal(mirroredBoneName(centre),null,centre);
 // Names no rule can pair: nothing is guessed; the humanoid avatar's pairs do it.
 const odd=rigOf([bone('Root',[0,1,0],[0,0,0,1],[1,2]),bone('LShoulder',[.2,0,0]),bone('RShoulder',[-.2,0,0]),bone('cleft',[0,0,0])]);
 assert.deepEqual(Array.from(rigMirrorMap(odd)),[0,1,2,3]);
 const pairs=[['LShoulder','RShoulder'],['Missing','Root']];assert.deepEqual(Array.from(rigMirrorMap(odd,pairs)),[0,2,1,3]);assert.equal(rigMirrorMap(odd,pairs),rigMirrorMap(odd,pairs),'kept for the next frames');
 const lifted={name:'lift',duration:1,channels:[key(1,'translation',[.2,0,0,.2,.5,0])]},pose=sampleRigPose(odd,lifted,1,{loop:false,mirror:true,mirrorPairs:pairs});
 assert.ok(gap(at(pose,2),[-.2,1.5,0])<1e-6&&gap(at(pose,1),[.2,1,0])<1e-6,'with the pairs, the other shoulder is the one that rises');
 // A one-sided name (its counterpart does not exist) mirrors itself.
 assert.deepEqual(Array.from(rigMirrorMap(rigOf([bone('Hips',[0,1,0],[0,0,0,1],[1]),bone('LeftArm',[.2,0,0])]))),[0,1]);
});

test('Mirror in the Animator: checkbox, parameter, transitions, and old graphs untouched',()=>{
 resetAnimators();
 const graph=defaultAnimatorGraph();assert.deepEqual(inspectAnimatorGraph(graph),[]);
 const owner={id:1,x:0,y:0,elevation3d:0,animatorGraph:graph,animatorParameters:{}};
 let frame=stepAnimator(owner,.016);
 assert.ok(!('mirror' in frame)&&!('footIK' in frame),'a graph made before these options gets no new key');
 const clips=['idle','walk','run','attack','death'].map(name=>({name,duration:1,channels:[]}));
 let options=animatorPoseOptions(frame,clips);assert.ok(options.samples.every(s=>!('mirror' in s))&&!('footIK' in options));
 // Checkbox.
 const motion=graph.states.find(s=>s.id==='motion');motion.mirror=true;assert.deepEqual(inspectAnimatorGraph(graph),[]);
 frame=stepAnimator(owner,.016);assert.equal(frame.mirror,true);options=animatorPoseOptions(frame,clips);assert.ok(options.samples.length&&options.samples.every(s=>s.mirror===true));
 // Parameter: it decides alone when named (true, or a number other than 0).
 motion.mirrorParameter='lefty';assert.deepEqual(inspectAnimatorGraph(graph),[]);
 frame=stepAnimator(owner,.016);assert.ok(!frame.mirror,'parameter absent: not mirrored, whatever the checkbox says');
 owner.animatorParameters.lefty=true;assert.equal(stepAnimator(owner,.016).mirror,true);owner.animatorParameters.lefty=0;assert.ok(!stepAnimator(owner,.016).mirror);owner.animatorParameters.lefty=2;assert.equal(stepAnimator(owner,.016).mirror,true);
 assert.equal(animatorStateMirrored({mirror:true}),true);assert.equal(animatorStateMirrored({mirror:'yes'}),false);assert.equal(animatorStateMirrored(null),false);assert.equal(animatorStateMirrored({mirrorParameter:'m'},{m:'true'}),true);
 // Transition from the mirrored state: the outgoing pose stays mirrored while it fades, the new one is not.
 owner.animatorParameters.attacking=true;frame=stepAnimator(owner,.016);
 assert.equal(frame.stateId,'attack');assert.ok(!frame.mirror);assert.ok(frame.previous);
 options=animatorPoseOptions(frame,clips);assert.ok(options.previous.samples.every(s=>s.mirror===true)&&options.samples.every(s=>!s.mirror));
 // Interrupted while fading (the character dies during the fade): every part of the mix keeps its own side.
 owner.stats={health:0};frame=stepAnimator(owner,.016);
 assert.equal(frame.stateId,'death');assert.ok(frame.previous.composite);
 options=animatorPoseOptions(frame,clips);const flags=options.previous.samples.map(s=>s.clip.name+':'+(s.mirror===true));
 assert.ok(flags.includes('attack:false')&&flags.some(f=>f.endsWith(':true')),flags.join(' '));
 // Wrong values are refused by the validation, as the other state properties are.
 for(const bad of [{mirror:'yes'},{footIK:1},{mirrorParameter:'no way'},{mirrorParameter:'__proto__'}]){const g=defaultAnimatorGraph();Object.assign(g.states[0],bad);assert.deepEqual(inspectAnimatorGraph(g),['Mirror ou Foot IK invalide.'],JSON.stringify(bad))}
 for(const fine of [{mirror:false},{footIK:true},{mirrorParameter:''},{mirrorParameter:'side'}]){const g=defaultAnimatorGraph();Object.assign(g.states[0],fine);assert.deepEqual(inspectAnimatorGraph(g),[])}
 resetAnimators();
});

test('Mirror in 2D: the sprite is flipped while the state plays',()=>{
 resetAnimators();
 assert.equal(spriteFlipX2d({}),false);assert.equal(spriteFlipX2d({flipX:true}),true);assert.equal(spriteFlipX2d({_animatorFrame:{mirror:true}}),true);
 assert.equal(spriteFlipX2d({flipX:true,_animatorFrame:{mirror:true}}),false,'on top of the object\'s own flip');assert.equal(spriteFlipX2d({flipX:true,_animatorFrame:{}}),true);assert.equal(spriteFlipX2d(null),false);
 const graph=defaultAnimatorGraph();graph.states[0].mirror=true;const sprite={id:2,x:0,y:0,animatorGraph:graph,controller2d:{mode:'platformer'}};
 const frame=stepAnimator(sprite,.016,{mode:'2d'});assert.equal(frame.mirror,true);assert.equal(sprite.animation,'idle','the clip is the same; only the drawing is flipped');assert.equal(spriteFlipX2d(sprite),true);
 assert.equal(sprite.flipX,undefined,'authored flip untouched');
 assert.match(read('js/core/renderer.js'),/if\(spriteFlipX2d\(o\)\)\{ctx\.translate\(2\*o\.x\+o\.w,0\);ctx\.scale\(-1,1\)\}/);
 resetAnimators();
});

// ---- Foot IK -----------------------------------------------------------------------
// A biped 0.98 m at the hips, knees slightly bent forward, ankles 8 cm above the soles.
const biped=()=>rigOf([bone('Hips',[0,.9,0],[0,0,0,1],[1,4]),
 bone('LeftUpLeg',[.1,0,0],quat([1,0,0],-10),[2]),bone('LeftLeg',[0,-.42,0],quat([1,0,0],20),[3]),bone('LeftFoot',[0,-.42,0],quat([1,0,0],-10)),
 bone('RightUpLeg',[-.1,0,0],quat([1,0,0],-10),[5]),bone('RightLeg',[0,-.42,0],quat([1,0,0],20),[6]),bone('RightFoot',[0,-.42,0],quat([1,0,0],-10))]);
// The model fills its box exactly: model space and world differ by the object's place only.
const character=(rig,extra={})=>{const rest=sampleRigPose(rig,null,0),sole=Math.min(at(rest,3)[1],at(rest,6)[1])-.08,top=1.7;
 const g={rig,normalizedSize:[.6,top-sole,.6],normalizationScale:1,normalizationCenter:[0,(top+sole)/2,0]};
 return {g,sole,owner:{id:10,name:'Hero',type:'mesh3d',x:-.3*64,y:-.3*64,w:.6*64,h:(top-sole)*64,depth3d:.6*64,elevation3d:0,rotation:0,collision3d:true,...extra}}};
const box=(id,x,z,w,d,top,height=.25)=>({id,name:'Box '+id,type:'mesh3d',assetId:'primitive-cube',x:x*64,y:z*64,w:w*64,depth3d:d*64,h:height*64,elevation3d:top-height,collision3d:true,solid3d:true});
const floor=()=>box(1,-5,-5,10,10,0);
const worldFoot=(owner,g,pose,index)=>modelToWorld(owner,g,at(pose,index));
const length=(pose,a,b)=>Math.hypot(...at(pose,a).map((v,i)=>v-at(pose,b)[i]));

test('Foot IK: nothing changes on flat ground; a step under a foot raises it and bends the knee',()=>{
 const rig=biped(),{g,owner,sole}=character(rig),rest=sampleRigPose(rig,null,0);
 assert.ok(Math.abs(worldFoot(owner,g,rest,3)[1]-.08)<1e-6,'the ankle stands 8 cm above the sole: '+worldFoot(owner,g,rest,3)[1]+' (sole '+sole+')');
 // Flat ground at the character's level: the very same pose comes back.
 assert.equal(applyAnimatorFootIk(owner,g,rig,rest,1,[floor(),owner]),rest);
 assert.equal(applyAnimatorFootIk(owner,g,rig,rest,0,[floor(),box(2,.05,-.3,.2,.6,.2),owner]),rest,'weight 0: off');
 // A 20 cm step under the left foot only.
 const step=box(2,0,-.3,.25,.6,.2),scene=[floor(),step,owner],solved=applyAnimatorFootIk(owner,g,rig,rest,1,scene);
 const left=worldFoot(owner,g,solved,3),right=worldFoot(owner,g,solved,6),before=worldFoot(owner,g,rest,3);
 assert.ok(Math.abs(left[1]-.28)<2e-3,'left ankle on the step: '+left[1]);assert.ok(Math.abs(left[0]-before[0])<2e-3&&Math.abs(left[2]-before[2])<2e-3,'straight up, not sideways');
 assert.ok(gap(right,worldFoot(owner,g,rest,6))<1e-6,'the other foot stays on the floor');assert.ok(gap(at(solved,0),at(rest,0))<1e-6,'the hips do not move');
 assert.ok(Math.abs(length(solved,1,2)-.42)<1e-5&&Math.abs(length(solved,2,3)-.42)<1e-5,'bones keep their length: the knee bends');
 assert.ok(at(solved,2)[2]!==at(rest,2)[2]||at(solved,2)[1]!==at(rest,2)[1],'the knee moved');
 // The foot keeps the orientation the animation gave it.
 const a=poseFromNodes(rig,rest.nodes).rotations[3],b=poseFromNodes(rig,solved.nodes).rotations[3];assert.ok(Math.abs(Math.abs(a.reduce((sum,v,i)=>sum+v*b[i],0))-1)<1e-6,'foot orientation kept');
 // Half weight: part of the way. Authored pose untouched.
 const half=worldFoot(owner,g,applyAnimatorFootIk(owner,g,rig,rest,.5,scene),3)[1];assert.ok(half>.1&&half<.27,'half weight: '+half);
 assert.ok(gap(at(rest,3),at(sampleRigPose(rig,null,0),3))<1e-9);
 // The object turned and moved: the step is found where the foot really is in the world.
 const turned=character(rig,{x:(2-.3)*64,y:(1-.3)*64,rotation:90}),placed=modelToWorld(turned.owner,turned.g,at(rest,3));
 const under=box(3,placed[0]-.12,placed[2]-.12,.24,.24,.15),raised=applyAnimatorFootIk(turned.owner,turned.g,rig,rest,1,[floor(),under,turned.owner]);
 assert.ok(Math.abs(worldFoot(turned.owner,turned.g,raised,3)[1]-.23)<2e-3);assert.ok(gap(worldFoot(turned.owner,turned.g,raised,6),modelToWorld(turned.owner,turned.g,at(rest,6)))<1e-6);
});

test('Foot IK: never under the ground, out-of-reach ground ignored, the author\'s own goal respected',()=>{
 const rig=biped(),{g,owner}=character(rig),rest=sampleRigPose(rig,null,0);
 // A clip that pushes the left leg 10 cm into the floor (hips too low for these legs).
 const low={name:'low',duration:1,channels:[key(0,'translation',[0,.9,0,0,.8,0])]},sunk=sampleRigPose(rig,low,1,{loop:false});
 assert.ok(worldFoot(owner,g,sunk,3)[1]<0,'the animation alone puts the ankle under the floor');
 const fixed=applyAnimatorFootIk(owner,g,rig,sunk,1,[floor(),owner]);
 for(const foot of [3,6])assert.ok(Math.abs(worldFoot(owner,g,fixed,foot)[1]-.04)<2e-3,'ankle kept above the ground: '+worldFoot(owner,g,fixed,foot)[1]);
 assert.ok(gap(at(fixed,0),at(sunk,0))<1e-6,'the hips keep the height of the animation; the knees bend');
 // A raised foot (swing phase) is left alone on flat ground.
 const swing={name:'swing',duration:1,channels:[key(1,'rotation',[...quat([1,0,0],-10),...quat([1,0,0],-50)])]},lifted=sampleRigPose(rig,swing,1,{loop:false});
 assert.ok(worldFoot(owner,g,lifted,3)[1]>.2);assert.equal(applyAnimatorFootIk(owner,g,rig,lifted,1,[floor(),owner]),lifted);
 // …and keeps its lift above a step under it.
 const over=applyAnimatorFootIk(owner,g,rig,lifted,1,[floor(),box(2,-.2,-1,.6,2,.1),owner]);
 assert.ok(Math.abs(worldFoot(owner,g,over,3)[1]-(worldFoot(owner,g,lifted,3)[1]+.1))<3e-3,'same lift, measured from the step');
 // A wall or a ledge higher than half a metre, a pit deeper than that, nothing at all: the character's own level.
 for(const scene of [[floor(),box(4,-.2,-.3,.6,.6,1.2,1.2),owner],[box(5,-5,-5,10,10,-2),owner],[owner],[]])assert.equal(applyAnimatorFootIk(owner,g,rig,rest,1,scene),rest);
 // Jumping: the ground is far below, feet are not pulled down to it.
 const air={...owner,elevation3d:1.5};assert.equal(applyAnimatorFootIk(air,g,rig,rest,1,[floor(),air]),rest);
 // An IK goal set by the author on a foot keeps the last word: Foot IK leaves that leg alone.
 const step=box(2,0,-.3,.25,.6,.2),authored=[{type:'twoBone',bone:'LeftUpLeg',mid:'LeftLeg',tip:'LeftFoot',target:[0,0,0],weight:1}];
 assert.equal(applyAnimatorFootIk(owner,g,rig,rest,1,[floor(),step,owner],authored),rest);
 assert.notEqual(applyAnimatorFootIk(owner,g,rig,rest,1,[floor(),step,owner],[{...authored[0],enabled:false}]),rest,'a disabled goal does not count');
 // A rig without recognisable legs, or with a bone between knee and ankle: left as it is, no error.
 const blob=rigOf([bone('Root',[0,1,0],[0,0,0,1],[1]),bone('Tail',[0,-.5,0])]),blobPose=sampleRigPose(blob,null,0);
 assert.equal(applyAnimatorFootIk(owner,{...g,rig:blob},blob,blobPose,1,[floor(),step,owner]),blobPose);
 // An avatar set on the object names the leg bones itself.
 const custom=rigOf([bone('Root',[0,.9,0],[0,0,0,1],[1,4]),bone('A1',[.1,0,0],quat([1,0,0],-10),[2]),bone('A2',[0,-.42,0],quat([1,0,0],20),[3]),bone('A3',[0,-.42,0]),bone('B1',[-.1,0,0],quat([1,0,0],-10),[5]),bone('B2',[0,-.42,0],quat([1,0,0],20),[6]),bone('B3',[0,-.42,0])]);
 const c=character(custom),customRest=sampleRigPose(custom,null,0);assert.equal(applyAnimatorFootIk(c.owner,c.g,custom,customRest,1,[floor(),step,c.owner]),customRest,'unknown names: nothing guessed');
 c.owner.animationRig={enabled:false,avatar:{schema:'warlike.avatar.v1',enabled:true,bones:{leftUpperLeg:'A1',leftLowerLeg:'A2',leftFoot:'A3',rightUpperLeg:'B1',rightLowerLeg:'B2',rightFoot:'B3'}}};
 assert.ok(Math.abs(worldFoot(c.owner,c.g,applyAnimatorFootIk(c.owner,c.g,custom,customRest,1,[floor(),step,c.owner]),3)[1]-.28)<2e-3);
});

test('Foot IK and Mirror through the Animator, from the state to the sampled pose',()=>{
 resetAnimators();
 const rig=biped(),{g,owner}=character(rig),idle={name:'idle',duration:1,channels:[]},lean={name:'lean',duration:1,channels:[key(1,'rotation',[...quat([1,0,0],-10),...quat([1,0,0],-45)])]};
 const graph={enabled:true,entry:'stand',parameters:[{name:'go',type:'bool',default:false}],layers:[],
  states:[{id:'stand',name:'Debout',clip:'idle',loop:true,speed:1,duration:1,events:[]},{id:'lean',name:'Appui',clip:'lean',loop:false,speed:1,duration:1,footIK:true,mirror:true,events:[]}],
  transitions:[{from:'stand',to:'lean',conditions:[{parameter:'go',operator:'==',value:true}],blend:.5}]};
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
 owner.animatorGraph=graph;owner.animatorParameters={};
 const step=box(2,-.25,-.4,.6,.9,.2),scene=[floor(),step,owner],clips=[idle,lean];
 const poseNow=()=>sampleEntityRigPose(owner,g,animatorPoseOptions(owner._animatorFrame,clips),scene);
 stepAnimator(owner,.016);assert.ok(!('footIK' in owner._animatorFrame));
 // « stand » has no Foot IK: both feet stay where the animation puts them, inside the step.
 let pose=poseNow();assert.ok(Math.abs(worldFoot(owner,g,pose,3)[1]-.08)<1e-6&&Math.abs(worldFoot(owner,g,pose,6)[1]-.08)<1e-6);
 // Towards « lean »: the weight follows the fade, from 0 to 1.
 owner.animatorParameters.go=true;const weights=[];
 for(let i=0;i<40;i++){stepAnimator(owner,.02);weights.push(owner._animatorFrame.footIK||0)}
 assert.ok(weights[0]>0&&weights[0]<.2&&weights.at(-1)===1,'fades in: '+weights[0]+' … '+weights.at(-1));assert.ok(weights.every((w,i)=>!i||w>=weights[i-1]-1e-9),'never jumps back');
 assert.equal(owner._animatorFrame.mirror,true);
 const options=animatorPoseOptions(owner._animatorFrame,clips);assert.equal(options.footIK,1);assert.ok(options.samples.every(s=>s.mirror===true));
 pose=poseNow();
 // Mirror: the clip raises the LEFT thigh; mirrored, the right leg is the one forward. Foot IK: both feet rest on the step.
 const plain=sampleRigPose(rig,lean,owner._animatorFrame.time,{loop:false});assert.ok(Math.abs(at(plain,3)[2]-at(plain,6)[2])>.2,'in the clip the left foot is well ahead of the right one');
 const leftZ=at(pose,3)[2],rightZ=at(pose,6)[2];assert.ok(Math.abs(rightZ-at(plain,3)[2])<.01&&Math.abs(leftZ-at(plain,6)[2])<.01,'legs swapped by Mirror: '+leftZ+' / '+rightZ+' against '+at(plain,3)[2]+' / '+at(plain,6)[2]);
 assert.ok(worldFoot(owner,g,pose,3)[1]>=.2+.04-2e-3,'left ankle above the step: '+worldFoot(owner,g,pose,3)[1]);assert.ok(worldFoot(owner,g,pose,6)[1]>=.2+.04-2e-3,'right ankle above the step: '+worldFoot(owner,g,pose,6)[1]);
 // Same character without the step: Foot IK changes nothing, Mirror still applies.
 const free=sampleEntityRigPose(owner,g,options,[floor(),owner]),mirroredOnly=sampleRigPose(rig,lean,owner._animatorFrame.time,{loop:false,mirror:true});
 for(let i=0;i<rig.nodes.length;i++)assert.ok(gap(at(free,i),at(mirroredOnly,i))<1e-6);
 resetAnimators();
});

test('editor: the state panel offers Mirror and Foot IK and stores nothing while they are off',()=>{
 const studio=read('js/ui/creative-studios.js');
 assert.match(studio,/check\(details,'Mirror · jouer l’animation inversée gauche ↔ droite',selected\.mirror===true,v=>\{if\(v\)selected\.mirror=true;else delete selected\.mirror\}\)/);
 assert.match(studio,/parameter\('Mirror \(paramètre · vrai ou non nul\)','mirrorParameter'\)/);
 assert.match(studio,/check\(details,'Foot IK · poser les pieds sur le sol réel \(personnage humanoïde 3D\)',selected\.footIK===true,v=>\{if\(v\)selected\.footIK=true;else delete selected\.footIK\}\)/);
});

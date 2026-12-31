import {model3dById,loadedModelGeometry} from '../assets/real-models-3d.js';
import {createAdaptiveMotion} from './adaptive-motion.js';
import {withAnimationSet} from './animation-sets.js';
import {animatorDrivesPose,animatorMoveHandled,animatorRuntimeHooks,animatorScriptIk,scriptQuaternionToEngine} from './animator-api.js';
import {glbUniformScale3d,glbVisualPlacement3d} from './glb-visual-transform-3d.js';
import {inspectTransformMask} from './animation-mask.js';
import {inspectHumanoidAvatar,humanoidMaskRoots,createHumanoidAvatar} from './humanoid-avatar.js';
import {rotationQuaternion3d} from './collider-3d.js';
import {sampleChannel,sampleRigPose,slerpQuaternion,multiplyMatrices,nodeMatrix,resolveAnimationClip} from './gltf-animation.js';
import {moveBody3d,solidBody3d,collisionBox3d,raycastScene3d} from './collision-3d.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1)),qnorm=unit;
export const quaternionMultiply=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];
const inverse=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>quaternionMultiply(quaternionMultiply(q,[...v,0]),inverse(q)).slice(0,3);
const axisAngle=(axis,angle)=>[...mul(unit(axis),Math.sin(angle/2)),Math.cos(angle/2)];
function fromTo(a,b){a=unit(a);b=unit(b);const d=clamp(dot(a,b),-1,1);if(d<-.99999)return axisAngle(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0]),Math.PI);return qnorm([...cross(a,b),1+d]);}
export function eulerQuaternion(degrees){const [x,y,z]=degrees.map(d=>d*Math.PI/360),a=[Math.sin(x),0,0,Math.cos(x)],b=[0,Math.sin(y),0,Math.cos(y)],c=[0,0,Math.sin(z),Math.cos(z)];return qnorm(quaternionMultiply(quaternionMultiply(a,b),c));}
export function quaternionEuler(q){const [x,y,z,w]=q;return [Math.atan2(2*(w*x-y*z),1-2*(x*x+y*y)),Math.asin(clamp(2*(w*y+x*z),-1,1)),Math.atan2(2*(w*z-x*y),1-2*(y*y+z*z))].map(v=>v*180/Math.PI);}
export const defaultAnimationRig=()=>({enabled:true,clips:[],activeClip:'',playOnStart:false,ik:[],rootMotion:{enabled:false,bone:'',axes:['x','z'],collision:true}});
const vector=(v,count=3)=>Array.isArray(v)&&v.length===count&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e8);
export function inspectAnimationRig(config){
 if(!config||!Array.isArray(config.clips)||config.clips.length>32)return ['Rig : 32 clips maximum.'];const errors=[];
 if(config.avatar&&config.avatar.enabled!==false)errors.push(...inspectHumanoidAvatar(config.avatar));
 for(const clip of config.clips){
  if(clip?.fps!=null&&(!Number.isInteger(clip.fps)||clip.fps<1||clip.fps>120))errors.push('Cadence du clip entre 1 et 120 attendue.');
  if(!clip||typeof clip.name!=='string'||!clip.name||clip.name.length>160||!Number.isFinite(clip.duration)||clip.duration<=0||clip.duration>3600||!Array.isArray(clip.channels)||clip.channels.length>256){errors.push('Clip squelettique invalide.');continue}
  const channels=new Set();for(const channel of clip.channels){if(!channel||typeof channel.bone!=='string'||!channel.bone||channel.bone.length>160||!['translation','rotation','scale'].includes(channel.path)||!Array.isArray(channel.keys)||!channel.keys.length||channel.keys.length>512){errors.push('Piste squelettique invalide.');continue}const id=channel.bone+':'+channel.path;if(channels.has(id))errors.push('Piste os/propriété dupliquée.');channels.add(id);let previous=-1;
   if(!['LINEAR','STEP','CUBICSPLINE'].includes(channel.interpolation||'LINEAR')||channel.path==='rotation'&&channel.interpolation==='CUBICSPLINE')errors.push('Interpolation squelettique invalide.');
   for(const key of channel.keys){const count=channel.path==='rotation'?4:3;if(!key||!Number.isFinite(key.time)||key.time<0||key.time>clip.duration||key.time<=previous||!vector(key.value,count)||channel.path==='rotation'&&Math.hypot(...key.value)<1e-6||channel.path==='scale'&&key.value.some(v=>v<=0)||channel.interpolation==='CUBICSPLINE'&&(!vector(key.inTangent,count)||!vector(key.outTangent,count)))errors.push('Image clé squelettique invalide.');previous=key?.time??previous;}
  }
 }
 if(new Set(config.clips.map(c=>c?.name)).size!==config.clips.length)errors.push('Noms de clips squelettiques dupliqués.');
 if(config.playOnStart&&!config.clips.some(c=>c.name===config.activeClip))errors.push('Clip squelettique de démarrage absent.');
 if(config.ik!=null&&(!Array.isArray(config.ik)||config.ik.length>12||config.ik.some(c=>!c||!['twoBone','lookAt'].includes(c.type)||typeof c.bone!=='string'||!c.bone||!Number.isFinite(c.weight)||c.weight<0||c.weight>1||!vector(c.target)||c.pole!=null&&!vector(c.pole)||c.type==='twoBone'&&(typeof c.mid!=='string'||typeof c.tip!=='string')||c.forward!=null&&(!vector(c.forward)||Math.hypot(...c.forward)<1e-8)||c.maxStep!=null&&(!Number.isFinite(c.maxStep)||c.maxStep<0||c.maxStep>5)||c.footOffset!=null&&(!Number.isFinite(c.footOffset)||Math.abs(c.footOffset)>2)||c.targetId!=null&&(!Number.isSafeInteger(c.targetId)||c.targetId<=0)||c.anchorBone!=null&&(c.type!=='twoBone'||typeof c.anchorBone!=='string'||!c.anchorBone||c.anchorBone.length>160||c.targetId!=null||c.ground||[c.bone,c.mid,c.tip].includes(c.anchorBone))||c.gripRotation!=null&&(!c.anchorBone||!vector(c.gripRotation))||c.rotationWeight!=null&&(!c.gripRotation||!Number.isFinite(c.rotationWeight)||c.rotationWeight<0||c.rotationWeight>1)||c.maxAngle!=null&&(!Number.isFinite(c.maxAngle)||c.maxAngle<0||c.maxAngle>180))))errors.push('Contrainte IK invalide.');
 const root=config.rootMotion;if(root&&(typeof root.bone!=='string'||root.enabled&&!root.bone||root.axes!=null&&(!Array.isArray(root.axes)||root.axes.some(a=>!['x','y','z'].includes(a)))||root.rotation!=null&&typeof root.rotation!=='boolean'))errors.push('Root motion : os ou axes invalides.');
 return [...new Set(errors)];
}
export function compileSkeletalClip(rig,clip){
 const channels=clip.channels.map(channel=>{const node=rig.nodes.findIndex(n=>n.name===channel.bone);if(node<0)throw Error('Os absent : '+channel.bone);return {node,path:channel.path,times:channel.keys.map(k=>k.time),components:channel.path==='rotation'?4:3,interpolation:channel.interpolation||'LINEAR',values:channel.keys.flatMap(k=>channel.interpolation==='CUBICSPLINE'?[...k.inTangent,...k.value,...k.outTangent]:channel.path==='rotation'?qnorm(k.value):k.value)}});
 return {name:clip.name,duration:clip.duration,channels};
}
export function recordBoneKey(clip,bone,path,time,value){
 if(typeof bone!=='string'||!bone.trim()||bone.length>160||!['translation','rotation','scale'].includes(path)||!vector(value,path==='rotation'?4:3)||path==='rotation'&&Math.hypot(...value)<1e-6||path==='scale'&&value.some(v=>v<=0))throw Error('Pose invalide.');if(!Number.isFinite(time)||time<0||time>clip.duration)throw Error('Image clé hors durée.');
 let channel=clip.channels.find(c=>c.bone===bone&&c.path===path);if(!channel){if(clip.channels.length>=256)throw Error('256 pistes maximum.');channel={bone,path,interpolation:'LINEAR',keys:[]};clip.channels.push(channel)}
 const key={time,value:path==='rotation'?qnorm(value):value.slice(),inTangent:Array(value.length).fill(0),outTangent:Array(value.length).fill(0)},index=channel.keys.findIndex(k=>Math.abs(k.time-time)<1e-5);if(index<0&&channel.keys.length>=512)throw Error('512 clés maximum par piste.');if(index>=0)channel.keys[index]=key;else channel.keys.push(key);channel.keys.sort((a,b)=>a.time-b.time);return channel;
}
export function poseFromNodes(rig,nodes){
 const world=new Array(nodes.length),rotations=new Array(nodes.length),visiting=new Set();
 const visit=i=>{if(world[i])return;if(visiting.has(i))throw Error('Squelette cyclique.');visiting.add(i);const parent=rig.parents[i];if(parent>=0)visit(parent);const local=nodeMatrix(nodes[i]);world[i]=parent>=0?multiplyMatrices(world[parent],local):local;rotations[i]=parent>=0?quaternionMultiply(rotations[parent],nodes[i].rotation):nodes[i].rotation;visiting.delete(i)};
 nodes.forEach((_,i)=>visit(i));return {nodes,world,rotations,joints:rig.skins.map(s=>s.joints.map((j,i)=>multiplyMatrices(world[j],s.inverseBinds[i])))};
}
const position=(pose,index)=>Array.from(pose.world[index].slice(12,15));
export function constrainRigPose(rig,pose,constraints){
 let nodes=pose.nodes.map(n=>({...n,translation:n.translation.slice(),rotation:n.rotation.slice(),scale:n.scale.slice()}));let working=poseFromNodes(rig,nodes);const diagnostics=[];
 for(const goal of constraints||[]){if(goal.enabled===false||goal.weight<=0)continue;const root=rig.nodes.findIndex(n=>n.name===goal.bone),before=nodes.map(n=>n.rotation.slice());if(root<0){diagnostics.push('Os IK absent : '+goal.bone);continue}
  const turn=(joint,delta)=>{const parent=rig.parents[joint],world=quaternionMultiply(delta,working.rotations[joint]);nodes[joint].rotation=qnorm(parent>=0?quaternionMultiply(inverse(working.rotations[parent]),world):world);delete nodes[joint].matrix;working=poseFromNodes(rig,nodes)};
  if(goal.type==='lookAt'){const direction=sub(goal.target,position(working,root));if(Math.hypot(...direction)<1e-8)continue;let delta=fromTo(rotate(working.rotations[root],goal.forward||[0,0,1]),direction);const angle=2*Math.acos(clamp(Math.abs(delta[3]),0,1)),limit=(goal.maxAngle??80)*Math.PI/180;if(angle>limit&&angle>0)delta=slerpQuaternion([0,0,0,1],delta,limit/angle);turn(root,delta);}
  else {const mid=rig.nodes.findIndex(n=>n.name===goal.mid),tip=rig.nodes.findIndex(n=>n.name===goal.tip);if(mid<0||tip<0||rig.parents[mid]!==root||rig.parents[tip]!==mid){diagnostics.push('IK deux os : chaîne directe requise.');continue}
   const origin=position(working,root),middle=position(working,mid),end=position(working,tip),a=Math.hypot(...sub(middle,origin)),b=Math.hypot(...sub(end,middle)),toward=sub(goal.target,origin),distance=Math.hypot(...toward);if(a>1e-8&&b>1e-8&&distance>1e-8){const direction=unit(toward),reach=clamp(distance,Math.abs(a-b)+1e-7,a+b-1e-7),cosine=clamp((a*a+reach*reach-b*b)/(2*a*reach),-1,1);let bend=sub(goal.pole?sub(goal.pole,origin):sub(middle,origin),mul(direction,dot(goal.pole?sub(goal.pole,origin):sub(middle,origin),direction)));if(Math.hypot(...bend)<1e-6)bend=cross(direction,Math.abs(direction[1])<.9?[0,1,0]:[1,0,0]);const desired=add(origin,add(mul(direction,a*cosine),mul(unit(bend),a*Math.sqrt(Math.max(0,1-cosine*cosine)))));turn(root,fromTo(sub(middle,origin),sub(desired,origin)));turn(mid,fromTo(sub(position(working,tip),position(working,mid)),sub(goal.target,position(working,mid))));}
   for(let i=0;i<16;i++){for(const joint of [mid,root]){const origin=position(working,joint),a=sub(position(working,tip),origin),b=sub(goal.target,origin);if(Math.hypot(...a)>1e-8&&Math.hypot(...b)>1e-8)turn(joint,fromTo(a,b));}if(Math.hypot(...sub(position(working,tip),goal.target))<1e-5)break;}
   if(goal.pole){const origin=position(working,root),axis=unit(sub(position(working,tip),origin)),project=v=>sub(v,mul(axis,dot(v,axis))),a=project(sub(position(working,mid),origin)),b=project(sub(goal.pole,origin));if(Math.hypot(...a)>1e-6&&Math.hypot(...b)>1e-6)turn(root,axisAngle(axis,Math.atan2(dot(axis,cross(unit(a),unit(b))),dot(unit(a),unit(b)))));}
  }
  for(let i=0;i<nodes.length;i++)nodes[i].rotation=slerpQuaternion(before[i],nodes[i].rotation,clamp(goal.weight,0,1));working=poseFromNodes(rig,nodes);
 }
 return {...working,diagnostics};
}
export const normalizeBoneName=name=>String(name||'').toLowerCase().replace(/^(?:(?:mixamorig|armature|skeleton)[.:_\s-]*|rig[.:_\s-]+)+/,'').replace(/[^a-z0-9]/g,'');
// Normalize common exporter names without conflating left/right limbs.
const canonicalBoneName=name=>{
 const key=normalizeBoneName(String(name||''));
 const aliases={hips:'pelvis',hip:'pelvis',pelvis:'pelvis',rootmotion:'root',spine1:'spine01',spine2:'spine02',spine3:'spine03',leftupperarm:'leftarm',rightupperarm:'rightarm',leftforearm:'leftlowerarm',rightforearm:'rightlowerarm',leftthigh:'leftupleg',rightthigh:'rightupleg',leftcalf:'leftleg',rightcalf:'rightleg',leftankle:'leftfoot',rightankle:'rightfoot',neck1:'neck',headtop:'head'};
 return aliases[key]||key;
};
export function autoBoneMap(source,target){
 const map={},used=new Set();
 const targetNames=new Map();
 for(const bone of target?.nodes||[]){if(!bone?.name)continue;const key=canonicalBoneName(bone.name);const group=targetNames.get(key)||[];group.push(bone.name);targetNames.set(key,group)}
 const sourceKeys=new Map();for(const bone of source?.nodes||[]){if(!bone?.name)continue;const key=canonicalBoneName(bone.name);sourceKeys.set(key,(sourceKeys.get(key)||0)+1)}
 for(const bone of source?.nodes||[]){if(!bone?.name)continue;const key=canonicalBoneName(bone.name),matches=targetNames.get(key)||[];if(sourceKeys.get(key)===1&&matches.length===1&&!used.has(matches[0])){map[bone.name]=matches[0];used.add(matches[0])}}
 return map;
}
// Rest-relative local rotations; explicit maps avoid guessing between incompatible rigs.
export function retargetSkeletalClip(source,target,clip,map,{translationScale=1,name=clip.name+' · transféré'}={}){
 if(!Number.isFinite(translationScale)||translationScale<=0||translationScale>1000)throw Error('Échelle de transfert invalide.');const result={name,duration:clip.duration,loop:true,channels:[]},targets=new Set();
 for(const channel of clip.channels){const sourceNode=source.nodes[channel.node],targetName=map[sourceNode.name];if(!targetName)continue;const targetNode=target.nodes.find(n=>n.name===targetName);if(!targetNode)throw Error('Os cible absent : '+targetName);const id=targetName+':'+channel.path;if(targets.has(id))throw Error('Plusieurs pistes vers le même os cible.');targets.add(id);const keys=[],steps=Math.min(511,Math.max(1,Math.ceil(clip.duration*30)));const original=Array.from(channel.times);const preserve=original.length<=512&&channel.interpolation!=='CUBICSPLINE';const times=preserve?original:Array.from({length:steps+1},(_,i)=>clip.duration*i/steps);
  for(const time of times){const value=sampleChannel(channel,time);let next;if(channel.path==='rotation')next=qnorm(quaternionMultiply(targetNode.rotation,quaternionMultiply(inverse(sourceNode.rotation),value)));else if(channel.path==='translation')next=add(targetNode.translation,mul(sub(value,sourceNode.translation),translationScale));else next=value.map((v,j)=>targetNode.scale[j]*v/(sourceNode.scale[j]||1));keys.push({time,value:next});}
  result.channels.push({bone:targetName,path:channel.path,interpolation:preserve&&channel.interpolation==='STEP'?'STEP':'LINEAR',keys});
 }
 if(!result.channels.length)throw Error('Aucun os animé ne correspond. Renseigne la table de correspondance.');return result;
}
let geometries=new Map(),frames=new WeakMap(),compiled=new WeakMap(),previews=new WeakMap();
export function cacheAnimationGeometry(id,geometry){geometries.set(id,geometry)}
export function animationGeometry(owner){return geometries.get(owner.model3dId||owner.assetId)}
export async function prepareSkeletalAssets(entities){const {getModelGeometry}=await import('../assets/real-models-3d.js');await Promise.all(entities.filter(o=>o.animationRig?.enabled!==false&&o.animationRig||(o.animatorGraph?.enabled!==false&&(o.animatorGraph?.layers||[]).some(l=>l.enabled!==false&&(l.transformMask||l.maskId||l.referenceClip)))).map(async owner=>{const id=owner.model3dId||owner.assetId;if(!id)throw Error('Le rig demande un modèle GLB.');const geometry=geometries.get(id)||await getModelGeometry(id);if(!geometry.rig)throw Error('Le modèle ne contient pas de squelette.');cacheAnimationGeometry(id,geometry);for(const layer of owner.animatorGraph?.layers||[]){if(layer.enabled===false)continue;const mask=layer.maskId?owner.animatorGraph.masks?.find(m=>m.id===layer.maskId)?.mask:layer.transformMask;if(mask){const errors=inspectTransformMask(mask,geometry.rig);if(errors.length)throw Error(owner.name+' · '+errors.join('; '))}if(layer.referenceClip&&!resolveAnimationClip([...geometry.rig.animations,...(owner.animationRig?.clips||[])],layer.referenceClip,owner.animationMap||{}))throw Error('Clip de référence additif absent : '+layer.referenceClip)}const config=owner.animationRig||defaultAnimationRig();if(config.avatar&&config.avatar.enabled!==false){const errors=inspectHumanoidAvatar(config.avatar,geometry.rig);if(errors.length)throw Error(owner.name+' · '+errors.join('; '))}for(const clip of config.clips)compileSkeletalClip(geometry.rig,clip);for(const ik of config.ik||[])if(ik.enabled!==false&&![ik.bone,...(ik.type==='twoBone'?[ik.mid,ik.tip]:[])].every(name=>geometry.rig.nodes.some(n=>n.name===name)))throw Error('Os IK absent sur '+owner.name);if(config.rootMotion?.enabled&&!geometry.rig.nodes.some(n=>n.name===config.rootMotion.bone))throw Error('Os de root motion absent sur '+owner.name);}));}
/** The clips of a character: its own, those of its rig configuration, then those of its animation set (animation-sets.js). */
export function skeletalClips(owner,rig){const own=ownSkeletalClips(owner,rig);return owner.animationSet?withAnimationSet(owner,rig,own,avatarOf(owner,rig),compileSkeletalClip):own}
function ownSkeletalClips(owner,rig){const config=owner.animationRig;if(!config||config.enabled===false)return rig.animations;const signature=config.revision||0,cached=compiled.get(owner);if(cached?.config===config&&cached.signature===signature&&cached.rig===rig)return cached.clips;const clips=[...rig.animations];for(const clip of config.clips){const result=compileSkeletalClip(rig,clip),index=clips.findIndex(c=>c.name===clip.name);if(index>=0)clips[index]=result;else clips.push(result)}compiled.set(owner,{config,signature,rig,clips});return clips;}
export function setSkeletalPreview(owner,clip,time,overrides=null){previews.set(owner,{clip,time,overrides})}
export const hasSkeletalPreview=owner=>previews.has(owner);
export function clearSkeletalPreview(owner){if(owner)previews.delete(owner);else previews=new WeakMap()}
export function resetSkeletalRuntime(){frames=new WeakMap();clearSkeletalPreview()}
export function skeletalFrame(owner){return frames.get(owner)}
const rawScale=(owner,g)=>{const scale=glbUniformScale3d({w:owner.w/64,h:owner.h/64,d:(owner.depth3d??owner.h)/64},g.normalizedSize)/g.normalizationScale;if(!Number.isFinite(scale)||scale<=0)throw Error('Échelle GLB non inversible');return scale};
const objectRotation=o=>{const q=rotationQuaternion3d(o);return [q.x,q.y,q.z,q.w]};
// Flat animated meshes use the renderer's per-axis fit and padded authoring
// handle origin. Source-space points remain planar; no synthetic thickness.
const flatPlacement=(owner,g)=>{
 const p=glbVisualPlacement3d({x:(owner.x+owner.w/2)/64,z:(owner.y+(owner.depth3d??owner.h)/2)/64,w:Math.max(.25,owner.w/64),h:Math.max(.2,owner.h/64),d:Math.max(.25,(owner.depth3d??owner.w*.8)/64)},owner.elevation3d??0,g.normalizedSize);
 p.scale=p.scale.map(v=>v/g.normalizationScale);
 if(p.scale.some(v=>!Number.isFinite(v)||v<=0))throw Error('Échelle GLB non inversible');return p;
};
export function modelToWorld(owner,g,value){if(g.normalizedSize.includes(0)){const p=flatPlacement(owner,g);return add(rotate(objectRotation(owner),sub(value,g.normalizationCenter).map((v,i)=>v*p.scale[i])),p.position);}
const scale=rawScale(owner,g),center=g.normalizationCenter,rotated=rotate(objectRotation(owner),mul(sub(value,center),scale));return add(rotated,[(owner.x+owner.w/2)/64,(owner.elevation3d||0)+g.normalizedSize[1]*g.normalizationScale*scale/2,(owner.y+(owner.depth3d||owner.h)/2)/64]);}
export function worldToModel(owner,g,value){if(g.normalizedSize.includes(0)){const p=flatPlacement(owner,g);return add(rotate(inverse(objectRotation(owner)),sub(value,p.position)).map((v,i)=>v/p.scale[i]),g.normalizationCenter);}
const origin=[(owner.x+owner.w/2)/64,(owner.elevation3d||0)+g.normalizedSize[1]*g.normalizationScale*rawScale(owner,g)/2,(owner.y+(owner.depth3d||owner.h)/2)/64];return add(mul(rotate(inverse(objectRotation(owner)),sub(value,origin)),1/rawScale(owner,g)),g.normalizationCenter);}
function rootPosition(rig,clip,node,time){const duration=clip.duration,at=t=>position(sampleRigPose(rig,clip,t,{loop:false}),node);if(duration<=0)return at(0);const cycles=Math.floor(time/duration),local=Math.min(duration,Math.max(0,time-cycles*duration));/* not ((t%d)+d)%d: 0.9999999999999999 + 1 rounds to 2 and would read the cycle's start */return add(at(local),mul(sub(at(duration),at(0)),cycles));}
const wrapAngle=v=>Math.atan2(Math.sin(v),Math.cos(v));
const yaw=q=>{const forward=rotate(q,[0,0,1]);return Math.atan2(forward[0],forward[2]);};
const rootYawProfiles=new WeakMap();
function rootYaw(rig,clip,node,time){
 const duration=clip.duration;if(!(duration>0))return 0;
 let profiles=rootYawProfiles.get(clip);if(!profiles){profiles=new Map();rootYawProfiles.set(clip,profiles);}let profile=profiles.get(node);
 if(!profile){
  const chain=[];for(let i=node;i>=0;i=rig.parents[i])chain.unshift(i);
  const channels=clip.channels.filter(c=>c.path==='rotation'&&chain.includes(c.node)),byNode=new Map(channels.map(c=>[c.node,c]));
  const at=t=>{let q=[0,0,0,1];for(const i of chain)q=quaternionMultiply(q,byNode.has(i)?sampleChannel(byNode.get(i),t):rig.nodes[i].rotation);return yaw(q);};
  const keys=[...new Set([0,duration,...channels.flatMap(c=>Array.from(c.times))])].sort((a,b)=>a-b),angles=keys.map(at),integrals=[0];for(let i=1;i<keys.length;i++)integrals.push(integrals[i-1]+wrapAngle(angles[i]-angles[i-1]));
  profile={keys,angles,integrals,at};profiles.set(node,profile);
 }
 const cycles=Math.floor(time/duration),local=Math.min(duration,Math.max(0,time-cycles*duration));/* not ((t%d)+d)%d: 0.9999999999999999 + 1 rounds to 2 and would read the cycle's start */let left=0,right=profile.keys.length-1;while(left+1<right){const middle=(left+right)>>1;if(profile.keys[middle]<=local)left=middle;else right=middle;}
 return cycles*profile.integrals.at(-1)+profile.integrals[left]+wrapAngle(profile.at(local)-profile.angles[left]);
}
function inverseTransformPoint(matrix,point){const a=matrix[0],b=matrix[4],c=matrix[8],d=matrix[1],e=matrix[5],f=matrix[9],g=matrix[2],h=matrix[6],i=matrix[10],det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);if(Math.abs(det)<1e-12)return point;const [x,y,z]=sub(point,Array.from(matrix.slice(12,15)));return [((e*i-f*h)*x+(c*h-b*i)*y+(b*f-c*e)*z)/det,((f*g-d*i)*x+(a*i-c*g)*y+(c*d-a*f)*z)/det,((d*h-e*g)*x+(b*g-a*h)*y+(a*e-b*d)*z)/det];}
/** Applies a root motion (world delta in model units, yaw in degrees) as the engine does: collisions, position, yaw. */
export function applyRootMotionDelta(owner,motion,entities=[]){
 const delta=motion.position;if(motion.collision)moveBody3d(owner,delta[0]*64,delta[2]*64,delta[1]*64,entities);else {owner.x+=delta[0]*64;owner.y+=delta[2]*64;owner.elevation3d=(owner.elevation3d||0)+delta[1];}
 owner._rootMotionDelta=delta;if(motion.rotation){owner.rotation=(Number(owner.rotation)||0)+motion.yaw;owner._rootMotionYaw=motion.yaw;}
}
animatorRuntimeHooks.applyRootMotion=applyRootMotionDelta;
export function stepSkeletalAnimation(owner,dt,{entities=[],mode='3d'}={}){
 const config=owner.animationRig,g=animationGeometry(owner);if(!config||config.enabled===false||!g?.rig)return;const clips=skeletalClips(owner,g.rig),graph=animatorDrivesPose(owner);let frame=frames.get(owner)||{time:0};const before=frame.time;
 if(!graph&&config.playOnStart){const clip=clips.find(c=>c.name===config.activeClip);if(!clip)return;frame={...frame,clip:clip.name,time:Math.min(1e12,before+dt),loop:config.clips.find(c=>c.name===clip.name)?.loop!==false};}else if(!graph)return;
 frames.set(owner,frame);owner._animatorRootMotion=null;const root=config.rootMotion,handled=animatorMoveHandled(owner);
 // Computed when applied by the engine (applyRootMotion) or handed to a script's OnAnimatorMove (Unity: « Handled by Script »).
 if(mode!=='3d'||!root||!(root.enabled||handled&&root.bone))return;const node=g.rig.nodes.findIndex(n=>n.name===root.bone);if(node<0)return;let delta=[0,0,0],turn=0;
 // Animator: all the animation time advanced since the last root motion (automatic step and Animator.Update), consumed once.
 const rootWindow=graph?Number(owner._animatorRootPending??owner._animatorFrame.delta)||0:0;if(graph)owner._animatorRootPending=0;
 const samples=graph?owner._animatorFrame.samples:[{clip:frame.clip,weight:1}];for(const sample of samples){if(sample.rest===true)continue;const clip=resolveAnimationClip(clips,sample.clip,owner.animationMap||{});if(!clip)continue;const after=graph?owner._animatorFrame.time:frame.time,from=graph?Math.max(0,after-(rootWindow||dt)):before,loop=graph?owner._animatorFrame.loop:frame.loop;const a=rootPosition(g.rig,clip,node,loop?from:Math.min(clip.duration,from)),b=rootPosition(g.rig,clip,node,loop?after:Math.min(clip.duration,after));delta=add(delta,mul(sub(b,a),sample.weight));if(root.rotation)turn+=(rootYaw(g.rig,clip,node,loop?after:Math.min(clip.duration,after))-rootYaw(g.rig,clip,node,loop?from:Math.min(clip.duration,from)))*sample.weight;}
 const selected=(root.axes||['x','z']);delta=rotate(objectRotation(owner),mul(delta.map((v,i)=>selected.includes(['x','y','z'][i])?v:0),rawScale(owner,g)));
 // The frame's root motion: read by scripts (Animator.deltaPosition / deltaRotation); applied here unless a script's
 // OnAnimatorMove takes it over (it then applies it itself, or calls Animator.ApplyBuiltinRootMotion()).
 const motion={position:delta,yaw:root.rotation?-turn*180/Math.PI:0,rotation:!!root.rotation,dt:rootWindow||dt,collision:root.collision!==false};owner._animatorRootMotion=motion;
 if(!handled)applyRootMotionDelta(owner,motion,entities);
}
// ---- Animator state · Mirror and Foot IK ------------------------------------------
// Humanoid roles of the bones: the avatar set on the object, else the one found from bone names.
const foundAvatars=new WeakMap(),avatarPairs=new WeakMap(),restPoses=new WeakMap();
function avatarOf(owner,rig){
 const own=owner.animationRig?.avatar;if(own&&own.enabled!==false&&own.bones&&typeof own.bones==='object')return own;
 let found=foundAvatars.get(rig);if(!found){found=createHumanoidAvatar(rig);foundAvatars.set(rig,found)}return found;
}
// Left/right bone names of an avatar, for Mirror (kept until the avatar's mapping changes).
function mirrorPairsOf(avatar){
 const signature=JSON.stringify(avatar.bones);let entry=avatarPairs.get(avatar);
 if(!entry||entry.signature!==signature){const pairs=[];for(const slot of Object.keys(avatar.bones))if(slot.startsWith('left')){const left=avatar.bones[slot],right=avatar.bones['right'+slot.slice(4)];if(typeof left==='string'&&typeof right==='string'&&left&&right)pairs.push([left,right])}entry={signature,pairs};avatarPairs.set(avatar,entry)}
 return entry.pairs;
}
const mirrored=options=>options.mirror===true||[options.samples,options.previous?.samples].some(list=>Array.isArray(list)&&list.some(sample=>sample?.mirror===true))||options.previous?.mirror===true;
// Height of the ground under a foot: what is solid within half a metre above or below
// the character's own level (a step, a kerb, a slope). Nothing in reach: its own level.
const FOOT_REACH=.5;
function groundUnderFoot(owner,entities,world,base){
 if(!Array.isArray(entities)||!entities.length)return base;
 let hit=null;try{hit=raycastScene3d([world[0],base+FOOT_REACH+.05,world[2]],[0,-1,0],entities,{exclude:owner,maxDistance:FOOT_REACH*2+.1})}catch{return base}
 // A ray that starts inside something says nothing about the ground.
 if(!hit||!(hit.distance>1e-3)||!Number.isFinite(hit.point?.z))return base;
 const top=hit.point.z/64;return Math.abs(top-base)<=FOOT_REACH+.05?top:base;
}
// Foot IK of the current Animator state. Each foot keeps the height the animation
// gives it, measured from the ground really under it instead of the character's
// own level, and never sinks into that ground; the knee bends to follow (two-bone
// IK), and the foot keeps the orientation the animation gave it. On flat ground
// with a clean animation nothing changes. `weight` fades with the transition.
export function applyAnimatorFootIk(owner,g,rig,pose,weight,entities=[],authored=[],floor=null){
 if(!(weight>0)||!g?.normalizedSize)return pose;
 const avatar=avatarOf(owner,rig);let rest=restPoses.get(rig);if(!rest){rest=sampleRigPose(rig,null,0);restPoses.set(rig,rest)}
 const base=Number(owner.elevation3d)||0,goals=[],feet=[];
 for(const side of ['left','right']){
  const names=[avatar.bones[side+'UpperLeg'],avatar.bones[side+'LowerLeg'],avatar.bones[side+'Foot']];if(!names.every(name=>typeof name==='string'&&name))continue;
  const [root,mid,tip]=names.map(name=>rig.nodes.findIndex(node=>node.name===name));
  if(root<0||mid<0||tip<0||rig.parents[mid]!==root||rig.parents[tip]!==mid)continue;
  // An IK goal the author set on this foot (Skeletal Studio) keeps the last word.
  if((authored||[]).some(goal=>goal&&goal.enabled!==false&&goal.type==='twoBone'&&goal.tip===names[2]&&goal.weight>0))continue;
  const world=modelToWorld(owner,g,position(pose,tip)),standing=modelToWorld(owner,g,position(rest,tip));
  const height=(floor?.(world)??groundUnderFoot(owner,entities,world,base))+Math.max(world[1]-base,Math.max(0,standing[1]-base)*.5);
  if(Math.abs(height-world[1])<1e-4)continue;
  goals.push({type:'twoBone',bone:names[0],mid:names[1],tip:names[2],weight:clamp(weight,0,1),target:worldToModel(owner,g,[world[0],height,world[2]])});feet.push([mid,tip]);
 }
 if(!goals.length)return pose;
 const before=poseFromNodes(rig,pose.nodes),solved=constrainRigPose(rig,pose,goals),nodes=solved.nodes;
 for(const [mid,tip] of feet){nodes[tip].rotation=slerpQuaternion(nodes[tip].rotation,qnorm(quaternionMultiply(inverse(solved.rotations[mid]),before.rotations[tip])),clamp(weight,0,1));delete nodes[tip].matrix}
 return {...poseFromNodes(rig,nodes),diagnostics:solved.diagnostics};
}
// ---- Second hand on a carried object: Bone Socket › Second hand ------------------------------------------------------
// An object held by a Bone Socket can say where the other hand goes (`socket3d.secondHand`: metres from the middle of
// the object, along its own axes). The arm follows whatever object is attached: change the object, the hand moves.
/** The renderer builds this map once per image; without it, the scene is searched. @type {Map<any,any[]>|null} */
let heldObjects=null;
export const setHeldObjects=map=>{heldObjects=map};
export const secondHandOf=o=>{const s=o?.socket3d,p=s?.secondHand;return o&&o.enabled!==false&&s?.enabled!==false&&s?.targetId!=null&&p&&p.enabled!==false&&vector(p.position)?p:null};
const turned=degrees=>{const [x,y,z]=vector(degrees)?degrees:[0,0,0],q=rotationQuaternion3d({rotationX3d:x,rotation:y,rotationZ3d:z});return [q.x,q.y,q.z,q.w]}; // as the renderer turns the object
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
/** Carried on the body (`socket3d.carry`: a launcher on the shoulder): the object rests on a joint of the humanoid, points
 * where the character points, and both hands go to it. `offset`: metres from the joint to the middle of the object, along
 * the character's own axes. @param {any} o */
export const carryOf=o=>{const c=o?.socket3d?.carry;return o&&o.enabled!==false&&o.socket3d.enabled!==false&&o.socket3d.targetId!=null&&c&&c.enabled!==false&&typeof c.joint==='string'&&vector(c.offset)?c:null};
/** Does this object move the arms of the character that holds it? */
export const guidesArms=o=>!!(secondHandOf(o)||carryOf(o));
/** Where a held object is on a sampled pose: the matrix it is attached to and its offset, or null when the point is missing.
 * @returns {{matrix:any,offset:number[]}|null} */
export function heldAnchor(owner,rig,pose,object){
 const carry=carryOf(object),socket=object.socket3d;
 if(carry){const name=avatarOf(owner,rig).bones[carry.joint],m=name&&pose.world?.[rig.nodes.findIndex(n=>n.name===name)];if(m){const k=Math.hypot(m[0],m[1],m[2])||1;return {matrix:[k,0,0,0,0,k,0,0,0,0,k,0,m[12],m[13],m[14],1],offset:carry.offset}}}
 const matrix=pose.world?.[rig.nodes.findIndex(n=>n.name===socket.bone)];return matrix?{matrix,offset:vector(socket.offset)?socket.offset:[0,0,0]}:null;
}
function applyHeldHands(owner,rig,pose,entities){
 const held=heldObjects?heldObjects.get(owner.id)||[]:entities.filter(o=>o.socket3d?.targetId===owner.id);
 // The primary weapon guides the arms, never secondary carried gear
 // (C4, hip pistol, back shotgun) whatever the entity order is.
 const object=held.find(o=>secondHandOf(o))||held.find(guidesArms);if(!object)return pose;
 const socket=object.socket3d,anchor=heldAnchor(owner,rig,pose,object);if(!anchor)return pose;
 const avatar=avatarOf(owner,rig),carried=!!carryOf(object),m=anchor.matrix,turn=turned(socket.rotationOffset),place=v=>{const l=add(anchor.offset,rotate(turn,v));return [0,1,2].map(k=>m[k]*l[0]+m[4+k]*l[1]+m[8+k]*l[2]+m[12+k])};
 let side='left';for(let i=rig.nodes.findIndex(n=>n.name===socket.bone);i>=0;i=rig.parents[i])if(rig.nodes[i].name===avatar.bones.leftHand){side='right';break}
 // The rendered grip is centre + R(rotationOffset) * (-offset), and place()
 // already applies that rotation: un-rotating the offset here aimed the
 // right hand centimetres away from the visible grip whenever the weapon
 // was yawed across the body.
 const grip=place(vector(socket.offset)?mul(socket.offset,-1):[0,0,0]),second=secondHandOf(object);let result=pose;
 // On the body, the holding hand comes to the grip: the point that is in the hand when the object is not carried.
 if(carried)result=reachObject(avatar,rig,result,side==='left'?'right':'left',grip,null,1,0);
 // Carried primary weapon: full trust, the left palm lands on the handguard
 // instead of hanging under it (partial weight left it floating in Play).
 if(second)result=reachObject(avatar,rig,result,side,place(second.position),grip,clamp(second.weight??1,0,1),carried?1.05:owner.animationSet?.72:.6);
 if(carried&&result!==pose){
  // Rigs without finger bones bake an open palm: reaching the grip point
  // alone leaves fingers spread under the handguard (Hardi captures).
  // Twist each hand bone around its forearm axis so the fingers wrap the
  // held weapon — second hand over the handguard, grip hand around the
  // grip. Carried weapons only: socket-bone weapons keep their authored
  // hand pose and adaptive finger grip untouched.
  const nodes=result.nodes.map(n=>({...n,rotation:n.rotation.slice()}));
  let working=poseFromNodes(rig,nodes);
  const twist=(handSide,degrees)=>{
   const mid=rig.nodes.findIndex(n=>n.name===avatar.bones[handSide+'LowerArm']);
   const tip=rig.nodes.findIndex(n=>n.name===avatar.bones[handSide+'Hand']);
   if(mid<0||tip<0)return;
   const axis=unit(sub(position(working,tip),position(working,mid)));
   const world=quaternionMultiply(axisAngle(axis,degrees*Math.PI/180),working.rotations[tip]);
   const parent=rig.parents[tip];
   nodes[tip].rotation=qnorm(parent>=0?quaternionMultiply(inverse(working.rotations[parent]),world):world);
   delete nodes[tip].matrix;working=poseFromNodes(rig,nodes);
  };
  const sign=side==='left'?1:-1;
  twist(side,70*sign);
  twist(side==='left'?'right':'left',-70*sign);
  result=working;
 }
 return result===pose?pose:{...result,diagnostics:pose.diagnostics||[]};
}
function reachObject(avatar,rig,pose,side,point,holder,strength,trust){
 if(!point.every(Number.isFinite))return pose;
 const names=['UpperArm','LowerArm','Hand'].map(slot=>avatar.bones[side+slot]);if(!names.every(name=>typeof name==='string'&&name))return pose;
 const [root,mid,tip]=names.map(name=>rig.nodes.findIndex(n=>n.name===name));if([root,mid,tip].some(i=>i<0)||rig.parents[mid]!==root||rig.parents[tip]!==mid)return pose;
 const shoulder=position(pose,root),elbow=position(pose,mid),wrist=position(pose,tip),upper=Math.hypot(...sub(elbow,shoulder)),lower=Math.hypot(...sub(wrist,elbow)),palm=lower*.36,fore=lower+palm,reach=(upper+fore)*.995;if(!(upper>1e-6&&lower>1e-6))return pose;
 // The clip has the last word: a hand it keeps far from the object (arm down, reloading) is left alone, without a jump.
 const weight=(!holder?1:1-smooth((Math.hypot(...sub(point,add(wrist,mul(unit(sub(wrist,elbow)),palm))))/(upper+lower)-trust)/.25))*strength;if(!(weight>.001))return pose;
 // Too far for the arm: the hand holds the object nearer, on the line that goes back to the holding hand.
 let hold=point;if(holder&&Math.hypot(...sub(point,shoulder))>reach&&Math.hypot(...sub(holder,shoulder))<reach){let near=0,far=1;for(let k=0;k<14;k++){const t=(near+far)/2;if(Math.hypot(...sub(add(holder,mul(sub(point,holder),t)),shoulder))<reach)near=t;else far=t}hold=add(holder,mul(sub(point,holder),near))}
 // Exact elbow for the palm (not the wrist) on that point; it bends as in the clip, and hangs when the arm is straight.
 const span=sub(hold,shoulder),length=clamp(Math.hypot(...span),Math.abs(upper-fore)+1e-4,reach),axis=unit(span),along=(upper*upper+length*length-fore*fore)/(2*length),height=Math.sqrt(Math.max(0,upper*upper-along*along));
 const bent=add(sub(elbow,shoulder),[0,-.12*upper,0]),side3=sub(bent,mul(axis,bent.reduce((sum,v,i)=>sum+v*axis[i],0))),joint=add(shoulder,add(mul(axis,along),mul(unit(side3),height))),end=add(shoulder,mul(axis,length));
 let result=constrainRigPose(rig,pose,[{type:'twoBone',bone:names[0],mid:names[1],tip:names[2],weight:1,target:add(joint,mul(unit(sub(end,joint)),lower)),pole:joint}]);
 if(weight<1){const nodes=result.nodes.map((n,i)=>i===root||i===mid||i===tip?{...n,rotation:slerpQuaternion(pose.nodes[i].rotation,n.rotation,weight)}:n);result=poseFromNodes(rig,nodes)}
 return result;
}
const adaptive=createAdaptiveMotion({constrainRigPose,poseFromNodes,quaternionMultiply,inverse,axisAngle,rotate,fromTo,modelToWorld,worldToModel,applyAnimatorFootIk});
// Direction, terrain contacts and grip depend on the individual owner, even
// when two characters sample the same clip at exactly the same instant.
export function usesAdaptiveMotion(owner,options){
 // Opt-in persisted per object (adaptiveMotion3d), never from catalogue
 // capability alone: existing projects keep their authored behaviour
 // (neutral by default). The soldier prefabs set it for new scenes.
 return !!(owner.adaptiveMotion3d===true&&owner._animatorFrame?.parameters&&options?.samples?.length&&!previews.has(owner)
  &&model3dById(owner.model3dId||owner.assetId)?.rig?.adaptiveMotion);
}
export function sampleEntityRigPose(owner,g,options={},entities=[]){
 const enabled=usesAdaptiveMotion(owner,options)&&g.rig.skins?.[0]?.joints.length===52;
 const pose=applyHeldHands(owner,g.rig,sampleOwnRigPose(owner,g,options,entities,enabled),entities);
 if(!enabled)return pose;
 const object=(heldObjects?heldObjects.get(owner.id)||[]:entities.filter(o=>o.socket3d?.targetId===owner.id)).find(o=>o.enabled!==false&&o.socket3d?.enabled!==false&&o.socket3d?.bone==='Socket_Weapon');
 const geometry=object&&loadedModelGeometry(object.model3dId||object.assetId);
 return geometry?adaptive.grip(g.rig,pose,object,geometry,heldAnchor(owner,g.rig,pose,object),turned(object.socket3d.rotationOffset),owner._animatorFrame):pose;
}
function sampleOwnRigPose(owner,g,options={},entities=[],enabled=false){
 if(mirrored(options))options={...options,mirrorPairs:mirrorPairsOf(avatarOf(owner,g.rig))};
 const footIk=pose=>enabled?adaptive.move(owner,g,pose,entities,options,()=>skeletalClips(owner,g.rig)):applyAnimatorFootIk(owner,g,g.rig,pose,Number(options.footIK)||0,entities,owner.animationRig?.enabled!==false?owner.animationRig?.ik:null);
 options={...options,layers:(options.layers||[]).map(layer=>{if(!layer.avatarMask)return layer;const bones=humanoidMaskRoots(owner.animationRig?.avatar,layer.avatarMask);return bones?{...layer,bones}:{...layer,enabled:false}})};
 const config=owner.animationRig,rig=g.rig;if(!config||config.enabled===false)return footIk(sampleRigPose(rig,null,0,options));const preview=previews.get(owner),frame=frames.get(owner),clips=skeletalClips(owner,rig);let pose;
 if(preview){pose=sampleRigPose(rig,clips.find(c=>c.name===preview.clip),preview.time,{loop:false});if(preview.overrides){for(const [bone,values] of Object.entries(preview.overrides)){const index=rig.nodes.findIndex(n=>n.name===bone);if(index>=0){Object.assign(pose.nodes[index],values);delete pose.nodes[index].matrix;}}pose=poseFromNodes(rig,pose.nodes);}}
 else if(!animatorDrivesPose(owner)&&frame?.clip)pose=sampleRigPose(rig,clips.find(c=>c.name===frame.clip),frame.time,{loop:frame.loop});else pose=sampleRigPose(rig,null,0,options);
 if(config?.enabled===false||!config)return pose;
 if(!preview&&config.rootMotion?.enabled){const root=config.rootMotion,index=rig.nodes.findIndex(n=>n.name===root.bone);if(index>=0){const node=pose.nodes[index],rest=sampleRigPose(rig,null,0),world=position(pose,index),baseline=position(rest,index);for(const axis of root.axes||['x','z'])world[['x','y','z'].indexOf(axis)]=baseline[['x','y','z'].indexOf(axis)];const parent=rig.parents[index];if(root.rotation){const worldPose=poseFromNodes(rig,pose.nodes),restPose=poseFromNodes(rig,rest.nodes),amount=wrapAngle(yaw(worldPose.rotations[index])-yaw(restPose.rotations[index])),corrected=quaternionMultiply(axisAngle([0,1,0],-amount),worldPose.rotations[index]);node.rotation=parent>=0?quaternionMultiply(inverse(worldPose.rotations[parent]),corrected):corrected;}node.translation=parent>=0?inverseTransformPoint(pose.world[parent],world):world;delete node.matrix;pose=poseFromNodes(rig,pose.nodes);}}
 const goals=(config.ik||[]).filter(goal=>!goal.anchorBone).map(goal=>{let target=goal.target;if(goal.targetId){const entity=entities.find(o=>o.id===goal.targetId);if(!entity)return {...goal,enabled:false};target=worldToModel(owner,g,add([(entity.x+entity.w/2)/64,entity.elevation3d||0,(entity.y+(entity.depth3d||entity.h)/2)/64],goal.target));}else if(goal.ground&&goal.type==='twoBone'){const tip=rig.nodes.findIndex(n=>n.name===goal.tip);if(tip<0)return {...goal,enabled:false};let world=modelToWorld(owner,g,position(pose,tip)),height=0;for(const entity of entities){if(entity===owner||!solidBody3d(entity))continue;const b=collisionBox3d(entity);if(world[0]*64>=b.x&&world[0]*64<=b.x+b.w&&world[2]*64>=b.y&&world[2]*64<=b.y+b.d){const top=(b.z+b.h)/64;if(top<world[1]+(goal.maxStep??.6))height=Math.max(height,top)}}world[1]=height+(goal.footOffset??.04);target=worldToModel(owner,g,world);}return {...goal,target};});const constrained=constrainRigPose(rig,pose,goals);
 // Foot IK of the Animator state applies to the animated pose, not to a clip previewed in the Skeletal Studio.
 const base=preview?constrained:footIk(constrained);
 const gripped=applyRelativeHandIK(rig,base,config.ik);
 // Script IK (OnAnimatorIK: SetIKPosition, SetIKRotation, hints, SetLookAt…), last, as Unity's IK pass.
 return preview?gripped:applyScriptIk(owner,g,rig,gripped);
}

/**
 * The IK a script set this frame (animator-api.js: animatorScriptIk), solved on the humanoid avatar's chains: hand and
 * foot goals (position, then rotation of the hand/foot), elbow/knee hints as poles, look-at for the head (and the chest
 * with bodyWeight). World positions are Unity world coordinates (as transform.position).
 */
function applyScriptIk(owner,g,rig,pose){
 const ik=animatorScriptIk(owner);if(!ik)return pose;
 const avatar=avatarOf(owner,rig),bone=slot=>avatar?.bones?.[slot],toModel=p=>worldToModel(owner,g,[p.x,p.y,p.z]);
 const constraints=[];
 for(const goal of ik.goals){const [a,b,c]=goal.chain.map(bone);if(!a||!b||!c||!(goal.positionWeight>0))continue;
  constraints.push({type:'twoBone',bone:a,mid:b,tip:c,weight:goal.positionWeight,target:toModel(goal.position),...(goal.hint?{pole:toModel(goal.hint)}:{})})}
 if(ik.lookAt){const target=toModel(ik.lookAt.position),maxAngle=Math.max(5,180*(1-ik.lookAt.clampWeight)),head=bone('head'),body=bone('chest')||bone('spine');
  if(body&&ik.lookAt.bodyWeight>0)constraints.push({type:'lookAt',bone:body,weight:ik.lookAt.weight*ik.lookAt.bodyWeight,target,maxAngle});
  if(head&&ik.lookAt.headWeight>0)constraints.push({type:'lookAt',bone:head,weight:ik.lookAt.weight*ik.lookAt.headWeight,target,maxAngle});}
 let result=constraints.length?constrainRigPose(rig,pose,constraints):pose;
 const turned=ik.goals.filter(goal=>goal.rotationWeight>0);
 if(turned.length){
  const nodes=result.nodes.map(n=>({...n,rotation:n.rotation.slice()})),toModelRotation=quaternionMultiply(inverse(objectRotation(owner)),[0,0,0,1]);let working=poseFromNodes(rig,nodes);
  for(const goal of turned){const tip=rig.nodes.findIndex(n=>n.name===bone(goal.chain[2]));if(tip<0)continue;
   const target=quaternionMultiply(toModelRotation,scriptQuaternionToEngine(goal.rotation)),parent=rig.parents[tip];
   const local=qnorm(parent>=0?quaternionMultiply(inverse(working.rotations[parent]),target):target);
   nodes[tip].rotation=slerpQuaternion(nodes[tip].rotation,local,goal.rotationWeight);delete nodes[tip].matrix;working=poseFromNodes(rig,nodes)}
  result={...working,diagnostics:result.diagnostics};
 }
 return result;
}
// Author a generic humanoid hand IK constraint against a scene marker.
// A marker attached to this actor's animated socket cannot be used here:
// that would feed a previous/render-order-dependent pose back into the solver.
export function configureHumanoidHandIK(owner,rig,entities,{side='left',targetId,target=[0,0,0],pole,weight=1,replace=false}={}){
 if(!['left','right'].includes(side)||!owner||!Array.isArray(entities)||!entities.includes(owner))throw Error('Main IK : acteur ou côté invalide.');
 const marker=entities.find(e=>e.id===targetId);
 if(!marker||marker===owner||!Number.isSafeInteger(targetId)||targetId<=0)throw Error('Main IK : cible invalide.');
 const byId=new Map(entities.map(e=>[e.id,e])),seen=new Set([owner.id]);
 for(let current=marker;current;){
  if(seen.has(current.id))throw Error('Main IK : dépendance cyclique ou cible attachée à l’acteur.');
  seen.add(current.id);
  const next=(current.socket3d?.enabled!==false?current.socket3d?.targetId:null)??current.parentId;
  if(next==null)break;
  current=byId.get(next);if(!current)throw Error('Main IK : parent de cible absent.');
 }
 const config=structuredClone(owner.animationRig||defaultAnimationRig()),avatar=config.avatar;
 if(!avatar||avatar.enabled===false||inspectHumanoidAvatar(avatar,rig).length)throw Error('Main IK : Avatar humanoïde valide requis.');
 const [bone,mid,tip]=['UpperArm','LowerArm','Hand'].map(slot=>avatar.bones[side+slot]);
 const indices=[bone,mid,tip].map(name=>rig.nodes.findIndex(n=>n.name===name));
 if(indices.some(i=>i<0)||rig.parents[indices[1]]!==indices[0]||rig.parents[indices[2]]!==indices[1])throw Error('Main IK : chaîne directe bras, avant-bras, main requise.');
 const goal={type:'twoBone',enabled:true,bone,mid,tip,targetId,target:[...target],weight,...(pole==null?{}:{pole:[...pole]})};
 const ik=[...(config.ik||[])],index=ik.findIndex(c=>c.type==='twoBone'&&c.tip===tip);
 if(index>=0&&!replace)throw Error('Main IK : remplacement explicite requis.');
 if(index>=0)ik[index]=goal;else ik.push(goal);
 config.ik=ik;const errors=inspectAnimationRig(config);if(errors.length)throw Error(errors.join('; '));
 owner.animationRig=config;return goal;
}

// Read-only root trajectory analysis in model space. Classification describes
// sampled horizontal motion, not whether an animation is semantically looping.
export function inspectClipRootMotion(rig,clip,bone,{samples=60,tolerance=.01}={}){
 if(!Number.isInteger(samples)||samples<2||samples>240||!Number.isFinite(tolerance)||tolerance<0)throw Error('Échantillonnage root motion invalide.');
 if(!Number.isFinite(clip?.duration)||clip.duration<=0)throw Error('Durée root motion invalide.');
 const matches=rig.nodes.map((n,i)=>n.name===bone?i:-1).filter(i=>i>=0);
 if(matches.length!==1)throw Error('Os root motion absent ou ambigu.');
 const index=matches[0],read=t=>Array.from(sampleRigPose(rig,clip,t,{loop:false}).world[index].slice(12,15));
 const first=read(0);let last=first,distance=0,maxOffset=0;
 for(let i=1;i<=samples;i++){
  const p=read(clip.duration*i/samples);
  if(!p.every(Number.isFinite)||!first.every(Number.isFinite))throw Error('Trajectoire root motion invalide.');
  distance+=Math.hypot(p[0]-last[0],p[2]-last[2]);
  maxOffset=Math.max(maxOffset,Math.hypot(p[0]-first[0],p[2]-first[2]));
  last=p;
 }
 const displacement=last.map((v,i)=>v-first[i]);
 return {bone,duration:clip.duration,displacement,horizontalDistance:distance,maxHorizontalOffset:maxOffset,
  classification:maxOffset<=tolerance?'in-place-candidate':'moving-root',samples,tolerance};
}

// Author a ground-following foot constraint using the existing two-bone solver.
// No default gameplay behavior; the author explicitly chooses side and weight.
export function configureHumanoidFootIK(owner,rig,{side='left',weight=1,maxStep=.6,footOffset=.04,pole,replace=false}={}){
 if(!owner||!['left','right'].includes(side))throw Error('Pied IK : acteur ou côté invalide.');
 const config=structuredClone(owner.animationRig||defaultAnimationRig()),avatar=config.avatar;
 if(!avatar||avatar.enabled===false||inspectHumanoidAvatar(avatar,rig).length)throw Error('Pied IK : Avatar humanoïde valide requis.');
 const [bone,mid,tip]=['UpperLeg','LowerLeg','Foot'].map(slot=>avatar.bones[side+slot]);
 const indices=[bone,mid,tip].map(name=>rig.nodes.findIndex(n=>n.name===name));
 if(indices.some(i=>i<0)||rig.parents[indices[1]]!==indices[0]||rig.parents[indices[2]]!==indices[1])throw Error('Pied IK : chaîne directe cuisse, jambe, pied requise.');
 const goal={type:'twoBone',enabled:true,bone,mid,tip,target:[0,0,0],ground:true,weight,maxStep,footOffset,...(pole==null?{}:{pole:[...pole]})};
 const ik=[...(config.ik||[])],index=ik.findIndex(c=>c.type==='twoBone'&&c.tip===tip);
 if(index>=0&&!replace)throw Error('Pied IK : remplacement explicite requis.');
 if(index>=0)ik[index]=goal;else ik.push(goal);
 config.ik=ik;const errors=inspectAnimationRig(config);if(errors.length)throw Error(errors.join('; '));
 owner.animationRig=config;return goal;
}

// Resolve the support grip from the current primary-hand pose, not from a
// socket GameObject updated by the renderer. Offset is in primary bone units.
export function applyRelativeHandIK(rig,pose,goals=[]){
 let result=pose;
 for(const goal of goals||[]){
  if(!goal.anchorBone||goal.enabled===false||!(goal.weight>0))continue;
  const matches=name=>rig.nodes.map((n,i)=>n.name===name?i:-1).filter(i=>i>=0);
  const a=matches(goal.anchorBone),r=matches(goal.bone),m=matches(goal.mid),t=matches(goal.tip);
  if([a,r,m,t].some(x=>x.length!==1)||!vector(goal.target))continue;
  if(rig.parents[m[0]]!==r[0]||rig.parents[t[0]]!==m[0])continue;
  // Reject anchors within the constrained subtree, including helper bones.
  let current=a[0],cycle=false;
  for(let i=0;current>=0&&i<=rig.nodes.length;i++,current=rig.parents[current]){
   if(current===r[0]||i===rig.nodes.length){cycle=true;break;}
  }
  if(cycle)continue;
  const matrix=result.world[a[0]],[x,y,z]=goal.target;
  const target=[matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]];
  if(!target.every(Number.isFinite))continue;
  result=constrainRigPose(rig,result,[{...goal,target}]);
  // The secondary wrist follows the current anchor orientation independently
  // of position, preserving the original rotation when not explicitly enabled.
  if(vector(goal.gripRotation)){
   const blend=clamp(goal.weight*(goal.rotationWeight??1),0,1);
   if(blend>0){
    const tip=t[0],parent=rig.parents[tip];
    const desired=quaternionMultiply(qnorm(result.rotations[a[0]]),eulerQuaternion(goal.gripRotation));
    const local=parent>=0?quaternionMultiply(inverse(qnorm(result.rotations[parent])),desired):desired;
    const nodes=result.nodes.slice(),node={...nodes[tip],rotation:slerpQuaternion(nodes[tip].rotation,qnorm(local),blend)};
    delete node.matrix;nodes[tip]=node;
    const diagnostics=result.diagnostics;
    result={...poseFromNodes(rig,nodes),diagnostics};
   }
  }
 }
 return result;
}
export function configureHumanoidTwoHandGrip(owner,rig,{primary='right',offset,pole,weight=1,gripRotation,rotationWeight,replace=false}={}){
 if(!owner||!['left','right'].includes(primary)||!vector(offset))throw Error('Prise deux mains invalide.');
 const config=structuredClone(owner.animationRig||defaultAnimationRig()),avatar=config.avatar;
 if(!avatar||avatar.enabled===false||inspectHumanoidAvatar(avatar,rig).length)throw Error('Avatar humanoïde valide requis.');
 const secondary=primary==='right'?'left':'right';
 const [bone,mid,tip]=['UpperArm','LowerArm','Hand'].map(slot=>avatar.bones[secondary+slot]);
 const anchorBone=avatar.bones[primary+'Hand'],indices=[bone,mid,tip].map(name=>rig.nodes.findIndex(n=>n.name===name));
 if(indices.some(i=>i<0)||rig.parents[indices[1]]!==indices[0]||rig.parents[indices[2]]!==indices[1])throw Error('Chaîne directe bras, avant-bras, main requise.');
 const ik=[...(config.ik||[])],previous=ik.findIndex(c=>c.type==='twoBone'&&c.tip===tip);
 if(ik.some((c,i)=>i!==previous&&c.anchorBone))throw Error('Une seule prise relative par Avatar est autorisée.');
 if(previous>=0&&!replace)throw Error('Remplacement explicite requis.');
 const goal={type:'twoBone',enabled:true,bone,mid,tip,anchorBone,target:[...offset],weight,...(pole==null?{}:{pole:[...pole]}),...(gripRotation==null?{}:{gripRotation:structuredClone(gripRotation)}),...(rotationWeight==null?{}:{rotationWeight})};
 if(previous>=0)ik[previous]=goal;else ik.push(goal);
 config.ik=ik;
 const errors=inspectAnimationRig(config);if(errors.length)throw Error(errors.join('; '));
 owner.animationRig=config;return goal;
}

 // Script commands edit an existing authored grip, never create a new rig.
 export function applyGripCommand(owner,method,value){
  const config=owner.animationRig,goals=config?.ik?.filter(g=>g.anchorBone)||[];
  if(config?.enabled===false||goals.length!==1)throw Error('Prise IK relative unique requise.');
  const goal=goals[0],next={...goal};
  if(method==='SetGripEnabled'){if(typeof value!=='boolean')throw Error('Booléen requis.');next.enabled=value;}
  else if(method==='SetGripOffset'||method==='SetGripRotation'){
   if(!vector(value))throw Error('Vecteur de prise invalide.');
   next[method==='SetGripOffset'?'target':'gripRotation']=[...value];
  }else if(method==='SetGripWeight'||method==='SetGripRotationWeight'){
   if(!Number.isFinite(value)||value<0||value>1)throw Error('Poids IK entre 0 et 1 requis.');
   if(method==='SetGripRotationWeight'&&!goal.gripRotation)throw Error('Orientation de prise non configurée.');
   next[method==='SetGripWeight'?'weight':'rotationWeight']=value;
  }else throw Error('Commande de prise inconnue.');
  Object.assign(goal,next);
 }

// Read-only geometric reach diagnostic for a sampled pose.
// Distances use rig space, not normalized scene metres.
export function inspectGripReach(rig,pose,goal){
 if(!goal?.anchorBone||!vector(goal.target))throw Error('Prise relative invalide.');
 const indices=[goal.anchorBone,goal.bone,goal.mid,goal.tip].map(name=>{
  const matches=rig.nodes.map((n,i)=>n.name===name?i:-1).filter(i=>i>=0);
  if(matches.length!==1)throw Error('Os absent ou ambigu.');
  return matches[0];
 });
 const [anchor,root,mid,tip]=indices;
 if(rig.parents[mid]!==root||rig.parents[tip]!==mid)throw Error('Chaîne de bras invalide.');
 const matrix=pose.world[anchor],[x,y,z]=goal.target;
 const target=[matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12],matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13],matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]];
 const position=i=>Array.from(pose.world[i].slice(12,15));
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 const upper=distance(position(root),position(mid)),lower=distance(position(mid),position(tip));
 const reach=distance(position(root),target),minimum=Math.abs(upper-lower),maximum=upper+lower;
 if(![upper,lower,reach,...target].every(Number.isFinite)||upper<=1e-8||lower<=1e-8)throw Error('Géométrie de bras invalide.');
 return {target,upper,lower,minimum,maximum,reach,error:distance(position(tip),target),classification:reach>maximum+1e-6?'too-far':reach<minimum-1e-6?'too-close':'geometrically-reachable'};
}

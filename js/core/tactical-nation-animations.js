// Reuse Tactical Pack locomotion clips that nation soldiers do not have.
// Generic engine tool: no scene or faction values are hardcoded here.
import {createHumanoidAvatar,inspectHumanoidAvatar,retargetHumanoidClip,humanoidBones} from './humanoid-avatar.js';

export const tacticalNationClipNames=Object.freeze(['CrouchWalk','TurnLeft','TurnRight']);
const loopByClip={CrouchWalk:true,TurnLeft:false,TurnRight:false};

// Fingers have no source channels on the 19-joint Tactical rig. Add a closed
// grip pose on the target finger bones so hands do not stay open in T-pose.
// The angle is Inspector/authoring data, not gameplay logic.
export function closedFingerChannels(targetAvatar,duration,gripAngle=0.9){
 const channels=[];
 for(const slot of humanoidBones){
  if(!/^(left|right)(Thumb|Index|Middle|Ring|Little)(Proximal|Intermediate|Distal)$/.test(slot))continue;
  const bone=targetAvatar?.bones?.[slot];if(!bone)continue;
  const segment=slot.endsWith('Proximal')?0.55:slot.endsWith('Intermediate')?0.75:0.45;
  const half=Math.sin(gripAngle*segment/2),value=[half,0,0,Math.cos(gripAngle*segment/2)];
  channels.push({bone,path:'rotation',interpolation:'LINEAR',keys:[{time:0,value},{time:duration,value}]});
 }
 return channels;
}

export function retargetTacticalClipsToNation(sourceRig,targetRig,{fps=20,gripAngle=0.9}={}){
 if(!sourceRig?.animations?.length||!targetRig?.nodes?.length)throw Error('Squelettes Tactical et nation requis.');
 const sourceAvatar=createHumanoidAvatar(sourceRig),targetAvatar=createHumanoidAvatar(targetRig);
 const errors=[...inspectHumanoidAvatar(sourceAvatar,sourceRig),...inspectHumanoidAvatar(targetAvatar,targetRig)];
 if(errors.length)throw Error('Correspondances Avatar invalides : '+errors.slice(0,8).join('; '));
 return tacticalNationClipNames.map(name=>{
  const matches=sourceRig.animations.filter(c=>c.name===name);
  if(matches.length!==1)throw Error('Clip Tactical absent ou ambigu : '+name);
  const clip=retargetHumanoidClip(sourceRig,targetRig,matches[0],sourceAvatar,targetAvatar,{name,fps});
  clip.loop=loopByClip[name];
  clip.channels.push(...closedFingerChannels(targetAvatar,clip.duration,gripAngle));
  return clip;
 });
}

export function inspectTacticalNationClips(clips){
 const errors=[];
 if(!Array.isArray(clips)||clips.length!==tacticalNationClipNames.length)errors.push('Trois clips Tactical attendus.');
 for(const name of tacticalNationClipNames){
  const clip=clips?.find(c=>c.name===name);
  if(!clip){errors.push('Clip manquant : '+name);continue}
  if(clip.loop!==loopByClip[name])errors.push('Boucle incorrecte : '+name);
  if(!clip.channels?.length||clip.channels.some(c=>c.keys?.some(k=>!k.value?.every(Number.isFinite))))errors.push('Canaux invalides : '+name);
 }
 return errors;
}

// Transfer a genuine glTF animation to an authored humanoid GameObject.
// Source and target must be real GLB rigs; no synthetic fallback clip or asset.
import {getModelGeometry,parseGlb} from '../assets/real-models-3d.js';
import {createHumanoidAvatar,inspectHumanoidAvatar,retargetHumanoidClip} from './humanoid-avatar.js';
import {compileSkeletalClip,defaultAnimationRig,inspectAnimationRig} from './skeletal-animation.js';
const safeName=v=>typeof v==='string'&&v.length>0&&v.length<=160;
// Session-only source registry: never add meshless files to the renderable catalog.
const animationSources=new Map();
let nextSource=0;
export async function registerLocalAnimationSource(file){
 if(!file||!/\.glb$/i.test(file.name)||file.size>64*1024*1024)throw Error('Source GLB locale requise (64 Mo maximum).');
 const geometry=parseGlb(await file.arrayBuffer(),{animationSourceOnly:true});
 const avatar=createHumanoidAvatar(geometry.rig),errors=inspectHumanoidAvatar(avatar,geometry.rig);
 if(errors.length)throw Error('Source humanoïde invalide : '+errors.slice(0,8).join('; '));
 const id='animation-source-'+(++nextSource);
 animationSources.set(id,geometry);
 // Bound session memory; older source IDs require reimport.
 while(animationSources.size>4)animationSources.delete(animationSources.keys().next().value);
 return {id,name:file.name};
}
const sourceGeometry=id=>animationSources.has(id)?Promise.resolve(animationSources.get(id)):getModelGeometry(id);
export async function listRealGlbAnimationClips(modelId){
 if(!safeName(modelId))throw Error('Identifiant GLB source absent.');
 const geometry=await sourceGeometry(modelId);
 if(!geometry.rig?.nodes?.length||!geometry.rig.animations?.length)throw Error('Modèle source sans squelette animé.');
 return geometry.rig.animations.map(c=>({name:c.name,duration:c.duration,channels:c.channels.length}));
}
export async function retargetImportedHumanoidClip(owner,{
 sourceModelId,sourceClipName,name,fps=30,translateHips=true,replace=false,
}={}){
 if(!owner||!safeName(owner.model3dId))throw Error('GameObject cible sans vrai modèle GLB.');
 if(!safeName(sourceModelId)||!safeName(sourceClipName))throw Error('Source GLB et nom de clip requis.');
 if(!Number.isInteger(fps)||fps<1||fps>60)throw Error('Cadence de transfert invalide : 1–60 FPS.');
 const [source,target]=await Promise.all([sourceGeometry(sourceModelId),getModelGeometry(owner.model3dId)]);
 if(!source.rig?.nodes?.length||!target.rig?.skins?.some(s=>s.joints?.length))throw Error('Squelette source et cible GLB skinnée requis.');
 const matches=source.rig.animations.filter(c=>c.name===sourceClipName),clip=matches[0];
 if(matches.length>1)throw Error('Clip source ambigu.');
 if(!clip)throw Error('Clip glTF absent du modèle source : '+sourceClipName);
 const sourceAvatar=createHumanoidAvatar(source.rig);
 const targetAvatar=owner.animationRig?.avatar||createHumanoidAvatar(target.rig);
 const errors=[...inspectHumanoidAvatar(sourceAvatar,source.rig),...inspectHumanoidAvatar(targetAvatar,target.rig)];
 if(errors.length)throw Error('Transfert humanoïde impossible : '+errors.slice(0,8).join('; '));
 const clipName=name==null?sourceClipName+' · retarget':name.trim();
 if(!safeName(clipName))throw Error('Nom de clip cible invalide.');
 const config=owner.animationRig?structuredClone(owner.animationRig):defaultAnimationRig();
 const existing=(config.clips||[]).findIndex(c=>c.name===clipName);
 if(existing>=0&&!replace)throw Error('Clip existant : remplacement explicite requis.');
 if(existing<0&&(config.clips||[]).length>=32)throw Error('Limite Animator : 32 clips.');
 const transferred=retargetHumanoidClip(source.rig,target.rig,clip,sourceAvatar,targetAvatar,{
  name:clipName,fps,translateHips
 });
 // Compile against the TARGET skin before mutating the scene.
 compileSkeletalClip(target.rig,transferred);
 const clips=[...(config.clips||[])];
 if(existing>=0)clips[existing]=transferred;else clips.push(transferred);
 const proposed={...config,enabled:true,avatar:targetAvatar,clips,revision:(config.revision||0)+1};
 const validation=inspectAnimationRig(proposed);
 if(validation.length)throw Error('Animation transférée invalide : '+validation.join('; '));
 owner.animationRig=proposed;
 // Preserve authored Animator Graph states, parameters, transitions and masks.
 // The transferred clip is available to its states; do not replace user's graph.
 return {name:clipName,sourceModelId,targetModelId:owner.model3dId,duration:transferred.duration,channels:transferred.channels.length,sourceClipName};
}

// Stage the complete selection before committing any changes to the GameObject.
// Reject stale edits while asynchronous model loading is in progress.
export async function retargetImportedHumanoidBatch(owner,requests){
 if(!owner||!safeName(owner.model3dId))throw Error('GameObject cible invalide.');
 if(!Array.isArray(requests)||requests.length<1||requests.length>32)throw Error('Sélection de 1 à 32 clips requise.');
 const baseline=owner.animationRig,modelId=owner.model3dId;
 const snapshot=JSON.stringify(baseline),selection=structuredClone(requests);
 const staged={model3dId:modelId,animationRig:baseline?structuredClone(baseline):undefined};
 const names=new Set(),results=[];
 for(const request of selection){
  if(!request||typeof request!=='object'||!safeName(request.sourceClipName))throw Error('Clip source invalide.');
  const name=request.name==null?request.sourceClipName+' · retarget':typeof request.name==='string'?request.name.trim():'';
  if(!safeName(name)||names.has(name))throw Error('Nom de clip cible invalide ou dupliqué.');
  names.add(name);
  // Reject ambiguous source names instead of silently choosing the first take.
  const source=await sourceGeometry(request.sourceModelId);
  if(source.rig?.animations?.filter(c=>c.name===request.sourceClipName).length!==1)throw Error('Clip source absent ou ambigu.');
  results.push(await retargetImportedHumanoidClip(staged,{...request,name}));
 }
 if(owner.model3dId!==modelId||owner.animationRig!==baseline||JSON.stringify(owner.animationRig)!==snapshot)throw Error('GameObject modifié pendant le transfert ; recommencer.');
 owner.animationRig=staged.animationRig;
 return results;
}

// Project-owned, immutable-by-assignment skeletal clip snapshots.
import {defaultAnimationRig,inspectAnimationRig,compileSkeletalClip} from './skeletal-animation.js';
import {createHumanoidAvatar,retargetHumanoidClip} from './humanoid-avatar.js';
import {inspectAnimatorGraph} from './animator-graph.js';
import {uniqueAnimationName} from './animation-library.js';
import {skeletonCompatibility,transferClipBetweenModels} from './animator-setup.js';
const clone=v=>structuredClone(v);
export const nativeAnimationSchema='warlike.animation.asset.v1';
export function validateNativeAnimationAsset(a){
 if(!a||a.schema!==nativeAnimationSchema||typeof a.id!=='string'||!/^clip-[a-zA-Z0-9_-]{1,74}$/.test(a.id)||typeof a.modelId!=='string'||!a.modelId||a.modelId.length>240)return ['Ressource animation invalide.'];
 if(a.revision!==undefined&&(!Number.isSafeInteger(a.revision)||a.revision<1))return ['Révision invalide.'];
 if(!a.clip?.channels?.length)return ['Clip sans piste.'];
 try{return inspectAnimationRig({...defaultAnimationRig(),clips:[a.clip]});}catch{return ['Structure de clip invalide.'];}
}
export function nativeAnimationAssets(project){
 const rows=project?.nativeAnimationAssets;if(!Array.isArray(rows))return [];
 const counts=new Map();for(const a of rows)counts.set(a?.id,(counts.get(a?.id)||0)+1);
 return rows.filter(a=>counts.get(a?.id)===1&&!validateNativeAnimationAsset(a).length);
}
export function createNativeAnimationAsset(project,clip,modelId){
 if(project.nativeAnimationAssets!==undefined&&!Array.isArray(project.nativeAnimationAssets))throw Error('Bibliothèque non prise en charge : données conservées.');
 const rows=project.nativeAnimationAssets||[];
 if(rows.length>=64)throw Error('64 ressources maximum.');
 let id;do{id='clip-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);}while(rows.some(a=>a?.id===id));
 const asset={schema:nativeAnimationSchema,id,modelId,revision:1,clip:clone(clip)};
 const errors=validateNativeAnimationAsset(asset);if(errors.length)throw Error(errors.join(' · '));
 project.nativeAnimationAssets??=[];project.nativeAnimationAssets.push(asset);return asset;
}
export function duplicateNativeAnimationAsset(project,id){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id);if(!asset)throw Error('Ressource introuvable.');
 const clip=clone(asset.clip);clip.name=uniqueAnimationName(nativeAnimationAssets(project).map(a=>a.clip),clip.name+' copie');
 return createNativeAnimationAsset(project,clip,asset.modelId);
}
export function importNativeAnimationAsset(project,value){
 const errors=validateNativeAnimationAsset(value);if(errors.length)throw Error(errors.join(' · '));
 return createNativeAnimationAsset(project,value.clip,value.modelId);
}
export function assignNativeAnimationAsset(project,owner,id,rig){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id);if(!asset)throw Error('Ressource introuvable dans ce projet.');
 if((owner.model3dId||owner.assetId)!==asset.modelId)throw Error('Modèle différent : retargeting requis.');
 if(!rig?.nodes||asset.clip.channels.some(c=>rig.nodes.filter(n=>n.name===c.bone).length!==1))throw Error('Os absent ou ambigu.');
 const config=owner.animationRig||defaultAnimationRig();if(config.clips.length>=32)throw Error('32 clips maximum par objet.');
 const clip=clone(asset.clip);clip.name=uniqueAnimationName([...config.clips,...(rig.animations||[])],clip.name);
 const next={...config,clips:[...config.clips,clip]};const errors=inspectAnimationRig(next);if(errors.length)throw Error(errors.join(' · '));
 owner.animationRig=next;linkNativeClip(owner,asset,clip);return clip;
}

export const nativeAnimationDragType='application/x-warlike-native-animation';
export function applyNativeAnimationDrop(project,owner,id,targetRig,{sourceRig=null,addState=false,x=60,y=120}={}){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id);
 if(!asset||!owner||!targetRig?.nodes)throw Error('Animation ou cible absente.');
 const modelId=owner.model3dId||owner.assetId,config=owner.animationRig||defaultAnimationRig();
 if(!modelId||config.clips.length>=32)throw Error('Modèle absent ou limite de 32 clips.');
 const name=uniqueAnimationName([...config.clips,...(targetRig.animations||[])],asset.clip.name);
 let clip;
 if(modelId===asset.modelId){clip=clone(asset.clip);clip.name=name;}
 else{
  if(!sourceRig?.nodes||!targetRig.skins?.length)throw Error('Rig source ou skin cible absent.');
  const missingSource=[...new Set(asset.clip.channels.map(c=>c.bone).filter(bone=>sourceRig.nodes.filter(n=>n.name===bone).length!==1))];
  if(missingSource.length)throw Error('Os source absent ou ambigu : '+missingSource.join(', ')+'. Transfert refusé.');
  // Compatible skeletons (same or canonical bone names): direct transfer,
  // keys preserved. Otherwise fall back to humanoid retargeting, which
  // refuses explicitly when required humanoid bones are missing.
  if(skeletonCompatibility(sourceRig,targetRig,asset.clip).compatible){
   clip=transferClipBetweenModels(sourceRig,targetRig,asset.clip,{name});
  }else{
   const compiled=compileSkeletalClip(sourceRig,asset.clip);
   clip=retargetHumanoidClip(sourceRig,targetRig,compiled,createHumanoidAvatar(sourceRig),config.avatar||createHumanoidAvatar(targetRig),{name,fps:Math.min(30,Math.floor(511/compiled.duration))});
  }
  clip.loop=asset.clip.loop!==false;
 }
 const missingTarget=[...new Set(clip.channels.map(c=>c.bone).filter(bone=>targetRig.nodes.filter(n=>n.name===bone).length!==1))];if(missingTarget.length)throw Error('Os cible absent ou ambigu : '+missingTarget.join(', ')+'. Transfert refusé, rien n’a été copié.');
 const next={...config,enabled:true,clips:[...config.clips,clip]};
 const errors=inspectAnimationRig(next);if(errors.length)throw Error(errors.join(' · '));
 let graph=null,item=null;
 if(addState){
  graph=owner.animatorGraph?clone(owner.animatorGraph):{enabled:true,entry:'main',states:[],transitions:[],layers:[],parameters:[]};
  if(graph.states.length>=32)throw Error('32 états Animator maximum.');
  let key=graph.states.length?'state-'+Date.now().toString(36):'main',i=2;while(graph.states.some(s=>s.id===key))key='state-'+Date.now().toString(36)+'-'+i++;
  item={id:key,name,clip:name,loop:clip.loop!==false,speed:1,duration:clip.duration,x,y,events:[]};graph.states.push(item);
  if(graph.states.length===1)graph.entry=key;
  const issues=inspectAnimatorGraph(graph);if(issues.length)throw Error(issues.join(' · '));
 }
 owner.animationRig=next;if(graph)owner.animatorGraph=graph;linkNativeClip(owner,asset,clip);
 return {clip,state:item};
}

function clipSignature(clip){return JSON.stringify(clip);}
function linkNativeClip(owner,asset,clip){
 const links=Array.isArray(owner.nativeAnimationLinks)?owner.nativeAnimationLinks:[];
 owner.nativeAnimationLinks=[...links.filter(l=>l.clipName!==clip.name),{assetId:asset.id,revision:asset.revision||1,clipName:clip.name,signature:clipSignature(clip)}];
}
export function renameNativeAnimationAsset(project,id,name){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id);
 if(!asset||typeof name!=='string'||!name.trim()||name.trim().length>160)throw Error('Nom ou animation invalide.');
 if(asset.clip.name===name.trim())return asset;
 asset.clip={...asset.clip,name:name.trim()};asset.revision=(asset.revision||1)+1;return asset;
}
export function removeNativeAnimationAsset(project,id){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id);if(!asset)return false;
 project.nativeAnimationAssets.splice(project.nativeAnimationAssets.indexOf(asset),1);return true;
}
export function nativeAnimationLinkStatus(project,owner,link){
 const asset=nativeAnimationAssets(project).find(a=>a.id===link.assetId),clip=owner.animationRig?.clips?.find(c=>c.name===link.clipName);
 if(!asset)return 'missing-asset';
 if(!clip)return 'missing-clip';
 if(clipSignature(clip)!==link.signature)return 'local-edit';
 return (asset.revision||1)===link.revision?'current':'outdated';
}
export function synchronizeNativeAnimationLink(project,owner,clipName,targetRig,{sourceRig=null}={}){
 const link=owner.nativeAnimationLinks?.find(l=>l.clipName===clipName);if(!link)throw Error('Référence absente.');
 const status=nativeAnimationLinkStatus(project,owner,link);if(status==='current')return false;
 if(status!=='outdated')throw Error('Synchronisation refusée : '+status);
 const config=owner.animationRig,index=config.clips.findIndex(c=>c.name===clipName);
 // Stage on a detached object. Keep the existing clip name and graph references.
 const staged={...owner,animationRig:{...config,clips:config.clips.filter((_,i)=>i!==index),playOnStart:false},nativeAnimationLinks:[]};
 const result=applyNativeAnimationDrop(project,staged,link.assetId,targetRig,{sourceRig});
 const clip={...result.clip,name:clipName},clips=[...config.clips];clips[index]=clip;
 const next={...config,clips},errors=inspectAnimationRig(next);if(errors.length)throw Error(errors.join(' · '));
 const graph=owner.animatorGraph?clone(owner.animatorGraph):null;
 if(graph){for(const state of graph.states)if(state.clip===clipName)state.duration=clip.duration;const issues=inspectAnimatorGraph(graph);if(issues.length)throw Error(issues.join(' · '));}
 owner.animationRig=next;if(graph)owner.animatorGraph=graph;
 linkNativeClip(owner,nativeAnimationAssets(project).find(a=>a.id===link.assetId),clip);return true;
}
export function updateNativeAnimationAsset(project,id,owner,clipName){
 const asset=nativeAnimationAssets(project).find(a=>a.id===id),clip=owner?.animationRig?.clips?.find(c=>c.name===clipName);
 if(!asset||!clip||(owner.model3dId||owner.assetId)!==asset.modelId)throw Error('Clip ou modèle source incompatible.');
 const candidate={...asset,revision:(asset.revision||1)+1,clip:{...clone(clip),name:asset.clip.name}};
 const issues=validateNativeAnimationAsset(candidate);if(issues.length)throw Error(issues.join(' · '));
 Object.assign(asset,candidate);return asset;
}

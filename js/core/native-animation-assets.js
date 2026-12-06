// Project-owned, immutable-by-assignment skeletal clip snapshots.
import {defaultAnimationRig,inspectAnimationRig} from './skeletal-animation.js';
import {uniqueAnimationName} from './animation-library.js';
const clone=v=>structuredClone(v);
export const nativeAnimationSchema='warlike.animation.asset.v1';
export function validateNativeAnimationAsset(a){
 if(!a||a.schema!==nativeAnimationSchema||typeof a.id!=='string'||!/^clip-[a-zA-Z0-9_-]{1,74}$/.test(a.id)||typeof a.modelId!=='string'||!a.modelId||a.modelId.length>240)return ['Ressource animation invalide.'];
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
 const asset={schema:nativeAnimationSchema,id,modelId,clip:clone(clip)};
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
 owner.animationRig=next;return clip;
}

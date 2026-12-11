import {colliderGeometry3d,MIN_AUTO_COLLIDER_SIZE_3D} from './collider-3d.js';
import {setHierarchySize3d} from './local-transform-editor.js';
import {affineCorrection3d,placementSupport3d,updateEditorEntityHierarchy3d} from './scene-graph-v2.js';
const axes={width:0,height:1,depth:2};
const advancedColliders=['boxCollider','sphereCollider','capsuleCollider','meshCollider','characterController','wheelCollider'];
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
export const modelDimensionMetres3d=o=>[o.w/64,o.h/64,(o.depth3d??o.h)/64];
// Used by asynchronous authoring commands to reject a stale loaded-model request.
export const modelCalibrationSignature3d=o=>JSON.stringify([o.id,o.model3dId,o.assetId,o.parentId,o.x,o.y,o.elevation3d,o.w,o.h,o.depth3d,o.rotation,o.rotationX3d,o.rotationZ3d,o.worldMatrix3d,o.matrixReference3d,o.collider3d,o.collision3d,...advancedColliders.map(k=>o[k])]);
/** Authoring only. Returns a cloned scene; rejected requests never mutate input. */
export function calibrateModelScene3d(entities,id,geometry,{axis='longest',metres,enableCollider=true}={}){
 if(!Array.isArray(entities)||!Number.isSafeInteger(id)||entities.filter(o=>o.id===id).length!==1)throw Error('Modèle absent ou identifiant ambigu.');
 const source=entities.find(o=>o.id===id),size=geometry?.normalizedSize;
 if(!source.model3dId||source.meshShape!=='glb')throw Error('Sélectionne un modèle GLB.');
 if(!['longest',...Object.keys(axes)].includes(axis)||!Number.isFinite(metres)||metres<.01||metres>10000||typeof enableCollider!=='boolean')throw Error('Dimension requise : de 0,01 à 10 000 mètres.');
 if(!Array.isArray(size)||size.length!==3||!size.every(v=>Number.isFinite(v)&&v>=0)||!size.some(v=>v>0)||!geometry.parts?.length)throw Error('Géométrie GLB indisponible.');
 if(!modelDimensionMetres3d(source).every(v=>Number.isFinite(v)&&v>0)||![source.x,source.y,source.elevation3d??0].every(Number.isFinite))throw Error('Transform du modèle invalide.');
 if(advancedColliders.some(k=>source[k]&&source[k].enabled!==false))throw Error('Le modèle possède un autre collider actif. Ajuste ce composant ou désactive-le avant de créer la boîte englobante.');
 const correction=affineCorrection3d(source);
 if(correction?.some((v,i)=>Math.abs(v-identity[i])>1e-7))throw Error('Cette transformation affine doit être calibrée avec son collider affine existant.');
 for(const part of geometry.parts){if(!part.vertices?.length||part.vertices.length%6||!part.vertices.every(Number.isFinite))throw Error('Sommets du modèle invalides.');}
 const reference=axis==='longest'?Math.max(...size):size[axes[axis]];
 if(!(reference>0))throw Error('Cet axe du modèle est plat : choisis un axe non nul ou la dimension maximale.');
 const dimensions=size.map(v=>v/reference*metres);
 if(dimensions.some(v=>!Number.isFinite(v)||v<0||v>10000))throw Error('Dimensions résultantes hors limites.');
 if(enableCollider&&dimensions.some(v=>v<MIN_AUTO_COLLIDER_SIZE_3D))throw Error('Boîte automatique : chaque dimension doit mesurer au moins 0,015625 m. Augmente la taille ou laisse la boîte désactivée.');
 const autoBox=source.collision3d!==false&&source.collider3d?.enabled!==false&&source.collider3d?.shape==='box'&&['width','height','depth','offsetX','offsetY','offsetZ'].every(k=>source.collider3d[k]===0);
 const oldCollider=autoBox?colliderGeometry3d(source):null;
 const next=structuredClone(entities),object=next.find(o=>o.id===id),oldSupport=placementSupport3d(source,[0,1,0],oldCollider?{box:oldCollider}:geometry);
 const centerX=source.x+source.w/2,centerZ=source.y+(source.depth3d??source.h)/2;
 const bottom=(source.elevation3d||0)+source.h/128+oldSupport.minimum;
 // A flat source axis has no geometry to resize. Keep the existing authoring
 // handle extent; rendered vertices and returned source dimensions stay flat.
 const authored=modelDimensionMetres3d(source);
 setHierarchySize3d(next,object,Object.fromEntries(['w','h','depth3d'].map((key,i)=>[key,(size[i]===0?authored[i]:dimensions[i])*64])));
 const support=placementSupport3d(object,[0,1,0],enableCollider?{}:geometry);
 object.x=centerX-object.w/2;object.y=centerZ-object.depth3d/2;
 object.elevation3d=bottom-object.h/128-support.minimum;
 // Zero dimensions use the existing automatic visual-bounds contract. Future
 // Transform scaling therefore also scales the collider without stale overrides.
 object.collider3d={...object.collider3d,enabled:enableCollider,shape:'box',width:0,height:0,depth:0,radius:0,offsetX:0,offsetY:0,offsetZ:0};
 object.collision3d=enableCollider;
 updateEditorEntityHierarchy3d(next,{worldOverrideIds:new Set([id])});
 return {entities:next,dimensionsMetres:dimensions};
}

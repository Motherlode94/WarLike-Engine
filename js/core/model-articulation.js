// @ts-check
/**
 * Splits a model made of independent parts into GameObjects: the object keeps its id, scripts, physics and place and
 * becomes the base; each moving part becomes a child whose Transform turns about its own pivot.
 * Driven by data only: catalogue models whose `articulation.of` is the model of the object say which part they are,
 * what they hang from, and where. Nothing here decides when or how a part moves: that is the project's code.
 */
import {updateEditorEntityHierarchy3d} from './scene-graph-v2.js';

/** @typedef {{of:string,role:string,label:string,parent:string|null,offset:number[],size:number[],axis:string|null}} Articulation */

/** The parts of a model, base first, each after its parent. Empty when the model has none. @param {string} modelId @param {any[]} models */
export function articulationParts(modelId,models){
 const own=models.filter(m=>m?.articulation?.of===modelId),ordered=own.filter(m=>m.articulation.parent===null);
 if(ordered.length!==1)return [];
 for(let i=0;i<ordered.length;i++)ordered.push(...own.filter(m=>m.articulation.parent===ordered[i].articulation.role&&!ordered.includes(m)));
 return ordered.length===own.length?ordered:[];
}
/** @param {any} entity */
const modelOf=entity=>entity?.model3dId||entity?.assetId||'';
/** @param {any} entity @param {any[]} models */
export const canSeparateParts=(entity,models)=>!!entity&&entity.type==='mesh3d'&&articulationParts(modelOf(entity),models).length>1;

/**
 * Splits `entity` in place and adds its parts to `entities`. A resized, turned, repainted or parented model keeps its look.
 * @param {any} entity @param {any[]} entities @param {number} nextId @param {any[]} models
 * @returns {{nextId:number,created:any[]}}
 */
export function separateModelParts(entity,entities,nextId,models){
 const parts=articulationParts(modelOf(entity),models);
 if(!canSeparateParts(entity,models)||!entities.includes(entity))throw Error('Ce modèle n’a pas de pièces séparables.');
 if(!Number.isSafeInteger(nextId)||nextId<=0||entities.some(o=>o.id>=nextId&&o.id<nextId+parts.length))throw Error('Identifiant de pièce invalide.');
 const base=parts[0],/** @type {number[]} */size=base.articulation.size;
 // The base has the bounds of the full model: its Transform, Collider and size stay as they are.
 const scale=[entity.w,entity.h,entity.depth3d??entity.h].map((v,i)=>(Number.isFinite(v)&&v>0?v/64:size[i])/size[i]);
 const created=[],/** @type {Map<string,any>} */byRole=new Map([[base.articulation.role,entity]]);
 for(const part of parts.slice(1)){
  const a=/** @type {Articulation} */(part.articulation),parent=byRole.get(/** @type {string} */(a.parent)),[w,h,d]=a.size.map((v,i)=>v*scale[i]*64);
  /** @type {any} */
  const child={id:nextId++,name:a.label,type:'mesh3d',assetId:part.id,model3dId:part.id,meshShape:'glb',parentId:parent.id,x:0,y:0,w,h,depth3d:d,elevation3d:0,rotation:0,color:entity.color||'#ffffff',
   animationAuto:false,animationPreview:false,collision3d:false,
   // Pivot to pivot, in the frame of the parent.
   localMatrix3d:[1,0,0,0,0,1,0,0,0,0,1,0,...a.offset.map((v,i)=>v*scale[i]),1],localSpace3d:'pivot-yxz'};
  for(const key of ['materialColors','materialMetallic','materialRoughness','materialId','materialAssetId','castShadows','receiveShadows','layer','visible','enabled'])if(entity[key]!==undefined)child[key]=structuredClone(entity[key]);
  byRole.set(a.role,child);created.push(child);
 }
 entity.assetId=base.id;entity.model3dId=base.id;
 entities.push(...created);updateEditorEntityHierarchy3d(entities);
 return {nextId,created};
}

// Procedural models on scene objects: an object made from a recipe keeps it in `proceduralModel`
// ({recipe, values}). Changing a value rebuilds its GLB model and keeps the object standing where it was
// (same centre on the ground, real size in metres). Used by the editor window, WarScript (Procedural.*) and
// Blueprint (« Modèle procédural · Régler un paramètre »). Changes made while the game runs are undone at Stop,
// like any other change of the scene.
import {buildProceduralMesh,proceduralMeshToGlb,validateRecipe,recipeValues} from './procedural-mesh.js';
import {registerLocalModel,forgetSessionModel} from '../assets/real-models-3d.js';

// Same recipe and values → same model (no new GLB when a script sets the same value every frame).
// Models built here live for the session: a model leaves the cache when 64 newer ones were built, and is
// released (list, geometry, GPU buffers) once no object built here still uses it.
const built=new Map();
const MAX_BUILT=64;
const users=new Map();// model id → objects using it (set by applyProceduralModel)
const cachedIds=()=>new Set([...built.values()].map(b=>b.asset.id));
function release(/** @type {string} */id){if(!users.get(id)&&!cachedIds().has(id)){users.delete(id);forgetSessionModel(id)}}
/** The procedural data of an object, checked, or null. @param {any} o */
export function proceduralModelOf(o){
 const data=o?.proceduralModel;if(!data||typeof data!=='object')return null;
 try{return {recipe:validateRecipe(data.recipe),values:recipeValues(data.recipe,data.values||{})}}catch{return null}
}
/** Builds (or reuses) the model of a recipe with these values: {asset, mesh}. @param {any} recipe @param {Record<string,number>} values */
export function proceduralModelAsset(recipe,values,{name=recipe.name}={}){
 const key=JSON.stringify([recipe,values]);if(built.has(key))return built.get(key);
 const mesh=buildProceduralMesh(recipe,values),glb=proceduralMeshToGlb(mesh,{recipe,name});
 const asset=registerLocalModel(new File([glb],'procedural.glb',{type:'model/gltf-binary'}),{license:'Généré dans WarLike (recette procédurale)'});
 asset.name=name;asset.category=recipe.category||'Props';asset.sessionOnly=true;
 const result={asset,mesh};built.set(key,result);
 if(built.size>MAX_BUILT){const [oldest,entry]=built.entries().next().value;built.delete(oldest);release(entry.asset.id)}
 return result;
}
/** Gives an object a generated model of its real size, standing on the same spot. @param {any} o @param {{asset:any,mesh:any}} made */
export function applyProceduralModel(o,made){
 const cx=(Number(o.x)||0)+(Number(o.w)||0)/2,cz=(Number(o.y)||0)+(Number(o.depth3d??o.h)||0)/2,size=made.mesh.bounds.size;
 o.w=Math.max(4,size[0]*64);o.h=Math.max(4,size[1]*64);o.depth3d=Math.max(4,size[2]*64);o.x=cx-o.w/2;o.y=cz-o.depth3d/2;
 const previous=o.model3dId;
 o.model3dId=made.asset.id;o.meshShape='glb';
 if(made.asset.sessionOnly)users.set(made.asset.id,(users.get(made.asset.id)||0)+1);
 if(previous&&previous!==made.asset.id&&users.has(previous)){users.set(previous,users.get(previous)-1);release(previous)}
 o.proceduralModel={...o.proceduralModel,values:made.mesh.values};
 return o;
}
/** Changes one parameter of a procedural object and rebuilds its model. Returns the value kept (clamped). @param {any} o @param {string} param @param {number} value */
export function setProceduralValue(o,param,value){
 const data=proceduralModelOf(o);if(!data)throw Error((o?.name||'Objet')+' n’est pas un modèle procédural.');
 if(!data.recipe.params.some(p=>p.id===param))throw Error('Paramètre inconnu de « '+data.recipe.name+' » : '+param);
 const values=recipeValues(data.recipe,{...data.values,[param]:Number(value)});
 if(values[param]===data.values[param]&&o.model3dId)return values[param];
 applyProceduralModel(o,proceduralModelAsset(data.recipe,values));return values[param];
}
/** The current value of a parameter of a procedural object. @param {any} o @param {string} param */
export function getProceduralValue(o,param){
 const data=proceduralModelOf(o);if(!data)throw Error((o?.name||'Objet')+' n’est pas un modèle procédural.');
 if(!Object.hasOwn(data.values,param))throw Error('Paramètre inconnu de « '+data.recipe.name+' » : '+param);
 return data.values[param];
}

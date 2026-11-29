// Inspector component order (Unity: drag a component header to reorder it).
// Pure helpers; the order is stored in the existing `inspectorOrder` list.
export function reorderKeys(keys,moved,target,placement='before'){
 if(!Array.isArray(keys)||moved===target||!keys.includes(moved)||!keys.includes(target))return keys?[...keys]:[];
 const rest=keys.filter(key=>key!==moved),index=rest.indexOf(target)+(placement==='after'?1:0);
 rest.splice(index,0,moved);return rest;
}
// Material document → object (Unity: drag a Material onto a GameObject).
const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
const unit=value=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):null;
export function materialPatch(data){
 if(!data||typeof data!=='object'||!hex(data.color))return null;
 const patch={color:data.color.toLowerCase(),colorCustomized:true},roughness=unit(data.roughness),metallic=unit(data.metallic);
 if(roughness!==null)patch.materialRoughness=Math.max(.04,roughness);if(metallic!==null)patch.materialMetallic=metallic;
 return patch;
}
export function applyMaterialToEntity(entity,data){
 const patch=materialPatch(data);if(!entity||!patch)return false;
 if(Object.entries(patch).every(([key,value])=>entity[key]===value))return false;
 Object.assign(entity,patch);return true;
}

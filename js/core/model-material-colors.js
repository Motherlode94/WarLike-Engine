// @ts-check
// Per-material colours on a 3D model: an entity may carry materialColors = {"<material name>": "#rrggbb"}.
// A model keeps the names of its glTF materials, so one model can be recoloured part by part: a uniform,
// a car body, a team stripe. Absent or empty, nothing changes (existing projects are untouched).
// A catalogue entry may offer named sets, materialPalettes = {"desert": {"Camo1": "#c0a777", …}}.
const HEX=/^#[0-9a-f]{6}$/i,RESERVED=['__proto__','prototype','constructor'];
export const MAX_MATERIAL_COLORS=64;
/** @param {any} name */
export const materialName=name=>{const text=typeof name==='string'?name.trim().slice(0,80):'';return text&&!RESERVED.includes(text)?text:''};
/** The name a part answers to: its glTF material name, or "Matériau N" when the file gave none. @param {any} material @param {any} index */
export const partMaterialName=(material,index)=>materialName(material?.name)||'Matériau '+(Number.isInteger(index)?index:0);

/** Keeps valid entries only; null when nothing is left. @param {any} value @returns {Record<string,string>|null} */
export function normalizeMaterialColors(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 /** @type {Record<string,string>} */const out={};let count=0;
 for(const [key,color] of Object.entries(value)){const name=materialName(key);if(!name||typeof color!=='string'||!HEX.test(color)||count>=MAX_MATERIAL_COLORS)continue;if(!Object.hasOwn(out,name))count++;out[name]=color.toLowerCase()}
 return count?out:null;
}
/** @param {any} entity @param {any} name @param {any} color @returns {boolean} false when the name or the colour is invalid */
export function setMaterialColor(entity,name,color){
 const key=materialName(name);if(!entity||!key||typeof color!=='string'||!HEX.test(color))return false;
 const current=normalizeMaterialColors(entity.materialColors)||{};if(!Object.hasOwn(current,key)&&Object.keys(current).length>=MAX_MATERIAL_COLORS)return false;
 entity.materialColors={...current,[key]:color.toLowerCase()};return true;
}
/** Without a name: every material goes back to the model's own colour. @param {any} entity @param {any} [name] */
export function clearMaterialColors(entity,name){
 if(!entity)return;if(name===undefined){delete entity.materialColors;return}
 const current=normalizeMaterialColors(entity.materialColors)||{};delete current[materialName(name)];
 if(Object.keys(current).length)entity.materialColors=current;else delete entity.materialColors;
}
/** Applies a set of colours on top of the current ones. @param {any} entity @param {any} palette @returns {number} how many colours were applied */
export function applyMaterialPalette(entity,palette){
 const colors=normalizeMaterialColors(palette);if(!entity||!colors)return 0;let applied=0;
 for(const [name,color] of Object.entries(colors))if(setMaterialColor(entity,name,color))applied++;return applied;
}
/** The named sets a catalogue entry offers. @param {any} asset @returns {Record<string,Record<string,string>>} */
export function assetMaterialPalettes(asset){
 /** @type {Record<string,Record<string,string>>} */const out={};const source=asset?.materialPalettes;if(!source||typeof source!=='object'||Array.isArray(source))return out;
 for(const [key,palette] of Object.entries(source).slice(0,32)){const name=materialName(key),colors=normalizeMaterialColors(palette);if(name&&colors)out[name]=colors}return out;
}
const toLinear=(/** @type {number} */c)=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4),toSrgb=(/** @type {number} */c)=>c<=.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055;
/** glTF base colours are linear; the hex written by a person is sRGB. @param {string} hex @param {number} [alpha] */
export const hexToLinear=(hex,alpha=1)=>[1,3,5].map(i=>toLinear(parseInt(hex.slice(i,i+2),16)/255)).concat(alpha);
/** @param {ArrayLike<number>} color */
export const linearToHex=color=>'#'+[0,1,2].map(i=>Math.round(Math.max(0,Math.min(1,toSrgb(Number(color[i])||0)))*255).toString(16).padStart(2,'0')).join('');
/** Materials of a loaded model, in file order: [{name, color (the model's own, as hex), parts}]. @param {any} geometry */
export function modelMaterials(geometry){
 /** @type {Map<string,{name:string,color:string,parts:number}>} */const found=new Map();
 for(const part of geometry?.parts||[]){const name=materialName(part?.materialName);if(!name)continue;const item=found.get(name);if(item)item.parts++;else found.set(name,{name,color:linearToHex(part.color||[1,1,1,1]),parts:1})}
 return [...found.values()];
}
/** @type {Map<string,number[]>} */const linearCache=new Map();
/**
 * The colour to draw a model part with, or null to keep the usual rule (the part's own colour, or the
 * entity tint). Called for every part of every frame: no allocation once a colour has been seen.
 * @param {any} entity @param {any} part @returns {number[]|null}
 */
export function materialColorOverride(entity,part){
 const colors=entity?.materialColors,name=part?.materialName;if(!colors||typeof colors!=='object'||typeof name!=='string'||!Object.hasOwn(colors,name))return null;
 const hex=colors[name];if(typeof hex!=='string'||!HEX.test(hex))return null;
 const alpha=Number.isFinite(part.color?.[3])?part.color[3]:1,key=hex.toLowerCase()+alpha;let value=linearCache.get(key);
 if(!value){if(linearCache.size>512)linearCache.clear();value=hexToLinear(hex,alpha);linearCache.set(key,value)}
 return value;
}
/** WarScript, JavaScript and TypeScript: Materials.SetColor("Nom", "#rrggbb"), Materials.Clear(["Nom"]), Materials.ApplyPalette("nom"). */
export const materialScriptMethods=Object.freeze(['SetColor','Clear','ApplyPalette']);
/** @param {any} entity @param {string} method @param {any[]} args @param {(entity:any)=>any} [assetOf] the catalogue entry of the entity's model */
export function callMaterialsScript(entity,method,args,assetOf=()=>null){
 switch(method){
  case 'SetColor':if(args.length!==2||!setMaterialColor(entity,args[0],args[1]))throw Error('Materials.SetColor attend un nom de matériau et une couleur "#rrggbb".');return null;
  case 'Clear':if(args.length>1||args.length===1&&!materialName(args[0]))throw Error('Materials.Clear attend un nom de matériau, ou rien pour tout rétablir.');clearMaterialColors(entity,args.length?args[0]:undefined);return null;
  case 'ApplyPalette':{if(args.length!==1||!materialName(args[0]))throw Error('Materials.ApplyPalette attend un nom de palette.');
   const palette=assetMaterialPalettes(assetOf(entity))[materialName(args[0])];if(!palette)throw Error('Palette inconnue pour ce modèle : '+materialName(args[0]));applyMaterialPalette(entity,palette);return null}
  default:throw Error('Materials.'+method+' n’existe pas.');
 }
}

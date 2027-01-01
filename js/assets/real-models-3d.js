import {loadRemoteAsset} from './remote-asset-cache.js';
import {MAX_IMPORTED_GLB_BYTES} from './model-capacity.js';
import {packageGlb,imageResource} from './glb-package.js';
import {packagedModels3d} from './imported-models-3d.js';
import {readAnimationRig,normalMatrix3,transformNormal as applyNormal} from '../core/gltf-animation.js';
import {partMaterialName} from '../core/model-material-colors.js';
import {mergeOpaqueParts3d} from '../core/instancing-3d.js';
import {bindSharedAnimationRig,sharedAnimationSource} from '../core/shared-animation-source.js';
import {warlikeRegistryModels3d} from './warlike-collection-index.js';
// WarLike static glTF 2.0 GLB mesh loader. No eval, scripts or external binary executables.
// Supports embedded GLB, node hierarchy/TRS, material baseColorFactor, triangle indices.
// The three bundled CC0 libraries (about 5 MB of catalog) are inserted at the front by
// ensureBundledModels(); the WarLike and Khronos reference models are always present.
export const realModels3d=[...warlikeRegistryModels3d,
 {id:'real-specular-test',name:'Specular Material Test',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/SpecularTest/glTF-Binary/SpecularTest.glb',license:'CC-BY-4.0 • Ed Mackey'},
 {id:'real-normal-tangent-test',name:'Normal Map Geometry Reference',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/NormalTangentTest/glTF-Binary/NormalTangentTest.glb',license:'CC0 • Ed Mackey'},
 {id:'real-texture-coordinate-test',name:'Textured Geometry Reference',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/TextureCoordinateTest/glTF-Binary/TextureCoordinateTest.glb',license:'CC0 • Ed Mackey'},
 {id:'real-transmission-test',name:'Transmission Material Test',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/TransmissionTest/glTF-Binary/TransmissionTest.glb',license:'CC0 • Adobe'},
 {id:'real-clear-coat-car-paint',name:'Clear Coat Car Paint — material reference',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ClearCoatCarPaint/glTF-Binary/ClearCoatCarPaint.glb',license:'CC0 • Eric Chadwick'},
 {id:'real-pot-of-coals',name:'Pot of Coals',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/PotOfCoals/glTF-Binary/PotOfCoals.glb',license:'CC-BY-4.0 • Darmstadt Graphics Group'},

 {id:'real-iridescent-dish-with-olives',name:'Dish With Olives',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/IridescentDishWithOlives/glTF-Binary/IridescentDishWithOlives.glb',license:'CC-BY-4.0 • Wayfair'},

 {id:'real-morph-primitives-test',name:'Morph Primitives Test',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MorphPrimitivesTest/glTF-Binary/MorphPrimitivesTest.glb',license:'CC-BY-4.0 • ft-lab'},

 {id:'real-animated-morph-cube',name:'Animated Morph Cube',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AnimatedMorphCube/glTF-Binary/AnimatedMorphCube.glb',license:'CC0 • Microsoft • morph non animé'},

 {id:'real-materials-variants-shoe',name:'Materials Variants Shoe',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb',license:'CC-BY-4.0 • Shopify'},

 {id:'real-sheen-chair',name:'Sheen Chair',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/SheenChair/glTF-Binary/SheenChair.glb',license:'CC0 • Wayfair'},

 {id:'real-barramundi-fish',name:'Barramundi Fish',category:'Characters',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BarramundiFish/glTF-Binary/BarramundiFish.glb',license:'CC0 • Microsoft'},

 {id:'real-rigged-figure',name:'Rigged Figure — vrai personnage GLB',category:'Characters',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/RiggedFigure/glTF-Binary/RiggedFigure.glb',license:'CC-BY-4.0 • Cesium • animations non prises en charge'},
 {id:'real-avocado',name:'Avocado — objet 3D',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb',license:'CC0 • Microsoft'},
 {id:'real-water-bottle',name:'Water Bottle — objet PBR',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb',license:'CC0 • Microsoft'},
 {id:'real-cesium-milk-truck',name:'Cesium Milk Truck — véhicule GLB',category:'Vehicles',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMilkTruck/glTF-Binary/CesiumMilkTruck.glb',license:'CC-BY-4.0 • Cesium • logo Cesium présent'},
 {id:'real-cesium-man',name:'Cesium Man',category:'Characters',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',license:'CC-BY-4.0 • Cesium'},
 {id:'real-fox',name:'Fox',category:'Characters',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb',license:'Consulter la licence du modèle • Khronos'},
 {id:'real-duck',name:'Duck',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Duck/glTF-Binary/Duck.glb',license:'Consulter la licence du modèle • Khronos'},
 {id:'real-lantern',name:'Lantern',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Lantern/glTF-Binary/Lantern.glb',license:'Consulter la licence du modèle • Khronos'},
 {id:'real-boombox',name:'BoomBox',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BoomBox/glTF-Binary/BoomBox.glb',license:'Consulter la licence du modèle • Khronos'},
 {id:'real-toycar',name:'Toy Car',category:'Vehicles',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ToyCar/glTF-Binary/ToyCar.glb',license:'Consulter la licence du modèle • Khronos'},
 {id:'real-antique-camera',name:'Antique Camera',category:'Props',shape:'glb',scale:1,url:'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/AntiqueCamera/glTF-Binary/AntiqueCamera.glb',license:'Consulter la licence du modèle • Khronos'}
];
export const importedModels3d=new Map(packagedModels3d.map(asset=>[asset.id,asset]));
const modelCache=new Map();
// Pose sampling must never start an asset download or retain an evicted mesh.
const resolvedGeometry=new WeakMap();
/** @param {string} id */
export const loadedModelGeometry=id=>resolvedGeometry.get(modelCache.get(id));
const maxBytes=MAX_IMPORTED_GLB_BYTES;
export function registerLocalModel(file,{id=null,license='Fichier local, licence à vérifier'}={}){
 if(!file||!/.glb$/i.test(file.name))throw Error('Format requis : .glb (glTF binaire).');
 if(file.size>maxBytes)throw Error('Fichier trop volumineux (maximum 64 Mo).');
 if(id!==null&&!/^library-[a-f0-9]{24}$/.test(id))throw Error('Identifiant de modèle Library invalide.');
 const modelId=id||'local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
 const item={id:modelId,name:file.name.replace(/\.glb$/i,''),category:'Imported 3D',shape:'glb',license,file};
 importedModels3d.set(modelId,item);return item;
}
/** Import an external GLB into the current project session. Remote hosts must permit CORS. */
export async function registerRemoteModel(address,{category='Imported 3D',license='Licence à vérifier'}={}){
 let url;
 try{url=new URL(String(address).trim())}catch{throw Error('URL de modèle invalide')}
 if(url.protocol!=='https:'||!url.pathname.toLowerCase().endsWith('.glb')||url.username||url.password)throw Error('Lien HTTPS direct vers un fichier .glb requis');
 const response=await fetch(url.href,{mode:'cors',credentials:'omit',redirect:'follow'});
 if(!response.ok)throw Error('Téléchargement GLB : HTTP '+response.status);
 const declared=Number(response.headers.get('content-length')||0);
 if(declared>maxBytes)throw Error('Modèle trop volumineux (64 Mo maximum)');
 const chunks=[];let loaded=0;
 if(response.body){
  const reader=response.body.getReader();
  try{while(true){const {done,value}=await reader.read();if(done)break;loaded+=value.byteLength;if(loaded>maxBytes){await reader.cancel();throw Error('Modèle trop volumineux (64 Mo maximum)')}chunks.push(value)}}
  finally{reader.releaseLock()}
 }else{
  const data=new Uint8Array(await response.arrayBuffer());loaded=data.byteLength;if(loaded>maxBytes)throw Error('Modèle trop volumineux (64 Mo maximum)');chunks.push(data);
 }
 const bytes=new Uint8Array(loaded);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 const packed=await packageGlb(bytes.buffer,async uri=>{const address=new URL(uri,url);if(address.protocol!=='https:'&&!/^data:image\/(png|jpeg|webp);base64,/i.test(uri))throw Error('URL de texture non autorisée.');return imageResource(await fetch(address.href,{mode:'cors',credentials:'omit'}));});
 await parseGlbAsync(packed,{validateOnly:true});
 const name=decodeURIComponent(url.pathname.split('/').pop()||'external.glb');
 const file=new File([packed],name,{type:'model/gltf-binary'});
 const model=registerLocalModel(file);
 model.category=['Characters','Monsters','Vehicles','Weapons','Props','Buildings','Imported 3D'].includes(category)?category:'Imported 3D';
 model.license=license;
 model.sourceUrl=url.href;
 return model;
}
const bundledModelLookup=new Map(realModels3d.map(asset=>[asset.id,asset]));
// Bundled model catalogs, loaded on demand. The editor and the tools load them before
// anything else runs (top-level await below); the game player (play.html, exported
// games) sets globalThis.__WARLIKE_RUNTIME__ and loads them only when a game needs them.
// An exported game ships only the models its scenes use (see gameBuildModelCatalog).
const bundledCatalogs=[
 ()=>import('./free-game-assets.js').then(module=>module.freeModels3d),
 ()=>import('./quaternius-game-assets.js').then(module=>module.quaterniusModels3d),
 ()=>import('./kaykit-game-assets.js').then(module=>module.kaykitModels3d)
];
let bundledLoad=null,bundledReady=false;
const partialModels=new Set();
// Catalog LOD files become hidden synthetic models (<id>-lod1/2) resolvable
// by ensureModel, without polluting the library list (+598 entries). They
// load on demand only; masters keep sockets, hit geometry and animation.
const registerCatalogLods=asset=>{
 for(const lod of Array.isArray(asset?.lods)?asset.lods:[]){
  if(!lod||![1,2].includes(lod.level)||typeof lod.url!=='string'||!lod.url.startsWith('./assets/')||lod.url.includes('..'))continue;
  const id=asset.id+'-lod'+lod.level;
  if(!bundledModelLookup.has(id))bundledModelLookup.set(id,{id,shape:'glb',url:lod.url,category:asset.category,name:(asset.name||asset.id)+' LOD'+lod.level,lodOf:asset.id,lodLevel:lod.level});
 }
};
const insertBundledModels=lists=>{
 if(bundledReady)return;
 // Entries registered one by one for a live game are replaced by the full libraries.
 if(partialModels.size){for(let i=realModels3d.length-1;i>=0;i--)if(partialModels.has(realModels3d[i]))realModels3d.splice(i,1);partialModels.clear()}
 realModels3d.splice(0,0,...lists.flat());
 bundledModelLookup.clear();for(const asset of realModels3d){bundledModelLookup.set(asset.id,asset);registerCatalogLods(asset)}
 bundledReady=true;
};
/** Loads the bundled model catalogs once. Resolves when realModels3d is complete. */
export function ensureBundledModels(){
 bundledLoad??=Promise.all(bundledCatalogs.map(load=>load())).then(insertBundledModels).catch(error=>{bundledLoad=null;throw error});
 return bundledLoad;
}
export const bundledModelsReady=()=>bundledReady;
/**
 * Registers only the catalog entries a game uses (sent by the editor with a live game),
 * instead of loading the whole libraries.
 * @param {Array<Record<string,any>>} [models]
 */
export function registerBundledModels(models=[]){
 if(bundledReady||!Array.isArray(models))return;
 for(const asset of models){
  if(!asset||typeof asset.id!=='string'||asset.shape!=='glb'||typeof asset.url!=='string'||!asset.url.startsWith('./assets/')||asset.url.includes('..'))continue;
  if(bundledModelLookup.has(asset.id))continue;
  realModels3d.unshift(asset);partialModels.add(asset);bundledModelLookup.set(asset.id,asset);registerCatalogLods(asset);
 }
}
if(!globalThis.__WARLIKE_RUNTIME__)await ensureBundledModels();
// Exported catalog entries override built-in remote links so packaged games load
// their locally bundled GLB rather than fetching the original URL.
export const model3dById=id=>importedModels3d.get(id)||bundledModelLookup.get(id)||null;
// Models made while the game runs (procedural models) can be released: the session list and the geometry
// cache forget them, and the viewers that registered a listener free their GPU buffers.
const forgottenListeners=new Set();
/** @param {(id:string)=>void} listener */
export function onModelForgotten(listener){forgottenListeners.add(listener);return ()=>forgottenListeners.delete(listener)}
/** Forgets a model registered in this session (never a bundled or persisted one). @param {string} id */
export function forgetSessionModel(id){if(!importedModels3d.get(id)?.sessionOnly)return false;importedModels3d.delete(id);modelCache.delete(id);for(const listener of forgottenListeners){try{listener(id)}catch{}}return true}
const identity=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mul=(a,b)=>{const o=new Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const transform=(m,p,w=1)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12]*w,m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13]*w,m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]*w];
// Inverse transpose of the node's linear transform, including nonuniform scale.
export const transformNormal=(m,n)=>applyNormal(normalMatrix3(m),...n);
const matrixFromNode=node=>{
 if(node.matrix?.length===16)return node.matrix;
 const [x,y,z,w]=node.rotation||[0,0,0,1],s=node.scale||[1,1,1],t=node.translation||[0,0,0];
 return [(1-2*(y*y+z*z))*s[0],(2*(x*y+z*w))*s[0],(2*(x*z-y*w))*s[0],0,
 (2*(x*y-z*w))*s[1],(1-2*(x*x+z*z))*s[1],(2*(y*z+x*w))*s[1],0,
 (2*(x*z+y*w))*s[2],(2*(y*z-x*w))*s[2],(1-2*(x*x+y*y))*s[2],0,t[0],t[1],t[2],1];
};
const types={5120:{size:1,method:'getInt8'},5121:{size:1,method:'getUint8'},5122:{size:2,method:'getInt16'},5123:{size:2,method:'getUint16'},5125:{size:4,method:'getUint32'},5126:{size:4,method:'getFloat32'}};
function readAccessor(json,binary,index){
 const a=json.accessors?.[index],v=json.bufferViews?.[a?.bufferView],type=types[a?.componentType];
 if(!a||!v||!type||a.sparse)throw Error('Accessor glTF non pris en charge');
 if(v.buffer!==undefined&&v.buffer!==0)throw Error('GLB externe non pris en charge');
 const count=({SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16})[a.type];
 if(!count||!Number.isSafeInteger(a.count)||a.count<1||a.count>3000000)throw Error('Données GLB invalides');
 const stride=v.byteStride||type.size*count,offset=(v.byteOffset||0)+(a.byteOffset||0);
 if(!Number.isSafeInteger(stride)||!Number.isSafeInteger(offset)||offset<0||stride<type.size*count||(a.byteOffset||0)+(a.count-1)*stride+type.size*count>v.byteLength||offset+(a.count-1)*stride+type.size*count>binary.byteLength)throw Error('Buffer GLB incomplet');
 const dv=new DataView(binary.buffer,binary.byteOffset,binary.byteLength),out=[];
 for(let i=0;i<a.count;i++)for(let j=0;j<count;j++){let value=dv[type.method](offset+i*stride+j*type.size,true);if(a.normalized&&a.componentType!==5126){const maximum=({5120:127,5121:255,5122:32767,5123:65535,5125:4294967295})[a.componentType];value=Math.max(-1,value/maximum)}if(!Number.isFinite(value))throw Error('Valeur GLB non finie');out.push(value)}
 // Accessor count is the number of elements, not the number of components
 // per element (POSITION is VEC3 even when the mesh has thousands of vertices).
 return {data:out,count:a.count,components:count};
}
// Images carried as data URIs are self-contained just like image bufferViews.
export function embeddedGlbImage(uri){
 const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]*={0,2})$/i.exec(uri||'');
 if(!match)throw Error('Image GLB intégrée invalide : PNG, JPEG ou WebP en base64 requis');
 let binary;try{binary=atob(match[2])}catch{throw Error('Image GLB : base64 invalide')}
 if(!binary.length)throw Error('Image GLB intégrée vide');
 return {mimeType:match[1].toLowerCase(),bytes:Uint8Array.from(binary,c=>c.charCodeAt(0))};
}
// glTF image URIs may contain escaped characters, query parameters or
// fragments. Reject arbitrary schemes, but retain legal relative PNG/JPEG/WebP
// images instead of silently showing a blank white material.
export function resolveGlbTextureUrl(uri,baseUrl){
 if(typeof uri!=='string'||!uri.trim()||!baseUrl||uri.startsWith('//')||/^[a-z][a-z\d+.-]*:/i.test(uri))return null;
 try{
  const base=new URL(baseUrl),url=new URL(uri,base);
  if(!['https:','http:'].includes(url.protocol)||url.origin!==base.origin||!/\.(?:png|jpe?g|webp)$/i.test(url.pathname))return null;
  return url.href;
 }catch{return null}
}
export function parseGlb(buffer,{baseUrl,allowStaticRig=false,animationSourceOnly=false,stripMeshIslands=null}={}){
 if(buffer.byteLength>maxBytes)throw Error('GLB supérieur à 64 Mo');
 const v=new DataView(buffer);if(buffer.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength)throw Error('GLB 2.0 invalide');
 let offset=12,json=null,binary=null;
 while(offset+8<=buffer.byteLength){const length=v.getUint32(offset,true),type=v.getUint32(offset+4,true);offset+=8;if(offset+length>buffer.byteLength)throw Error('Chunk GLB incomplet');
 if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,offset,length)));
 if(type===0x004e4942)binary=new Uint8Array(buffer,offset,length);offset+=length;
 }
 if(!json||!binary||(!animationSourceOnly&&!Array.isArray(json.meshes)))throw Error('GLB sans géométrie intégrée');
 const supported=new Set(['KHR_materials_unlit','KHR_texture_transform','KHR_mesh_quantization','KHR_materials_emissive_strength']);
 for(const extension of json.extensionsRequired||[])if(!supported.has(extension))throw Error('Extension GLB requise non prise en charge : '+extension);
 const textureResources=new Map();
 const accessorCache=new Map();const accessor=index=>{if(!accessorCache.has(index))accessorCache.set(index,readAccessor(json,binary,index));return accessorCache.get(index)};
 const rig=readAnimationRig(json,accessor,{allowStatic:allowStaticRig});
 if(animationSourceOnly){
  if(!rig?.nodes?.length||!rig.animations.some(c=>Number.isFinite(c.duration)&&c.duration>0&&c.channels.length))throw Error('GLB source sans animation exploitable.');
  return {rig,animationSourceOnly:true};
 }
 const childNodes=new Set((json.nodes||[]).flatMap(n=>n.children||[]));
 const roots=json.scenes?.[json.scene||0]?.nodes||(json.nodes||[]).map((_,i)=>i).filter(i=>!childNodes.has(i)),parts=[],visiting=new Set(),materialWarnings=[];
 let usableTriangles=0;
 const walk=(idx,parent,depth)=>{
  if(depth>64||visiting.has(idx))throw Error('Hiérarchie GLB cyclique ou trop profonde');
  if(parts.length>300)throw Error('GLB : trop de primitives');
  const node=json.nodes?.[idx];if(!node)return;
  visiting.add(idx);
  const m=mul(parent,matrixFromNode(node)),normalTransform=normalMatrix3(m);
  // A rank-two node transform still has renderable surface triangles, but its
  // inverse-transpose is undefined. Use the transformed geometric face normal.
  const normalDeterminant=m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2]);
  for(const primitive of (json.meshes?.[node.mesh]?.primitives||[])){
   // glTF triangle lists (4), strips (5) and fans (6) all contain
   // drawable surfaces. Ignoring strips/fans used to make GLB parts vanish.
   const primitiveMode=primitive.mode??4;
   if(![4,5,6].includes(primitiveMode))continue;
   if(primitive.extensions?.KHR_draco_mesh_compression)throw Error('GLB Draco : décompresser le modèle avant import.');
   if(primitive.attributes?.POSITION===undefined)continue;
   const pos=accessor(primitive.attributes.POSITION);
   const norm=primitive.attributes.NORMAL===undefined?null:accessor(primitive.attributes.NORMAL);
   const colors=primitive.attributes.COLOR_0===undefined?null:accessor(primitive.attributes.COLOR_0);
   const indices=primitive.indices===undefined?Array.from({length:pos.count},(_,i)=>i):accessor(primitive.indices).data;
   // Expand triangle strips/fans into triangles before assigning UVs,
   // normals, skinning indices and materials to every rendered vertex.
   // Alternate strip winding to preserve glTF-facing orientation.
   // Written straight into typed arrays: a model of 500 000 triangles must not become millions of small objects.
   const room=primitiveMode===4?Math.floor(indices.length/3)*3:Math.max(0,indices.length-2)*3,found=new Uint32Array(room);let used=0;
   // Ignore malformed or degenerate triangles without removing valid faces.
   const keep=(a,b,c)=>{if(a===b||b===c||a===c)return;for(const i of [a,b,c])if(!Number.isSafeInteger(i)||i<0||i>=pos.count)return;found[used++]=a;found[used++]=b;found[used++]=c};
   if(primitiveMode===4)for(let k=0;k+2<indices.length;k+=3)keep(indices[k],indices[k+1],indices[k+2]);
   else if(primitiveMode===5)for(let k=0;k+2<indices.length;k++){if(k%2)keep(indices[k+1],indices[k],indices[k+2]);else keep(indices[k],indices[k+1],indices[k+2])}
   else for(let k=1;k+1<indices.length;k++)keep(indices[0],indices[k],indices[k+1]);
   let idxs=used===room?found:found.slice(0,used);
   if(idxs.length%3)continue;
   // Some catalogue variants reuse a base GLB whose baked-in prop (the Modern
   // Infantry rifle, welded into the single skinned primitive) must not show:
   // drop whole disconnected triangle islands, identified by their exact
   // triangle count on this file. No match = geometry untouched (fail safe).
   if(Array.isArray(stripMeshIslands)&&stripMeshIslands.length){
    const weld=new Map(),parent=new Int32Array(pos.count);
    for(let i=0;i<pos.count;i++){const key=Math.round(pos.data[i*3]*1e4)+','+Math.round(pos.data[i*3+1]*1e4)+','+Math.round(pos.data[i*3+2]*1e4);const first=weld.get(key);parent[i]=first===undefined?i:first;if(first===undefined)weld.set(key,i)}
    const rootOf=i=>{let r=i;while(parent[r]!==r){parent[r]=parent[parent[r]];r=parent[r]}return r};
    for(let t=0;t<idxs.length;t+=3){const a=rootOf(idxs[t]);for(const v of [idxs[t+1],idxs[t+2]]){const b=rootOf(v);if(b!==a)parent[b]=a}}
    const sizes=new Map();for(let t=0;t<idxs.length;t+=3){const r=rootOf(idxs[t]);sizes.set(r,(sizes.get(r)||0)+1)}
    const strip=new Set([...sizes].filter(([,n])=>stripMeshIslands.includes(n)).map(([r])=>r));
    if(strip.size&&strip.size<sizes.size){const kept=[];for(let t=0;t<idxs.length;t+=3)if(!strip.has(rootOf(idxs[t])))kept.push(idxs[t],idxs[t+1],idxs[t+2]);idxs=new Uint32Array(kept)}
   }
   const pbr=json.materials?.[primitive.material]?.pbrMetallicRoughness||{};
   const color=pbr.baseColorFactor||[1,1,1,1];
   const roughness=Math.max(.04,Math.min(1,Number(pbr.roughnessFactor??1)));
   const metallic=Math.max(0,Math.min(1,Number(pbr.metallicFactor??1)));
   const material=json.materials?.[primitive.material]||{};
   const readTexture=(info,label)=>{
    if(!info)return null;
    const transform=info.extensions?.KHR_texture_transform,uvIndex=transform?.texCoord??info.texCoord??0;
    const uvId=primitive.attributes['TEXCOORD_'+uvIndex],uv=uvId===undefined?null:accessor(uvId);
    const descriptor=json.textures?.[info.index],image=json.images?.[descriptor?.source],sampler=json.samplers?.[descriptor?.sampler]||{};
    const textureKey=descriptor?.source+':'+(sampler.wrapS||10497)+':'+(sampler.wrapT||10497);
    const validUv=image&&uv&&uv.count===pos.count&&uv.components===2;
    let texture=validUv?textureResources.get(textureKey):null;
    if(!texture&&validUv){
     const imageView=json.bufferViews?.[image.bufferView];
     if(imageView&&(!imageView.buffer||imageView.buffer===0)&&['image/png','image/jpeg','image/webp'].includes(image.mimeType)){
      const start=imageView.byteOffset||0,end=start+imageView.byteLength;
      if(start<0||end>binary.byteLength)throw Error('Texture GLB incomplète');
      texture={bytes:binary.slice(start,end),mimeType:image.mimeType};
     }else if(typeof image.uri==='string'&&image.uri.startsWith('data:'))texture=embeddedGlbImage(image.uri);
     else {const url=resolveGlbTextureUrl(image.uri,baseUrl);if(url)texture={url};}
    }
    if(!texture){
     const detail=!uv?'coordonnées UV manquantes (TEXCOORD_'+uvIndex+')':!image?'image glTF absente ou source non prise en charge':'image externe introuvable ou format non pris en charge';
     materialWarnings.push('Matériau '+String(primitive.material??0)+' : texture '+label+' non chargée — '+detail);return null;
    }
    Object.assign(texture,{wrapS:sampler.wrapS||10497,wrapT:sampler.wrapT||10497});
    textureResources.set(textureKey,texture);
    const texcoords=new Float32Array(idxs.length*2);let filled=0;
    for(const vi of idxs){
     const u=uv.data[vi*2],v=uv.data[vi*2+1],scale=transform?.scale||[1,1],offset=transform?.offset||[0,0],angle=transform?.rotation||0;
     const x=u*scale[0],y=v*scale[1];texcoords[filled++]=offset[0]+Math.cos(angle)*x-Math.sin(angle)*y;texcoords[filled++]=offset[1]+Math.sin(angle)*x+Math.cos(angle)*y;
    }
    return {texture,texcoords};
   };
   const baseTexture=readTexture(pbr.baseColorTexture,'de couleur');
   const materialMaps={};
   for(const [key,info,label] of [['normal',material.normalTexture,'normale'],['metallicRoughness',pbr.metallicRoughnessTexture,'métal/rugosité'],['occlusion',material.occlusionTexture,'occlusion'],['emissive',material.emissiveTexture,'émissive']]){
    const map=readTexture(info,label);if(map)materialMaps[key]=map;
   }
   for(const extension of Object.keys(material.extensions||{}))if(!supported.has(extension))materialWarnings.push('Matériau '+String(primitive.material??0)+' : extension '+extension+' non prise en charge.');
   const vertices=new Float32Array(idxs.length*6),vertexColors=colors?new Float32Array(idxs.length*4):null;let at=0,tinted=0;
   for(let i=0;i<idxs.length;i+=3){const points=[];
    for(let j=0;j<3;j++){const vi=idxs[i+j];if(vi>=pos.count||vi<0)throw Error('Index GLB invalide');points.push(transform(m,pos.data.slice(vi*3,vi*3+3)))}
    if(!points.every(p=>p.every(value=>Number.isFinite(value)&&Number.isFinite(Math.fround(value)))))throw Error('Géométrie GLB non finie');
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const delta=(a,b)=>a.map((n,k)=>n-b[k]),normal=cross(delta(points[1],points[0]),delta(points[2],points[0]));
    const stored=points.map(p=>p.map(Math.fround)),edges=[delta(stored[1],stored[0]),delta(stored[2],stored[0])],edgeScale=Math.max(...edges.flat().map(Math.abs));
    if(edgeScale>0&&Number.isFinite(edgeScale)&&Math.hypot(...cross(...edges.map(e=>e.map(v=>v/edgeScale))))>1e-12)usableTriangles++;
    const len=Math.hypot(...normal)||1;const flat=normal.map(n=>n/len);
    for(let j=0;j<3;j++){let n=flat;if(norm&&normalDeterminant!==0&&Number.isFinite(normalDeterminant)){const raw=applyNormal(normalTransform,...norm.data.slice(idxs[i+j]*3,idxs[i+j]*3+3));const l=Math.hypot(...raw);if(l>0&&Number.isFinite(l))n=raw.map(z=>z/l)}for(const value of points[j])vertices[at++]=value;for(const value of n)vertices[at++]=value;
     if(colors){const offset=idxs[i+j]*colors.components;for(let c=0;c<3;c++)vertexColors[tinted++]=colors.data[offset+c];vertexColors[tinted++]=colors.components===4?colors.data[offset+3]:1;}

    }
   }
   const motion=rig?{nodeIndex:idx,skinIndex:node.skin,indices:idxs,vertexIds:new Uint32Array([...new Set(idxs)]),positions:new Float32Array(pos.data),normals:norm?new Float32Array(norm.data):null,...(node.skin!==undefined&&primitive.attributes.JOINTS_0!==undefined?{joints:new Uint16Array(accessor(primitive.attributes.JOINTS_0).data),weights:new Float32Array(accessor(primitive.attributes.WEIGHTS_0).data),influences:accessor(primitive.attributes.JOINTS_0).components}:{})}:null;
   // A fully rough, fully metallic material without a metallic/roughness texture is an export default (Blender
   // glTF without a metal setting, Kenney kits…), not a real metal: such a surface would show no colour, only the
   // sky's reflection. The renderer draws it as the non-metal it was made as (graphics levels other than Classique).
   const exportDefaultMetal=metallic>=1&&roughness>=1&&!pbr.metallicRoughnessTexture;
   if(vertices.length)parts.push({...(motion?{motion}:{}),vertices,materialName:partMaterialName(material,primitive.material),color,roughness,metallic,...(exportDefaultMetal?{exportDefaultMetal:true}:{}),unlit:!!json.materials?.[primitive.material]?.extensions?.KHR_materials_unlit,emissive:(json.materials?.[primitive.material]?.emissiveFactor||[0,0,0]).map(v=>v*(json.materials?.[primitive.material]?.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1)),...(colors?{vertexColors}:{}),...(baseTexture||{}),materialMaps,normalScale:Number(material.normalTexture?.scale??1),occlusionStrength:Math.max(0,Math.min(1,Number(material.occlusionTexture?.strength??1))),alphaMode:json.materials?.[primitive.material]?.alphaMode||'OPAQUE',doubleSided:json.materials?.[primitive.material]?.doubleSided===true,windingFlipped:normalDeterminant<0,alphaCutoff:json.materials?.[primitive.material]?.alphaCutoff??.5});
  }
  for(const child of node.children||[])walk(child,m,depth+1);
  visiting.delete(idx);
 };
 for(const root of roots)walk(root,identity(),0);
 if(!parts.length||!usableTriangles)throw Error('Aucun triangle compatible dans ce GLB');
 // One draw per node+material instead of one per primitive (vehicles carry
 // dozens of opaque primitives); articulated nodes stay separate parts.
 const mergedParts=mergeOpaqueParts3d(parts);parts.length=0;parts.push(...mergedParts);
 // Compute bounds in one pass without duplicating every position in JS arrays.
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const part of parts)for(let j=0;j<part.vertices.length;j+=6)for(let k=0;k<3;k++){const v=part.vertices[j+k];if(!Number.isFinite(v))throw Error('Géométrie GLB non finie');min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)}
 // Preserve exact flat axes. Positive extents retain the historical lower bound,
 // so already-authored volumetric models keep their normalization and placement.
 const sourceSize=max.map((n,k)=>n-min[k]),size=sourceSize.map(n=>n===0?0:Math.max(.0001,n)),center=max.map((n,k)=>n/2+min[k]/2);
 // A single uniform scale preserves proportions. Per-axis normalization turned humans into distorted blocks.
 const longest=Math.max(...size);
 for(const part of parts)for(let j=0;j<part.vertices.length;j+=6)for(let k=0;k<3;k++)part.vertices[j+k]=(part.vertices[j+k]-center[k])/longest;
 return {parts,rig,sourceSize,normalizationCenter:center,normalizationScale:longest,normalizedSize:size.map(value=>value/longest),triangleCount:parts.reduce((sum,p)=>sum+p.vertices.length/18,0),materialWarnings:[...new Set(materialWarnings)],source:json.asset?.generator||'glTF 2.0'};
}

/** Bounded FIFO queue: a rejected task must release its slot too. */
export function createAssetTaskQueue(limit=2){
 if(!Number.isInteger(limit)||limit<1)throw Error('Asset queue limit must be a positive integer');
 let active=0;const waiting=[];
 const drain=()=>{
  while(active<limit&&waiting.length){
   const {task,resolve,reject}=waiting.shift();active++;
   Promise.resolve().then(task).then(resolve,reject).finally(()=>{active--;drain()});
  }
 };
 return task=>new Promise((resolve,reject)=>{waiting.push({task,resolve,reject});drain()});
}
const modelLoads=createAssetTaskQueue(4),lightDecodes=createAssetTaskQueue(3),heavyDecodes=createAssetTaskQueue(1);
// Large files are decoded one at a time: three at once could take more memory than a browser tab has.
const HEAVY_BYTES=6*1024*1024;
let workerUnavailable=false;
// The worker imports this module in the editor, or the self-contained player
// bundle in exported games. The bundle exposes the very same parser through
// __WARLIKE_IMPORT__. No additional runtime file or parser implementation.
// One module worker serves many GLBs: importing this module (catalogues included) in a fresh worker for every
// file was the larger part of the loading time. Idle workers wait in a small pool and leave after a pause.
const workerPool=[];
const POOL_IDLE_MS=20000,POOL_MAX_IDLE=3;
function startDecodeWorker(){
  const source='globalThis.__WARLIKE_RUNTIME__=true;\n'+
    'self.onmessage=async({data})=>{let parser;try{const module=await import('+JSON.stringify(import.meta.url)+');parser=module.parseGlb|| (await globalThis.__WARLIKE_IMPORT__("js/assets/real-models-3d.js")).parseGlb;}catch(error){self.postMessage({unavailable:true});return;}try{const geometry=parser(data.buffer,data.options);if(data.validateOnly){self.postMessage({ok:true,result:null});return;}const buffers=new Set(),seen=new Set();const visit=value=>{if(!value||typeof value!=="object"||seen.has(value))return;seen.add(value);if(ArrayBuffer.isView(value)){buffers.add(value.buffer);return;}if(value instanceof ArrayBuffer){buffers.add(value);return;}for(const entry of Object.values(value))visit(entry);};visit(geometry);self.postMessage({ok:true,result:geometry},[...buffers]);}catch(error){self.postMessage({ok:false,error:String(error?.message||error)});}};';
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  const worker=new Worker(url,{type:'module'});
  return {worker,url,idle:null};
}
const stopDecodeWorker=entry=>{clearTimeout(entry.idle);entry.worker.terminate();URL.revokeObjectURL(entry.url)};
function decodeOnWorker(buffer,options,validateOnly){
 return new Promise((resolve,reject)=>{
  let entry,timer,settled=false;
  const finish=(result,error,unavailable=false)=>{
   if(settled)return;settled=true;clearTimeout(timer);
   if(entry){
    entry.worker.onmessage=entry.worker.onerror=entry.worker.onmessageerror=null;
    // A worker that answered cleanly goes back to the pool; any failure ends it.
    if(!error&&!unavailable&&workerPool.length<POOL_MAX_IDLE){entry.idle=setTimeout(()=>{const k=workerPool.indexOf(entry);if(k>=0)workerPool.splice(k,1);stopDecodeWorker(entry)},POOL_IDLE_MS);workerPool.push(entry)}
    else stopDecodeWorker(entry);
   }
   if(unavailable){workerUnavailable=true;resolve({unavailable:true});return}
   if(error)reject(error);else resolve({result});
  };
  try{
   entry=workerPool.pop();if(entry)clearTimeout(entry.idle);else entry=startDecodeWorker();
   const {worker}=entry;
   worker.onmessage=({data})=>{
    if(data?.unavailable)finish(null,null,true);
    else if(data?.ok)finish(data.result);
    else finish(null,Error(data?.error||'Décodage GLB impossible'));
   };
   worker.onerror=event=>{event.preventDefault?.();finish(null,null,true)};
   worker.onmessageerror=()=>finish(null,null,true);
   timer=setTimeout(()=>finish(null,Error('Délai de décodage GLB dépassé')),60000);
   // Keep the original buffer available for the infrastructure-only fallback.
   worker.postMessage({buffer,options,validateOnly});
  }catch{finish(null,null,true)}
 });
}
/** Identical validation and geometry in the worker and synchronous fallback. */
export function parseGlbAsync(buffer,{validateOnly=false,...options}={}){
 return (buffer.byteLength>HEAVY_BYTES?heavyDecodes:lightDecodes)(async()=>{
  if(buffer.byteLength>maxBytes)throw Error('GLB supérieur à 64 Mo');
  if(!workerUnavailable&&typeof Worker==='function'&&typeof Blob==='function'&&typeof URL.createObjectURL==='function'){
   const decoded=await decodeOnWorker(buffer,options,validateOnly);
   if(!decoded.unavailable)return decoded.result;
  }
  // Older browsers, restricted CSP and Node keep the existing parser.
  if(typeof document!=='undefined')await new Promise(resolve=>setTimeout(resolve,0));
  const result=parseGlb(buffer,options);return validateOnly?null:result;
 });
}

export async function getModelGeometry(id){
 if(modelCache.has(id))return modelCache.get(id);
 const item=model3dById(id);if(!item)throw Error('Modèle introuvable');
 const source=sharedAnimationSource(item,model3dById);
 const task=modelLoads(async()=>{
  const options={baseUrl:item.url?new URL(item.url,new URL('../../',import.meta.url)).href:undefined,allowStaticRig:item.category==='Vehicles',stripMeshIslands:item.stripMeshIslands||null};
  if(item.file)return parseGlbAsync(await item.file.arrayBuffer(),options);
  return loadRemoteAsset(item.url,{kind:'GLB',maxBytes,decode:async blob=>parseGlbAsync(await blob.arrayBuffer(),options)});
 }).then(async geometry=>{
  // Resolve the donor only after releasing the bounded GLB load slot.
  // Waiting for another queued model inside a slot can deadlock concurrent LODs.
  if(!source)return geometry;
  const donor=await getModelGeometry(source.id);
  return {...geometry,rig:bindSharedAnimationRig(donor.rig,geometry.rig)};
 });
 modelCache.set(id,task);
 try{const geometry=await task;resolvedGeometry.set(task,geometry);return geometry}catch(e){if(modelCache.get(id)===task)modelCache.delete(id);throw e}
}

/** Starts loading every distinct GLB a scene uses, in parallel and without waiting: the first frame no longer queues them one by one. */
export function prefetchSceneModels(entities){
 const ids=new Set();
 for(const o of Array.isArray(entities)?entities:[]){const id=o?.model3dId||(o?.meshShape==='glb'?o.assetId:null);if(typeof id==='string'&&id&&!modelCache.has(id)&&model3dById(id))ids.add(id)}
 for(const id of ids)getModelGeometry(id).catch(()=>{});
 return ids.size;
}

// Decode once per material image; the same image feeds WebGL and library previews.
const textureImages=new WeakMap();
const sharedTextureImages=new Map();
// 2048 px is the largest side kept: a 4096 px image takes four times the memory for a detail that is not seen in a scene.
export const TEXTURE_MAX_SIDE=2048;
async function boundedImage(blob){
 const image=await createImageBitmap(blob),k=TEXTURE_MAX_SIDE/Math.max(image.width,image.height);if(!(k<1))return image;
 try{const small=await createImageBitmap(image,{resizeWidth:Math.max(1,Math.round(image.width*k)),resizeHeight:Math.max(1,Math.round(image.height*k)),resizeQuality:'high'});image.close?.();return small}catch{return image}
}
export async function getTextureImage(texture){
 if(!texture)return null;
 if(textureImages.has(texture))return textureImages.get(texture);
 const task=texture.url?(sharedTextureImages.get(texture.url)|| (async()=>{
  return loadRemoteAsset(texture.url,{kind:'texture',maxBytes:8*1024*1024,decode:blob=>boundedImage(blob)});
 })()):boundedImage(new Blob([texture.bytes],{type:texture.mimeType}));
 if(texture.url){sharedTextureImages.set(texture.url,task);if(sharedTextureImages.size>256)sharedTextureImages.delete(sharedTextureImages.keys().next().value)}
 textureImages.set(texture,task);
 try{return await task}catch(error){textureImages.delete(texture);if(texture.url)sharedTextureImages.delete(texture.url);throw error}
}

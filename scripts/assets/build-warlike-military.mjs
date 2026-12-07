#!/usr/bin/env node
// Builds WarLike Originals · Forces armées (skinned, animated GLB files) from scripts/assets/warlike-characters/military.mjs.
// Same builder, skeleton, clips and GLB writer as build-warlike-characters.mjs.
// Usage: node scripts/assets/build-warlike-military.mjs [--check] [--only <id prefix>] [--out <dir>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildCharacter} from './warlike-characters/builder.mjs';
import {MILITARY,WEAPONS,gun} from './warlike-characters/military.mjs';
import {sampleMilitaryClips,MILITARY_CLIP_NAMES,WEAPON_CLIPS} from './warlike-characters/military-clips.mjs';
import {writeCharacterGlb,writeStaticGlb} from './warlike-characters/gltf.mjs';
import {SkinnedMesh} from './warlike-characters/mesh.mjs';
import {withFace,faceClips,FACE_CLIP_NAMES} from './warlike-characters/face.mjs';
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/military',out=arg('--out')||join(root,DIR),check=process.argv.includes('--check'),only=arg('--only');
// Polygon budget: these are RTS and FPS/TPS infantry, several dozen on screen (see docs/warlike-military.md).
export const TRIANGLE_BUDGET=9000;
export function buildAll(specs=MILITARY){
 const cache=new Map(),clipsFor=spec=>{const key=spec.base+'|'+spec.weaponBone+'|'+spec.slingDepth;if(!cache.has(key))cache.set(key,[...withFace(sampleMilitaryClips({base:spec.base,armed:spec.weaponBone,depth:spec.slingDepth})),...faceClips()]);return cache.get(key)};
 return specs.map(spec=>{const clips=clipsFor(spec),CLIP_NAMES=[...MILITARY_CLIP_NAMES(spec.weaponBone),...FACE_CLIP_NAMES];const {sk,mesh}=buildCharacter(spec);const garments=[...new Set([...mesh.groups.values()].filter(g=>g.indices.length).map(g=>g.garment))];
  const extras={warlikeCharacter:{schema:'warlike.character.v1',id:spec.id,name:spec.name,base:spec.base,theme:spec.theme,height:sk.height,
   rig:'humanoid',boneNaming:'mixamo',restPose:'t-pose',facing:'+Z',units:'metres',bones:sk.bones.length,sockets:sk.sockets.map(s=>s.name),
   garments,materials:[...mesh.materials.keys()],clips:CLIP_NAMES,face:{bones:sk.bones.filter(b=>b.name.startsWith('Face_')).map(b=>b.name),expressions:FACE_CLIP_NAMES,layer:'override'},military:spec.military,
   ...(spec.weaponBone?{weapon:{prop:'warlike-military-weapon-'+WEAPONS.find(w=>w.style===spec.weapon.replace('-suppressed','')&&!!w.suppressed===spec.weapon.endsWith('-suppressed')).id,bone:'Prop_Weapon',mesh:'Weapon',socket:'Socket_Weapon',slingSocket:'Socket_Sling',clips:WEAPON_CLIPS}}:{}),recipe:'scripts/assets/warlike-characters/military.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
  const {triangles}=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});extras.warlikeCharacter.triangles=triangles;
  const again=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});
  return {spec,glb:again.glb,triangles,json:again.json,primitives:again.json.meshes.reduce((n,m)=>n+m.primitives.length,0)}});
}
function catalogEntry({spec,triangles,json,primitives}){
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const a of json.accessors.filter(a=>a.min&&a.type==='VEC3'))for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}
 const size=max.map((v,i)=>v-min[i]),longest=Math.max(...size),info=json.asset.extras.warlikeCharacter,m=spec.military;
 const atlasFile=join(root,DIR,'previews/atlas.json'),atlas=existsSync(atlasFile)?JSON.parse(readFileSync(atlasFile,'utf8')).items||{}:{};
 const preview=Object.hasOwn(atlas,spec.id+'.webp')||existsSync(join(root,DIR,'previews',spec.id+'.webp'));
 return {id:'warlike-military-'+spec.id,name:spec.name,category:'Characters',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike',
  collection:'WarLike Originals',pack:'warlike-military-'+m.army,packName:'WarLike Originals · '+m.armyName,theme:spec.theme,
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',
  normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,
  ...(preview?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),
  animationClips:info.clips,textureFiles:[],faceExpressions:info.face.expressions,...(info.weapon?{weapon:{...info.weapon,clips:undefined}}:{}),
  // Catalogue axes: game, universe, family, faction, role, variant, level of detail.
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:'infantry',faction:m.army,role:m.role,variant:m.environment,lod:0},
  // Recommended collider, in metres (the engine does not apply it by itself): a capsule around the body, feet on the ground.
  collider:{shape:'capsule',radius:info.base==='female'?.26:.29,height:+info.height.toFixed(3),centerY:+(info.height/2).toFixed(3)},
  rig:{humanoid:true,boneNaming:'mixamo',restPose:'t-pose',bones:info.bones,sockets:info.sockets,garments:info.garments,materials:info.materials,base:info.base,height:info.height,primitives},};
}
// Standalone weapon props, built by the same gun() as the soldiers' weapons.
export function buildWeapons(){
 return WEAPONS.map(wp=>{const mesh=new SkinnedMesh(),W=()=>({}),c={mesh,W,sk:{pos:()=>[0,0,0],byShort:{}},box:(...a)=>mesh.bevelBox(...a),tube:(...a)=>mesh.tube(...a)};
  mesh.material('Gun','#2c2e31',{roughness:.55,metallic:.35});mesh.material('GunFurniture',wp.furniture);mesh.material('Lens','#2f6f8f',{roughness:.2,metallic:.3});
  gun(c,wp.style,{suppressed:wp.suppressed});
  const extras={warlikeProp:{schema:'warlike.prop.v1',id:wp.id,name:wp.name,kind:'weapon',fictional:true,units:'metres',attach:{socket:'Socket_RightHand',alsoFits:['Socket_Weapon','Socket_Sling','Socket_Back']},axes:{barrel:'-X',top:'+Z'},recipe:'scripts/assets/warlike-characters/military.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
  const {glb,triangles,json}=writeStaticGlb({name:wp.id,mesh,origin:[-.075,-.03,.02],extras});return {wp,glb,triangles,json}});
}
function weaponEntry({wp,triangles,json}){
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const a of json.accessors.filter(a=>a.min))for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}
 const size=max.map((v,i)=>v-min[i]),longest=Math.max(...size),has=existsSync(join(root,DIR,'previews/atlas.json'))&&Object.hasOwn(JSON.parse(readFileSync(join(root,DIR,'previews/atlas.json'),'utf8')).items||{},'weapon-'+wp.id+'.webp')||existsSync(join(root,DIR,'previews','weapon-'+wp.id+'.webp'));
 return {id:'warlike-military-weapon-'+wp.id,name:wp.name,category:'Props',shape:'glb',url:'./'+DIR+'/weapons/'+wp.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-military-weapons',packName:'WarLike Originals · Armes fictives',theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,
  ...(has?{thumbnailUrl:'./'+DIR+'/previews/weapon-'+wp.id+'.webp'}:{}),animationClips:[],textureFiles:[],attach:json.asset.extras.warlikeProp.attach,
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:'weapon',variant:wp.style,lod:0}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 mkdirSync(out,{recursive:true});const stale=[],specs=only?MILITARY.filter(s=>s.id.startsWith(only)):MILITARY,built=buildAll(specs);
 for(const {spec,glb,triangles,primitives} of built){const file=join(out,spec.id+'.glb');
  if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(glb)))stale.push(spec.id)}else writeFileSync(file,glb);
  console.log(spec.id.padEnd(28),String(triangles).padStart(6),'triangles',String(primitives).padStart(3),'primitives',(glb.length/1024).toFixed(0)+' Ko')}
 const weapons=buildWeapons();mkdirSync(join(out,'weapons'),{recursive:true});
 for(const {wp,glb,triangles} of weapons){const file=join(out,'weapons',wp.id+'.glb');
  if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(glb)))stale.push('weapons/'+wp.id)}else writeFileSync(file,glb);
  console.log(('weapons/'+wp.id).padEnd(28),String(triangles).padStart(6),'triangles',(glb.length/1024).toFixed(0)+' Ko')}
 if(!only&&!arg('--out')){
  const armies=[...new Map(MILITARY.map(s=>[s.military.army,s.military])).values()];
  const catalog='// Generated by scripts/assets/build-warlike-military.mjs: do not edit by hand.\n'+
   '// WarLike Originals · Forces armées: fictional armies, skinned humanoids (Mixamo bone names, T-pose) with 12 shared clips.\n'+
   '// Camo1..Camo4 are the uniform materials; warlikeMilitaryPalettes gives their colours per army and environment.\n'+
   'export const warlikeMilitaryPalettes='+JSON.stringify(Object.fromEntries(armies.map(m=>[m.army,{name:m.armyName,home:MILITARY.find(s=>s.military.army===m.army&&s.military.home).military.environment,palettes:m.palettes}])))+';\n'+
   '// Which clips carry the weapon in the hand, slung on the back, or let it fall.\nexport const warlikeMilitaryWeaponClips='+JSON.stringify(WEAPON_CLIPS)+';\n'+
   'export const warlikeMilitaryModels3d=[\n'+[...built.map(catalogEntry),...weapons.map(weaponEntry)].map(e=>JSON.stringify(e)).join(',\n')+'\n];\n'+
   '// materialPalettes: named material sets that can replace a model\'s own colours (the uniform per environment).\n'+
   'for(const entry of warlikeMilitaryModels3d){const army=warlikeMilitaryPalettes[entry.taxonomy.faction];if(army)entry.materialPalettes=army.palettes;if(entry.weapon)entry.weapon.clips=warlikeMilitaryWeaponClips}\n';
  const catalogFile=join(root,'js/assets/warlike-military.js');
  if(check){if(!existsSync(catalogFile)||readFileSync(catalogFile,'utf8')!==catalog)stale.push('js/assets/warlike-military.js')}else writeFileSync(catalogFile,catalog);}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}
}

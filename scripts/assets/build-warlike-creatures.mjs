#!/usr/bin/env node
// Builds WarLike Originals · Créatures (Slime Adventure): skinned, animated GLB files with embedded textures,
// their catalogue and the identity sheet shared with the 2D and 2.5D collections.
// Usage: node scripts/assets/build-warlike-creatures.mjs [--check] [--only <id prefix>] [--out <dir>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SLIMES,buildSlime,sampleSlimeClips,SLIME_CLIP_NAMES} from './warlike-creatures/slimes.mjs';
import {writeCreatureGlb} from './warlike-creatures/gltf.mjs';
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/creatures',out=arg('--out')||join(root,DIR),check=process.argv.includes('--check'),only=arg('--only');
// Triangle budgets for a Web game: a common creature is on screen by the dozen, a boss alone.
export const BUDGETS={common:4000,elemental:6000,rare:6000,evolved:9000,legendary:14000};
export const FAMILIES={slime:{name:'Slimes',species:SLIMES,clips:SLIME_CLIP_NAMES,rig:'jelly'}};
const TIERS={common:'commun',elemental:'élémentaire',rare:'rare',evolved:'évolué',legendary:'légendaire'};
export function buildAll(specs=SLIMES){
 return specs.map(spec=>{const s=buildSlime(spec),clips=sampleSlimeClips(s);
  const extras={warlikeCreature:{schema:'warlike.creature.v1',id:spec.id,name:spec.name,family:'slime',element:spec.element,tier:spec.tier,...(spec.role?{role:spec.role}:{}),rig:'jelly',facing:'+Z',units:'metres',
   bones:s.bones.map(b=>b.name),materials:Object.keys(spec.materials),clips:SLIME_CLIP_NAMES,...(spec.palettes?{palettes:spec.palettes}:{}),recipe:'scripts/assets/warlike-creatures/slimes.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
  const first=writeCreatureGlb({name:spec.id,mesh:s.m,bones:s.bones,materials:spec.materials,clips,extras});extras.warlikeCreature.triangles=first.triangles;
  return {spec,slime:s,...writeCreatureGlb({name:spec.id,mesh:s.m,bones:s.bones,materials:spec.materials,clips,extras})}});
}
const atlasItems=()=>{const file=join(root,DIR,'previews/atlas.json');return existsSync(file)?JSON.parse(readFileSync(file,'utf8')).items||{}:{}};
function catalogEntry({spec,slime,triangles,size,primitives,json},atlas){const longest=Math.max(...size),preview=Object.hasOwn(atlas,spec.id+'.webp')||existsSync(join(root,DIR,'previews',spec.id+'.webp'));
 return {id:'warlike-creature-'+spec.id,name:spec.name,category:'Monsters',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-creatures-slimes',packName:'WarLike Originals · Slimes',theme:'fantasy',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-creatures',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,
  ...(preview?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),animationClips:SLIME_CLIP_NAMES,textureFiles:[],...(spec.palettes?{materialPalettes:spec.palettes}:{}),
  taxonomy:{games:['slime-adventure'],universe:'fantasy-isekai',family:'slime',element:spec.element,tier:spec.tier,...(spec.role?{role:spec.role}:{}),lod:0},
  rig:{humanoid:false,kind:'jelly',bones:slime.bones.length,materials:Object.keys(spec.materials),textures:(json.images||[]).map(i=>i.name),primitives}};
}
// Identity sheet: what the 2D and 2.5D versions of a creature must share with the 3D one.
function identity(built){return {schema:'warlike.creature-identity.v1',note:'Référence commune 3D / 2D / 2.5D : mêmes identifiants, mêmes proportions, mêmes couleurs. 64 px = 1 m.',
 creatures:built.map(({spec,size})=>({id:spec.id,model3dId:'warlike-creature-'+spec.id,name:spec.name,family:'slime',element:spec.element,tier:spec.tier,...(spec.role?{role:spec.role}:{}),
  heightMetres:+size[1].toFixed(3),widthMetres:+size[0].toFixed(3),depthMetres:+size[2].toFixed(3),bodyHeightMetres:spec.H,bodyRadiusMetres:spec.R,silhouette:spec.silhouette,
  colours:Object.fromEntries(Object.entries(spec.materials).map(([k,m])=>[k,m.color])),glowing:Object.entries(spec.materials).filter(([,m])=>m.emissive).map(([k])=>k),translucent:Object.entries(spec.materials).filter(([,m])=>(m.alpha??1)<1).map(([k])=>k),
  ...(spec.palettes?{palettes:spec.palettes}:{}),clips:SLIME_CLIP_NAMES,sprites:{iso:'./'+DIR+'/iso/'+spec.id+'.png',side:'./'+DIR+'/side/'+spec.id+'.png'}}))}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 mkdirSync(out,{recursive:true});const stale=[],specs=only?SLIMES.filter(s=>s.id.startsWith(only)):SLIMES,built=buildAll(specs),write=(file,content,label)=>{if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(label)}else writeFileSync(file,content)};
 for(const {spec,glb,triangles,primitives,slime} of built){write(join(out,spec.id+'.glb'),glb,spec.id);
  if(triangles>BUDGETS[spec.tier])throw Error(spec.id+' dépasse son budget : '+triangles+' > '+BUDGETS[spec.tier]);
  console.log(spec.id.padEnd(18),TIERS[spec.tier].padEnd(12),String(triangles).padStart(6),'triangles',String(slime.bones.length).padStart(3),'os',String(primitives).padStart(3),'matériaux',(glb.length/1024).toFixed(0)+' Ko')}
 if(!only&&!arg('--out')){const atlas=atlasItems();
  write(join(root,'js/assets/warlike-creatures.js'),'// Generated by scripts/assets/build-warlike-creatures.mjs: do not edit by hand.\n// WarLike Originals · Créatures (Slime Adventure): skinned creatures with their own rigs, clips and embedded textures.\n'+
   'export const warlikeCreatureModels3d=[\n'+built.map(b=>JSON.stringify(catalogEntry(b,atlas))).join(',\n')+'\n];\n','js/assets/warlike-creatures.js');
  // 2D (side view) and 2.5D (isometric) sprites, rendered from the same models by render-warlike-creatures.py.
  const spritesFile=join(root,DIR,'sprites.json'),sizes=existsSync(spritesFile)?JSON.parse(readFileSync(spritesFile,'utf8')):{},sprites=[];
  for(const {spec} of built)for(const [view,label,packName] of [['side','2D','WarLike Originals · Slimes · 2D'],['iso','2.5D isométrique','WarLike Originals · Slimes · 2.5D isométrique']]){const size=sizes[spec.id]?.[view];if(!size)continue;
   sprites.push({id:'warlike-creature-'+view+'-'+spec.id,name:spec.name+' · '+label,category:'Monsters',kind:'prop',view,theme:'fantasy',width:size[0],height:size[1],sourceType:'png',spriteUrl:'./'+DIR+'/'+view+'/'+spec.id+'.png',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-creatures-slimes-'+view,packName,model3dId:'warlike-creature-'+spec.id})}
  write(join(root,'js/assets/warlike-creatures-2d.js'),'// Generated by scripts/assets/build-warlike-creatures.mjs: do not edit by hand.\n// WarLike Originals · Créatures as 2D sprites: side view (2D) and isometric (2.5D), rendered from the 3D models (model3dId).\n'+
   'export const warlikeCreatureSprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-creatures-2d.js');
  write(join(out,'identity.json'),JSON.stringify(identity(built),null,1)+'\n','identity.json')}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}
}

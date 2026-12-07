#!/usr/bin/env node
// Builds WarLike Originals · Créatures (Slime Adventure): skinned, animated GLB files with embedded textures,
// their lower level of detail, the standalone weapons, the catalogues and the identity sheet shared with the
// 2D and 2.5D collections.
// Usage: node scripts/assets/build-warlike-creatures.mjs [--check] [--only <id prefix>] [--out <dir>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SLIMES,buildSlime,sampleSlimeClips,SLIME_CLIP_NAMES} from './warlike-creatures/slimes.mjs';
import {GOBLINS,GOBLIN_BASES,buildGoblin,sampleGoblinClips,goblinClipList,WEAPONS as GOBLIN_WEAPONS} from './warlike-creatures/goblins.mjs';
import {SKELETONS,buildSkeleton,sampleSkeletonClips,skeletonClipList,WEAPONS as SKELETON_WEAPONS} from './warlike-creatures/skeletons.mjs';
import {Biped,bipedShade,sampleFaceClips,FACE_CLIPS} from './warlike-creatures/biped.mjs';
import {SkinnedMesh} from './warlike-characters/mesh.mjs';
import {writeCreatureGlb} from './warlike-creatures/gltf.mjs';
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/creatures',out=arg('--out')||join(root,DIR),check=process.argv.includes('--check'),only=arg('--only');
// Triangle budgets for a Web game: a common creature is on screen by the dozen, a boss alone.
// Two-legged creatures have limbs, hands and equipment: their budgets are those of the humanoid characters.
export const BUDGETS={common:4000,elemental:6000,rare:6000,evolved:9000,legendary:14000};
export const BIPED_BUDGETS={common:6500,rare:7500,evolved:8500,legendary:12000};
export const LOD1_DETAIL=.55,LOD2_DETAIL=.3,LOD_DETAILS=[LOD1_DETAIL,LOD2_DETAIL];
const TIERS={common:'commun',elemental:'élémentaire',rare:'rare',evolved:'évolué',legendary:'légendaire'};
const biped=(build,sample,clipList)=>(spec,detail)=>{const g=build(spec,{detail}),sk=g.sk,P=spec.P,height=P.legs+P.torso+P.neck+P.head;
 const faces=sampleFaceClips(g);
 return {creature:g,look:{shade:bipedShade(g),uv:'world'},mesh:g.m,bones:sk.bones,clips:[...sample(g),...faces],clipNames:[...clipList(spec).map(([n])=>n),...faces.map(c=>c.name)],faceClips:faces.map(c=>c.name),sockets:sk.bones.filter(b=>b.name.startsWith('Socket_')).map(b=>b.name),
  // A capsule around the body (not the weapon, the ears or a cape), feet on the ground.
  collider:{shape:'capsule',radius:+Math.max(P.shoulder,P.hipR0||P.hipW+.06).toFixed(3),height:+(spec.frame?.legs===false?P.shoulder*2:height).toFixed(3),centerY:+((spec.frame?.legs===false?P.shoulder*2:height)/2).toFixed(3)},
  proportions:{...P,height:+height.toFixed(3)},equipment:[...new Set([...g.m.groups.values()].filter(x=>x.indices.length).map(x=>x.garment))].filter(n=>n!=='Body'),
  ...(spec.weapon||spec.weaponBone?{weapon:{bone:'Prop_Weapon',socket:'Socket_Weapon',...(spec.weapon?{mesh:'Weapon',prop:'warlike-creature-prop-'+PROP_OF[spec.weapon]}:{}),dropsIn:clipList(spec).map(([n])=>n).filter(n=>n.startsWith('Death'))}}:{}),...(spec.leftHand?{leftHand:{mesh:'Weapon',prop:'warlike-creature-prop-'+PROP_OF[spec.leftHand]}}:{})}};
export const FAMILIES=[
 {id:'slime',name:'Slimes',label:'Slimes',species:SLIMES,rig:'jelly',humanoid:false,budgets:BUDGETS,recipe:'slimes.mjs',
  build:spec=>{const s=buildSlime(spec);return {mesh:s.m,bones:s.bones,clips:sampleSlimeClips(s),clipNames:SLIME_CLIP_NAMES,collider:{shape:'capsule',radius:+spec.R.toFixed(3),height:+Math.max(spec.H,spec.R*2).toFixed(3),centerY:+(Math.max(spec.H,spec.R*2)/2).toFixed(3)}}}},
 {id:'goblin',name:'Gobelins',label:'Gobelins',species:[...GOBLINS,...GOBLIN_BASES],rig:'humanoid',humanoid:true,budgets:BIPED_BUDGETS,recipe:'goblins.mjs',lod:true,build:biped(buildGoblin,sampleGoblinClips,goblinClipList)},
 {id:'skeleton',name:'Squelettes',label:'Squelettes',species:SKELETONS,rig:'humanoid',humanoid:true,budgets:BIPED_BUDGETS,recipe:'skeletons.mjs',lod:true,build:biped(buildSkeleton,sampleSkeletonClips,skeletonClipList)},
];
// Standalone weapons: the same geometry as in the creature's hand, origin in the fist (attach to Socket_RightHand).
const PROP_MAT={Leather:{color:'#4a3222',roughness:.8},Iron:{color:'#8d9298',metallic:.85,roughness:.4,texture:'metal'},Wood:{color:'#6b4a2a',roughness:.85,texture:'wood'},Skull:{color:'#e8dfc8',roughness:.5,texture:'bone'},Bone:{color:'#e6dcc4',roughness:.55,texture:'bone'},
 Glow:{color:'#7af0c8',emissive:'#7af0c8',glow:2.2},Feather:{color:'#c0453a',roughness:.8},String:{color:'#e8dfc8',roughness:.6},Rust:{color:'#8a5a3a',metallic:.6,roughness:.7,texture:'metal'},Crystal:{color:'#5ac8ff',emissive:'#2a8ae0',glow:2.2,alpha:.9,roughness:.1,texture:'ice'}};
export const PROPS=[
 {id:'goblin-dagger',name:'Dague de gobelin',from:GOBLIN_WEAPONS.dagger,key:'dagger'},{id:'goblin-club',name:'Massue cloutée',from:GOBLIN_WEAPONS.club,key:'club'},{id:'goblin-cleaver',name:'Hachoir de chef',from:GOBLIN_WEAPONS.cleaver,key:'cleaver',scale:1.1},
 {id:'goblin-staff',name:'Bâton de chaman',from:GOBLIN_WEAPONS.staff,key:'staff'},{id:'short-bow',name:'Arc court',from:GOBLIN_WEAPONS.bow,key:'bow'},{id:'goblin-bomb',name:'Bombe à mèche',from:GOBLIN_WEAPONS.bomb,key:'bomb'},
 {id:'rusty-sword',name:'Épée rouillée',from:SKELETON_WEAPONS.sword,key:'sword'},{id:'bone-club',name:'Massue d\'os',from:SKELETON_WEAPONS.boneClub,key:'boneClub',scale:1.15},{id:'crystal-staff',name:'Bâton à cristal',from:SKELETON_WEAPONS.crystalStaff,key:'crystalStaff'},
];
const PROP_OF=Object.fromEntries(PROPS.map(p=>[p.key,p.id]));
export function buildProps(){return PROPS.map(prop=>{const g=new Biped({P:{legs:.86,torso:.5,neck:.1,head:.2,shoulder:.19,arm:.56,hand:.09,hipW:.09,foot:.22},materials:PROP_MAT});prop.from(g,{},[0,0,0],prop.scale||1);
  const used=new Set([...g.m.groups.values()].filter(x=>x.indices.length).map(x=>x.material)),materials=Object.fromEntries(Object.entries(PROP_MAT).filter(([k])=>used.has(k)));
  const extras={warlikeProp:{schema:'warlike.prop.v1',id:prop.id,name:prop.name,kind:'weapon',fictional:true,units:'metres',attach:{socket:'Socket_RightHand',alsoFits:['Socket_LeftHand','Socket_Weapon','Socket_Back','Socket_Hip']},axes:{length:'+Z'},recipe:'scripts/assets/warlike-creatures',license:'CC0-1.0',author:'WarLike Originals'}};
  return {prop,materials,...writeCreatureGlb({name:prop.id,mesh:g.m,bones:null,materials,extras})}})}
// LOD clips keep one key in two (LOD 1) or three (LOD 2): same names, same durations, same first and last poses.
export const LOD_KEY_STEPS=[2,3];
const thin=(clips,step)=>clips.map(c=>{const n=c.times.length,keep=c.times.map((_,i)=>i%step===0||i===n-1),f=a=>a.filter((_,i)=>keep[i]),map=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,f(v)]));
 return n<=3?c:{...c,times:f(c.times),rotation:map(c.rotation),translation:map(c.translation),scale:map(c.scale)}});
// Head gear, packs and shields of the creatures as rigid props: the same pieces, origin on the socket they hang from.
// Suggested switch distances in metres (the engine has no automatic mesh LOD: a game script swaps the model).
export const LOD_DISTANCES=[18,40];
const GEAR={Hat:{socket:'Socket_Head',label:'Coiffe',kind:'headgear'},Pack:{socket:'Socket_Back',label:'Paquetage',kind:'pack'},Shield:{socket:'Socket_Shield',label:'Bouclier',kind:'shield'}};
export function buildGear(built){const out=[];
 for(const {spec,made,family} of built){if(!made.creature||spec.variantOf)continue;const g=made.creature;
  for(const [garment,def] of Object.entries(GEAR)){const groups=[...g.m.groups.values()].filter(x=>x.garment===garment&&x.indices.length);if(!groups.length)continue;
   const o=g.sk.byShort[def.socket].world,mesh=new SkinnedMesh();for(const src of groups){const dst=mesh.group(garment,src.material);for(const [i,p] of src.positions.entries()){dst.positions.push([p[0]-o[0],p[1]-o[1],p[2]-o[2]]);dst.normals.push(src.normals[i]);dst.weights.push({})}dst.indices.push(...src.indices)}
   const materials=Object.fromEntries(groups.map(x=>[x.material,spec.materials[x.material]])),id=spec.id+'-'+def.kind,P=spec.P;
   const prop={id,name:def.label+' · '+spec.name,kind:def.kind,family:family.id,owner:spec.id},extras={warlikeProp:{schema:'warlike.prop.v1',id,name:prop.name,kind:def.kind,fictional:true,units:'metres',attach:{socket:def.socket},madeFor:{creature:spec.id,headHeight:P.head,shoulderHalfWidth:P.shoulder},recipe:'scripts/assets/warlike-creatures',license:'CC0-1.0',author:'WarLike Originals'}};
   out.push({prop,materials,...writeCreatureGlb({name:id,mesh,bones:null,materials,extras,uv:'world'})})}}
 return out}
export function buildAll(filter=()=>true){const built=[];
 for(const family of FAMILIES)for(const spec of family.species.filter(filter)){const made=family.build(spec,1),slime=family.id==='slime';
  const info={schema:'warlike.creature.v1',id:spec.id,name:spec.name,family:family.id,...(spec.element?{element:spec.element}:{}),tier:spec.tier,...(spec.role?{role:spec.role}:{}),rig:family.rig,...(family.humanoid?{boneNaming:'mixamo',restPose:'t-pose'}:{}),facing:'+Z',units:'metres',
   bones:made.bones.map(b=>b.name),materials:Object.keys(spec.materials),clips:made.clipNames,...(spec.palettes?{palettes:spec.palettes}:{}),
   ...(spec.variantOf?{variantOf:spec.variantOf}:{}),...(made.faceClips?{faceClips:made.faceClips}:{}),...(slime?{}:{sockets:made.sockets,collider:made.collider,equipment:made.equipment,...(made.weapon?{weapon:made.weapon}:{}),...(made.leftHand?{leftHand:made.leftHand}:{})}),recipe:'scripts/assets/warlike-creatures/'+family.recipe,license:'CC0-1.0',author:'WarLike Originals'};
  const extras={warlikeCreature:info},first=writeCreatureGlb({name:spec.id,mesh:made.mesh,bones:made.bones,materials:spec.materials,clips:made.clips,extras,...made.look});info.triangles=first.triangles;
  const main=writeCreatureGlb({name:spec.id,mesh:made.mesh,bones:made.bones,materials:spec.materials,clips:made.clips,extras,...made.look});const lods=[];
  if(family.lod)for(const [i,detail] of LOD_DETAILS.entries()){const low=family.build(spec,detail),lowInfo={...info,lod:i+1,lodOf:spec.id},plain=Object.fromEntries(Object.entries(spec.materials).map(([k,m])=>{const {texture,...rest}=m;return [k,rest]})),args={name:spec.id,mesh:low.mesh,bones:low.bones,materials:i?plain:spec.materials,clips:thin(low.clips,LOD_KEY_STEPS[i]),extras:{warlikeCreature:lowInfo},...low.look};
   lowInfo.triangles=writeCreatureGlb(args).triangles;lods.push(writeCreatureGlb(args))}
  built.push({family,spec,made,lods,...main})}
 return built}
const atlasItems=()=>{const file=join(root,DIR,'previews/atlas.json');return existsSync(file)?JSON.parse(readFileSync(file,'utf8')).items||{}:{}};
const hasPreview=(atlas,name)=>Object.hasOwn(atlas,name+'.webp')||existsSync(join(root,DIR,'previews',name+'.webp'));
function catalogEntry({family,spec,made,triangles,size,primitives,json,lods},atlas){const longest=Math.max(...size),slime=family.id==='slime';
 return {id:'warlike-creature-'+spec.id,name:spec.name,category:'Monsters',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-creatures-'+family.id+'s',packName:'WarLike Originals · '+family.name,theme:'fantasy',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-creatures',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,
  ...(hasPreview(atlas,spec.id)?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),animationClips:made.clipNames,textureFiles:[],...(spec.palettes?{materialPalettes:spec.palettes}:{}),
  taxonomy:{games:['slime-adventure'],universe:'fantasy-isekai',family:family.id,...(spec.element?{element:spec.element}:{}),tier:spec.tier,...(spec.role?{role:spec.role}:{}),lod:0},
  rig:{humanoid:family.humanoid,kind:family.rig,...(family.humanoid?{boneNaming:'mixamo',restPose:'t-pose'}:{}),bones:made.bones.length,materials:Object.keys(spec.materials),textures:(json.images||[]).map(i=>i.name),primitives,...(slime?{}:{sockets:made.sockets,equipment:made.equipment})},
  // Recommended collider, in metres (the engine does not apply it by itself).
  collider:made.collider,...(lods.length?{lods:lods.map((l,i)=>({level:i+1,url:'./'+DIR+'/lod'+(i+1)+'/'+spec.id+'.glb',triangles:l.triangles,distance:LOD_DISTANCES[i]}))}:{}),...(spec.variantOf?{variantOf:'warlike-creature-'+spec.variantOf}:{}),...(made.faceClips?{faceClips:made.faceClips}:{}),...(made.weapon?{weapon:made.weapon}:{}),...(made.leftHand?{leftHand:made.leftHand}:{})};
}
function propEntry({prop,triangles,size,json},atlas){const longest=Math.max(...size);
 return {id:'warlike-creature-prop-'+prop.id,name:prop.name,category:'Props',shape:'glb',url:'./'+DIR+'/props/'+prop.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:prop.kind?'warlike-creatures-gear':'warlike-creatures-props',packName:prop.kind?'WarLike Originals · Équipement des créatures':'WarLike Originals · Armes des créatures',theme:'fantasy',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-creatures',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.max(1,Math.round(v*64))),triangles,
  ...(hasPreview(atlas,'prop-'+prop.id)?{thumbnailUrl:'./'+DIR+'/previews/prop-'+prop.id+'.webp'}:{}),animationClips:[],textureFiles:[],attach:json.asset.extras.warlikeProp.attach,...(prop.owner?{madeFor:'warlike-creature-'+prop.owner}:{}),taxonomy:{games:['slime-adventure'],universe:'fantasy-isekai',family:prop.kind||'weapon',lod:0}}}
// Identity sheet: what the 2D and 2.5D versions of a creature must share with the 3D one.
function identity(built){return {schema:'warlike.creature-identity.v1',note:'Référence commune 3D / 2D / 2.5D : mêmes identifiants, mêmes proportions, mêmes couleurs. 64 px = 1 m.',
 creatures:built.map(({family,spec,size,made})=>({id:spec.id,model3dId:'warlike-creature-'+spec.id,name:spec.name,family:family.id,...(spec.element?{element:spec.element}:{}),tier:spec.tier,...(spec.role?{role:spec.role}:{}),
  heightMetres:+size[1].toFixed(3),widthMetres:+size[0].toFixed(3),depthMetres:+size[2].toFixed(3),...(family.id==='slime'?{bodyHeightMetres:spec.H,bodyRadiusMetres:spec.R}:{proportionsMetres:made.proportions}),silhouette:spec.silhouette,
  colours:Object.fromEntries(Object.entries(spec.materials).map(([k,m])=>[k,m.color])),glowing:Object.entries(spec.materials).filter(([,m])=>m.emissive).map(([k])=>k),translucent:Object.entries(spec.materials).filter(([,m])=>(m.alpha??1)<1).map(([k])=>k),
  ...(spec.palettes?{palettes:spec.palettes}:{}),...(family.id==='slime'?{}:{equipment:made.equipment,...(made.weapon?{weapon:made.weapon.prop}:{}),...(made.leftHand?{leftHand:made.leftHand.prop}:{})}),clips:made.clipNames,sprites:{iso:'./'+DIR+'/iso/'+spec.id+'.png',side:'./'+DIR+'/side/'+spec.id+'.png'}}))}}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const stale=[],built=buildAll(only?s=>s.id.startsWith(only):undefined),write=(file,content,label)=>{if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(label)}else{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content)}};
 for(const {family,spec,glb,triangles,primitives,made,lods} of built){write(join(out,spec.id+'.glb'),glb,spec.id);lods.forEach((l,i)=>write(join(out,'lod'+(i+1),spec.id+'.glb'),l.glb,'lod'+(i+1)+'/'+spec.id));
  if(triangles>family.budgets[spec.tier])throw Error(spec.id+' dépasse son budget : '+triangles+' > '+family.budgets[spec.tier]);
  console.log(spec.id.padEnd(22),TIERS[spec.tier].padEnd(12),String(triangles).padStart(6),'triangles',lods.length?('(LOD : '+lods.map(l=>l.triangles).join(', ')+')').padEnd(20):''.padEnd(20),String(made.bones.length).padStart(3),'os',String(primitives).padStart(3),'matériaux',(glb.length/1024).toFixed(0)+' Ko')}
 if(!only){const props=[...buildProps(),...buildGear(built)];for(const p of props){write(join(out,'props',p.prop.id+'.glb'),p.glb,'props/'+p.prop.id);console.log(('props/'+p.prop.id).padEnd(31),String(p.triangles).padStart(6),'triangles')}
  if(!arg('--out')){const atlas=atlasItems();
  write(join(root,'js/assets/warlike-creatures.js'),'// Generated by scripts/assets/build-warlike-creatures.mjs: do not edit by hand.\n// WarLike Originals · Créatures (Slime Adventure): skinned creatures with their own rigs, clips and embedded textures.\n'+
   'export const warlikeCreatureFamilies='+JSON.stringify(FAMILIES.map(f=>({id:f.id,name:f.name,pack:'warlike-creatures-'+f.id+'s'})))+';\n'+
   'export const warlikeCreatureModels3d=[\n'+[...built.map(b=>catalogEntry(b,atlas)),...props.map(p=>propEntry(p,atlas))].map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-creatures.js');
  // 2D (side view) and 2.5D (isometric) sprites, rendered from the same models by render-warlike-creatures.py.
  const spritesFile=join(root,DIR,'sprites.json'),sizes=existsSync(spritesFile)?JSON.parse(readFileSync(spritesFile,'utf8')):{},sprites=[];
  for(const {family,spec} of built)for(const [view,label] of [['side','2D'],['iso','2.5D isométrique']]){const size=sizes[spec.id]?.[view];if(!size)continue;
   sprites.push({id:'warlike-creature-'+view+'-'+spec.id,name:spec.name+' · '+label,category:'Monsters',kind:'prop',view,theme:'fantasy',width:size[0],height:size[1],sourceType:'png',spriteUrl:'./'+DIR+'/'+view+'/'+spec.id+'.png',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-creatures-'+family.id+'s-'+view,packName:'WarLike Originals · '+family.name+' · '+label,model3dId:'warlike-creature-'+spec.id})}
  write(join(root,'js/assets/warlike-creatures-2d.js'),'// Generated by scripts/assets/build-warlike-creatures.mjs: do not edit by hand.\n// WarLike Originals · Créatures as 2D sprites: side view (2D) and isometric (2.5D), rendered from the 3D models (model3dId).\n'+
   'export const warlikeCreatureSprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-creatures-2d.js');
  write(join(out,'identity.json'),JSON.stringify(identity(built),null,1)+'\n','identity.json')}}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}
}

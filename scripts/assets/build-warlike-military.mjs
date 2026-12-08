#!/usr/bin/env node
// Builds WarLike Originals · Forces armées (skinned, animated GLB files) from scripts/assets/warlike-characters/military.mjs.
// Same builder, skeleton, clips and GLB writer as build-warlike-characters.mjs.
// Usage: node scripts/assets/build-warlike-military.mjs [--check] [--only <id prefix>] [--out <dir>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildCharacter} from './warlike-characters/builder.mjs';
import {MILITARY,WEAPONS,gun,heldWeaponId,setGearDetail,ROLES_SPECIAL} from './warlike-characters/military.mjs';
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
  return {spec,mesh,sk,glb:again.glb,triangles,json:again.json,primitives:again.json.meshes.reduce((n,m)=>n+m.primitives.length,0)}});
}
function catalogEntry({spec,triangles,json,primitives}){
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const a of json.accessors.filter(a=>a.min&&a.type==='VEC3'))for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}
 const size=max.map((v,i)=>v-min[i]),longest=Math.max(...size),info=json.asset.extras.warlikeCharacter,m=spec.military;
 const atlasFile=join(root,DIR,'previews/atlas.json'),atlas=existsSync(atlasFile)?JSON.parse(readFileSync(atlasFile,'utf8')).items||{}:{};
 const preview=Object.hasOwn(atlas,spec.id+'.webp')||existsSync(join(root,DIR,'previews',spec.id+'.webp'));
 return {id:'warlike-military-'+spec.id,name:spec.name,category:'Characters',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike Originals',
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
 return {id:'warlike-military-weapon-'+wp.id,name:wp.name,category:'Weapons',genres:['tactical','battlefield','survival','horror'],tags:['arme','militaire',wp.style],masterModel3dId:'warlike-weapon-'+heldWeaponId(wp.style)+(wp.suppressed&&wp.style==='carbine'?'-suppressed':''),shape:'glb',url:'./'+DIR+'/weapons/'+wp.id+'.glb',license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',pack:'warlike-military-weapons',packName:'WarLike Originals · Armes fictives',theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles,
  ...(has?{thumbnailUrl:'./'+DIR+'/previews/weapon-'+wp.id+'.webp'}:{}),animationClips:[],textureFiles:[],attach:json.asset.extras.warlikeProp.attach,
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:'weapon',variant:wp.style,lod:0}};
}
// Independent equipment: the head gear, packs, launchers and tools of the soldiers as standalone props, one per
// army and kind, cut out of a soldier's own mesh with the origin on the socket it hangs from.
const GEAR_LABEL={head:{helmet:'Casque',soft:'Coiffure souple',command:'Coiffure de commandement',boonie:'Chapeau de brousse',ghillie:'Capuche de camouflage',special:'Casque forces spéciales',crew:'Casque d\'équipage',pilot:'Casque de pilote',eod:'Casque de déminage',jump:'Casque de saut'},
 pack:{small:'Petit sac',assault:'Sac d\'assaut',ruck:'Sac de marche',radio:'Poste radio',medic:'Sac médical',engineer:'Sac du génie',frame:'Claie de portage',ammo:'Sac de munitions et trépied',mortar:'Mortier porté',radioLong:'Poste radio longue portée',drone:'Sac et quadricoptère',parachute:'Parachute'},
 launcher:{at:'Lance-roquettes antichar',aa:'Lance-missile antiaérien'},tool:{'drone-controller':'Télécommande de drone','mine-detector':'Détecteur de mines'}};
const slug=s=>s.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
const SPECIAL=new Set(ROLES_SPECIAL.map(r=>r.id));
export function buildGear(built){const out=new Map(),donors=new Map();
 // The props come from a second build of the soldiers that wear them, with the extra detail switched on.
 const detailed=spec=>{if(!donors.has(spec.id)){setGearDetail(true);try{donors.set(spec.id,buildCharacter(spec))}finally{setGearDetail(false)}}return donors.get(spec.id)};
 // Donors: men first, and the special units last, so that a new role never replaces the soldier an existing prop was taken from.
 const rank=b=>(SPECIAL.has(b.spec.military.role)?2:0)+(b.spec.base==='male'?0:1);
 for(const b0 of [...built].sort((x,y)=>rank(x)-rank(y))){if(!b0.spec.military.home||!(b0.mesh.pieces||[]).some(pc=>!out.has(b0.spec.military.army+'-'+pc.kind+'-'+slug(pc.name))&&GEAR_LABEL[pc.kind]?.[pc.name]))continue;const d=detailed(b0.spec),b={...b0,mesh:d.mesh,sk:d.sk};
  for(const pc of b.mesh.pieces||[]){const army=b.spec.military.army,id=army+'-'+pc.kind+'-'+slug(pc.name);if(out.has(id)||!GEAR_LABEL[pc.kind]?.[pc.name])continue;
   const mesh=new SkinnedMesh(),groups=[...b.mesh.groups],used=new Set();
   for(const [key,a,z] of pc.ranges){const src=b.mesh.groups.get(key),dst=mesh.group(src.garment,src.material),remap=new Map();used.add(src.material);
    for(let i=a;i<z;i++){const v=src.indices[i];if(!remap.has(v)){remap.set(v,dst.positions.length);dst.positions.push(src.positions[v]);dst.normals.push(src.normals[v]);dst.weights.push({})}dst.indices.push(remap.get(v))}}
   void groups;for(const name of used){const m=b.spec.materials[name],o=typeof m==='string'?{color:m}:m;mesh.material(name,o.color,o)}
   const socket=b.sk.sockets.find(s=>s.name===pc.socket),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const g of mesh.groups.values())for(const q of g.positions)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q[i]-socket.world[i]);hi[i]=Math.max(hi[i],q[i]-socket.world[i])}
   const name=GEAR_LABEL[pc.kind][pc.name]+' · '+b.spec.military.armyName;
   const extras={warlikeProp:{schema:'warlike.prop.v1',id,name,kind:pc.kind==='head'?'headgear':pc.kind,fictional:true,units:'metres',attach:{socket:pc.socket,pivot:'socket'},bounds:{min:lo.map(v=>+v.toFixed(3)),max:hi.map(v=>+v.toFixed(3))},madeFor:{army,base:b.spec.base,from:b.spec.id},recipe:'scripts/assets/warlike-characters/military.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
   out.set(id,{id,name,kind:pc.kind,army,armyName:b.spec.military.armyName,from:b.spec.id,socket:pc.socket,...writeStaticGlb({name:id,mesh,origin:socket.world,extras})})}}
 return [...out.values()].sort((a,b)=>a.id<b.id?-1:1)}
function gearEntry({id,name,kind,army,from,socket,triangles,json},atlas){
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const a of json.accessors.filter(a=>a.min))for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}
 const size=max.map((v,i)=>v-min[i]),longest=Math.max(...size),has=Object.hasOwn(atlas,'gear-'+id+'.webp')||existsSync(join(root,DIR,'previews','gear-'+id+'.webp'));
 return {id:'warlike-military-gear-'+id,name,category:'Props',shape:'glb',url:'./'+DIR+'/gear/'+id+'.glb',license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',pack:'warlike-military-gear',packName:'WarLike Originals · Équipement militaire',theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.max(1,Math.round(v*64))),triangles,
  ...(has?{thumbnailUrl:'./'+DIR+'/previews/gear-'+id+'.webp'}:{}),...(Object.hasOwn(atlas,'gear-'+id+'-worn.webp')||existsSync(join(root,DIR,'previews','gear-'+id+'-worn.webp'))?{wornPreviewUrl:'./'+DIR+'/previews/gear-'+id+'-worn.webp'}:{}),animationClips:[],textureFiles:[],attach:{socket,pivot:'socket'},madeFor:'warlike-military-'+from,
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:kind==='head'?'headgear':kind,faction:army,lod:0}};
}
// Wear states as palettes (no second geometry): the home uniform and the gear, worn, muddy or scorched.
const hexMix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const WEAR={'état · usé':['#8f8a7a',.3],'état · boue':['#5a4630',.45],'état · brûlé':['#1f1c1a',.55]},WEAR_MATERIALS=['Camo1','Camo2','Camo3','Camo4','Vest','Helmet','Webbing','Pouch','Pack','Pad','Boots','Gloves','Coverall','FlightSuit','Coat','BombSuit','Canopy'];
export const wearPalettes=spec=>Object.fromEntries(Object.entries(WEAR).map(([name,[colour,t]])=>[name,Object.fromEntries(WEAR_MATERIALS.filter(m=>spec.materials[m]).map(m=>{const c=spec.materials[m];return [m,hexMix(typeof c==='string'?c:c.color,colour,t)]}))]));
if(process.argv[1]===fileURLToPath(import.meta.url)){
 mkdirSync(out,{recursive:true});const stale=[],specs=only?MILITARY.filter(s=>s.id.startsWith(only)):MILITARY,built=buildAll(specs);
 for(const {spec,glb,triangles,primitives} of built){const file=join(out,spec.id+'.glb');
  if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(glb)))stale.push(spec.id)}else writeFileSync(file,glb);
  console.log(spec.id.padEnd(28),String(triangles).padStart(6),'triangles',String(primitives).padStart(3),'primitives',(glb.length/1024).toFixed(0)+' Ko')}
 const weapons=buildWeapons();mkdirSync(join(out,'weapons'),{recursive:true});
 for(const {wp,glb,triangles} of weapons){const file=join(out,'weapons',wp.id+'.glb');
  if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(glb)))stale.push('weapons/'+wp.id)}else writeFileSync(file,glb);
  console.log(('weapons/'+wp.id).padEnd(28),String(triangles).padStart(6),'triangles',(glb.length/1024).toFixed(0)+' Ko')}
 const gear=only?[]:buildGear(built);if(gear.length)mkdirSync(join(out,'gear'),{recursive:true});
 for(const {id,glb,triangles} of gear){const file=join(out,'gear',id+'.glb');
  if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(glb)))stale.push('gear/'+id)}else writeFileSync(file,glb);
  console.log(('gear/'+id).padEnd(36),String(triangles).padStart(6),'triangles',(glb.length/1024).toFixed(0)+' Ko')}
 if(!only&&!arg('--out')){
  const armies=[...new Map(MILITARY.map(s=>[s.military.army,s.military])).values()];
  const atlasFile=join(root,DIR,'previews/atlas.json'),atlasItems=existsSync(atlasFile)?JSON.parse(readFileSync(atlasFile,'utf8')).items||{}:{};
  const wear=Object.fromEntries(armies.map(m=>[m.army,wearPalettes(MILITARY.find(s=>s.military.army===m.army&&s.military.role==='rifleman'&&s.military.home))]));
  // 2D (side view) and 2.5D (isometric) sprites of the soldiers, rendered from the same models by render-warlike-characters.py --sprites.
  const spritesFile=join(root,DIR,'sprites.json'),sizes=existsSync(spritesFile)?JSON.parse(readFileSync(spritesFile,'utf8')):{},sprites=[];
  for(const {spec} of built)for(const [view,label] of [['side','2D'],['iso','2.5D isométrique']]){const size=sizes[spec.id]?.[view];if(!size)continue;const m=spec.military;
   sprites.push({id:'warlike-military-'+view+'-'+spec.id,name:spec.name+' · '+label,category:'Characters',kind:'prop',view,theme:'military',width:size[0],height:size[1],sourceType:'png',spriteUrl:'./'+DIR+'/'+view+'/'+spec.id+'.png',license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',
    pack:'warlike-military-'+view,packName:'WarLike Originals · Forces armées · '+label,model3dId:'warlike-military-'+spec.id,faction:m.army,role:m.role})}
  const sprites2d='// Generated by scripts/assets/build-warlike-military.mjs: do not edit by hand.\n// WarLike Originals · Forces armées as 2D sprites: side view (2D) and isometric (2.5D), rendered from the 3D models (model3dId). 64 px = 1 m.\n'+
   'export const warlikeMilitarySprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n',spritesJs=join(root,'js/assets/warlike-military-2d.js');
  if(check){if(!existsSync(spritesJs)||readFileSync(spritesJs,'utf8')!==sprites2d)stale.push('js/assets/warlike-military-2d.js')}else writeFileSync(spritesJs,sprites2d);
  const catalog='// Generated by scripts/assets/build-warlike-military.mjs: do not edit by hand.\n'+
   '// WarLike Originals · Forces armées: fictional armies, skinned humanoids (Mixamo bone names, T-pose) with 12 shared clips.\n'+
   '// Camo1..Camo4 are the uniform materials; warlikeMilitaryPalettes gives their colours per army and environment.\n'+
   'export const warlikeMilitaryPalettes='+JSON.stringify(Object.fromEntries(armies.map(m=>[m.army,{name:m.armyName,home:MILITARY.find(s=>s.military.army===m.army&&s.military.home).military.environment,palettes:m.palettes}])))+';\n'+
   '// Which clips carry the weapon in the hand, slung on the back, or let it fall.\nexport const warlikeMilitaryWeaponClips='+JSON.stringify(WEAPON_CLIPS)+';\n'+
   '// Wear states: palettes of the uniform and the gear (worn, muddy, scorched), per army.\nexport const warlikeMilitaryWear='+JSON.stringify(wear)+';\n'+
   'export const warlikeMilitaryModels3d=[\n'+[...built.map(catalogEntry),...weapons.map(weaponEntry),...gear.map(g=>gearEntry(g,atlasItems))].map(e=>JSON.stringify(e)).join(',\n')+'\n];\n'+
   '// materialPalettes: named material sets that can replace a model\'s own colours (the uniform per environment).\n'+
   'for(const entry of warlikeMilitaryModels3d){const army=warlikeMilitaryPalettes[entry.taxonomy.faction];if(army&&entry.rig)entry.materialPalettes={...army.palettes,...warlikeMilitaryWear[entry.taxonomy.faction]};if(entry.weapon)entry.weapon.clips=warlikeMilitaryWeaponClips}\n';
  const catalogFile=join(root,'js/assets/warlike-military.js');
  if(check){if(!existsSync(catalogFile)||readFileSync(catalogFile,'utf8')!==catalog)stale.push('js/assets/warlike-military.js')}else writeFileSync(catalogFile,catalog);}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}
}

#!/usr/bin/env node
// Builds WarLike Originals · Mercenaires et cellule armée (lot MRC.01): ten skinned, animated GLB files from
// scripts/assets/warlike-characters/mercenaries.mjs with the builder, skeleton and clips of the characters.
// Writes assets/free/warlike/mercenaries/<id>.glb, metadata.json (warlike.master-models.v1) and
// js/assets/warlike-mercenaries.pending.js (models and native prefabs): the suffix keeps the module out of the
// convention-based collection index until the integration renames it.
// Usage: node scripts/assets/build-warlike-mercenaries.mjs [--check]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prefab,sha} from './build-warlike-vehicles.mjs';
import {buildCharacter} from './warlike-characters/builder.mjs';
import {MERCENARIES,FACTIONS} from './warlike-characters/mercenaries.mjs';
import {sampleClips,CLIP_NAMES} from './warlike-characters/animations.mjs';
import {writeCharacterGlb} from './warlike-characters/gltf.mjs';
import {withFace,faceClips,FACE_CLIP_NAMES} from './warlike-characters/face.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/mercenaries',out=join(root,DIR),check=process.argv.includes('--check');
export const TRIANGLE_BUDGET=9000;
const r=(v,d=3)=>+v.toFixed(d),url=id=>'./'+DIR+'/'+id+'.glb',cid=s=>'warlike-'+s.id;
export function buildAll(){const cache=new Map(),clipsFor=g=>{if(!cache.has(g))cache.set(g,[...withFace(sampleClips(g)),...faceClips()]);return cache.get(g)},names=[...CLIP_NAMES,...FACE_CLIP_NAMES];
 return MERCENARIES.map(spec=>{const {sk,mesh}=buildCharacter(spec),clips=clipsFor(spec.grip||null),info={schema:'warlike.character.v1',id:spec.id,name:spec.name,base:spec.base,theme:spec.theme,faction:spec.faction,height:sk.height,rig:'humanoid',boneNaming:'mixamo',restPose:'t-pose',facing:'+Z',units:'metres',bones:sk.bones.length,sockets:sk.sockets.map(s=>s.name),
   garments:[...new Set([...mesh.groups.values()].filter(g=>g.indices.length).map(g=>g.garment))],materials:[...mesh.materials.keys()],clips:names,grip:spec.grip||'none',fictional:true,recipe:'scripts/assets/warlike-characters/mercenaries.mjs',license:'CC0-1.0',author:'WarLike Originals'},extras={warlikeCharacter:info};
  const first=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});info.triangles=first.triangles;const w=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});if(w.triangles>TRIANGLE_BUDGET)throw Error(spec.id+' dépasse son budget : '+w.triangles);
  const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const m of w.json.meshes)for(const p of m.primitives){const a=w.json.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}}
  const sockets=w.json.nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>({name:n.name,local:(n.translation||[0,0,0]).map(v=>r(v,4))}));
  return {spec,glb:w.glb,triangles:w.triangles,size:max.map((v,i)=>v-min[i]),min,max,info,sockets,materials:w.json.materials.map(m=>m.name)}})}
const entry=c=>{const longest=Math.max(...c.size),s=c.spec,thumb=existsSync(join(out,'previews',s.id+'.webp'));return {id:cid(s),name:s.name,category:'Characters',genres:['military','action','shooter'],tags:['personnage','combattant',s.faction==='pmc'?'mercenaire':'cellule armée',s.role],shape:'glb',url:url(s.id),bytes:c.glb.length,sha256:sha(c.glb),license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',
 pack:'warlike-mercenaries',packName:'WarLike Originals · Mercenaires et cellule armée',theme:'military',sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',normalizedSize:c.size.map(v=>+(v/longest).toFixed(4)),placeSize:c.size.map(v=>Math.round(v*64)),triangles:c.triangles,...(thumb?{thumbnailUrl:'./'+DIR+'/previews/'+s.id+'.webp'}:{}),
 animationClips:c.info.clips,faceExpressions:FACE_CLIP_NAMES,textureFiles:[],taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:'mercenaries',lot:'MRC.01',faction:s.faction,role:s.role,lod:0},faction:{id:s.faction,name:FACTIONS[s.faction].name,fictional:true},weapon:s.weapon||'none',
 collider:{shape:'capsule',radius:s.base==='female'?.26:.3,height:r(c.info.height),centerY:r(c.info.height/2)},rig:{humanoid:true,boneNaming:'mixamo',restPose:'t-pose',bones:c.info.bones,sockets:c.info.sockets,garments:c.info.garments,materials:c.info.materials,base:c.info.base,height:c.info.height,grip:c.info.grip}}};
if(process.argv[1]===fileURLToPath(import.meta.url)){const stale=[],put=(file,data,label)=>{mkdirSync(dirname(file),{recursive:true});const same=existsSync(file)&&Buffer.compare(readFileSync(file),Buffer.from(data))===0;if(check){if(!same)stale.push(label)}else if(!same)writeFileSync(file,data)};
 const built=buildAll();for(const c of built){put(join(out,c.spec.id+'.glb'),c.glb,c.spec.id);console.log(c.spec.id.padEnd(22),String(c.triangles).padStart(5),'triangles',c.info.clips.length,'clips',(c.glb.length/1024).toFixed(0)+' Ko',c.spec.weapon||'-')}
 const meta={schema:'warlike.master-models.v1',collection:'WarLike Originals',family:'mercenaries',lot:'MRC.01',units:'metres',facing:'+Z',up:'+Y',origin:'on the ground, between the feet',restPose:'t-pose',rig:'humanoid, Mixamo bone names (mixamorig:*): the rig of the characters collection',bodyMotion:'in place: no clip moves the root',states:'one state',
  fictional:'two invented factions; no real group, emblem, flag or person',factions:FACTIONS,counts:{models:built.length,pmc:built.filter(c=>c.spec.faction==='pmc').length,cell:built.filter(c=>c.spec.faction==='cell').length},
  models:built.map(c=>({id:cid(c.spec),name:c.spec.name,faction:c.spec.faction,role:c.spec.role,weapon:c.spec.weapon||'none',base:c.spec.base,silhouette:c.spec.silhouette,glb:{url:url(c.spec.id),bytes:c.glb.length,sha256:sha(c.glb),triangles:c.triangles},size:{width:r(c.size[0]),height:r(c.size[1]),length:r(c.size[2])},bounds:{min:c.min.map(v=>r(v)),max:c.max.map(v=>r(v))},bodyHeight:c.info.height,sockets:c.sockets,clips:c.info.clips,garments:c.info.garments,materials:c.materials,grip:c.info.grip}))};
 put(join(out,'metadata.json'),JSON.stringify(meta,null,1)+'\n','metadata.json');
 put(join(root,'js/assets/warlike-mercenaries.pending.js'),'// Generated by scripts/assets/build-warlike-mercenaries.mjs: do not edit by hand.\n// WarLike Originals · Mercenaires et cellule armée (MRC.01), two fictional factions. Not wired: rename to warlike-mercenaries.js and run npm run build:runtime to integrate.\nexport const warlikeMercenaryModels3d=[\n'+built.map(c=>JSON.stringify(entry(c))).join(',\n')+'\n];\nexport const warlikeMercenaryPrefabs=[\n'+built.map(c=>JSON.stringify(prefab(cid(c.spec),c.spec.name,c.size))).join(',\n')+'\n];\n','js/assets/warlike-mercenaries.pending.js');
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}

#!/usr/bin/env node
// Builds WarLike Originals · OVNI (lot UFO.01): six craft with the vehicle kit (three visual states, two LODs) and four
// crew members with the character builder. Writes assets/free/warlike/ufo/** , metadata.json (warlike.master-models.v1)
// and js/assets/warlike-ufo.pending.js (models and native prefabs): the suffix keeps the module out of the
// convention-based collection index until the integration renames it.
// Usage: node scripts/assets/build-warlike-ufo.mjs [--check]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildVehicle,LOD_DISTANCES,prefab,sha} from './build-warlike-vehicles.mjs';
import {UFO_SHIPS,UFO_MATERIALS} from './warlike-vehicles/ufo.mjs';
import {buildCharacter} from './warlike-characters/builder.mjs';
import {ALIENS} from './warlike-characters/aliens.mjs';
import {sampleClips,CLIP_NAMES} from './warlike-characters/animations.mjs';
import {writeCharacterGlb} from './warlike-characters/gltf.mjs';
import {withFace,faceClips,FACE_CLIP_NAMES} from './warlike-characters/face.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/ufo',out=join(root,DIR),check=process.argv.includes('--check');
export const FAMILY={id:'ufo',lot:'UFO.01',name:'OVNI'},SHIP_BUDGET=12000,CREW_BUDGET=9000,PACK={pack:'warlike-ufo',packName:'WarLike Originals · OVNI',author:'WarLike Originals',license:'CC0-1.0',collection:'WarLike Originals',theme:'sci-fi',genres:['sci-fi','action','strategy'],textureFiles:[]};
const r=(v,d=3)=>+v.toFixed(d),url=(id,sub='')=>'./'+DIR+'/'+sub+id+'.glb',has=n=>existsSync(join(out,'previews',n));
export function buildShips(){return UFO_SHIPS.map(s=>{const spec={...s,category:'Vehicles',materials:{...UFO_MATERIALS,...s.materials}},b=buildVehicle(FAMILY,spec);if(b.main.triangles>(s.budget||SHIP_BUDGET))throw Error(s.id+' dépasse son budget : '+b.main.triangles);return {...b,spec}})}
export function buildCrew(){const clips=[...withFace(sampleClips(null)),...faceClips()],names=[...CLIP_NAMES,...FACE_CLIP_NAMES];return ALIENS.map(spec=>{const {sk,mesh}=buildCharacter(spec),extras={warlikeCharacter:{schema:'warlike.character.v1',id:spec.id,name:spec.name,base:spec.base,theme:spec.theme,height:sk.height,rig:'humanoid',boneNaming:'mixamo',restPose:'t-pose',facing:'+Z',units:'metres',bones:sk.bones.length,sockets:sk.sockets.map(s=>s.name),
  garments:[...new Set([...mesh.groups.values()].filter(g=>g.indices.length).map(g=>g.garment))],materials:[...mesh.materials.keys()],clips:names,fictional:true,recipe:'scripts/assets/warlike-characters/aliens.mjs',license:'CC0-1.0',author:'WarLike Originals'}};
 const first=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});extras.warlikeCharacter.triangles=first.triangles;const w=writeCharacterGlb({name:spec.id,mesh,sk,clips,extras});if(w.triangles>CREW_BUDGET)throw Error(spec.id+' dépasse son budget');
 const min=[1e9,1e9,1e9],max=[-1e9,-1e9,-1e9];for(const m of w.json.meshes)for(const p of m.primitives){const a=w.json.accessors[p.attributes.POSITION];for(let i=0;i<3;i++){min[i]=Math.min(min[i],a.min[i]);max[i]=Math.max(max[i],a.max[i])}}
 return {spec,glb:w.glb,triangles:w.triangles,size:max.map((v,i)=>v-min[i]),info:extras.warlikeCharacter}})}
const shipId=b=>'warlike-ufo-'+b.spec.id,thumb=id=>has(id+'.webp')?{thumbnailUrl:'./'+DIR+'/previews/'+id+'.webp'}:{};
const shipEntry=b=>{const size=b.main.size,longest=Math.max(...size);return {id:shipId(b),name:b.spec.name,category:'Vehicles',tags:['ovni','vaisseau',b.spec.role],shape:'glb',url:url(b.spec.id),bytes:b.main.glb.length,sha256:sha(b.main.glb),...PACK,sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-vehicles',
 normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles:b.main.triangles,...thumb(b.spec.id),animationClips:b.info.clips,taxonomy:{games:['sci-fi'],universe:'sci-fi',family:'ufo',lot:'UFO.01',role:b.spec.role,lod:0},parts:b.info.parts,sockets:b.info.sockets,crew:b.spec.crew,...(b.spec.passengers?{passengers:b.spec.passengers}:{}),hover:b.spec.hover,
 collider:{shape:'box',size:size.map(v=>r(v,2)),center:[r((b.main.min[0]+b.main.max[0])/2,2),r(size[1]/2,2),r((b.main.min[2]+b.main.max[2])/2,2)]},
 states:{master:{url:url(b.spec.id),sha256:sha(b.main.glb),triangles:b.main.triangles},damagedLight:{url:url(b.spec.id,'damaged-light/'),sha256:sha(b.damagedLight.glb),triangles:b.damagedLight.triangles},damaged:{url:url(b.spec.id,'damaged/'),sha256:sha(b.damaged.glb),triangles:b.damaged.triangles}},
 lods:b.lods.map((l,i)=>({level:i+1,url:url(b.spec.id,'lod'+(i+1)+'/'),sha256:sha(l.glb),triangles:l.triangles,distance:LOD_DISTANCES[i]}))}};
const crewEntry=c=>{const longest=Math.max(...c.size);return {id:'warlike-ufo-'+c.spec.id,name:c.spec.name,category:'Characters',tags:['ovni','extraterrestre','personnage',c.spec.role],shape:'glb',url:url(c.spec.id,'crew/'),bytes:c.glb.length,sha256:sha(c.glb),...PACK,sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-characters',
 normalizedSize:c.size.map(v=>+(v/longest).toFixed(4)),placeSize:c.size.map(v=>Math.round(v*64)),triangles:c.triangles,...thumb(c.spec.id),animationClips:c.info.clips,faceExpressions:FACE_CLIP_NAMES,taxonomy:{games:['sci-fi'],universe:'sci-fi',family:'ufo-crew',lot:'UFO.01',role:c.spec.role,lod:0},
 collider:{shape:'capsule',radius:.3,height:r(c.info.height),centerY:r(c.info.height/2)},rig:{humanoid:true,boneNaming:'mixamo',restPose:'t-pose',bones:c.info.bones,sockets:c.info.sockets,garments:c.info.garments,materials:c.info.materials,base:c.info.base,height:c.info.height}}};
if(process.argv[1]===fileURLToPath(import.meta.url)){const stale=[],put=(file,data,label)=>{mkdirSync(dirname(file),{recursive:true});const same=existsSync(file)&&Buffer.compare(readFileSync(file),Buffer.from(data))===0;if(check){if(!same)stale.push(label)}else if(!same)writeFileSync(file,data)};
 const ships=buildShips(),crew=buildCrew();
 for(const b of ships){put(join(out,b.spec.id+'.glb'),b.main.glb,b.spec.id);b.lods.forEach((l,i)=>put(join(out,'lod'+(i+1),b.spec.id+'.glb'),l.glb,'lod'+(i+1)+'/'+b.spec.id));put(join(out,'damaged',b.spec.id+'.glb'),b.damaged.glb,'damaged/'+b.spec.id);put(join(out,'damaged-light',b.spec.id+'.glb'),b.damagedLight.glb,'damaged-light/'+b.spec.id);
  console.log(b.spec.id.padEnd(16),String(b.main.triangles).padStart(5),'triangles (LOD :',b.lods.map(l=>l.triangles).join(', ')+' ; détruit :',b.damaged.triangles+')',b.info.clips.length,'clips',b.main.size.map(v=>v.toFixed(1)).join(' × '),'m')}
 for(const c of crew){put(join(out,'crew',c.spec.id+'.glb'),c.glb,c.spec.id);console.log(c.spec.id.padEnd(16),String(c.triangles).padStart(5),'triangles',c.info.clips.length,'clips')}
 const models=[...ships.map(shipEntry),...crew.map(crewEntry)],prefabs=[...ships.map(b=>prefab(shipId(b),b.spec.name,b.main.size)),...crew.map(c=>prefab('warlike-ufo-'+c.spec.id,c.spec.name,c.size))];
 const meta={schema:'warlike.master-models.v1',collection:'WarLike Originals',family:'ufo',lot:'UFO.01',units:'metres',facing:'+Z',up:'+Y',origin:'on the ground under the centre',bodyMotion:'the hull never moves in a clip; flight is the game\'s business (see hover)',states:'ships: master, damaged-light, damaged under one catalogue reference; crew: one state',
  counts:{ships:ships.length,crew:crew.length},ships:ships.map(b=>({id:shipId(b),name:b.spec.name,role:b.spec.role,silhouette:b.spec.silhouette,glb:{url:url(b.spec.id),bytes:b.main.glb.length,sha256:sha(b.main.glb),triangles:b.main.triangles},size:{width:r(b.main.size[0]),height:r(b.main.size[1]),length:r(b.main.size[2])},bounds:{min:b.main.min.map(v=>r(v)),max:b.main.max.map(v=>r(v))},
   nodes:b.nodeMeta,sockets:b.nodeMeta.filter(n=>n.kind==='socket'),clips:b.clipMeta,materials:b.materials,hover:b.spec.hover,states:shipEntry(b).states,lods:shipEntry(b).lods,crew:b.spec.crew,...(b.spec.passengers?{passengers:b.spec.passengers}:{})})),
  crew:crew.map(c=>({id:'warlike-ufo-'+c.spec.id,name:c.spec.name,role:c.spec.role,silhouette:c.spec.silhouette,glb:{url:url(c.spec.id,'crew/'),bytes:c.glb.length,sha256:sha(c.glb),triangles:c.triangles},size:{width:r(c.size[0]),height:r(c.size[1]),length:r(c.size[2])},bodyHeight:c.info.height,rig:'characters collection (mixamorig:*)',sockets:c.info.sockets,clips:c.info.clips,materials:c.info.materials}))};
 put(join(out,'metadata.json'),JSON.stringify(meta,null,1)+'\n','metadata.json');
 put(join(root,'js/assets/warlike-ufo.pending.js'),'// Generated by scripts/assets/build-warlike-ufo.mjs: do not edit by hand.\n// WarLike Originals · OVNI (UFO.01). Not wired: rename to warlike-ufo.js and run npm run build:runtime to integrate.\nexport const warlikeUfoModels3d=[\n'+models.map(m=>JSON.stringify(m)).join(',\n')+'\n];\nexport const warlikeUfoPrefabs=[\n'+prefabs.map(p=>JSON.stringify(p)).join(',\n')+'\n];\n','js/assets/warlike-ufo.pending.js');
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}

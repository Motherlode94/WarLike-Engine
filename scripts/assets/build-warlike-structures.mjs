#!/usr/bin/env node
// Builds the WarLike Originals collections made with the vehicle kit other than the land vehicles: military
// structures, aircraft and ships. For each: GLB in independent parts, two lower levels of detail, a destroyed variant,
// catalogue and sprite modules, native prefab with its Animator Controller, SHA-256, metadata.json for the 2D production.
//   node scripts/assets/build-warlike-structures.mjs [--check]
// Previews, sprites and masks: python3 scripts/assets/render-warlike-vehicles.py --collection <folder> [--sprites|--masks]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildVehicle,PALETTES,LOD_DISTANCES,TRIANGLE_BUDGET,prefab,sha} from './build-warlike-vehicles.mjs';
import {STRUCTURES,STRUCTURE_MATERIALS} from './warlike-vehicles/structures.mjs';
import {AIRCRAFT,SHIPS} from './warlike-vehicles/airnaval.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),check=process.argv.includes('--check');
export const FAMILY={id:'structures',lot:'MIL.12',name:'Structures militaires',kind:'structure',vehicles:STRUCTURES.map(s=>({...s,crew:0,materials:{...STRUCTURE_MATERIALS,...(s.materials||{})}}))};
export const COLLECTIONS=[
 {folder:'military-structures',family:FAMILY,prefix:'warlike-structure-',module:'warlike-structures',symbol:'warlikeStructure',pack:'warlike-military-structures',label:'Structures militaires',ruin:'détruit',origin:'on the ground',motion:'static: Hull is the root and never moves',lodFar:2,
  about:'buildings, emplacements and obstacles in independent parts, three levels of detail, a destroyed variant'},
 {folder:'military-aircraft',family:{id:'aircraft',lot:'MIL.07',name:'Aéronefs militaires',vehicles:AIRCRAFT.map(s=>({...s,category:'Vehicles'}))},prefix:'warlike-aircraft-',module:'warlike-aircraft',symbol:'warlikeAircraft',pack:'warlike-military-aircraft',label:'Aéronefs militaires',ruin:'épave',origin:'on the ground, on the landing gear',
  motion:'in place: no clip moves Hull; the engine flies the aircraft',lodFar:3,about:'helicopters, aeroplanes and drones in independent parts (rotors, propellers, gear, canopy, ramp), three levels of detail, a wreck'},
 {folder:'military-ships',family:{id:'ships',lot:'MIL.10',name:'Navires militaires',vehicles:SHIPS.map(s=>({...s,category:'Vehicles'}))},prefix:'warlike-ship-',module:'warlike-ships',symbol:'warlikeShip',pack:'warlike-military-ships',label:'Navires militaires',ruin:'épave',origin:'on the keel; Socket_Waterline gives the draught',
  motion:'in place: no clip moves Hull; the engine sails, rolls and pitches the ship; wakes are separate effects',lodFar:4,about:'boats, ships and a submarine in independent parts (screws, rudders, radar, guns, ramp), three levels of detail, a wreck'}];
if(process.argv[1]===fileURLToPath(import.meta.url)){const stale=[],write=(file,content,label)=>{if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(label)}else{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content)}};
 for(const C of COLLECTIONS){const DIR='assets/free/warlike/'+C.folder,out=join(root,DIR),structures=C.family.kind==='structure';
 const read=(f,d)=>existsSync(join(out,f))?JSON.parse(readFileSync(join(out,f),'utf8')):d,atlas=read('previews/atlas.json',{}).items||{},sizes=read('sprites.json',{}),has=n=>Object.hasOwn(atlas,n)||existsSync(join(out,'previews',n));
 const built=C.family.vehicles.map(spec=>{const b=buildVehicle(C.family,spec);if(b.main.triangles>TRIANGLE_BUDGET)throw Error(spec.id+' dépasse son budget : '+b.main.triangles);
  write(join(out,spec.id+'.glb'),b.main.glb,spec.id);b.lods.forEach((l,i)=>write(join(out,'lod'+(i+1),spec.id+'.glb'),l.glb,'lod'+(i+1)+'/'+spec.id));write(join(out,'damaged',spec.id+'.glb'),b.damaged.glb,'damaged/'+spec.id);
  console.log(spec.id.padEnd(18),String(b.main.triangles).padStart(5),'triangles (LOD :',b.lods.map(l=>l.triangles).join(', ')+' ; '+C.ruin+' :',b.damaged.triangles+')',b.info.parts.length,'pièces',b.info.clips.length,'clips');return b});
 const controllers=[...new Map(built.map(b=>[b.controller.id,b.controller])).values()],id=b=>C.prefix+b.spec.id,url=(b,sub='')=>'./'+DIR+'/'+sub+b.spec.id+'.glb';
 const entry=b=>{const size=b.main.size,longest=Math.max(...size);return {id:id(b),name:b.spec.name,category:b.spec.category,shape:'glb',url:url(b),license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:C.pack,packName:'WarLike Originals · '+C.label,theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-vehicles',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles:b.main.triangles,...(has(b.spec.id+'.webp')?{thumbnailUrl:'./'+DIR+'/previews/'+b.spec.id+'.webp'}:{}),
  animationClips:b.info.clips,textureFiles:[],materialPalettes:PALETTES,taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:C.family.id,lot:C.family.lot,role:b.spec.role,lod:0},parts:b.info.parts,sockets:b.info.sockets,...(structures?{}:{crew:b.spec.crew,...(b.spec.passengers?{passengers:b.spec.passengers}:{})}),primitives:b.main.primitives,
  collider:{shape:'box',size:size.map(v=>+v.toFixed(2)),center:[+((b.main.min[0]+b.main.max[0])/2).toFixed(2),+(size[1]/2).toFixed(2),+((b.main.min[2]+b.main.max[2])/2).toFixed(2)]},
  lods:b.lods.map((l,i)=>({level:i+1,url:url(b,'lod'+(i+1)+'/'),triangles:l.triangles,distance:LOD_DISTANCES[i]*C.lodFar,bytes:l.glb.length,sha256:sha(l.glb)})),damaged:{id:id(b)+'-damaged',url:url(b,'damaged/'),triangles:b.damaged.triangles},
  bytes:b.main.glb.length,sha256:sha(b.main.glb),animatorController:b.controller.id,nativePrefab:prefab(id(b),b.spec.name,size)}};
 const wreck=b=>{const {lods,damaged,thumbnailUrl,animatorController,nativePrefab,...rest}=entry(b),size=b.damaged.size,longest=Math.max(...size),n=b.spec.id+'-damaged.webp';void lods;void damaged;void thumbnailUrl;void animatorController;void nativePrefab;
  return {...rest,id:id(b)+'-damaged',name:b.spec.name+' ('+C.ruin+')',url:url(b,'damaged/'),triangles:b.damaged.triangles,normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),...(has(n)?{thumbnailUrl:'./'+DIR+'/previews/'+n}:{}),animationClips:[],variantOf:id(b),primitives:b.damaged.primitives,bytes:b.damaged.glb.length,sha256:sha(b.damaged.glb),taxonomy:{...rest.taxonomy,variant:'damaged'}}};
 const S=C.symbol;
 write(join(root,'js/assets/'+C.module+'.js'),'// Generated by scripts/assets/build-warlike-structures.mjs: do not edit by hand.\n// WarLike Originals · '+C.label+': '+C.about+'.\n'+
  'export const '+S+'AnimatorControllers=[\n'+controllers.map(c=>JSON.stringify(c)).join(',\n')+'\n];\nexport const '+S+'Models3d=[\n'+built.flatMap(b=>[entry(b),wreck(b)]).map(e=>JSON.stringify(e)).join(',\n')+'\n];\n'+
  'for(const e of '+S+'Models3d)if(e.nativePrefab)e.nativePrefab.components.animatorGraph=structuredClone('+S+'AnimatorControllers.find(c=>c.id===e.animatorController).graph);\n','js/assets/'+C.module+'.js');
 const sprites=built.flatMap(b=>[['side','2D (profil)'],['top','2D (dessus)'],['iso','2.5D isométrique']].filter(([v])=>sizes[b.spec.id]?.[v]).map(([v,label])=>({id:C.prefix+v+'-'+b.spec.id,name:b.spec.name+' · '+label,category:b.spec.category,kind:'prop',view:v,theme:'military',width:sizes[b.spec.id][v][0],height:sizes[b.spec.id][v][1],sourceType:'png',
  spriteUrl:'./'+DIR+'/'+v+'/'+b.spec.id+'.png',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:C.pack+'-'+v,packName:'WarLike Originals · '+C.label+' · '+label,model3dId:id(b)})));
 write(join(root,'js/assets/'+C.module+'-2d.js'),'// Generated by scripts/assets/build-warlike-structures.mjs: do not edit by hand.\n// WarLike Originals · '+C.label+' as sprites: side, top and isometric, 32 px = 1 m.\nexport const '+S+'Sprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/'+C.module+'-2d.js');
 write(join(out,'metadata.json'),JSON.stringify({schema:'warlike.master-models.v1',collection:'WarLike Originals',units:'metres',facing:'+Z',up:'+Y',origin:C.origin,spritePixelsPerMetre:32,bodyMotion:C.motion,recolourable:['Paint1','Paint2','Paint3','Insignia'],
  maskEncoding:'masks/<view>/<id>.png has the size of the sprite: R, G, B = coverage of Paint1, Paint2, Paint3; Insignia = white (min of R, G, B)',palettes:PALETTES,controllers:controllers.map(c=>({id:c.id,states:c.graph.states.map(s=>s.name),parameters:c.graph.parameters})),
  models:built.map(b=>({id:id(b),name:b.spec.name,category:b.spec.category,role:b.spec.role,glb:{url:url(b),bytes:b.main.glb.length,sha256:sha(b.main.glb),triangles:b.main.triangles},lods:b.lods.map((l,i)=>({level:i+1,url:url(b,'lod'+(i+1)+'/'),bytes:l.glb.length,sha256:sha(l.glb),triangles:l.triangles})),destroyed:{url:url(b,'damaged/'),bytes:b.damaged.glb.length,sha256:sha(b.damaged.glb)},
   size:{width:+b.main.size[0].toFixed(3),height:+b.main.size[1].toFixed(3),length:+b.main.size[2].toFixed(3)},bounds:{min:b.main.min.map(v=>+v.toFixed(3)),max:b.main.max.map(v=>+v.toFixed(3))},nodes:b.nodeMeta,clips:b.clipMeta,materials:b.materials,animatorController:b.controller.id,
   sprites:Object.fromEntries(['side','top','iso'].filter(v=>sizes[b.spec.id]?.[v]).map(v=>[v,{url:'./'+DIR+'/'+v+'/'+b.spec.id+'.png',width:sizes[b.spec.id][v][0],height:sizes[b.spec.id][v][1],...(existsSync(join(out,'masks',v,b.spec.id+'.png'))?{mask:'./'+DIR+'/masks/'+v+'/'+b.spec.id+'.png'}:{})}]))}))},null,1)+'\n',C.folder+'/metadata.json')}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}

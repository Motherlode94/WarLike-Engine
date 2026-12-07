#!/usr/bin/env node
// Builds WarLike Originals · Véhicules militaires (rigid node trees with clips) from scripts/assets/warlike-vehicles/.
// For every vehicle: LOD 0, LOD 1, LOD 2 and a damaged wreck, plus the catalogue js/assets/warlike-vehicles.js.
// Usage: node scripts/assets/build-warlike-vehicles.mjs [--check] [--only <id prefix>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Vehicle,writeVehicleGlb,MATERIALS} from './warlike-vehicles/kit.mjs';
import {ARMOR} from './warlike-vehicles/armor.mjs';
import {LAND} from './warlike-vehicles/land.mjs';
import {ARMIES,palette} from './warlike-characters/military.mjs';
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),DIR='assets/free/warlike/military-vehicles',check=process.argv.includes('--check'),only=arg('--only');
export const FAMILIES=[{id:'armor',lot:'MIL.02',name:'Chars et blindés',vehicles:ARMOR},{id:'land',lot:'MIL.03',name:'Véhicules terrestres',vehicles:LAND}];
export const LOD_DETAILS=[.55,.3],LOD_DISTANCES=[40,110],TRIANGLE_BUDGET=12000;
// One geometry, many liveries: the seven factions and four neutral environments as palettes of Paint1..3 and Insignia.
const ENV={forêt:'forest',désert:'desert',urbain:'urban',hiver:'winter'};
export const PALETTES={...Object.fromEntries(ARMIES.map(a=>{const p=palette(a,a.home);return ['faction · '+a.from+' ('+a.name+')',{Paint1:p[0],Paint2:p[1],Paint3:p[2],Insignia:a.insignia}]})),
 ...Object.fromEntries(Object.entries(ENV).map(([label,env])=>{const p=palette({tint:'#6a6a50',tintAmount:.08},env);return ['terrain · '+label,{Paint1:p[0],Paint2:p[1],Paint3:p[2]}]})),
 'état · usé':{Paint1:'#6b6a57',Paint2:'#55564a',Paint3:'#7d7a66'},'état · boue':{Paint1:'#5c5138',Paint2:'#4a4130',Paint3:'#6b5d42'}};
const make=(spec,o)=>{const v=new Vehicle(spec,o),clips=spec.build(v)||[];return {v,clips:o.damaged?[]:clips}};
export function buildVehicle(family,spec){const full=make(spec,{detail:1}),nodes=[...full.v.nodes.values()],meshNodes=new Set([...full.v.m.groups.values()].filter(g=>g.indices.length).map(g=>g.garment));
 const info={schema:'warlike.vehicle.v1',id:spec.id,name:spec.name,lot:family.lot,family:family.id,role:spec.role,fictional:true,units:'metres',facing:'+Z',crew:spec.crew,...(spec.passengers?{passengers:spec.passengers}:{}),
  parts:nodes.filter(n=>meshNodes.has(n.name)).map(n=>n.name),sockets:nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),clips:full.clips.map(c=>c.name),recipe:'scripts/assets/warlike-vehicles',license:'CC0-1.0',author:'WarLike Originals'};
 const write=(made,extra)=>writeVehicleGlb({name:spec.id,vehicle:made.v,clips:made.clips,extras:{warlikeVehicle:{...info,...extra}}});
 const main=write(full,{lod:0}),lods=LOD_DETAILS.map((detail,i)=>write(make(spec,{detail}),{lod:i+1,lodOf:spec.id})),damaged=write(make(spec,{detail:1,damaged:true}),{damaged:true,variantOf:spec.id,clips:[]});
 return {family,spec,info,main,lods,damaged}}
const atlasOf=()=>{const f=join(root,DIR,'previews/atlas.json');return existsSync(f)?JSON.parse(readFileSync(f,'utf8')).items||{}:{}};
function entry({family,spec,info,main,lods,damaged},atlas){const size=main.size,longest=Math.max(...size),has=n=>Object.hasOwn(atlas,n)||existsSync(join(root,DIR,'previews',n));
 return {id:'warlike-vehicle-'+spec.id,name:spec.name,category:'Vehicles',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',pack:'warlike-military-'+family.id,packName:'WarLike Originals · '+family.name,theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-vehicles',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles:main.triangles,
  ...(has(spec.id+'.webp')?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),animationClips:info.clips,textureFiles:[],materialPalettes:PALETTES,
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:family.id,lot:family.lot,role:spec.role,lod:0},
  // Independent parts (glTF nodes, each with its own pivot), attachment points, crew.
  parts:info.parts,sockets:info.sockets,crew:spec.crew,...(spec.passengers?{passengers:spec.passengers}:{}),primitives:main.primitives,
  // Recommended collider in metres (the engine does not apply it by itself): a box around the hull and the turret, on the ground.
  collider:{shape:'box',size:size.map(v=>+v.toFixed(2)),center:[0,+(size[1]/2).toFixed(2),+((main.min[2]+main.max[2])/2).toFixed(2)]},
  lods:lods.map((l,i)=>({level:i+1,url:'./'+DIR+'/lod'+(i+1)+'/'+spec.id+'.glb',triangles:l.triangles,distance:LOD_DISTANCES[i]})),
  damaged:{id:'warlike-vehicle-'+spec.id+'-damaged',url:'./'+DIR+'/damaged/'+spec.id+'.glb',triangles:damaged.triangles}}}
// The wreck is a model of its own in the catalogue (static, same pack).
const wreckEntry=(b,atlas)=>{const e=entry(b,atlas),size=b.damaged.size,longest=Math.max(...size),name=b.spec.id+'-damaged.webp',has=Object.hasOwn(atlas,name)||existsSync(join(root,DIR,'previews',name));const {lods,damaged,thumbnailUrl,...rest}=e;void lods;void damaged;void thumbnailUrl;
 return {...rest,id:e.id+'-damaged',name:b.spec.name+' (épave)',url:'./'+DIR+'/damaged/'+b.spec.id+'.glb',triangles:b.damaged.triangles,normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),...(has?{thumbnailUrl:'./'+DIR+'/previews/'+name}:{}),animationClips:[],variantOf:e.id,primitives:b.damaged.primitives,
  taxonomy:{...e.taxonomy,variant:'damaged'}}};
if(process.argv[1]===fileURLToPath(import.meta.url)){const stale=[],built=[],out=join(root,DIR);
 const write=(file,content,label)=>{if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(label)}else{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content)}};
 for(const family of FAMILIES)for(const spec of family.vehicles.filter(s=>!only||s.id.startsWith(only))){const b=buildVehicle(family,spec);built.push(b);
  if(b.main.triangles>TRIANGLE_BUDGET)throw Error(spec.id+' dépasse son budget : '+b.main.triangles);
  write(join(out,spec.id+'.glb'),b.main.glb,spec.id);b.lods.forEach((l,i)=>write(join(out,'lod'+(i+1),spec.id+'.glb'),l.glb,'lod'+(i+1)+'/'+spec.id));write(join(out,'damaged',spec.id+'.glb'),b.damaged.glb,'damaged/'+spec.id);
  console.log(spec.id.padEnd(20),String(b.main.triangles).padStart(5),'triangles (LOD :',b.lods.map(l=>l.triangles).join(', ')+' ; épave :',b.damaged.triangles+')',String(b.info.parts.length).padStart(3),'pièces',String(b.info.clips.length).padStart(2),'clips',(b.main.glb.length/1024).toFixed(0)+' Ko')}
 if(!only){const atlas=atlasOf(),spritesFile=join(root,DIR,'sprites.json'),sizes=existsSync(spritesFile)?JSON.parse(readFileSync(spritesFile,'utf8')):{},sprites=[];
  write(join(root,'js/assets/warlike-vehicles.js'),'// Generated by scripts/assets/build-warlike-vehicles.mjs: do not edit by hand.\n// WarLike Originals · Véhicules militaires: rigid vehicles made of independent nodes, with clips, three levels of detail and a wreck.\n'+
   'export const warlikeVehicleFamilies='+JSON.stringify(FAMILIES.map(f=>({id:f.id,lot:f.lot,name:f.name,pack:'warlike-military-'+f.id})))+';\n'+
   'export const warlikeVehicleModels3d=[\n'+built.flatMap(b=>[entry(b,atlas),wreckEntry(b,atlas)]).map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-vehicles.js');
  for(const b of built)for(const [view,label] of [['side','2D (profil)'],['top','2D (dessus)'],['iso','2.5D isométrique']]){const size=sizes[b.spec.id]?.[view];if(!size)continue;
   sprites.push({id:'warlike-vehicle-'+view+'-'+b.spec.id,name:b.spec.name+' · '+label,category:'Vehicles',kind:'prop',view,theme:'military',width:size[0],height:size[1],sourceType:'png',spriteUrl:'./'+DIR+'/'+view+'/'+b.spec.id+'.png',license:'CC0-1.0',author:'WarLike',collection:'WarLike Originals',
    pack:'warlike-military-'+b.family.id+'-'+view,packName:'WarLike Originals · '+b.family.name+' · '+label,model3dId:'warlike-vehicle-'+b.spec.id})}
  write(join(root,'js/assets/warlike-vehicles-2d.js'),'// Generated by scripts/assets/build-warlike-vehicles.mjs: do not edit by hand.\n// WarLike Originals · Véhicules militaires as sprites: side (2D), top (2D top-down) and isometric (2.5D), 32 px = 1 m.\n'+
   'export const warlikeVehicleSprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-vehicles-2d.js')}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}
void MATERIALS;

#!/usr/bin/env node
// Builds WarLike Originals · Véhicules militaires (rigid node trees with clips) from scripts/assets/warlike-vehicles/.
// For every vehicle: LOD 0, LOD 1, LOD 2 and a damaged wreck, plus the catalogue js/assets/warlike-vehicles.js.
// Usage: node scripts/assets/build-warlike-vehicles.mjs [--check] [--only <id prefix>]
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {inspectAnimatorGraph} from '../../js/core/animator-graph.js';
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
// One geometry, many liveries: seven factions, four environments, two states and two plain tints as palettes of Paint1..3 and Insignia.
const ENV={forêt:'forest',désert:'desert',urbain:'urban',hiver:'winter'};
export const PALETTES={...Object.fromEntries(ARMIES.map(a=>{const p=palette(a,a.home);return ['faction · '+a.from+' ('+a.name+')',{Paint1:p[0],Paint2:p[1],Paint3:p[2],Insignia:a.insignia}]})),
 ...Object.fromEntries(Object.entries(ENV).map(([label,env])=>{const p=palette({tint:'#6a6a50',tintAmount:.08},env);return ['terrain · '+label,{Paint1:p[0],Paint2:p[1],Paint3:p[2]}]})),
 'état · usé':{Paint1:'#6b6a57',Paint2:'#55564a',Paint3:'#7d7a66'},'état · boue':{Paint1:'#5c5138',Paint2:'#4a4130',Paint3:'#6b5d42'},
 // Plain liveries: night or special forces black, navy or police blue.
 'teinte · noir':{Paint1:'#2a2c2f',Paint2:'#1a1b1d',Paint3:'#3b3e42'},'teinte · bleu':{Paint1:'#2f4a6b',Paint2:'#1f3550',Paint3:'#4a6a8c'}};
// Idle: a real clip that holds the rest pose, so an Animator Controller has a default state that moves nothing.
const IDLE={name:'Idle',duration:1,loop:true,tracks:[{node:'Hull',rotation:[[0,[0,0,0,1]],[1,[0,0,0,1]]]}]};
const make=(spec,o)=>{const v=new Vehicle(spec,o),clips=spec.build(v)||[];return {v,clips:o.damaged?[]:[IDLE,...clips]}};
export const sha=buffer=>createHash('sha256').update(buffer).digest('hex');
// ---------------------------------------------------------------- Animator Controllers (the engine's own graph format)
const LOOPING=new Set(['FanSpin','BridgeSwing','ElevatorsTilt','CiwsSweep','CameraTilt','MastScan','JetTurn','LauncherTraverse','RotorSpin','TailRotorSpin','PropSpin','RudderTurn','PlanesTilt','OutboardTurn','GunSweep','GantryMove','FlagWave','WindsockSwing','HoistTurn','SearchlightSweep','RadarSpin','Steer','TurretSweep','GunElevate','GunTraverse','SensorScan','DishScan','CraneTurn','ArmTurn','ArmDig','LampSweep','HoseUnreel']),ONE_SHOT=new Set(['Fire']);
const parameterOf=clip=>clip[0].toLowerCase()+clip.slice(1);
/**
 * Default Animator Controller of a vehicle, from its real clips: Idle is the entry; Drive and Reverse follow the
 * speed the engine measures (parameter « speed », metres per second) and the Bool « reverse »; every other clip is a
 * state of its own behind a Bool (held poses and loops) or a Trigger (Fire, which returns to Idle when it ends).
 * It decides nothing about the game: the creator sets the parameters from WarScript, C#, Blueprint or WarNode.
 */
export function vehicleAnimatorGraph(clips){const id=name=>'state-'+name,states=clips.map((c,i)=>({id:id(c.name),name:c.name,clip:c.name,duration:c.duration,loop:!!c.loop,speed:1,x:60+240*(i%4),y:60+120*Math.floor(i/4),events:[]}));
 const parameters=[{name:'reverse',type:'bool',default:false}],transitions=[],go=(from,to,conditions,extra={})=>transitions.push({from:id(from),to:id(to),conditions,blend:.2,...extra}),is=(parameter,operator,value)=>({parameter,operator,value});
 // Things that do not drive (buildings, emplacements) have no Drive clip: their controller starts with Idle alone.
 if(clips.some(c=>c.name==='Drive')){go('Idle','Reverse',[is('speed','>',.2),is('reverse','==',true)]);go('Idle','Drive',[is('speed','>',.2),is('reverse','==',false)]);go('Drive','Idle',[is('speed','<=',.2)]);go('Reverse','Idle',[is('speed','<=',.2)]);go('Drive','Reverse',[is('reverse','==',true)]);go('Reverse','Drive',[is('reverse','==',false)])}else parameters.length=0;
 for(const c of clips){if(['Idle','Drive','Reverse'].includes(c.name))continue;const p=parameterOf(c.name);
  if(ONE_SHOT.has(c.name)){parameters.push({name:p,type:'trigger',default:false});transitions.push({from:'*',to:id(c.name),conditions:[{parameter:p,operator:'trigger'}],blend:.05});go(c.name,'Idle',[],{hasExitTime:true,exitTime:1,blend:.1})}
  else{parameters.push({name:p,type:'bool',default:false});go('Idle',c.name,[is(p,'==',true)],{blend:LOOPING.has(c.name)?.2:.05});go(c.name,'Idle',[is(p,'==',false)],{blend:.3})}}
 const graph={enabled:true,entry:id('Idle'),states,transitions,layers:[],parameters},errors=inspectAnimatorGraph(graph);if(errors.length)throw Error('Animator Controller invalide : '+errors.join(' '));return graph}
// Vehicles with the same clips (names, durations, loops) share one controller.
const controllers=new Map();
function controllerFor(spec,clips,kind='vehicle'){const key=JSON.stringify(clips.map(c=>[c.name,c.duration,!!c.loop]));if(!controllers.has(key))controllers.set(key,{id:'warlike-'+kind+'-controller-'+spec.id,name:'Animator · '+spec.name,revision:1,rootMotion:false,graph:vehicleAnimatorGraph(clips)});return controllers.get(key)}
export function buildVehicle(family,spec){const full=make(spec,{detail:1}),nodes=[...full.v.nodes.values()],meshNodes=new Set([...full.v.m.groups.values()].filter(g=>g.indices.length).map(g=>g.garment));
 const kind=family.kind||'vehicle',info={schema:'warlike.'+kind+'.v1',id:spec.id,name:spec.name,lot:family.lot,family:family.id,role:spec.role,fictional:true,units:'metres',facing:'+Z',crew:spec.crew,...(spec.passengers?{passengers:spec.passengers}:{}),
  parts:nodes.filter(n=>meshNodes.has(n.name)).map(n=>n.name),sockets:nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),clips:full.clips.map(c=>c.name),recipe:'scripts/assets/warlike-vehicles',license:'CC0-1.0',author:'WarLike Originals'};
 const write=(made,extra)=>writeVehicleGlb({name:spec.id,vehicle:made.v,clips:made.clips,extras:{[kind==='vehicle'?'warlikeVehicle':'warlikeStructure']:{...info,...extra}}});
 const controller=controllerFor(spec,full.clips,kind),clipMeta=full.clips.map(c=>({name:c.name,duration:c.duration,loop:!!c.loop,nodes:[...new Set(c.tracks.map(t=>t.node))]})),r3=p=>p.map(x=>+x.toFixed(4));
 const nodeMeta=nodes.map(n=>({name:n.name,parent:n.parent||null,pivot:r3(n.pivot),kind:n.name.startsWith('Socket_')?'socket':meshNodes.has(n.name)?'part':'pivot'})),materials=[...new Set([...full.v.m.groups.values()].filter(g=>g.indices.length).map(g=>g.material))].map(name=>({name,color:full.v.matInfo[name].color}));
 const main=write(full,{lod:0}),lods=LOD_DETAILS.map((detail,i)=>write(make(spec,{detail}),{lod:i+1,lodOf:spec.id})),damaged=write(make(spec,{detail:1,damaged:true}),{damaged:true,variantOf:spec.id,clips:[]});
 // Intermediate state between the master and the wreck: same nodes, pivots, sockets and clips.
 // It must keep every recolourable material of the master: if a torn-off part carried the only patch of one, the next
 // attempt moves the impacts, and the fifth tears nothing off.
 const paints=made=>[...new Set([...made.v.m.groups.values()].filter(g=>g.indices.length&&/^Paint[123]$|^Insignia$/.test(g.material)).map(g=>g.material))].sort().join();
 let lightMade;for(let attempt=1;attempt<=6;attempt++){lightMade=make(spec,{detail:1,light:attempt});if(paints(lightMade)===paints(full))break;if(attempt===6)throw Error(spec.id+' : la variante damaged-light perd un matériau recolorable')}
 const damagedLight=write(lightMade,{damagedLight:true,variantOf:spec.id});
 return {family,spec,info,main,lods,damaged,damagedLight,controller,clipMeta,nodeMeta,materials}}
const atlasOf=()=>{const f=join(root,DIR,'previews/atlas.json');return existsSync(f)?JSON.parse(readFileSync(f,'utf8')).items||{}:{}};
function entry({family,spec,info,main,lods,damaged,damagedLight,controller},atlas){const size=main.size,longest=Math.max(...size),has=n=>Object.hasOwn(atlas,n)||existsSync(join(root,DIR,'previews',n));
 return {id:'warlike-vehicle-'+spec.id,name:spec.name,category:'Vehicles',shape:'glb',url:'./'+DIR+'/'+spec.id+'.glb',license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',pack:'warlike-military-'+family.id,packName:'WarLike Originals · '+family.name,theme:'military',
  sourceUrl:'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/warlike-vehicles',normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),triangles:main.triangles,
  ...(has(spec.id+'.webp')?{thumbnailUrl:'./'+DIR+'/previews/'+spec.id+'.webp'}:{}),animationClips:info.clips,textureFiles:[],materialPalettes:PALETTES,
  taxonomy:{games:['iron-defiance','broken-front'],universe:'modern-military',family:family.id,lot:family.lot,role:spec.role,lod:0},
  // Independent parts (glTF nodes, each with its own pivot), attachment points, crew.
  parts:info.parts,sockets:info.sockets,crew:spec.crew,...(spec.passengers?{passengers:spec.passengers}:{}),primitives:main.primitives,
  // Recommended collider in metres (the engine does not apply it by itself): a box around the hull and the turret, on the ground.
  collider:{shape:'box',size:size.map(v=>+v.toFixed(2)),center:[0,+(size[1]/2).toFixed(2),+((main.min[2]+main.max[2])/2).toFixed(2)]},
  lods:lods.map((l,i)=>({level:i+1,url:'./'+DIR+'/lod'+(i+1)+'/'+spec.id+'.glb',triangles:l.triangles,distance:LOD_DISTANCES[i],bytes:l.glb.length,sha256:sha(l.glb)})),
  damaged:{id:'warlike-vehicle-'+spec.id+'-damaged',url:'./'+DIR+'/damaged/'+spec.id+'.glb',triangles:damaged.triangles},
  damagedLight:{url:'./'+DIR+'/damaged-light/'+spec.id+'.glb',triangles:damagedLight.triangles,bytes:damagedLight.glb.length,sha256:sha(damagedLight.glb)},
  // The three visual states of one model, under its single catalogue reference: intact, damaged, destroyed.
  states:{master:{url:'./'+DIR+'/'+spec.id+'.glb',sha256:sha(main.glb),triangles:main.triangles},damagedLight:{url:'./'+DIR+'/damaged-light/'+spec.id+'.glb',sha256:sha(damagedLight.glb),triangles:damagedLight.triangles},damaged:{url:'./'+DIR+'/damaged/'+spec.id+'.glb',sha256:sha(damaged.glb),triangles:damaged.triangles}},
  // Exact file a loader must receive at this path, and the default Animator Controller (shared when clips match).
  bytes:main.glb.length,sha256:sha(main.glb),animatorController:controller.id,nativePrefab:prefab('warlike-vehicle-'+spec.id,spec.name,size)}}
// Prefab in the engine's native format: dropped in a scene, it is the model with its Animator Controller in place.
export const prefab=(id,name,size)=>({id:id+'-prefab',name,mode:'3d',version:1,components:{type:'mesh3d',assetId:id,model3dId:id,meshShape:'glb',x:0,y:0,w:Math.round(size[0]*64),h:Math.round(size[1]*64),depth3d:Math.round(size[2]*64),elevation3d:0,rotation:0,color:'#ffffff',
  animationAuto:false,animationPreview:false,collision3d:false,collider3d:{enabled:false,shape:'box',width:+size[0].toFixed(2),height:+size[1].toFixed(2),depth:+size[2].toFixed(2),offsetX:0,offsetY:0,offsetZ:0}},validation:{nativeFormat:true,visual:false,physics:false,scaleCalibrated:true}});
// The wreck is a model of its own in the catalogue (static, same pack).
const wreckEntry=(b,atlas)=>{const e=entry(b,atlas),size=b.damaged.size,longest=Math.max(...size),name=b.spec.id+'-damaged.webp',has=Object.hasOwn(atlas,name)||existsSync(join(root,DIR,'previews',name));const {lods,damaged,damagedLight,states,thumbnailUrl,animatorController,nativePrefab,...rest}=e;void lods;void damaged;void damagedLight;void states;void thumbnailUrl;void animatorController;void nativePrefab;
 return {...rest,id:e.id+'-damaged',name:b.spec.name+' (épave)',url:'./'+DIR+'/damaged/'+b.spec.id+'.glb',triangles:b.damaged.triangles,normalizedSize:size.map(v=>+(v/longest).toFixed(4)),placeSize:size.map(v=>Math.round(v*64)),...(has?{thumbnailUrl:'./'+DIR+'/previews/'+name}:{}),animationClips:[],variantOf:e.id,primitives:b.damaged.primitives,bytes:b.damaged.glb.length,sha256:sha(b.damaged.glb),
  taxonomy:{...e.taxonomy,variant:'damaged'}}};
if(process.argv[1]===fileURLToPath(import.meta.url)){const stale=[],built=[],out=join(root,DIR);
 const write=(file,content,label)=>{if(check){if(!existsSync(file)||Buffer.compare(readFileSync(file),Buffer.from(content)))stale.push(label)}else{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,content)}};
 for(const family of FAMILIES)for(const spec of family.vehicles.filter(s=>!only||s.id.startsWith(only))){const b=buildVehicle(family,spec);built.push(b);
  if(b.main.triangles>TRIANGLE_BUDGET)throw Error(spec.id+' dépasse son budget : '+b.main.triangles);
  write(join(out,spec.id+'.glb'),b.main.glb,spec.id);b.lods.forEach((l,i)=>write(join(out,'lod'+(i+1),spec.id+'.glb'),l.glb,'lod'+(i+1)+'/'+spec.id));write(join(out,'damaged',spec.id+'.glb'),b.damaged.glb,'damaged/'+spec.id);write(join(out,'damaged-light',spec.id+'.glb'),b.damagedLight.glb,'damaged-light/'+spec.id);
  console.log(spec.id.padEnd(20),String(b.main.triangles).padStart(5),'triangles (LOD :',b.lods.map(l=>l.triangles).join(', ')+' ; épave :',b.damaged.triangles+')',String(b.info.parts.length).padStart(3),'pièces',String(b.info.clips.length).padStart(2),'clips',(b.main.glb.length/1024).toFixed(0)+' Ko')}
 if(!only){const atlas=atlasOf(),spritesFile=join(root,DIR,'sprites.json'),sizes=existsSync(spritesFile)?JSON.parse(readFileSync(spritesFile,'utf8')):{},sprites=[];
  write(join(root,'js/assets/warlike-vehicles.js'),'// Generated by scripts/assets/build-warlike-vehicles.mjs: do not edit by hand.\n// WarLike Originals · Véhicules militaires: rigid vehicles made of independent nodes, with clips, three levels of detail and a wreck.\n'+
   'export const warlikeVehicleFamilies='+JSON.stringify(FAMILIES.map(f=>({id:f.id,lot:f.lot,name:f.name,pack:'warlike-military-'+f.id})))+';\n'+
   '// Animator Controllers in the project format ({id, name, revision, graph}); vehicles with the same clips share one.\nexport const warlikeVehicleAnimatorControllers=[\n'+[...controllers.values()].map(c=>JSON.stringify(c)).join(',\n')+'\n];\n'+
   'export const warlikeVehicleModels3d=[\n'+built.flatMap(b=>[entry(b,atlas),wreckEntry(b,atlas)]).map(e=>JSON.stringify(e)).join(',\n')+'\n];\n'+
   '// Each prefab carries its own copy of its default controller graph, free to edit without touching the others.\nfor(const e of warlikeVehicleModels3d)if(e.nativePrefab)e.nativePrefab.components.animatorGraph=structuredClone(warlikeVehicleAnimatorControllers.find(c=>c.id===e.animatorController).graph);\n','js/assets/warlike-vehicles.js');
  // One description of every master model for the 2D production (WAR Multi-Dimension Framework): parts, pivots, clips, materials, files.
  const masks=existsSync(join(root,DIR,'masks'));
  write(join(root,DIR,'metadata.json'),JSON.stringify({schema:'warlike.master-models.v1',collection:'WarLike Originals',units:'metres',facing:'+Z',up:'+Y',origin:'on the ground, at the centre of the vehicle',spritePixelsPerMetre:32,
   bodyMotion:'in place: no clip moves Hull; the engine moves, turns and simulates the vehicle',recolourable:['Paint1','Paint2','Paint3','Insignia'],
   maskEncoding:'masks/<view>/<id>.png has the size of the sprite: R, G, B = coverage of Paint1, Paint2, Paint3; Insignia = white (min of R, G, B)',palettes:PALETTES,
   controllers:[...controllers.values()].map(c=>({id:c.id,states:c.graph.states.map(s=>s.name),parameters:c.graph.parameters})),
   models:built.map(b=>({id:'warlike-vehicle-'+b.spec.id,name:b.spec.name,family:b.family.id,lot:b.family.lot,role:b.spec.role,glb:{url:'./'+DIR+'/'+b.spec.id+'.glb',bytes:b.main.glb.length,sha256:sha(b.main.glb),triangles:b.main.triangles},
    lods:b.lods.map((l,i)=>({level:i+1,url:'./'+DIR+'/lod'+(i+1)+'/'+b.spec.id+'.glb',bytes:l.glb.length,sha256:sha(l.glb),triangles:l.triangles})),wreck:{url:'./'+DIR+'/damaged/'+b.spec.id+'.glb',bytes:b.damaged.glb.length,sha256:sha(b.damaged.glb)},damagedLight:{url:'./'+DIR+'/damaged-light/'+b.spec.id+'.glb',bytes:b.damagedLight.glb.length,sha256:sha(b.damagedLight.glb),triangles:b.damagedLight.triangles},states:{master:{url:'./'+DIR+'/'+b.spec.id+'.glb',sha256:sha(b.main.glb)},damagedLight:{url:'./'+DIR+'/damaged-light/'+b.spec.id+'.glb',sha256:sha(b.damagedLight.glb)},damaged:{url:'./'+DIR+'/damaged/'+b.spec.id+'.glb',sha256:sha(b.damaged.glb)}},
    size:{width:+b.main.size[0].toFixed(3),height:+b.main.size[1].toFixed(3),length:+b.main.size[2].toFixed(3)},bounds:{min:b.main.min.map(v=>+v.toFixed(3)),max:b.main.max.map(v=>+v.toFixed(3))},
    nodes:b.nodeMeta,clips:b.clipMeta,materials:b.materials,animatorController:b.controller.id,
    sprites:Object.fromEntries(['side','top','iso'].filter(v=>sizes[b.spec.id]?.[v]).map(v=>[v,{url:'./'+DIR+'/'+v+'/'+b.spec.id+'.png',width:sizes[b.spec.id][v][0],height:sizes[b.spec.id][v][1],...(masks&&existsSync(join(root,DIR,'masks',v,b.spec.id+'.png'))?{mask:'./'+DIR+'/masks/'+v+'/'+b.spec.id+'.png'}:{})}]))}))},null,1)+'\n','metadata.json');
  for(const b of built)for(const [view,label] of [['side','2D (profil)'],['top','2D (dessus)'],['iso','2.5D isométrique']]){const size=sizes[b.spec.id]?.[view];if(!size)continue;
   sprites.push({id:'warlike-vehicle-'+view+'-'+b.spec.id,name:b.spec.name+' · '+label,category:'Vehicles',kind:'prop',view,theme:'military',width:size[0],height:size[1],sourceType:'png',spriteUrl:'./'+DIR+'/'+view+'/'+b.spec.id+'.png',license:'CC0-1.0',author:'WarLike Originals',collection:'WarLike Originals',
    pack:'warlike-military-'+b.family.id+'-'+view,packName:'WarLike Originals · '+b.family.name+' · '+label,model3dId:'warlike-vehicle-'+b.spec.id})}
  write(join(root,'js/assets/warlike-vehicles-2d.js'),'// Generated by scripts/assets/build-warlike-vehicles.mjs: do not edit by hand.\n// WarLike Originals · Véhicules militaires as sprites: side (2D), top (2D top-down) and isometric (2.5D), 32 px = 1 m.\n'+
   'export const warlikeVehicleSprites2d=[\n'+sprites.map(e=>JSON.stringify(e)).join(',\n')+'\n];\n','js/assets/warlike-vehicles-2d.js')}
 if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}}
void MATERIALS;

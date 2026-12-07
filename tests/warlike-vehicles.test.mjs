import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials,assetMaterialPalettes} from '../js/core/model-material-colors.js';
import {warlikeVehicleModels3d,warlikeVehicleFamilies,warlikeVehicleAnimatorControllers} from '../js/assets/warlike-vehicles.js';
import {createHash} from 'node:crypto';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,setAnimatorTrigger,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
import {warlikeVehicleSprites2d} from '../js/assets/warlike-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {FAMILIES,TRIANGLE_BUDGET,PALETTES} from '../scripts/assets/build-warlike-vehicles.mjs';

const file=path=>new URL('../'+path.replace(/^\.\//,''),import.meta.url);
const cache=new Map(),loadUrl=async url=>{if(!cache.has(url)){const b=readFileSync(file(url));cache.set(url,await parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)))}return cache.get(url)};
const json=url=>{const b=readFileSync(file(url));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString('utf8'))};
const vehicles=warlikeVehicleModels3d.filter(e=>!e.variantOf),wrecks=warlikeVehicleModels3d.filter(e=>e.variantOf);
const node=(g,name)=>g.rig.nodes.findIndex(n=>n.name===name),clipOf=(g,name)=>g.rig.animations.find(c=>c.name===name);
const world=(g,clip,phase,name)=>{const i=node(g,name);assert.ok(i>=0,name);const c=clip?clipOf(g,clip):null;assert.ok(!clip||c,clip);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[i]};
const at=(g,clip,phase,name)=>{const m=world(g,clip,phase,name);return [m[12],m[13],m[14]]},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));

test('the vehicle GLB files, their levels of detail, wrecks and catalogue are up to date with their recipes',()=>{
 execFileSync(process.execPath,['scripts/assets/build-warlike-vehicles.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'});
 const specs=FAMILIES.flatMap(f=>f.vehicles);assert.deepEqual(vehicles.map(e=>e.id),specs.map(s=>'warlike-vehicle-'+s.id));assert.deepEqual(wrecks.map(e=>e.id),specs.map(s=>'warlike-vehicle-'+s.id+'-damaged'));
 assert.equal(new Set(warlikeVehicleModels3d.map(e=>e.id)).size,warlikeVehicleModels3d.length);assert.deepEqual(warlikeVehicleFamilies.map(f=>f.lot),FAMILIES.map(f=>f.lot));
 const atlas=JSON.parse(readFileSync(file('assets/free/warlike/military-vehicles/previews/atlas.json'),'utf8')).items;
 for(const e of warlikeVehicleModels3d){assert.ok(realModels3d.includes(e),e.id+' is in the 3D catalogue');assert.ok(atlas[e.thumbnailUrl?.split('/').pop()],e.id+' has a thumbnail');assert.equal(e.category,'Vehicles');assert.equal(e.license,'CC0-1.0')}
});

test('lot MIL.02: the fourteen tanks and armoured vehicles asked for, each a different machine',()=>{
 const armor=vehicles.filter(e=>e.taxonomy.family==='armor');assert.equal(armor.length,14);
 assert.deepEqual(armor.map(e=>e.id.replace('warlike-vehicle-','')),['light-tank','medium-tank','heavy-tank','main-battle-tank','tank-destroyer','ifv-tracked','ifv-wheeled','apc-tracked','apc-wheeled','amphibious-armor','recon-armor','command-armor','recovery-armor','engineer-armor']);
 const of=id=>armor.find(e=>e.id==='warlike-vehicle-'+id),len=e=>e.placeSize[2],has=(id,part)=>of(id).parts.includes(part);
 // Size follows the class; running gear and equipment follow the role.
 assert.ok(of('heavy-tank').collider.size[0]>of('medium-tank').collider.size[0]&&of('medium-tank').collider.size[0]>of('light-tank').collider.size[0]);assert.ok(len(of('main-battle-tank'))>len(of('light-tank')));
 for(const id of ['light-tank','medium-tank','heavy-tank','main-battle-tank','ifv-tracked','ifv-wheeled','amphibious-armor','recon-armor'])assert.ok(has(id,'Turret')&&has(id,'Barrel'),id+' has a turret and a gun');
 assert.ok(!has('tank-destroyer','Turret')&&has('tank-destroyer','Mount')&&has('tank-destroyer','Barrel'),'a casemate, not a turret');
 for(const id of ['ifv-wheeled','apc-wheeled','recon-armor']){assert.ok(!has(id,'Track_L'),id+' has no tracks');assert.ok(of(id).parts.filter(p=>p.startsWith('Wheel_')).length>=6,id)}
 assert.equal(of('ifv-wheeled').parts.filter(p=>p.startsWith('Wheel_')).length,8);
 for(const id of ['light-tank','heavy-tank','apc-tracked','command-armor','recovery-armor','engineer-armor'])for(const part of ['Track_L','Track_R','Sprocket_L','Idler_R','Wheel_L1','Wheel_R1'])assert.ok(has(id,part),id+' '+part);
 assert.equal(of('heavy-tank').parts.filter(p=>/^Wheel_L\d/.test(p)).length,7);assert.equal(of('light-tank').parts.filter(p=>/^Wheel_L\d/.test(p)).length,5);
 for(const id of ['ifv-tracked','ifv-wheeled','apc-tracked','apc-wheeled','amphibious-armor'])assert.ok(has(id,'Ramp')&&of(id).passengers>=7&&of(id).sockets.includes('Socket_Passengers'),id+' carries troops');
 assert.ok(has('amphibious-armor','TrimVane'));assert.ok(has('recon-armor','Mast')&&has('recon-armor','Sensor'));assert.ok(has('command-armor','Mast')&&has('command-armor','Dish'));
 assert.ok(has('recovery-armor','CraneBase')&&has('recovery-armor','CraneBoom')&&has('recovery-armor','Spade'));assert.ok(has('engineer-armor','Blade')&&has('engineer-armor','Arm1')&&has('engineer-armor','Arm2')&&has('engineer-armor','Bucket'));
});

test('every vehicle is a tree of independent parts the engine reads: nodes, sockets, materials, budget, collider',async()=>{
 for(const entry of vehicles){const g=await loadUrl(entry.url),j=json(entry.url),info=j.asset.extras.warlikeVehicle;assert.deepEqual(g.materialWarnings,[],entry.id);assert.ok(g.rig,entry.id+' has a rig');
  assert.ok(!j.skins,entry.id+' is rigid: no skin');assert.deepEqual(info.parts,entry.parts);assert.equal(info.fictional,true);assert.equal(info.units,'metres');
  for(const part of entry.parts){const n=j.nodes.find(x=>x.name===part);assert.ok(n&&n.mesh!==undefined,entry.id+' '+part+' is a mesh node');assert.ok(node(g,part)>=0,entry.id+' '+part)}
  for(const socket of entry.sockets){const n=j.nodes.find(x=>x.name===socket);assert.ok(n&&n.mesh===undefined,entry.id+' '+socket+' is an empty node')}
  const armoured=entry.taxonomy.family==='armor';for(const socket of armoured?['Socket_Driver','Socket_Commander','Socket_Exhaust']:['Socket_Driver','Socket_Exhaust'])assert.ok(entry.sockets.includes(socket),entry.id+' '+socket);
  // Pivots: a wheel turns about its axle, the turret about its ring.
  const wheel=entry.parts.find(p=>p.startsWith('Wheel_')),w=at(g,null,0,wheel),two=entry.taxonomy.role==='motorbike';assert.ok((two?Math.abs(w[0])<1e-6:Math.abs(w[0])>.4)&&w[1]>.25&&w[1]<.7,entry.id+' wheel pivot at the axle');
  const names=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Paint3','Rubber'])assert.ok(names.includes(m),entry.id+' '+m);
  const palettes=assetMaterialPalettes(entry);assert.ok(Object.keys(palettes).filter(k=>k.startsWith('faction · ')).length===7,entry.id+' seven factions');for(const colours of Object.values(palettes))for(const m of Object.keys(colours))assert.ok(['Paint1','Paint2','Paint3','Insignia'].includes(m));
  assert.ok(entry.triangles>3000&&entry.triangles<=TRIANGLE_BUDGET,entry.id+' '+entry.triangles);assert.ok(entry.primitives<=160,entry.id+' '+entry.primitives+' draw calls');if(!armoured)continue;
  // Real size: a few metres long, on the ground.
  const s=entry.collider.size;assert.equal(entry.collider.shape,'box');assert.ok(s[2]>4.5&&s[2]<11&&s[0]>2.4&&s[0]<4.6&&s[1]>1.8&&s[1]<5.5,entry.id+' size '+s);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,entry.id+' stands on the ground ('+low.toFixed(3)+')')}
 assert.equal(Object.keys(PALETTES).length,15);for(const k of ['teinte · noir','teinte · bleu'])assert.ok(PALETTES[k]?.Paint1&&PALETTES[k].Paint2&&PALETTES[k].Paint3,k);
});

test('lot MIL.03: the twelve land vehicles asked for, each a different machine at its real size',async()=>{
 const land=vehicles.filter(e=>e.taxonomy.family==='land');assert.equal(land.length,12);assert.ok(land.every(e=>e.taxonomy.lot==='MIL.03'&&e.pack==='warlike-military-land'));
 assert.deepEqual(land.map(e=>e.id.replace('warlike-vehicle-','')),['military-jeep','light-tactical-vehicle','military-motorbike','military-quad','transport-truck','tanker-truck','military-ambulance','armored-jeep','military-pickup','mrap','supply-truck','workshop-truck']);
 const of=id=>land.find(e=>e.id==='warlike-vehicle-'+id),has=(id,...parts)=>parts.every(p=>of(id).parts.includes(p)),wheels=id=>of(id).parts.filter(p=>p.startsWith('Wheel_')).length,size=id=>of(id).collider.size;
 // Real sizes in metres [width, height, length]: from the motorbike to the 8×8.
 // Real sizes in metres [width, length], mirrors and tools included: from the motorbike to the 8×8.
 const bounds={'military-jeep':[1.6,2.2,3.5,4.4],'light-tactical-vehicle':[2.2,3.0,4.8,5.8],'military-motorbike':[.6,1.0,1.9,2.4],'military-quad':[1.1,1.5,1.9,2.4],'transport-truck':[2.5,3.2,7.2,8.2],'tanker-truck':[2.5,3.2,7.6,8.6],'military-ambulance':[2.3,3.0,5.8,6.8],
  'armored-jeep':[2.2,3.0,4.5,5.4],'military-pickup':[1.9,2.7,5.2,6.2],'mrap':[2.7,3.4,6.2,7.2],'supply-truck':[2.5,3.2,8,9],'workshop-truck':[2.5,3.2,7.5,8.6]};
 for(const [id,[w0,w1,l0,l1]] of Object.entries(bounds)){const s=size(id);assert.ok(s[0]>=w0&&s[0]<=w1&&s[2]>=l0&&s[2]<=l1,id+' size '+s);assert.equal(of(id).collider.shape,'box')}
 assert.ok(size('military-motorbike')[1]<1.5&&size('military-quad')[1]<1.7&&size('military-jeep')[1]>1.7&&size('mrap')[1]>3&&size('transport-truck')[1]>3);
 assert.equal(wheels('military-motorbike'),2);for(const id of ['military-jeep','light-tactical-vehicle','military-quad','military-ambulance','armored-jeep','military-pickup','mrap'])assert.equal(wheels(id),4,id);
 for(const id of ['transport-truck','tanker-truck','workshop-truck'])assert.equal(wheels(id),6,id);assert.equal(wheels('supply-truck'),8);
 // What makes each one its machine.
 assert.ok(has('military-jeep','Windshield'));assert.ok(has('light-tactical-vehicle','Door_L','Door_R','Door_L2','Door_R2','Hatch_Commander'));assert.ok(has('military-motorbike','Fork','Wheel_F','Wheel_B'));assert.ok(has('military-quad','Handlebar'));
 assert.ok(has('transport-truck','Tailgate','Door_L')&&of('transport-truck').passengers>=12);assert.ok(has('tanker-truck','HoseReel','Manhole1','Manhole3')&&of('tanker-truck').sockets.includes('Socket_Hose'));
 assert.ok(has('military-ambulance','RearDoor_L','RearDoor_R')&&of('military-ambulance').sockets.includes('Socket_Stretcher'));assert.ok(has('armored-jeep','Cupola','Barrel','Hatch_Commander'));assert.ok(has('military-pickup','Mount','Barrel','Tailgate'));
 assert.ok(has('mrap','Cupola','Barrel','RearDoor')&&of('mrap').passengers>=8);assert.ok(has('supply-truck','CraneBase','CraneBoom','Tailgate')&&of('supply-truck').sockets.includes('Socket_Hook'));assert.ok(has('workshop-truck','Shutter_L','Shutter_R','RearDoor','LampMast')&&of('workshop-truck').sockets.includes('Socket_Workbench'));
 const mats=modelMaterials(await loadUrl(of('military-ambulance').url)).map(m=>m.name);assert.ok(mats.includes('MedicMark')&&mats.includes('Insignia'),'the ambulance carries a medical marking');
 for(const e of land){const g=await loadUrl(e.url),names=e.animationClips;assert.ok(names.includes('Steer'),e.id+' steers');
  // Steering turns the front wheels about their own pivot and leaves the rear ones alone.
  const front=e.taxonomy.role==='motorbike'?'Wheel_F':'Wheel_L1',rear=e.taxonomy.role==='motorbike'?'Wheel_B':'Wheel_L2',a=world(g,'Steer',0,front),b=world(g,'Steer',.25,front);assert.ok(Math.abs(a[0]-b[0])>.05,e.id+' the front wheel turns');
  if(e.taxonomy.role!=='motorbike')assert.ok(dist([a[12],a[13],a[14]],[b[12],b[13],b[14]])<1e-5,e.id+' about its own pivot');const ra=world(g,'Steer',0,rear),rb=world(g,'Steer',.25,rear);for(let k=0;k<16;k++)assert.ok(Math.abs(ra[k]-rb[k])<1e-6,e.id+' the rear wheel does not steer');
  const end=sampleRigPose(g.rig,clipOf(g,'Steer'),clipOf(g,'Steer').duration,{loop:false}),start=sampleRigPose(g.rig,clipOf(g,'Steer'),0,{loop:false});for(const [i,m] of start.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-end.world[i][k])<2e-3,e.id+' Steer loops');
  // Doors, tailgates and shutters swing on their hinge: the hinge stays, the panel moves.
  for(const [clip,part,min] of [['DoorsOpen','Door_L',.3],['TailgateOpen','Tailgate',.2],['RearDoorsOpen','RearDoor_L',.3],['ShuttersOpen','Shutter_L',.3],['WindshieldFold','Windshield',.2]])if(names.includes(clip)){const n=node(g,part),c=clipOf(g,clip);
   assert.ok(dist(at(g,clip,0,part),at(g,clip,1,part))<1e-5,e.id+' '+part+' hinge stays');const p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false}));let moved=0;
   g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)moved=Math.max(moved,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});assert.ok(moved*g.normalizationScale>min,e.id+' '+clip+' moves '+part+' ('+(moved*g.normalizationScale).toFixed(2)+' m)')}}
 const door=await loadUrl(of('transport-truck').url);assert.ok(at(door,'DoorsOpen',1,'Wheel_L2')[0]===at(door,'DoorsOpen',0,'Wheel_L2')[0]);
});

test('clips move the parts they name and nothing else: wheels spin, turrets turn, guns recoil, ramps open',async()=>{
 for(const entry of vehicles){const g=await loadUrl(entry.url),names=g.rig.animations.map(c=>c.name);assert.deepEqual(names,entry.animationClips,entry.id);for(const c of ['Drive','Reverse'])assert.ok(names.includes(c),entry.id+' '+c);
  const wheel=entry.parts.find(p=>p.startsWith('Wheel_')),m0=world(g,'Drive',0,wheel),m1=world(g,'Drive',.125,wheel);assert.ok(dist([m0[12],m0[13],m0[14]],[m1[12],m1[13],m1[14]])<1e-5,entry.id+' the wheel stays on its axle');
  assert.ok(Math.abs(m0[5]-m1[5])>.1,entry.id+' the wheel spins');const r=world(g,'Reverse',.125,wheel);assert.ok(Math.sign(r[6])===-Math.sign(m1[6]),entry.id+' reverse spins the other way');
  const hull0=world(g,'Drive',.3,'Hull');assert.ok(Math.abs(hull0[12])+Math.abs(hull0[14])<1e-6,entry.id+' the hull does not move: the game moves the vehicle');
  if(names.includes('TurretSweep')){const top=entry.parts.includes('Turret')?'Turret':'Cupola',a=at(g,'TurretSweep',0,'Socket_Muzzle'),b=at(g,'TurretSweep',.25,'Socket_Muzzle');assert.ok(dist(a,b)>.5,entry.id+' the muzzle swings with the '+top);assert.ok(Math.abs(a[1]-b[1])<1e-4);
   assert.ok(dist(at(g,'TurretSweep',0,wheel),at(g,'TurretSweep',.25,wheel))<1e-6,entry.id+' the wheels do not follow the turret')}
  if(names.includes('GunElevate'))assert.ok(at(g,'GunElevate',.3,'Socket_Muzzle')[1]>at(g,'GunElevate',0,'Socket_Muzzle')[1]+.15,entry.id+' the gun rises');
  if(names.includes('Fire')){const a=at(g,'Fire',0,'Barrel'),b=at(g,'Fire',.08,'Barrel');assert.ok(a[2]-b[2]>.1,entry.id+' recoil');assert.ok(dist(a,at(g,'Fire',1,'Barrel'))<1e-5,entry.id+' the gun returns')}
  if(names.includes('RampOpen')){const before=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),after=deformGlbParts(g,sampleRigPose(g.rig,clipOf(g,'RampOpen'),clipOf(g,'RampOpen').duration,{loop:false}));let moved=0,minZ=1e9;
   g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===node(g,'Ramp'))for(let k=0;k<after[i].length;k+=6){moved=Math.max(moved,Math.abs(after[i][k+2]-before[i][k+2]));minZ=Math.min(minZ,after[i][k+1])}});assert.ok(moved*g.normalizationScale>.5,entry.id+' the ramp swings down')}
  if(names.includes('MastRaise'))assert.ok(at(g,'MastRaise',1,'Mast')[1]>at(g,'MastRaise',0,'Mast')[1]+1.2,entry.id+' the mast rises');
  if(names.includes('CraneLift'))assert.ok(at(g,'CraneLift',1,'Socket_Hook')[1]>at(g,'CraneLift',0,'Socket_Hook')[1]+1.5,entry.id+' the crane lifts its hook');
  if(names.includes('BladeLower'))assert.ok(at(g,'BladeLower',1,'Blade')[1]===at(g,'BladeLower',0,'Blade')[1]);
  for(const name of names.filter(n=>['Drive','Reverse','TurretSweep','GunElevate','GunTraverse','SensorScan','CraneTurn','ArmTurn','ArmDig','LampSweep','HoseUnreel'].includes(n))){const a=sampleRigPose(g.rig,clipOf(g,name),0,{loop:false}),b=sampleRigPose(g.rig,clipOf(g,name),clipOf(g,name).duration,{loop:false});
   for(const [i,m] of a.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-b.world[i][k])<2e-3,entry.id+' '+name+' loops ('+g.rig.nodes[i].name+')')}}
});

test('three levels of detail and a wreck for every vehicle',async()=>{
 for(const entry of vehicles){assert.equal(entry.lods.length,2,entry.id);const g=await loadUrl(entry.url);
  assert.ok(entry.lods[0].triangles<.72*entry.triangles&&entry.lods[1].triangles<.4*entry.triangles&&entry.lods[1].triangles<.62*entry.lods[0].triangles,entry.id+' '+entry.triangles+' / '+entry.lods.map(l=>l.triangles));assert.ok(entry.lods[1].distance>entry.lods[0].distance);
  for(const lod of entry.lods){const low=await loadUrl(lod.url),lj=json(lod.url);assert.equal(lj.asset.extras.warlikeVehicle.lod,lod.level);assert.deepEqual(low.rig.animations.map(c=>c.name),entry.animationClips,entry.id+' LOD '+lod.level+' same clips');
   // The main moving parts and every socket survive at every level; only small parts go.
   for(const part of entry.parts.filter(p=>!p.startsWith('Roller_')))assert.ok(node(low,part)>=0,entry.id+' LOD '+lod.level+' keeps the node '+part);for(const s of entry.sockets)assert.ok(node(low,s)>=0,entry.id+' LOD '+lod.level+' '+s);
   assert.ok(Math.abs(low.normalizationScale-g.normalizationScale)<.12*g.normalizationScale,entry.id+' LOD '+lod.level+' same size');for(const m of modelMaterials(low))assert.ok(modelMaterials(g).some(x=>x.name===m.name),entry.id+' '+m.name)}
  const wreck=wrecks.find(e=>e.variantOf===entry.id);assert.equal(entry.damaged.id,wreck.id);assert.equal(entry.damaged.url,wreck.url);const w=await loadUrl(wreck.url),wj=json(wreck.url);
  assert.ok(!wj.animations,wreck.id+' is static');assert.deepEqual(wreck.animationClips,[]);const mats=modelMaterials(w).map(m=>m.name);assert.ok(mats.includes('Burnt')&&mats.includes('Rust'),wreck.id+' is burnt and rusted');assert.ok(!mats.includes('Glass')&&!mats.includes('Light'),wreck.id+' has no glass or lamp left');
  assert.ok(wreck.triangles<=entry.triangles,wreck.id+' lost parts');assert.equal(wreck.taxonomy.variant,'damaged');
  if(entry.parts.includes('Turret')){const t=wj.nodes.find(n=>n.name==='Turret');assert.ok(t.rotation&&Math.abs(t.rotation[1])>.1,wreck.id+' the turret is knocked askew')}}
});

test('2D and 2.5D: every vehicle has a side, a top and an isometric sprite at 32 px per metre, linked to its model',()=>{
 assert.equal(warlikeVehicleSprites2d.length,vehicles.length*3);
 for(const e of vehicles)for(const view of ['side','top','iso']){const s=warlikeVehicleSprites2d.find(x=>x.model3dId===e.id&&x.view===view);assert.ok(s,e.id+' '+view);assert.ok(catalog.includes(s));
  const png=readFileSync(file(s.spriteUrl));assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),s.width);assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],6,'RGBA');
  if(view==='side'){const want=e.collider.size[2]*32;assert.ok(Math.abs(s.width-want)<.12*want+6,e.id+' side sprite length '+s.width+' for '+want.toFixed(0))}
  if(view==='top'){const want=e.collider.size[0]*32;assert.ok(Math.abs(s.width-want)<.14*want+6,e.id+' top sprite width '+s.width+' for '+want.toFixed(0))}}
});

test('every file is published with its exact size and SHA-256: model, levels of detail, wreck',()=>{
 const sha=url=>{const b=readFileSync(file(url));return [b.length,createHash('sha256').update(b).digest('hex')]};
 for(const e of warlikeVehicleModels3d){assert.deepEqual([e.bytes,e.sha256],sha(e.url),e.id);for(const l of e.lods||[])assert.deepEqual([l.bytes,l.sha256],sha(l.url),e.id+' LOD '+l.level)}
 assert.equal(new Set(warlikeVehicleModels3d.map(e=>e.sha256)).size,warlikeVehicleModels3d.length);
});

test('every vehicle is a native prefab with its own Animator Controller built from its real clips',async()=>{
 assert.ok(warlikeVehicleAnimatorControllers.length<vehicles.length,'vehicles with the same clips share a controller');assert.equal(new Set(warlikeVehicleAnimatorControllers.map(c=>c.id)).size,warlikeVehicleAnimatorControllers.length);
 for(const c of warlikeVehicleAnimatorControllers){assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id+' is a valid project Animator Controller');assert.equal(c.rootMotion,false,'in place: the engine moves the vehicle')}
 for(const e of vehicles){const p=e.nativePrefab,c=warlikeVehicleAnimatorControllers.find(x=>x.id===e.animatorController);assert.ok(p&&c,e.id);assert.equal(p.id,e.id+'-prefab');assert.equal(p.mode,'3d');assert.equal(p.components.type,'mesh3d');assert.equal(p.components.model3dId,e.id);assert.equal(p.components.meshShape,'glb');assert.equal(p.validation.nativeFormat,true);
  const g=p.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g,c.graph);assert.notEqual(g,c.graph,'the prefab owns its copy');
  // One state per real clip, nothing invented; Idle is the default state.
  const glb=await loadUrl(e.url);assert.deepEqual(g.states.map(s=>s.clip),glb.rig.animations.map(a=>a.name),e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips);assert.equal(g.states.find(s=>s.id===g.entry).clip,'Idle');
  for(const s of g.states){const clip=clipOf(glb,s.clip);assert.ok(Math.abs(clip.duration-s.duration)<1e-3,e.id+' '+s.clip+' duration');assert.equal(typeof s.loop,'boolean')}
  // Idle holds the rest pose.
  const rest=sampleRigPose(glb.rig,null,0,{loop:false}),idle=sampleRigPose(glb.rig,clipOf(glb,'Idle'),.5,{loop:false});for(const [i,m] of rest.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-idle.world[i][k])<1e-6,e.id+' Idle moves nothing');
  // Every state is reachable and every parameter is declared (speed is measured by the engine).
  const declared=new Set(g.parameters.map(x=>x.name));for(const t of g.transitions)for(const cnd of t.conditions)assert.ok(cnd.parameter==='speed'||declared.has(cnd.parameter),e.id+' '+cnd.parameter);
  for(const s of g.states)assert.ok(s.id===g.entry||g.transitions.some(t=>t.to===s.id),e.id+' '+s.name+' is reachable');assert.ok(declared.has('reverse'))}
 // The controller runs in the engine's Animator: it idles, drives when the object moves, reverses, fires once.
 const e=vehicles.find(x=>x.id==='warlike-vehicle-medium-tank'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();
 const run=(n,dx=0)=>{for(let i=0;i<n;i++){owner.y+=dx;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'reverse',true);assert.equal(run(40,2),'Reverse');setAnimatorParameter(owner,'reverse',false);run(60);
 setAnimatorTrigger(owner,'fire');assert.equal(run(3),'Fire');assert.equal(run(90),'Idle','Fire returns to Idle by itself');setAnimatorParameter(owner,'turretSweep',true);assert.equal(run(30),'TurretSweep');setAnimatorParameter(owner,'turretSweep',false);assert.equal(run(40),'Idle');
});

test('one description of every master model for the 2D production: parts, pivots, clips, materials, masks',()=>{
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/military-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,vehicles.length);assert.equal(Object.keys(meta.palettes).length,15);assert.deepEqual(meta.recolourable,['Paint1','Paint2','Paint3','Insignia']);
 for(const m of meta.models){const e=vehicles.find(x=>x.id===m.id),j=json(e.url);assert.ok(e,m.id);assert.equal(m.glb.sha256,e.sha256);assert.equal(m.glb.url,e.url);assert.deepEqual(m.clips.map(c=>c.name),e.animationClips);assert.equal(m.animatorController,e.animatorController);
  assert.ok(Math.abs(m.size.length-e.collider.size[2])<.01&&Math.abs(m.size.width-e.collider.size[0])<.01);assert.deepEqual(m.nodes.filter(n=>n.kind==='part').map(n=>n.name),e.parts);assert.deepEqual(m.nodes.filter(n=>n.kind==='socket').map(n=>n.name),e.sockets);
  // Pivots are the node positions of the GLB (vehicle space, metres); no clip moves the hull.
  const pos=name=>{let p=[0,0,0],n=j.nodes.find(x=>x.name===name);while(n){p=p.map((v,i)=>v+(n.translation?.[i]||0));const index=j.nodes.indexOf(n);n=j.nodes.find(x=>x.children?.includes(index))}return p};
  for(const n of m.nodes.filter(n=>!j.nodes.find(x=>x.name===n.name)?.rotation&&!m.nodes.some(q=>q.name===n.parent&&j.nodes.find(x=>x.name===q.name)?.rotation)))for(let k=0;k<3;k++)assert.ok(Math.abs(pos(n.name)[k]-n.pivot[k])<1e-3,m.id+' '+n.name+' pivot');
  for(const c of m.clips)if(c.name!=='Idle')assert.ok(!c.nodes.includes('Hull'),m.id+' '+c.name+' leaves the hull alone');for(const mat of ['Paint1','Paint2','Paint3','Rubber'])assert.ok(m.materials.some(x=>x.name===mat&&/^#[0-9a-f]{6}$/.test(x.color)),m.id+' '+mat);
  // A mask per sprite, same size, RGB without alpha: recolouring needs no second copy of the sprite.
  for(const view of ['side','top','iso']){const s=m.sprites[view];assert.ok(s?.mask,m.id+' '+view);const png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view+' mask width');assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],2,'RGB')}}
});

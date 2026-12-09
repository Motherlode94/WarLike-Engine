// WAR VEHICLES COLLECTION · VEH.12 — Véhicules de science-fiction.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeScifiVehicleModels3d as all,warlikeScifiVehicleAnimatorControllers as controllers} from '../js/assets/warlike-scifi-vehicles.js';
import {warlikeScifiVehicleSprites2d as sprites} from '../js/assets/warlike-scifi-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-scifi-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const meta=JSON.parse(readFileSync(file('assets/free/warlike/sci-fi-vehicles/metadata.json'),'utf8'));
// The equipment of each vehicle and the clip that must really move it: [clip, node, phase].
const WORK={'hover-bike':[['PadsTilt','Pad_F',.25],['PadsTilt','Pad_B',.25],['Steer','Yoke',.25]],'hover-car':[['PadsTilt','Pad_FL',.25],['PadsTilt','Pad_BR',.25],['CanopyOpen','Canopy',1]],'hover-truck':[['PadsTilt','Pad_L1',.25],['PadsTilt','Pad_R3',.25],['DoorsOpen','Door_L',1]],
 'hover-tank':[['PadsTilt','Pad_L2',.25],['TurretSweep','Turret',.25],['TurretSweep','Barrel',.25],['GunElevate','Barrel',.3],['Fire','Barrel',.08],['SensorSpin','Sensor',.25],['HatchOpen','Hatch',1]],
 'scout-walker':[['Walk','Hip_L',.25],['Walk','Shin_R',.25],['Walk','Foot_L',.25],['Crouch','Shin_L',1],['GunSweep','Gun',.25],['SensorSpin','Sensor',.25],['VisorOpen','Visor',1]],'heavy-walker':[['Walk','Hip_FL',.25],['Walk','Foot_BR',.25],['Crouch','Hip_BL',1],['TurretSweep','Turret',.25],['GunElevate','Barrel',.3],['RampLower','Ramp',1]],
 'loader-exosuit':[['Walk','Hip_L',.25],['ArmsRaise','Arm_L',1],['ArmsRaise','Clamp_R',1],['ArmsReach','Forearm_L',1],['ClampsClose','Clamp_L',1]],'exploration-rover':[['Drive','Wheel_L1',.25],['RockersFlex','Rocker_L',.25],['RockersFlex','Wheel_R3',.25],['SolarUnfold','SolarWing_L',0],['CameraPan','Camera',.25],['ArmReach','Forearm',1],['DishRaise','Dish',1]],
 'assault-crawler':[['Drive','Wheel_L4',.25],['Steer','Steer_L',.25],['Steer','Wheel_R1',.25],['TurretSweep','Turret',.25],['GunElevate','Barrel',.3],['MissileBoxRaise','MissileBox',1],['RampOpen','Ramp',1]],'mining-crawler':[['Drive','Wheel_L1',.25],['BoomSwing','Boom',.25],['BoomSwing','Drill',.25],['BoomLower','Boom',1],['DrillSpin','Drill',.25],['ChuteLower','Chute',1]],
 'gunship-drone':[['FansSpin','Fan_FL',.25],['DuctsTilt','Duct_FL',1],['DuctsTilt','Fan_BR',1],['TurretSweep','Turret',.25],['GunDepress','Barrel',1],['LegsFold','Leg_FL',1]],dropship:[['PodsToFlight','Pod_FL',1],['PodsToFlight','Pod_BR',1],['PodsTrim','Pod_BL',.25],['RampLower','Ramp',1],['DoorsOpen','Door_L',1],['GearUp','Gear_FL',1],['ChinGunSweep','ChinGun',.25]],
 starfighter:[['CanopyOpen','Canopy',1],['WingsFold','Wing_L',1],['WingsFold','Wing_R',1],['GearUp','Gear_N',1],['EnginesGimbal','Engine_L',.25]],'orbital-shuttle':[['BayDoorsOpen','BayDoor_L',1],['BayDoorsOpen','BayDoor_R',1],['ElevonsFlex','Elevon_L',.25],['RuddersTurn','Rudder_R',.25],['HatchOpen','Hatch',1],['GearUp','Gear_L',1],['EnginesGimbal','Engine_R',.25]],
 'orbital-lander':[['LegsFold','Leg_1',1],['LegsFold','Leg_3',1],['EngineGimbal','Engine',.25],['HatchOpen','Hatch',1],['DishRaise','Dish',1]]};
const HOVER=['hover-bike','hover-car','hover-truck','hover-tank'];

test('VEH.12: fifteen science-fiction vehicles with plausible sizes, resting on the ground, inside their budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-scifi-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two vehicles share a box');
 const s=id=>of(id).collider.size;assert.ok(s('hover-bike')[2]<4.2&&s('hover-bike')[0]<1.3&&s('heavy-walker')[1]>4.5&&s('scout-walker')[1]>3.3&&s('orbital-shuttle')[2]>17&&s('dropship')[2]>11&&s('loader-exosuit')[1]<3.3&&s('mining-crawler')[2]>11,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=700&&e.triangles<=6000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' rests on the ground ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Paint3'])assert.ok(mats.includes(m),e.id+' '+m);assert.ok(mats.includes('Glow')||mats.includes('GlowHot'),e.id+' has an emissive material');
  assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');assert.ok(e.lods[0].triangles<=e.triangles&&e.lods[1].triangles<e.lods[0].triangles&&e.lods[1].triangles<=1500,e.id+' levels of detail '+e.lods.map(l=>l.triangles));
  assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
});

test('pads, legs, turrets, wings, ramps and tools are parts that their clips really move; the body never moves',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-scifi-','');for(const [clip,part,phase] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.02,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the vehicle: it hovers, walks and flies in place')}
 // Hover craft: every pad has its socket and is listed with the cruise height; walkers: a leg is a chain hip → shin → foot.
 for(const id of HOVER){const e=of(id),m=meta.models.find(x=>x.id===e.id);assert.deepEqual(e.hover,m.hover);assert.ok(e.hover.cruiseHeight>0&&e.hover.pads.length>=2,id);for(const p of e.hover.pads){assert.ok(e.parts.includes(p),id+' '+p);assert.ok(e.sockets.includes('Socket_'+p),id+' socket of '+p)}}
 for(const [id,tags] of [['scout-walker',['L','R']],['heavy-walker',['FL','FR','BL','BR']],['loader-exosuit',['L','R']]]){const m=meta.models.find(x=>x.id.endsWith(id));for(const t of tags){assert.equal(m.nodes.find(n=>n.name==='Shin_'+t).parent,'Hip_'+t,id);assert.equal(m.nodes.find(n=>n.name==='Foot_'+t).parent,'Shin_'+t,id);assert.equal(m.nodes.find(n=>n.name==='Socket_Foot_'+t).pivot[1],0,id+' foot on the ground')}}
 // The lander folds each leg towards its own corner; the dropship's pods swing from hover to flight.
 const l=await load(of('orbital-lander').url);for(let i=1;i<=4;i++){const a=world(l,null,0,'Socket_Foot_'+i),b=world(l,'LegsFold',1,'Socket_Foot_'+i);assert.ok(b[13]-a[13]>1&&Math.hypot(b[12],b[14])<Math.hypot(a[12],a[14]),'leg '+i+' folds up and in')}
 const d=await load(of('dropship').url),p0=world(d,null,0,'Socket_Pod_FL'),p1=world(d,'PodsToFlight',1,'Socket_Pod_FL'),c=world(d,null,0,'Pod_FL');assert.ok(c[13]-p0[13]>.8&&c[14]-p1[14]>.8,'the nozzle points down in hover and backwards in flight');
 assert.ok(of('hover-truck').parts.includes('Cargo')&&of('mining-crawler').parts.includes('Load')&&of('orbital-shuttle').parts.includes('Payload'),'removable loads');
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['scifi','tactical','openworld']);for(const t of ['véhicule','science-fiction',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-scifi-vehicles');assert.ok(e.taxonomy.family==='sci-fi-vehicles'&&e.taxonomy.lot==='VEH.12'&&e.taxonomy.universe==='science-fiction',e.id)}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.equal(e.usage.playable.triangles,e.triangles)}
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('science-fiction')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length);
  for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height,m.id+' '+view)}}
});

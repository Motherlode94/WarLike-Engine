// WAR VEHICLES COLLECTION · VEH.11 — Extension militaire.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeMilitaryExpansionModels3d as all,warlikeMilitaryExpansionAnimatorControllers as controllers} from '../js/assets/warlike-military-expansion.js';
import {warlikeMilitaryExpansionSprites2d as sprites} from '../js/assets/warlike-military-expansion-2d.js';
import {warlikeVehicleModels3d} from '../js/assets/warlike-vehicles.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-military-expansion-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const meta=JSON.parse(readFileSync(file('assets/free/warlike/military-expansion/metadata.json'),'utf8'));
// The equipment of each vehicle and the clip that must really move it: [clip, node, phase].
const WORK={'bridge-layer':[['Drive','Wheel_L1',.25],['BridgeUnfold','BridgeUpper',1],['BladeLower','Blade',1],['HatchOpen','Hatch_Driver',1]],'mine-clearing-vehicle':[['PloughRaise','Plough',1],['LauncherElevate','Launcher',1]],
 'mortar-carrier':[['RoofOpen','RoofDoor_L',1],['RoofOpen','RoofDoor_R',1],['MortarTraverse','Mortar',.25],['MortarTraverse','Tube',.25],['MortarElevate','Tube',1],['RampOpen','Ramp',1]],
 'air-defence-launcher':[['LauncherTraverse','Launcher',.25],['LauncherTraverse','Canisters',.25],['CanistersElevate','Canisters',1],['RadarSpin','Radar',.25],['JacksDown','Jack_L1',1],['Steer','Steer_L',.25],['DoorsOpen','Door_L',1]],
 'tracked-rocket-launcher':[['LauncherTraverse','Launcher',.25],['LauncherTraverse','Pod',.25],['PodElevate','Pod',1],['ShuttersClose','Shutter_L',1]],'anti-tank-carrier':[['MastRaise','Mast',1],['MastRaise','Launcher',1],['LauncherTraverse','Launcher',.25],['DoorsOpen','Door_R',1]],
 'ballistic-launcher':[['MissileErect','Erector',1],['JacksDown','Jack_R2',1]],'radar-truck':[['MastRaise','Mast',1],['MastRaise','Array',1],['AntennaSpin','Antenna',.25],['AntennaSpin','Array',.25],['ArrayFold','Array',1],['DoorsOpen','RearDoor',1]],
 'command-post-truck':[['AwningRaise','Awning',1],['MastRaise','Mast',1],['DishRaise','Dish',1],['DoorsOpen','RearDoor',1]],'tank-transporter':[['RampsLower','Ramp_L',1],['RampsLower','Ramp_R',1],['WinchSpin','Winch',.25]],
 'fast-attack-buggy':[['Steer','Steer_R',.25],['Steer','SteeringWheel',.25],['GunTraverse','Ring',.25],['GunTraverse','Gun',.25],['GunElevate','Gun',1]],'articulated-carrier':[['Articulate','Rear',.25],['RearPitch','Rear',.25],['Drive','Wheel_RL1',.25],['DoorsOpen','RearDoor',1]],
 'assault-hovercraft':[['FansSpin','Fan_L',.25],['LiftFanSpin','LiftFan',.25],['RuddersTurn','Rudder_La',.25],['RampLower','Ramp',1],['RadarSpin','Radar',.25],['GunTraverse','Mount',.25]],
 'scout-helicopter':[['RotorSpin','Rotor',.25],['TailRotorSpin','TailRotor',.25],['SightScan','Sight',.25],['DoorsOpen','Door_L',1]],'tiltrotor-transport':[['RotorsSpin','Prop_L',.25],['NacellesTilt','Nacelle_L',1],['NacellesTilt','Prop_R',1],['RampOpen','Ramp',1],['GearUp','Gear_N',1],['FlapsDown','Flap_L',1],['RuddersTurn','Rudder_R',.25]]};

test('VEH.11: fifteen military support vehicles with real sizes, on the ground, inside the military budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-military-expansion-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two vehicles share a box');
 const s=id=>of(id).collider.size;assert.ok(s('fast-attack-buggy')[2]<4.6&&s('ballistic-launcher')[2]>12&&s('tank-transporter')[2]>14&&s('assault-hovercraft')[0]>5.8&&s('tiltrotor-transport')[0]>20&&s('bridge-layer')[2]>7.5&&s('radar-truck')[1]>5.5,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=900&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' stands on the ground ('+low.toFixed(3)+')');
  // Same camouflage as the first military vehicles: three paints in patches, recoloured by the same army palettes.
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Paint3'])assert.ok(mats.includes(m),e.id+' '+m);assert.deepEqual(Object.keys(e.materialPalettes),Object.keys(warlikeVehicleModels3d.find(x=>!x.variantOf).materialPalettes),e.id+' has the army palettes of the first collection');
  assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');assert.ok(e.lods[0].triangles<e.triangles&&e.lods[1].triangles<e.lods[0].triangles&&e.lods[1].triangles<=3500,e.id+' levels of detail '+e.lods.map(l=>l.triangles));
  assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
});

test('role equipment is on nodes that its clips really move; the body never moves',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-military-expansion-','');for(const [clip,part,phase] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.03,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the vehicle')}
 // The bridge unfolds forward, over the top: its far end goes from behind the vehicle to in front of it, at about the same height.
 const b=await load(of('bridge-layer').url),f0=world(b,null,0,'Socket_Bridge_Far_End'),fm=world(b,'BridgeUnfold',.5,'Socket_Bridge_Far_End'),f1=world(b,'BridgeUnfold',1,'Socket_Bridge_Far_End');assert.ok(f0[14]<-3&&f1[14]>10&&fm[13]>f0[13]+5&&Math.abs(f1[13]-f0[13])<.8,'the bridge swings over the top: '+[f0[14],fm[13],f1[14]].map(v=>v.toFixed(1)));
 // The missile goes up to the vertical about its tail hinge; the tiltrotor's rotor shafts go from vertical to forward and the rotors follow.
 const m=await load(of('ballistic-launcher').url),t0=world(m,null,0,'Socket_Missile'),t1=world(m,'MissileErect',1,'Socket_Missile');assert.ok(t1[13]-t0[13]>8&&t0[14]-t1[14]>8,'the canister stands up');
 const t=await load(of('tiltrotor-transport').url),p0=world(t,null,0,'Prop_L'),p1=world(t,'NacellesTilt',1,'Prop_L'),n0=world(t,null,0,'Nacelle_L');assert.ok(p0[13]-n0[13]>2&&Math.abs(p0[14]-n0[14])<.01,'hover: the rotor is above the nacelle pivot');assert.ok(p1[14]-n0[14]>2&&Math.abs(p1[13]-n0[13])<.05,'cruise: the rotor is ahead of it');
 // The rear unit of the articulated carrier carries its own running gear and door.
 const a=meta.models.find(x=>x.id.endsWith('articulated-carrier'));assert.ok(a.nodes.filter(n=>n.parent==='Rear'&&/^Wheel_R/.test(n.name)).length===8&&a.nodes.find(n=>n.name==='RearDoor').parent==='Rear');
 assert.ok(of('assault-hovercraft').cushion.skirtHeight>0&&of('assault-hovercraft').sockets.includes('Socket_Cushion')&&of('tank-transporter').sockets.includes('Socket_Cargo')&&of('bridge-layer').sockets.includes('Socket_Bridge_Near_End'));
});

test('the first military collection is untouched; filters, prefabs, controllers, sprites, masks and metadata',()=>{
 for(const e of warlikeVehicleModels3d){const b=readFileSync(file(e.url));assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id+' unchanged');assert.ok(!all.some(n=>n.id===e.id||n.url===e.url),e.id+' keeps its identifier and file')}
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['tactical','battlefield','simulation']);for(const t of ['véhicule','militaire',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-military-expansion');assert.ok(e.taxonomy.family==='military-expansion'&&e.taxonomy.lot==='VEH.11',e.id)}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.equal(e.usage.playable.triangles,e.triangles)}
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('militaire')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length);
  for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height,m.id+' '+view)}}
});

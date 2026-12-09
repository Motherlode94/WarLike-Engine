// WAR VEHICLES COLLECTION · VEH.09 — Navires civils.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeCivilShipModels3d as all,warlikeCivilShipAnimatorControllers as controllers} from '../js/assets/warlike-civil-ships.js';
import {warlikeCivilShipSprites2d as sprites} from '../js/assets/warlike-civil-ships-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-civil-ship-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const meta=JSON.parse(readFileSync(file('assets/free/warlike/civilian-ships/metadata.json'),'utf8'));
// Propulsion and steering of each craft, then the equipment of its trade: [clip, node, phase].
const WORK={'inflatable-dinghy':[['PropSpin','Prop',.25],['Steer','Outboard',.25],['EngineTilt','Outboard',1]],'fishing-skiff':[['PropSpin','Prop',.25],['Steer','Outboard',.25],['EngineTilt','Outboard',1]],'jet-ski':[['Steer','Handlebar',.25],['Steer','Nozzle',.25]],
 speedboat:[['PropSpin','Prop',.25],['Steer','Outboard',.25],['WheelTurn','Wheel',.25]],'sailing-yacht':[['BoomSwing','Boom',.25],['JibSwing','Jib',.25],['RudderTurn','Rudder',.25],['PropSpin','Prop',.25],['AnchorDrop','Anchor',1]],
 'motor-yacht':[['PropSpin','Prop_L',.25],['RudderTurn','Rudder_R',.25],['RadarSpin','Radar',.25],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],'pilot-boat':[['PropSpin','Prop_R',.25],['RudderTurn','Rudder_L',.25],['SearchlightSweep','Searchlight',.25],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],
 'rescue-lifeboat':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['HatchOpen','Hatch',1]],'fishing-trawler':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['NetDrumSpin','NetDrum',.25],['OutriggersLower','Outrigger_L',1],['OutriggersLower','Outrigger_R',1],['HatchOpen','Hatch',1],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],
 tugboat:[['PropSpin','Prop_L',.25],['RudderTurn','Rudder_L',.25],['WinchSpin','Winch',.25],['MonitorSweep','Monitor',.25],['TowHookSwing','TowHook',.25],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],'river-barge':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['HatchesOpen','Hatch_1',1],['HatchesOpen','Hatch_4',1],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],
 'car-ferry':[['PropSpin','Prop_L',.25],['RudderTurn','Rudder_R',.25],['RampsLower','Ramp_Bow',1],['RampsLower','Ramp_Stern',1],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],'coastal-freighter':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['CraneSlew','Crane',.25],['CraneSlew','Jib',.25],['JibRaise','Jib',1],['HatchCoversLift','HatchCover_1',1],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],
 'container-feeder':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['RadarSpin','Radar',.25],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]],'coastal-tanker':[['PropSpin','Prop',.25],['RudderTurn','Rudder',.25],['HoseCraneSlew','HoseCrane',.25],['DoorOpen','Door',1],['AnchorDrop','Anchor',1]]};

test('VEH.09: fifteen civil craft with real sizes, standing on their keel, inside the ship budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-civil-ship-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two craft share a box');
 const s=id=>of(id).collider.size;assert.ok(s('jet-ski')[2]<3.8&&s('inflatable-dinghy')[2]<4.3&&s('sailing-yacht')[1]>15&&s('tugboat')[2]>24&&s('tugboat')[2]<29&&s('car-ferry')[0]>11&&s('container-feeder')[2]>75&&s('container-feeder')[2]<85&&s('coastal-tanker')[2]>65,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=700&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.05,e.id+' stands on its keel ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Paint3'])assert.ok(mats.includes(m),e.id+' '+m);
  assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  // Levels of detail for long sea distances: the far level is light whatever the size of the ship.
  assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=6000&&e.usage.traffic.triangles<e.triangles,e.id+' traffic '+e.usage.traffic.triangles);assert.ok(e.lods[1].triangles<=1800&&e.lods[1].triangles<e.lods[0].triangles,e.id+' far '+e.lods[1].triangles)}
});

test('screws, rudders, outboards, sails, cranes, ramps, anchors and doors are parts that their clips really move; the hull never moves',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-civil-ship-','');
  for(const [clip,part,phase] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.04,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the craft: no navigation is baked into the asset');
  // A screw, a rudder, a sail turn on the spot.
  for(const [clip,part] of [['PropSpin','Prop'],['PropSpin','Prop_L'],['RudderTurn','Rudder'],['BoomSwing','Boom'],['JibSwing','Jib'],['CraneSlew','Crane']])if(node(g,part)>=0&&e.animationClips.includes(clip)){const a=world(g,null,0,part),b=world(g,clip,.25,part);assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<(part==='Prop'&&node(g,'Outboard')>=0?1:1e-6),e.id+' '+part+' turns in place')}}
 // An outboard screw follows its engine when it steers; the anchor goes down, not sideways.
 const d=await load(of('speedboat').url),p0=world(d,null,0,'Prop'),p1=world(d,'Steer',.25,'Prop');assert.ok(Math.abs(p0[12]-p1[12])>.05,'the screw of an outboard steers with it');
 const f=await load(of('coastal-freighter').url),a0=world(f,null,0,'Anchor'),a1=world(f,'AnchorDrop',1,'Anchor');assert.ok(a0[13]-a1[13]>3&&Math.abs(a0[12]-a1[12])<1e-6&&Math.abs(a0[14]-a1[14])<1e-6,'the anchor drops straight');
});

test('mooring, towing and boarding sockets; water line, flotation and collision boxes; removable cargo; room for interiors',async()=>{
 for(const e of list){const m=meta.models.find(x=>x.id===e.id),id=e.id.replace('warlike-civil-ship-','');
  for(const s of ['Socket_Waterline','Socket_Buoyancy','Socket_Mooring_Bow','Socket_Mooring_Stern','Socket_Tow','Socket_Towed','Socket_Boarding_L','Socket_Boarding_R'])assert.ok(e.sockets.includes(s),e.id+' '+s);assert.ok(e.sockets.includes('Socket_Helm'),e.id+' helm');
  // Flotation: the draught is the height of Socket_Waterline, the centre of buoyancy is under the water and inside the hull.
  const f=m.flotation,wl=m.nodes.find(n=>n.name==='Socket_Waterline'),cb=m.nodes.find(n=>n.name==='Socket_Buoyancy');assert.ok(f&&f.draught>0&&f.displacedVolume>0&&f.waterlineLength>0&&f.waterlineBeam>0&&f.freeboard>0,e.id+' flotation');
  assert.ok(Math.abs(wl.pivot[1]-f.draught)<.011,e.id+' water line');assert.deepEqual(cb.pivot.map(v=>+v.toFixed(2)),f.centreOfBuoyancy);assert.ok(f.centreOfBuoyancy[1]<f.draught&&f.centreOfBuoyancy[1]>0&&f.draught<e.collider.size[1],e.id+' centre of buoyancy under the water line');
  assert.ok(f.waterlineLength<=e.collider.size[2]+.01&&f.waterlineBeam<=e.collider.size[0]+.01,e.id+' water plane inside the craft');assert.deepEqual(e.flotation,f);
  // Collision boxes are data, not the render mesh: a hull box, and the upper works when there are any.
  assert.equal(e.collider.shape,'box');assert.deepEqual(e.colliders,m.colliders);assert.equal(e.colliders[0].name,'hull');for(const c of e.colliders){assert.equal(c.shape,'box');assert.ok(c.size.every(v=>v>0)&&c.size[2]<=e.collider.size[2]+.6,e.id+' '+c.name)}
  assert.ok(e.colliders[0].size[1]<e.collider.size[1]||id==='jet-ski'||id==='inflatable-dinghy',e.id+': the hull box is lower than the whole craft');
  assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 for(const id of ['sailing-yacht','motor-yacht','pilot-boat','rescue-lifeboat','fishing-trawler','tugboat','river-barge','car-ferry','coastal-freighter','container-feeder','coastal-tanker'])assert.ok(of(id).sockets.includes('Socket_Interior'),id+' has an anchor point for a modular interior');
 // Removable cargo: its own nodes, that no clip of the ship drives.
 const c=of('container-feeder'),g=await load(c.url);for(let i=1;i<=6;i++){assert.ok(c.parts.includes('Containers_'+i)&&c.sockets.includes('Socket_Container_Bay_'+i),'bay '+i);for(const a of c.animationClips)assert.ok(moved(g,a,.4,'Containers_'+i)<1e-9,'no clip drives bay '+i)}
 assert.ok(of('coastal-freighter').parts.includes('HatchCover_1')&&of('coastal-freighter').parts.includes('HatchCover_2')&&of('fishing-skiff').parts.includes('Cargo')&&of('fishing-trawler').parts.includes('Cargo_L')&&of('motor-yacht').parts.includes('Tender')&&of('car-ferry').parts.includes('Lifeboat_L'));
 assert.ok(of('tugboat').sockets.includes('Socket_Nozzle')&&of('car-ferry').sockets.includes('Socket_Vehicles')&&of('car-ferry').sockets.includes('Socket_Ramp_Bow')&&of('coastal-tanker').sockets.includes('Socket_Manifold_L')&&of('sailing-yacht').sockets.includes('Socket_Main_Sheet')&&of('pilot-boat').sockets.includes('Socket_Boarding'));
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld','city-builder']);for(const t of ['véhicule','bateau',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-civil-ships');assert.ok(e.taxonomy.family==='civilian-ships'&&e.taxonomy.lot==='VEH.09',e.id)}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id)}
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('bateau')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);
  for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height,m.id+' '+view)}}
});

// WAR VEHICLES COLLECTION · VEH.07 — Urgence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeEmergencyVehicleModels3d as all,warlikeEmergencyVehicleAnimatorControllers as controllers} from '../js/assets/warlike-emergency-vehicles.js';
import {warlikeEmergencyVehicleSprites2d as sprites} from '../js/assets/warlike-emergency-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-emergency-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
// Role equipment and the clip that must really move it (every vehicle also turns its Beacon).
const WORK={'patrol-car':[['DoorsOpen',1,'Door_FL']],interceptor:[['DoorsOpen',1,'Door_FL']],'police-suv':[['DoorsOpen',1,'Door_FL']],'command-car':[['DoorsOpen',1,'Door_RL']],'police-van':[['SideDoorOpen',1,'Door_Slide'],['RearDoorsOpen',1,'RearDoor_L']],'police-motorcycle':[['Steer',.25,'Steer'],['KickstandDown',1,'Kickstand']],
 ambulance:[['RearDoorsOpen',1,'RearDoor_L'],['SideDoorOpen',1,'Door_Slide']],'rescue-ambulance':[['RearDoorsOpen',1,'RearDoor_L'],['DoorsOpen',1,'Door_L']],'fire-engine':[['MonitorSweep',.25,'Monitor'],['DoorsOpen',1,'Door_L']],
 'ladder-truck':[['OutriggersDeploy',1,'Outrigger_L1'],['OutriggersDeploy',1,'Outrigger_R2'],['TurntableSlew',.25,'Turntable'],['TurntableSlew',.25,'Basket'],['LadderRaise',1,'Ladder'],['LadderExtend',1,'LadderExt'],['LadderExtend',1,'Basket']],
 'water-tanker':[['MonitorSweep',.25,'Monitor']],'rescue-truck':[['MastRaise',1,'Mast']],'tow-truck':[['BoomRaise',1,'Boom'],['BoomRaise',1,'Hook'],['LiftLower',1,'Lift']],'crash-tender':[['MonitorSweep',.25,'Monitor'],['MonitorSweep',.25,'BumperNozzle'],['DoorsOpen',1,'Door_L']],'riot-truck':[['MonitorSweep',.25,'Monitor'],['RearDoorsOpen',1,'RearDoor_L']]};

test('VEH.07: fifteen emergency vehicles with real sizes, inside the vehicle budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-emergency-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two vehicles share a box');
 const s=id=>of(id).collider.size;assert.ok(s('ladder-truck')[2]>10.5&&s('crash-tender')[2]>10.8&&s('crash-tender')[0]>2.9&&s('police-motorcycle')[2]<2.8&&s('patrol-car')[2]<5.6&&s('rescue-ambulance')[1]>3,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=3000&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' rests on its wheels ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Rubber'])assert.ok(mats.includes(m),e.id+' '+m);assert.ok(mats.includes('BeaconBlue')||mats.includes('Hazard'),e.id+' beacon lens');
  assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles)}
});

test('every vehicle turns its beacon; role equipment is on nodes that its clips really move',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-emergency-','');for(const c of ['Drive','Reverse','Steer','BeaconSpin'])assert.ok(e.animationClips.includes(c),e.id+' '+c);for(const s of ['Socket_Beacon_L','Socket_Beacon_R','Socket_Siren'])assert.ok(e.sockets.includes(s),e.id+' '+s);
  // The beacon turns on the spot, a full turn per loop.
  const a=world(g,null,0,'Beacon'),b=world(g,'BeaconSpin',.25,'Beacon'),c=world(g,'BeaconSpin',1,'Beacon');assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-6&&Math.abs(a[0]-b[0])>.5,e.id+' beacon turns in place');assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-c[k])))<1e-4,e.id+' full turn');
  for(const [clip,phase,part] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.04,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the vehicle')}
 for(const id of ['fire-engine','water-tanker','crash-tender','riot-truck'])assert.ok(of(id).sockets.includes('Socket_Nozzle'),id+' nozzle socket');assert.ok(of('ladder-truck').sockets.includes('Socket_Basket')&&of('tow-truck').sockets.includes('Socket_Hook')&&of('rescue-ambulance').sockets.includes('Socket_Patient'));
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld','detective']);for(const t of ['véhicule','urgence',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-emergency-vehicles');assert.ok(e.taxonomy.family==='emergency-vehicles'&&e.taxonomy.lot==='VEH.07')}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 const e=of('fire-engine'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'beaconSpin',true);assert.equal(run(20),'BeaconSpin');
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('urgence')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/emergency-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

// WAR VEHICLES COLLECTION · VEH.04 — Logistique.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeLogisticsVehicleModels3d as all,warlikeLogisticsVehicleAnimatorControllers as controllers} from '../js/assets/warlike-logistics-vehicles.js';
import {warlikeLogisticsVehicleSprites2d as sprites} from '../js/assets/warlike-logistics-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-logistics-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const TRAILERS=['box-trailer','container-trailer','tanker-trailer','flatbed-trailer'],TRACTORS=['semi-tractor','long-nose-tractor','terminal-tractor'],RIGID=['box-truck','refrigerated-truck','curtain-truck','flatbed-truck','fuel-truck'];

test('VEH.04: fifteen transport vehicles with real sizes, inside the truck budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-logistics-','')),['delivery-van',...RIGID,...TRACTORS,...TRAILERS,'forklift','pallet-truck']);
 assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(1)).join('x'))).size,15,'no two vehicles share a box');
 const s=id=>of(id).collider.size;assert.ok(s('delivery-van')[2]>5&&s('delivery-van')[2]<6.2&&s('box-trailer')[2]>13.4&&s('box-trailer')[2]<14&&s('box-trailer')[1]>3.9&&s('box-trailer')[1]<4.2&&s('semi-tractor')[1]>3.5&&s('forklift')[2]<3.8&&s('pallet-truck')[2]<2.5,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const id of [...RIGID,...TRACTORS,...TRAILERS])assert.ok(s(id)[0]>2.4&&s(id)[0]<3.3,id+' width with mirrors '+s(id)[0]);
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=500&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,e.id+' rests on its wheels ('+low.toFixed(3)+')');
  assert.ok(modelMaterials(g).map(m=>m.name).includes('Rubber'),e.id);assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  // Traffic uses level 1: never above the traffic budget of 4,000 triangles.
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles)}
});

test('wheels, steering, doors, rear doors, landing gear, fifth wheel and forks are parts on their pivots; the vehicle never moves',async()=>{
 for(const e of list){const g=await load(e.url);assert.ok(e.parts.includes('Wheel_L1')&&e.animationClips.includes('Drive')&&e.animationClips.includes('Reverse'),e.id);assert.ok(moved(g,'Drive',.125,'Wheel_L1')>.1,e.id+' wheels spin');for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the vehicle')}
 for(const id of ['delivery-van',...RIGID,...TRACTORS]){const e=of(id),g=await load(e.url);for(const p of ['Steer_L','Steer_R','Door_L','Door_R','SteeringWheel'])assert.ok(g.rig.nodes.some(n=>n.name===p),id+' '+p);assert.ok(moved(g,'Steer',.25,'Wheel_L1')>.05&&moved(g,'Steer',.25,'Wheel_L2')<1e-6,id+' only the front axle steers');assert.ok(moved(g,'DoorsOpen',1,'Door_L')>.3,id+' doors');for(const s of ['Socket_Driver','Socket_Passenger','Socket_Exhaust','Socket_Light_L'])assert.ok(e.sockets.includes(s),id+' '+s)}
 for(const id of ['delivery-van','box-truck','refrigerated-truck','curtain-truck','box-trailer','container-trailer']){const e=of(id),g=await load(e.url);assert.ok(e.parts.includes('RearDoor_L')&&e.parts.includes('RearDoor_R')&&moved(g,'RearDoorsOpen',1,'RearDoor_L')>.5,id+' rear doors');assert.ok(e.sockets.includes('Socket_Cargo'),id)}
 {const g=await load(of('delivery-van').url);assert.ok(moved(g,'SideDoorOpen',1,'Door_Slide')>1,'the side door slides')}{const g=await load(of('box-truck').url);assert.ok(moved(g,'LiftgateDown',1,'Liftgate')>.5)}
 // A tractor and a trailer couple by their sockets: the fifth wheel and the kingpin are at matching heights.
 for(const id of TRACTORS)assert.ok(of(id).sockets.includes('Socket_FifthWheel')&&of(id).parts.includes('FifthWheel'),id);
 for(const id of TRAILERS){const e=of(id),g=await load(e.url);assert.ok(e.sockets.includes('Socket_Kingpin')&&!e.parts.includes('Steer_L')&&!e.animationClips.includes('Steer'),id);assert.ok(moved(g,'LandingGearUp',1,'LandingGear')>.4,id+' landing gear');
  const k=world(g,null,0,'Socket_Kingpin')[13],t=await load(of('semi-tractor').url),f=world(t,null,0,'Socket_FifthWheel')[13];assert.ok(Math.abs(k-f)<.45,id+' kingpin '+k.toFixed(2)+' / fifth wheel '+f.toFixed(2))}
 {const e=of('forklift'),g=await load(e.url);assert.ok(moved(g,'ForksRaise',1,'Forks')>1.5&&moved(g,'MastTilt',.5,'Mast')>.05&&moved(g,'MastTilt',.5,'Forks')>.05,'the forks rise and follow the mast');assert.ok(moved(g,'Steer',.25,'Wheel_L2')>.05&&moved(g,'Steer',.25,'Wheel_L1')<1e-6,'a forklift steers with its rear wheels')}
 {const g=await load(of('pallet-truck').url);assert.ok(moved(g,'Steer',.25,'Tiller')>.2&&moved(g,'ForksRaise',1,'Forks')>.1)}{const g=await load(of('terminal-tractor').url);assert.ok(moved(g,'FifthWheelLift',1,'FifthWheel')>.1)}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld']);for(const t of ['véhicule','logistique',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-logistics-vehicles');assert.ok(e.taxonomy.family==='logistics-vehicles'&&e.taxonomy.lot==='VEH.04')}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 const e=of('box-truck'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'rearDoorsOpen',true);assert.equal(run(20),'RearDoorsOpen');
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('logistique')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/logistics-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

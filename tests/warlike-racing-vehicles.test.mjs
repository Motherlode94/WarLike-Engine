// WAR VEHICLES COLLECTION · VEH.02 — Racing.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeRacingVehicleModels3d as all,warlikeRacingVehicleAnimatorControllers as controllers} from '../js/assets/warlike-racing-vehicles.js';
import {warlikeRacingVehicleSprites2d as sprites} from '../js/assets/warlike-racing-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const cars=all.filter(e=>!e.variantOf),of=id=>cars.find(e=>e.id==='warlike-racing-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
// Smaller machines than a car: their budget is documented in docs/warlike-racing-vehicles.md.
const SMALL={'racing-kart':[6000,12000]},BODIED=['gt-coupe','supercar','hypercar','muscle-car','rally-car','touring-car','drift-car','stock-car','hot-hatch','classic-roadster','endurance-prototype','trophy-truck'];

test('VEH.02: fifteen racing machines inside the playable budget, each with its own proportions',async()=>{
 assert.deepEqual(cars.map(e=>e.id.replace('warlike-racing-','')),[...BODIED.slice(0,11),'formula-racer','racing-kart','rallycross-buggy','trophy-truck']);
 assert.equal(new Set(cars.map(e=>e.collider.size.map(v=>v.toFixed(1)).join('x'))).size,cars.length,'no two machines share a box');assert.equal(new Set(cars.map(e=>e.sha256)).size,cars.length);
 const s=id=>of(id).collider.size;assert.ok(s('endurance-prototype')[1]<1.25&&s('trophy-truck')[1]>2&&s('racing-kart')[2]<2&&s('classic-roadster')[0]<2.05&&s('formula-racer')[1]<1.15,cars.map(e=>e.collider.size.join('x')).join(' '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of cars){const g=await load(e.url),id=e.id.replace('warlike-racing-',''),[lo,hi]=SMALL[id]||[12000,25000];assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=lo&&e.triangles<=hi,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,e.id+' rests on its wheels ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Rubber','Seat','Carbon'])assert.ok(mats.includes(m),e.id+' '+m);assert.equal(Object.keys(e.materialPalettes).length,10);
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<.7*e.triangles&&e.lods[1].triangles<.3*e.triangles,e.id+' levels of detail '+e.lods.map(l=>l.triangles));assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.opponent.url,e.lods[0].url)}
});

test('wheels, brakes, steering, doors, lids and active wings are separate parts on their pivots; the body never moves',async()=>{
 for(const e of cars){const g=await load(e.url);for(const p of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR','SteeringWheel'])assert.ok(e.parts.includes(p),e.id+' '+p);for(const c of ['Idle','Drive','Reverse','Steer'])assert.ok(e.animationClips.includes(c),e.id+' '+c);
  for(const s of ['Socket_Driver','Socket_Camera_Cockpit','Socket_Camera_Chase','Socket_Exhaust','Socket_Tow'])assert.ok(e.sockets.includes(s),e.id+' '+s);
  const a=world(g,'Drive',0,'Wheel_RL'),b=world(g,'Drive',.125,'Wheel_RL');assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-5&&Math.abs(a[5]-b[5])>.1,e.id+' the wheel spins on its axle');
  assert.ok(moved(g,'Steer',.25,'Wheel_FL')>.05,e.id+' front wheels steer');assert.ok(moved(g,'Steer',.25,'Wheel_RL')<1e-6,e.id+' rear wheels do not');assert.ok(moved(g,'Steer',.25,'SteeringWheel')>.3,e.id+' steering wheel');
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the body')}
 for(const id of BODIED){const e=of(id),g=await load(e.url);for(const p of ['Door_FL','Door_FR','Hood','Trunk'])assert.ok(e.parts.includes(p),id+' '+p);assert.ok(moved(g,'DoorsOpen',1,'Door_FL')>.3&&moved(g,'HoodOpen',1,'Hood')>.3&&moved(g,'TrunkOpen',1,'Trunk')>.3,id+' panels open')}
 {const e=of('hypercar'),g=await load(e.url);assert.ok(e.parts.includes('Wing')&&moved(g,'WingBrake',1,'Wing')>.3,'the hypercar wing is an air brake')}
 {const e=of('formula-racer'),g=await load(e.url);assert.ok(e.parts.includes('WingFlap')&&moved(g,'WingOpen',1,'WingFlap')>.2,'the single-seater opens its rear flap')}
 {const g=await load(of('drift-car').url),h=await load(of('gt-coupe').url);assert.ok(moved(g,'Steer',.25,'Wheel_FL')>moved(h,'Steer',.25,'Wheel_FL')*1.3,'the drift car has more steering lock')}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['racing','arcade','simulation']);for(const t of ['véhicule','course',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-racing-vehicles');assert.ok(e.taxonomy.family==='racing-vehicles'&&e.taxonomy.lot==='VEH.02')}
 for(const e of cars){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id)}
 const e=of('gt-coupe'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'doorsOpen',true);assert.equal(run(20),'DoorsOpen');
 assert.equal(sprites.length,cars.length*3);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('course')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/racing-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,cars.length);
 for(const m of meta.models){assert.equal(m.glb.sha256,cars.find(c=>c.id===m.id).sha256);assert.ok(m.nodes.length>12&&m.lods.length===2&&m.destroyed.sha256&&m.genres.length&&m.author==='WarLike Originals');for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

// WAR VEHICLES COLLECTION · VEH.05 — Chantier.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeConstructionVehicleModels3d as all,warlikeConstructionVehicleAnimatorControllers as controllers} from '../js/assets/warlike-construction-vehicles.js';
import {warlikeConstructionVehicleSprites2d as sprites} from '../js/assets/warlike-construction-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-construction-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
// Every working part and the clip that must really move it.
const WORK={excavator:[['Slew',.25,'Upper'],['Slew',.25,'Boom'],['Dig',.3,'Boom'],['Dig',.3,'Stick'],['Dig',.3,'Bucket']],'mini-excavator':[['Slew',.25,'Upper'],['Dig',.3,'Bucket'],['BladeRaise',1,'Blade']],bulldozer:[['BladeRaise',1,'Blade'],['RipperLower',0,'Ripper']],
 'wheel-loader':[['Steer',.25,'FrontFrame'],['Steer',.25,'Wheel_L1'],['ArmRaise',1,'Arm'],['ArmRaise',1,'Bucket'],['BucketDump',1,'Bucket']],'backhoe-loader':[['ArmRaise',1,'Arm'],['BackhoeDig',.3,'BackBoom'],['BackhoeDig',.3,'BackBucket'],['BackhoeSwing',.25,'BackStick'],['StabilisersUp',1,'Stabiliser_L'],['Steer',.25,'Wheel_L1']],
 'skid-steer':[['ArmRaise',1,'Arm'],['BucketDump',1,'Bucket']],telehandler:[['BoomRaise',1,'Boom'],['BoomExtend',1,'BoomExt'],['BoomExtend',1,'Forks'],['Steer',.25,'Wheel_L1']],'dump-truck':[['BedRaise',1,'Bed'],['Steer',.25,'Wheel_L1'],['DoorsOpen',1,'Door_L']],
 'articulated-hauler':[['Steer',.25,'FrontFrame'],['BedRaise',1,'Bed']],'cement-mixer':[['DrumSpin',.25,'Drum'],['ChuteSwing',1,'Chute'],['Steer',.25,'Wheel_L1']],'mobile-crane':[['OutriggersDeploy',1,'Outrigger_L1'],['OutriggersDeploy',1,'Outrigger_R2'],['Slew',.25,'Upper'],['BoomRaise',1,'Boom'],['BoomExtend',1,'BoomExt'],['BoomExtend',1,'Hook']],
 'road-roller':[['Drive',.125,'Drum_F'],['Drive',.125,'Drum_R'],['Steer',.25,'FrontFrame']],'motor-grader':[['BladeTurn',.25,'Circle'],['BladeTurn',.25,'Blade'],['BladeRaise',1,'Blade'],['Steer',.25,'Wheel_L1']],'asphalt-paver':[['HopperFold',1,'Hopper_L'],['HopperFold',1,'Hopper_R'],['ScreedRaise',1,'Screed']],'site-dumper':[['SkipTip',1,'Skip'],['Steer',.25,'Wheel_L2']]};

test('VEH.05: fifteen construction machines with real sizes, inside the machine budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-construction-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(1)).join('x'))).size,15,'no two machines share a box');
 const s=id=>of(id).collider.size;assert.ok(s('mini-excavator')[2]<s('excavator')[2]*.62&&s('mobile-crane')[2]>10.5&&s('site-dumper')[2]<5&&s('skid-steer')[0]<2.2&&s('excavator')[1]>3.5,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=1200&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' rests on the ground ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);assert.ok(mats.includes('Paint1'),e.id);assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles);
  for(const s of ['Socket_Driver','Socket_Tow'])assert.ok(e.sockets.includes(s),e.id+' '+s)}
});

test('every working part is a node that its clip really moves; no clip moves the machine',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-construction-','');assert.ok(e.animationClips.includes('Drive')&&e.animationClips.includes('Reverse'),e.id);
  for(const [clip,phase,part] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.04,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the machine')}
 // The mixer drum turns about its own tilted axis: its centre does not travel, and it comes back after a full turn.
 {const g=await load(of('cement-mixer').url),a=world(g,null,0,'Drum'),b=world(g,'DrumSpin',.5,'Drum'),c=world(g,'DrumSpin',1,'Drum');assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-6);assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-c[k])))<1e-4,'a full turn');
  // The axis of the drum (its local Z) stays where it rests: no wobble.
  for(const p of [.125,.375,.625])for(const k of [8,9,10])assert.ok(Math.abs(world(g,'DrumSpin',p,'Drum')[k]-a[k])<1e-4,'drum axis '+k+' at '+p)}
 // The bucket follows the stick, the stick the boom, the boom the upper structure: slewing carries all of them.
 {const g=await load(of('excavator').url);for(const p of ['Boom','Stick','Bucket'])assert.ok(moved(g,'Slew',.25,p)>.5,p+' follows the upper structure');const a=world(g,null,0,'Bucket'),b=world(g,'Dig',.3,'Bucket'),c=world(g,null,0,'Stick'),d=world(g,'Dig',.3,'Stick');assert.ok(Math.hypot(a[13]-b[13],a[14]-b[14])>Math.hypot(c[13]-d[13],c[14]-d[14]),'the bucket travels further than the stick pivot')}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','construction','openworld']);for(const t of ['véhicule','chantier',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-construction-vehicles');assert.ok(e.taxonomy.family==='construction-vehicles'&&e.taxonomy.lot==='VEH.05')}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 const e=of('excavator'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'dig',true);assert.equal(run(20),'Dig');
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('chantier')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/construction-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

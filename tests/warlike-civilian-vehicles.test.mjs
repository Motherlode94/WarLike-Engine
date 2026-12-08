// WAR VEHICLES COLLECTION · VEH.01 — Automobile civile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeCivilianVehicleModels3d as all,warlikeCivilianVehicleAnimatorControllers as controllers} from '../js/assets/warlike-civilian-vehicles.js';
import {warlikeCivilianVehicleSprites2d as sprites} from '../js/assets/warlike-civilian-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const cars=all.filter(e=>!e.variantOf),of=id=>cars.find(e=>e.id==='warlike-car-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};

test('VEH.01: fifteen civil cars, each with its own proportions, inside the traffic budget',async()=>{
 assert.deepEqual(cars.map(e=>e.id.replace('warlike-car-','')),['microcar','city-car','compact-sedan','family-sedan','luxury-sedan','estate','coupe','convertible','minivan','compact-suv','family-suv','luxury-suv','pickup-single','pickup-double','off-roader']);
 const s=id=>of(id).collider.size;assert.ok(s('microcar')[2]<3&&s('luxury-sedan')[2]>5.1&&s('coupe')[1]<1.45&&s('off-roader')[1]>1.9&&s('minivan')[1]>s('family-sedan')[1]+.2&&s('luxury-suv')[0]>s('city-car')[0]+.25,cars.map(e=>e.collider.size.join('x')).join(' '));
 // No two cars share the same box: a recolour is not a new model.
 assert.equal(new Set(cars.map(e=>e.collider.size.map(v=>v.toFixed(1)).join('x'))).size,cars.length);assert.equal(new Set(cars.map(e=>e.sha256)).size,cars.length);
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of cars){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=2000&&e.triangles<=4650,e.id+' '+e.triangles+' triangles');assert.ok(e.lods[0].triangles<=4000,e.id+' LOD 1 is inside the traffic budget');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  const c=e.collider.size;assert.ok(c[0]>1.7&&c[0]<2.4&&c[2]>2.8&&c[2]<5.7&&c[1]>1.25&&c[1]<2.1,e.id+' size (mirrors and bumpers included) '+c);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,e.id+' rests on its wheels ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint3','Rim','Glass','Rubber','Light','TailLight'])assert.ok(mats.includes(m),e.id+' '+m);assert.equal(Object.keys(e.materialPalettes).length,10);
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<.7*e.triangles&&e.lods[1].triangles<.4*e.triangles,e.id+' levels of detail');assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck')}
});

test('wheels, steering wheel, doors, bonnet and boot are separate parts on their hinges',async()=>{
 for(const e of cars){const g=await load(e.url);for(const p of ['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR','SteeringWheel','Door_FL','Door_FR','Hood','Trunk'])assert.ok(e.parts.includes(p),e.id+' '+p);assert.deepEqual(e.animationClips,['Idle','Drive','Reverse','Steer','DoorsOpen','HoodOpen','TrunkOpen']);
  for(const s of ['Socket_Driver','Socket_Passenger','Socket_Exhaust','Socket_Cargo','Socket_Tow','Socket_Light_L','Socket_Light_R'])assert.ok(e.sockets.includes(s),e.id+' '+s);
  const a=world(g,'Drive',0,'Wheel_RL'),b=world(g,'Drive',.125,'Wheel_RL');assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-5&&Math.abs(a[5]-b[5])>.1,e.id+' the wheel spins on its axle');
  const f0=world(g,'Steer',0,'Wheel_FL'),f1=world(g,'Steer',.25,'Wheel_FL'),r0=world(g,'Steer',0,'Wheel_RL'),r1=world(g,'Steer',.25,'Wheel_RL'),w0=world(g,'Steer',0,'SteeringWheel'),w1=world(g,'Steer',.25,'SteeringWheel');
  assert.ok(Math.abs(f0[0]-f1[0])>.05,e.id+' front wheels steer');for(let k=0;k<16;k++)assert.ok(Math.abs(r0[k]-r1[k])<1e-6,e.id+' rear wheels do not');assert.ok(Math.abs(w0[0]-w1[0])>.3,e.id+' the steering wheel turns with them');
  const h0=world(g,'Drive',0,'Hull'),h1=world(g,'Drive',.4,'Hull');for(let k=0;k<16;k++)assert.ok(Math.abs(h0[k]-h1[k])<1e-6,e.id+' the body does not move');
  for(const [clip,part,min] of [['DoorsOpen','Door_FL',.4],['HoodOpen','Hood',.3],['TrunkOpen','Trunk',.2]]){const n=node(g,part),c=g.rig.animations.find(x=>x.name===clip),p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false}));let moved=0,up=-1e9;
   g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6){moved=Math.max(moved,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]));up=Math.max(up,p1[i][k+1]-p0[i][k+1])}});assert.ok(moved*g.normalizationScale>min,e.id+' '+clip+' moves '+part);if(clip==='HoodOpen')assert.ok(up>0,e.id+' the bonnet lifts')}}
 assert.equal(of('coupe').parts.includes('Door_RL'),false);assert.ok(of('family-sedan').parts.includes('Door_RL')&&of('family-sedan').parts.includes('Door_RR'));
});

test('prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 assert.equal(controllers.length,1,'the fifteen cars share one controller');assert.deepEqual(validateAnimatorControllerAsset(controllers[0]),[]);
 for(const e of cars){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id)}
 const e=of('family-sedan'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'doorsOpen',true);assert.equal(run(20),'DoorsOpen');
 assert.equal(sprites.length,cars.length*3);for(const s of sprites)assert.ok(catalog.includes(s));const meta=JSON.parse(readFileSync(file('assets/free/warlike/civilian-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,cars.length);
 for(const m of meta.models){assert.equal(m.glb.sha256,cars.find(c=>c.id===m.id).sha256);assert.ok(m.nodes.length>12&&m.clips.length===7&&m.lods.length===2&&m.destroyed.sha256);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

test('filters: every car is a vehicle with genres, tags and a traffic level of detail; every sprite names its perspective',()=>{
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld','racing']);for(const t of ['véhicule','voiture',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);
  assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-civilian-vehicles');assert.ok(e.packName&&e.taxonomy.family==='civilian-vehicles'&&e.taxonomy.lot==='VEH.01')}
 // The master stays detailed for a playable car; dense traffic uses level 1, inside 2,000 to 4,000 triangles.
 for(const e of cars){assert.equal(e.usage.playable.lod,0);assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.lod,1);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles>=2000&&e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles)}
 assert.ok(all.filter(e=>e.variantOf).every(e=>!e.usage));
 for(const s of sprites){assert.equal(s.category,'Vehicles',s.id);assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.equal(s.dimension,s.view==='iso'?'2.5d':'2d');assert.ok(s.perspectiveLabel&&s.genres.length&&s.tags.includes('voiture')&&s.author==='WarLike Originals'&&s.license==='CC0-1.0'&&s.taxonomy.lot==='VEH.01'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/civilian-vehicles/metadata.json'),'utf8'));for(const m of meta.models){assert.equal(m.category,'Vehicles');assert.ok(m.genres.length&&m.tags.length&&m.pack&&m.packName&&m.author&&m.license&&m.taxonomy.role&&m.usage.traffic.lod===1);assert.equal(m.sprites.iso.perspective,'isometric')}
});

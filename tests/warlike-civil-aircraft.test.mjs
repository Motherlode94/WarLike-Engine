// WAR VEHICLES COLLECTION · VEH.08 — Aviation civile.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeCivilAircraftModels3d as all,warlikeCivilAircraftAnimatorControllers as controllers} from '../js/assets/warlike-civil-aircraft.js';
import {warlikeCivilAircraftSprites2d as sprites} from '../js/assets/warlike-civil-aircraft-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-civil-aircraft-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const FIXED=['light-trainer','touring-plane','bush-plane','seaplane','crop-duster','aerobatic-biplane','glider','business-jet','regional-turboprop','regional-jet','airliner','widebody-airliner','cargo-freighter'],HELIS=['light-helicopter','utility-helicopter'];
// The clip that drives each aircraft, the part it turns, and the equipment of its role.
const POWER={'light-trainer':['PropSpin','Prop'],'touring-plane':['PropSpin','Prop'],'bush-plane':['PropSpin','Prop'],seaplane:['PropSpin','Prop'],'crop-duster':['PropSpin','Prop'],'aerobatic-biplane':['PropSpin','Prop'],'business-jet':['FanSpin','Fan_2'],'regional-turboprop':['PropSpin','Prop_2'],
 'regional-jet':['FanSpin','Fan_1'],airliner:['FanSpin','Fan_2'],'widebody-airliner':['FanSpin','Fan_1'],'cargo-freighter':['PropSpin','Prop_1'],'light-helicopter':['RotorSpin','Rotor'],'utility-helicopter':['RotorSpin','Rotor']};
const WORK={'light-trainer':[['DoorOpen','Door'],['FlapsDown','Flap_L']],'touring-plane':[['CanopyOpen','Canopy'],['GearUp','Gear_N'],['GearUp','Gear_L']],'bush-plane':[['DoorOpen','Door']],seaplane:[['DoorOpen','Door']],'crop-duster':[['FlapsDown','Flap_R']],'aerobatic-biplane':[['CanopyOpen','Canopy'],['AileronsRoll','Aileron_L2',.25]],
 glider:[['CanopyOpen','Canopy'],['AirbrakesOpen','Airbrake_L']],'business-jet':[['DoorOpen','Door'],['GearUp','Gear_R']],'regional-turboprop':[['DoorOpen','Door'],['GearUp','Gear_N']],'regional-jet':[['GearUp','Gear_L'],['FlapsDown','Flap_L']],airliner:[['DoorOpen','Door'],['GearUp','Gear_N']],'widebody-airliner':[['GearUp','Gear_L'],['FlapsDown','Flap_R']],
 'cargo-freighter':[['RampOpen','Ramp'],['RudderTurn','Rudder_L',.25],['RudderTurn','Rudder_R',.25]],'light-helicopter':[['DoorsOpen','Door_L'],['TailRotorSpin','TailRotor',.25]],'utility-helicopter':[['DoorsOpen','Door_Slide_L'],['DoorsOpen','Door_R'],['TailRotorSpin','TailRotor',.25]]};

test('VEH.08: fifteen civil aircraft with real sizes, standing on their gear, inside the aircraft budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-civil-aircraft-','')),[...FIXED,...HELIS]);assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two aircraft share a box');
 const s=id=>of(id).collider.size;assert.ok(s('glider')[0]>17&&s('glider')[2]<8.5&&s('widebody-airliner')[2]>45&&s('widebody-airliner')[0]>44&&s('airliner')[2]>36&&s('airliner')[2]<41&&s('light-trainer')[0]<11&&s('aerobatic-biplane')[2]<7&&s('business-jet')[2]>16&&s('business-jet')[2]<20,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=800&&e.triangles<=6000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' stands on the ground ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2','Glass'])assert.ok(mats.includes(m),e.id+' '+m);
  assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000&&e.usage.traffic.triangles<e.triangles,e.id+' traffic '+e.usage.traffic.triangles)}
});

test('engines, control surfaces, gear and doors are parts that their clips really move; the body never moves',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-civil-aircraft-','');
  if(POWER[id]){const [clip,part]=POWER[id];assert.ok(e.animationClips.includes(clip),e.id+' '+clip);const a=world(g,null,0,part),b=world(g,clip,.25,part),c=world(g,clip,1,part);
   assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-6&&Math.max(...a.slice(0,11).map((v,k)=>Math.abs(v-b[k])))>.5,e.id+' '+part+' turns in place');assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-c[k])))<1e-4,e.id+' full turn')}
  if(FIXED.includes(id)){for(const c of ['RudderTurn','ElevatorTilt','AileronsRoll'])assert.ok(e.animationClips.includes(c),e.id+' '+c);for(const s of ['Socket_Pilot','Socket_Light_Nav_L','Socket_Light_Nav_R','Socket_Light_Beacon','Socket_Camera_Cockpit'])assert.ok(e.sockets.includes(s),e.id+' '+s);
   // A hinged surface turns about its own hinge: its pivot stays where it is, and at rest the clip pose is the rest pose.
   for(const [clip,part,phase] of [['ElevatorTilt','Elevator_L',.25],['ElevatorTilt','Elevator_R',.75],['AileronsRoll',id==='aerobatic-biplane'?'Aileron_L':'Aileron_R',.25]]){const a=world(g,null,0,part),b=world(g,clip,phase,part),z=world(g,clip,0,part);
    assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-6,e.id+' '+part+' keeps its hinge');assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-b[k])))>.1,e.id+' '+clip+' turns '+part);assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-z[k])))<1e-5,e.id+' '+clip+' starts from the rest pose')}
   // Ailerons work against each other: one trailing edge up, the other down.
   const up=n=>{const a=world(g,null,0,n),b=world(g,'AileronsRoll',.25,n);return b[9]-a[9]},L=id==='aerobatic-biplane'?'Aileron_L':'Aileron_L';assert.ok(up(L)*up('Aileron_R')<0,e.id+' ailerons are opposed')}
  else for(const s of ['Socket_Pilot','Socket_Copilot','Socket_Hook','Socket_Exhaust','Socket_Light'])assert.ok(e.sockets.includes(s),e.id+' '+s);
  for(const [clip,part,phase=1] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.04,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the aircraft')}
 assert.ok(of('seaplane').sockets.includes('Socket_Waterline')&&of('seaplane').sockets.includes('Socket_Float_L')&&of('crop-duster').sockets.includes('Socket_Spray_L')&&of('glider').sockets.includes('Socket_Tow')&&of('cargo-freighter').sockets.includes('Socket_Ramp')&&of('utility-helicopter').sockets.includes('Socket_Hoist'));
 assert.ok(!of('glider').animationClips.some(c=>/Prop|Fan/.test(c))&&!of('seaplane').animationClips.includes('GearUp')&&!of('light-trainer').animationClips.includes('GearUp'),'no engine on the glider, no retraction on fixed gear');
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld','city-builder']);for(const t of ['véhicule','avion',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-civil-aircraft');assert.ok(e.taxonomy.family==='civilian-aircraft'&&e.taxonomy.lot==='VEH.08',e.id)}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('avion')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/civilian-aircraft/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);
  for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height,m.id+' '+view)}}
});

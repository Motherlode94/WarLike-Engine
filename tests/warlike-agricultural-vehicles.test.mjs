// WAR VEHICLES COLLECTION · VEH.06 — Agricole.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeAgriculturalVehicleModels3d as all,warlikeAgriculturalVehicleAnimatorControllers as controllers} from '../js/assets/warlike-agricultural-vehicles.js';
import {warlikeAgriculturalVehicleSprites2d as sprites} from '../js/assets/warlike-agricultural-vehicles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-farm-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
// Every working part and the clip that must really move it.
const WORK={'farm-tractor':[['Steer',.25,'Wheel_L1'],['LinkageRaise',1,'Linkage']],'compact-tractor':[['Steer',.25,'Wheel_L1'],['LinkageRaise',1,'Linkage']],'row-crop-tractor':[['Steer',.25,'Wheel_L1'],['LinkageRaise',1,'Linkage'],['Drive',.125,'Wheel_L3']],
 'articulated-tractor':[['Steer',.25,'FrontFrame'],['Steer',.25,'Wheel_L1'],['LinkageRaise',1,'Linkage']],'tracked-tractor':[['LinkageRaise',1,'Linkage']],'combine-harvester':[['Steer',.25,'Wheel_L2'],['HeaderRaise',1,'Header'],['HeaderRaise',1,'Reel'],['ReelSpin',.125,'Reel'],['AugerSwing',1,'Auger']],
 sprayer:[['Steer',.25,'Wheel_L1'],['BoomsFold',1,'Boom_L'],['BoomsFold',1,'Boom_R']],'utility-vehicle':[['Steer',.25,'Wheel_L1'],['BedRaise',1,'Bed']],plough:[['Drive',.125,'Wheel_L1']],'seed-drill':[['LidOpen',1,'Lid']],cultivator:[['WingsFold',1,'Wing_L'],['WingsFold',1,'Wing_R'],['Drive',.125,'Roller']],
 'round-baler':[['BaleEject',.6,'Tailgate'],['BaleEject',.9,'Bale'],['Drive',.125,'Pickup']],'tipping-trailer':[['BedRaise',1,'Bed']],'livestock-trailer':[['RampDown',1,'Ramp']],'hay-trailer':[['Drive',.125,'Wheel_L1']]};
const TRACTORS=['farm-tractor','compact-tractor','row-crop-tractor','articulated-tractor','tracked-tractor'],TOWED=['plough','seed-drill','cultivator','round-baler','tipping-trailer','livestock-trailer','hay-trailer'];

test('VEH.06: fifteen farm machines, implements and trailers with real sizes, inside the machine budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-farm-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(1)).join('x'))).size,15,'no two machines share a box');
 const s=id=>of(id).collider.size;assert.ok(s('compact-tractor')[2]<s('farm-tractor')[2]*.8&&s('row-crop-tractor')[0]>s('farm-tractor')[0]+.5&&s('combine-harvester')[0]>6&&s('sprayer')[0]>17&&s('utility-vehicle')[2]<3.6&&s('farm-tractor')[1]>2.6,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=600&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.04,e.id+' rests on the ground ('+low.toFixed(3)+')');
  assert.ok(modelMaterials(g).map(m=>m.name).includes('Paint1'),e.id);assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles);assert.ok(e.sockets.includes('Socket_Tow'),e.id)}
});

test('every working part is a node that its clip really moves; tractors and implements couple by sockets',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-farm-','');assert.ok(e.animationClips.includes('Drive')&&e.animationClips.includes('Reverse'),e.id);
  for(const [clip,phase,part] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.04,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the machine')}
 for(const id of TRACTORS){const e=of(id),g=await load(e.url);for(const s of ['Socket_ThreePoint','Socket_Drawbar','Socket_Driver'])assert.ok(e.sockets.includes(s),id+' '+s);
  // The three-point socket is carried by the linkage: it rises with it.
  assert.ok(world(g,'LinkageRaise',1,'Socket_ThreePoint')[13]>world(g,null,0,'Socket_ThreePoint')[13]+.15,id+' the linkage lifts its socket')}
 for(const id of TOWED){const e=of(id),g=await load(e.url);assert.ok(e.sockets.includes('Socket_Hitch')&&!e.animationClips.includes('Steer'),id);const h=world(g,null,0,'Socket_Hitch'),t=await load(of('farm-tractor').url),d=world(t,null,0,'Socket_Drawbar')[13];assert.ok(h[14]>0&&Math.abs(h[12])<1e-6,id+' hitch at the front, on the centre line');assert.ok(Math.abs(h[13]-d)<.3,id+' hitch '+h[13].toFixed(2)+' / drawbar '+d.toFixed(2))}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['farm','simulation','openworld']);for(const t of ['véhicule','agricole',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-agricultural-vehicles');assert.ok(e.taxonomy.family==='agricultural-vehicles'&&e.taxonomy.lot==='VEH.06')}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
 const e=of('farm-tractor'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'linkageRaise',true);assert.equal(run(20),'LinkageRaise');
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('agricole')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/agricultural-vehicles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

test('the collider follows the booms and the wings: a folded machine is not given the box of the unfolded one',async()=>{
 const sp=of('sprayer'),cu=of('cultivator');
 // Rest pose (booms out): eighteen metres wide. Booms folded along the machine: hardly wider than its wheels.
 assert.ok(sp.collider.size[0]>17,String(sp.collider.size));const f=sp.colliderStates.boomsFolded;assert.equal(f.clip,'BoomsFold');assert.equal(f.at,'end');assert.ok(f.size[0]<3.3&&f.size[0]>2.4,'folded width '+f.size[0]);assert.ok(f.size[2]>sp.collider.size[2],'the folded booms lie along the machine');assert.ok(Math.abs(f.size[1]-sp.collider.size[1])<.05);
 const w=cu.colliderStates.wingsFolded;assert.equal(w.clip,'WingsFold');assert.ok(w.size[0]<cu.collider.size[0]*.7&&w.size[1]>cu.collider.size[1]*1.8,'wings up: narrower and taller '+w.size);
 // The box is the one the clip really produces: measured again here on the file, at the end of the clip.
 for(const [e,state] of [[sp,f],[cu,w]]){const g=await load(e.url),c=g.rig.animations.find(a=>a.name===state.clip),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const v of deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false})))for(let i=0;i<v.length;i+=6)for(let k=0;k<3;k++){const p=v[i+k]*g.normalizationScale+g.normalizationCenter[k];lo[k]=Math.min(lo[k],p);hi[k]=Math.max(hi[k],p)}
  for(let k=0;k<3;k++)assert.ok(Math.abs(hi[k]-lo[k]-state.size[k])<.06,e.id+' '+'xyz'[k]+' '+(hi[k]-lo[k]).toFixed(2)+' / '+state.size[k])}
 // Only machines whose parts change their box declare states; wrecks have none; the manifest carries the same boxes.
 assert.deepEqual(list.filter(e=>e.colliderStates).map(e=>e.id).sort(),[cu.id,sp.id].sort());assert.ok(all.filter(e=>e.variantOf).every(e=>!e.colliderStates));
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/agricultural-vehicles/metadata.json'),'utf8'));assert.deepEqual(meta.models.find(m=>m.id===sp.id).colliderStates,sp.colliderStates);
});

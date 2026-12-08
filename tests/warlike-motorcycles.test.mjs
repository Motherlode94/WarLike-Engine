// WAR VEHICLES COLLECTION · VEH.03 — Motos.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeMotorcycleModels3d as all,warlikeMotorcycleAnimatorControllers as controllers} from '../js/assets/warlike-motorcycles.js';
import {warlikeMotorcycleSprites2d as sprites} from '../js/assets/warlike-motorcycles-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const bikes=all.filter(e=>!e.variantOf),of=id=>bikes.find(e=>e.id==='warlike-moto-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};

test('VEH.03: fifteen two- and three-wheelers, each with its own proportions, inside the motorcycle budgets',async()=>{
 assert.deepEqual(bikes.map(e=>e.id.replace('warlike-moto-','')),['moped','scooter','maxi-scooter','commuter','naked-roadster','cafe-racer','sport-bike','superbike','cruiser','chopper','touring-bagger','adventure-bike','motocross','sidecar','trike']);
 assert.equal(new Set(bikes.map(e=>e.sha256)).size,bikes.length);assert.equal(new Set(bikes.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,bikes.length,'no two machines share a box');
 const s=id=>of(id).collider.size;assert.ok(s('chopper')[2]>s('sport-bike')[2]+.3&&s('moped')[2]<1.9&&s('sidecar')[0]>1.4&&s('trike')[0]>1.2&&s('motocross')[1]>s('cruiser')[1]&&s('scooter')[2]<2,bikes.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of bikes){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=6000&&e.triangles<=12000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  const c=e.collider.size;assert.ok(c[2]>1.6&&c[2]<2.7&&c[1]>.95&&c[1]<1.75,e.id+' size '+c);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,e.id+' rests on its wheels ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Rubber','Seat','Light','TailLight'])assert.ok(mats.includes(m),e.id+' '+m);assert.equal(Object.keys(e.materialPalettes).length,10);
  assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  // The master is the playable machine; traffic uses level 1, inside 2,000 to 4,000 triangles.
  assert.equal(e.usage.playable.triangles,e.triangles);assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles>=2000&&e.usage.traffic.triangles<=4000,e.id+' traffic '+e.usage.traffic.triangles);assert.ok(e.lods[1].triangles<2100,e.id+' far')}
});

test('the steering assembly, the wheels and the kickstand are separate parts; the machine itself never moves',async()=>{
 for(const e of bikes){const g=await load(e.url),trike=e.id.endsWith('trike');for(const p of ['Steer','Wheel_F','Kickstand',...(trike?['Wheel_RL','Wheel_RR']:['Wheel_R'])])assert.ok(e.parts.includes(p),e.id+' '+p);assert.deepEqual(e.animationClips,['Idle','Drive','Reverse','Steer','KickstandDown']);
  for(const s of ['Socket_Rider','Socket_Hand_L','Socket_Hand_R','Socket_Foot_L','Socket_Foot_R','Socket_Light','Socket_Exhaust','Socket_Camera_Chase'])assert.ok(e.sockets.includes(s),e.id+' '+s);
  const rear=trike?'Wheel_RL':'Wheel_R',a=world(g,'Drive',0,rear),b=world(g,'Drive',.125,rear);assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-5&&Math.abs(a[5]-b[5])>.1,e.id+' the rear wheel spins on its axle');assert.ok(moved(g,'Drive',.125,'Wheel_F')>.1,e.id+' the front wheel spins');
  assert.ok(moved(g,'Steer',.25,'Steer')>.3,e.id+' the fork turns');assert.ok(moved(g,'Steer',.25,'Wheel_F')>.05,e.id+' the front wheel follows the fork');assert.ok(moved(g,'Steer',.25,rear)<1e-6,e.id+' the rear wheel does not steer');
  const hl=world(g,null,0,'Socket_Hand_L'),hr=world(g,null,0,'Socket_Hand_R'),hl1=world(g,'Steer',.25,'Socket_Hand_L');assert.ok(hl[12]>.2&&hr[12]<-.2&&Math.abs(hl[13]-hr[13])<1e-6,e.id+' grips on both sides');assert.ok(Math.abs(hl[14]-hl1[14])>.05,e.id+' the grips turn with the fork');
  assert.ok(moved(g,'KickstandDown',1,'Kickstand')>.3,e.id+' kickstand');for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the machine')}
 assert.ok(of('sidecar').parts.includes('Wheel_S')&&of('sidecar').sockets.includes('Socket_Passenger'));{const g=await load(of('sidecar').url);assert.ok(moved(g,'Drive',.125,'Wheel_S')>.1,'the sidecar wheel spins')}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 assert.equal(controllers.length,1,'the fifteen machines share one controller');assert.deepEqual(validateAnimatorControllerAsset(controllers[0]),[]);
 for(const e of all){assert.equal(e.category,'Vehicles',e.id);assert.deepEqual(e.genres,['racing','simulation','openworld']);for(const t of ['véhicule','moto',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-motorcycles');assert.ok(e.taxonomy.family==='motorcycles'&&e.taxonomy.lot==='VEH.03')}
 for(const e of bikes){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id)}
 const e=of('sport-bike'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'kickstandDown',true);assert.equal(run(20),'KickstandDown');
 assert.equal(sprites.length,bikes.length*3);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.category,'Vehicles');assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('moto')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/motorcycles/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,bikes.length);
 for(const m of meta.models){assert.equal(m.glb.sha256,bikes.find(c=>c.id===m.id).sha256);assert.ok(m.nodes.length>12&&m.clips.length===5&&m.lods.length===2&&m.destroyed.sha256&&m.genres.length&&m.usage.traffic.lod===1);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

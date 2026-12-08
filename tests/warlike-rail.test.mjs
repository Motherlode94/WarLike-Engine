// WarLike Originals · Transport ferroviaire: trains, metro, tram and their accessories, built with the vehicle kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeRailModels3d,warlikeRailAnimatorControllers} from '../js/assets/warlike-rail.js';
import {warlikeRailSprites2d} from '../js/assets/warlike-rail-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const models=warlikeRailModels3d.filter(e=>!e.variantOf),of=id=>models.find(e=>e.id==='warlike-rail-'+id),stock=['diesel-locomotive','passenger-coach','boxcar','tank-wagon','container-wagon','metro-car','tram'],extras=['track-straight','buffer-stop','rail-signal','level-crossing','catenary-mast','station-platform','metro-entrance','tram-stop'];
const node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n),world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=async(id,clip,part,phase=1)=>{const g=await load(of(id).url),n=node(g,part),c=g.rig.animations.find(a=>a.name===clip);assert.ok(n>=0&&c,id+' '+clip+' '+part);const p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration*phase,{loop:false}));let m=0;g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)m=Math.max(m,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});return m*g.normalizationScale};

test('seven rolling stock and eight accessories at real sizes, with size, SHA-256, wreck and levels of detail',async()=>{
 assert.deepEqual(models.map(e=>e.id.replace('warlike-rail-','')),[...stock,...extras]);const size=id=>of(id).collider.size;
 for(const id of stock){const s=size(id);assert.ok(s[0]>2.3&&s[0]<3.4,id+' width '+s[0]);assert.ok(s[1]>3.2&&s[1]<4.8,id+' height '+s[1]);assert.equal(of(id).category,'Vehicles')}
 assert.ok(size('passenger-coach')[2]>21&&size('passenger-coach')[2]<24);assert.ok(size('tram')[2]>20&&size('tram')[2]<24&&size('tram')[1]<4.5);assert.ok(size('diesel-locomotive')[2]>17&&size('boxcar')[2]>13);
 assert.ok(Math.abs(size('track-straight')[2]-10)<.1);assert.ok(size('rail-signal')[1]>5.5&&size('catenary-mast')[1]>7&&size('station-platform')[2]>19);
 for(const e of warlikeRailModels3d){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id);assert.equal(e.theme,'city')}
 for(const e of models){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>500&&e.triangles<=12000,e.id+' '+e.triangles);assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);assert.deepEqual(Object.keys(e.materialPalettes).length,6);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.05,e.id+' rests at y = 0 ('+low.toFixed(3)+')');
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<=e.triangles&&e.lods[1].triangles<.75*e.triangles,e.id);assert.ok(warlikeRailModels3d.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck')}
 for(const id of stock)for(const m of ['Paint1','Paint2','Paint3'])assert.ok(modelMaterials(await load(of(id).url)).some(x=>x.name===m),id+' '+m+' livery');
});

test('standard gauge, axles that spin, bogies, doors, pantograph, barriers and signal on their own pivots',async()=>{
 for(const id of stock){const e=of(id),g=await load(e.url),axle=e.parts.find(p=>/_Axle1$/.test(p));assert.ok(axle,id+' has axles');assert.ok(e.parts.filter(p=>p.includes('_Axle')).length>=4,id);for(const c of ['Drive','Reverse'])assert.ok(e.animationClips.includes(c),id+' '+c);
  const a=world(g,'Drive',0,axle),b=world(g,'Drive',.125,axle);assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-5,id+' the axle stays in place');assert.ok(Math.abs(a[5]-b[5])>.1,id+' the axle spins');assert.ok(Math.abs(a[12])<1e-6,id+' the axle is centred on the track');
  const r=world(g,'Reverse',.125,axle);assert.equal(Math.sign(r[6]),-Math.sign(b[6]),id+' reverse');const h0=world(g,'Drive',0,'Hull'),h1=world(g,'Drive',.3,'Hull');for(let k=0;k<16;k++)assert.ok(Math.abs(h0[k]-h1[k])<1e-6,id+' the body does not move');
  assert.ok(e.sockets.includes('Socket_CouplerFront')&&e.sockets.includes('Socket_CouplerBack'),id+' couplers');
  // Wheel treads sit on the gauge: 1.435 m between the inner faces, so about 0.72 m from the centre line.
  const i=node(g,axle);let far=0;g.parts.forEach((p,k)=>{if(p.motion?.nodeIndex===i){const v=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false}))[k];for(let q=0;q<v.length;q+=6)far=Math.max(far,Math.abs(v[q]*g.normalizationScale+g.normalizationCenter[0]))}});assert.ok(far>.75&&far<.9,id+' wheel track '+far.toFixed(2))}
 assert.ok(await moved('passenger-coach','DoorsOpen','Door_L1a')>.4);assert.ok(await moved('metro-car','DoorsOpen','Door_R2b')>.4);assert.ok(await moved('boxcar','DoorsOpen','Door_L')>2);assert.ok(await moved('tram','PantographRaise','Pantograph')>.6);
 assert.ok(await moved('level-crossing','BarriersClose','Barrier_L',0)>2,'barriers start raised');assert.ok(await moved('level-crossing','BarriersClose','Barrier_L',1)<1e-3,'and end across the road');assert.ok(await moved('rail-signal','SignalClear','Arm')>.5);
 for(const id of ['track-straight','buffer-stop','level-crossing','station-platform','tram-stop'])assert.ok(of(id).sockets.includes('Socket_RailTop'),id+' gives the rail height');
});

test('prefabs and Animator Controllers: rolling stock drives with the engine speed, accessories idle',()=>{
 for(const c of warlikeRailAnimatorControllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);for(const e of models){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips);assert.equal(g.states.find(s=>s.id===g.entry).clip,'Idle')}
 const e=of('tram'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=(n,d=0)=>{for(let i=0;i<n;i++){owner.y+=d;stepAnimator(owner,1/60,{mode:'3d'})}return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');assert.equal(run(40,2),'Drive');assert.equal(run(40),'Idle');setAnimatorParameter(owner,'doorsOpen',true);assert.equal(run(20),'DoorsOpen');setAnimatorParameter(owner,'doorsOpen',false);assert.equal(run(40),'Idle');
});

test('2D and 2.5D: three sprites and three masks per model, with metadata and civil liveries',()=>{
 assert.equal(warlikeRailSprites2d.length,models.length*3);for(const s of warlikeRailSprites2d){assert.ok(catalog.includes(s));const png=readFileSync(file(s.spriteUrl));assert.equal(png.readUInt32BE(16),s.width);assert.equal(png[25],6)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/rail/metadata.json'),'utf8'));assert.equal(meta.models.length,models.length);assert.ok(Object.keys(meta.palettes).every(k=>k.startsWith('livrée · ')));
 for(const m of meta.models)for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],2)}
});

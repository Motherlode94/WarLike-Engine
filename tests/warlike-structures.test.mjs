// WarLike Originals · Structures militaires: buildings, emplacements and obstacles built with the vehicle kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeStructureModels3d,warlikeStructureAnimatorControllers} from '../js/assets/warlike-structures.js';
import {warlikeStructureSprites2d} from '../js/assets/warlike-structures-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const models=warlikeStructureModels3d.filter(e=>!e.variantOf),ruins=warlikeStructureModels3d.filter(e=>e.variantOf),of=id=>models.find(e=>e.id==='warlike-structure-'+id);
const node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n),at=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null,m=sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)];return [m[12],m[13],m[14]]};

test('the structure files and catalogue are up to date with their recipes',()=>{execFileSync(process.execPath,['scripts/assets/build-warlike-structures.mjs','--check'],{cwd:new URL('..',import.meta.url),stdio:'pipe'})});

test('twenty-four installations and six obstacles, at real sizes, published with size and SHA-256',async()=>{
 assert.deepEqual(models.map(e=>e.id.replace('warlike-structure-','')),['watchtower','bunker','checkpoint','sandbag-nest','barracks-tent','command-post','radar-station','fuel-depot','ammo-depot','vehicle-hangar','headquarters','comms-center','light-vehicle-factory','armor-factory','repair-workshop','drone-production-center','aircraft-hangar','airfield-tower','helipad','shipyard','military-port','field-hospital','logistics-warehouse','modular-fortification','trench-section','mobile-bridge','hesco-wall','concrete-barrier','tank-trap','barbed-wire']);
 assert.equal(models.filter(e=>e.category==='Buildings').length,24);assert.equal(models.filter(e=>e.category==='Props').length,6);assert.equal(ruins.length,models.length);
 const h=id=>of(id).collider.size[1],long=id=>Math.max(of(id).collider.size[0],of(id).collider.size[2]);
 assert.ok(h('watchtower')>7.5&&h('watchtower')<10.5);assert.ok(h('airfield-tower')>13&&long('armor-factory')>19&&long('helipad')>17&&h('modular-fortification')>3&&long('mobile-bridge')>20);assert.ok(h('bunker')>2.4&&h('bunker')<4.5);assert.ok(long('barracks-tent')>9.5&&long('barracks-tent')<12.5);assert.ok(long('vehicle-hangar')>12&&h('vehicle-hangar')>5);assert.ok(h('concrete-barrier')>.9&&h('concrete-barrier')<1.3);assert.ok(h('hesco-wall')>2.4&&h('hesco-wall')<2.9);
 for(const e of warlikeStructureModels3d){assert.ok(realModels3d.includes(e),e.id);assert.equal(e.license,'CC0-1.0');const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id+' thumbnail')}
 for(const e of models){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>900&&e.triangles<=12000,e.id+' '+e.triangles);assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);assert.equal(e.animationClips[0],'Idle');
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.03,e.id+' stands on the ground');
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<=e.triangles&&e.lods[1].triangles<e.lods[0].triangles&&e.lods[1].triangles<.75*e.triangles,e.id+' '+e.triangles+' / '+e.lods.map(l=>l.triangles));for(const l of e.lods){const b=readFileSync(file(l.url));assert.equal(l.sha256,createHash('sha256').update(b).digest('hex'))}
  const ruin=ruins.find(r=>r.variantOf===e.id);assert.equal(ruin.id,e.damaged.id);assert.deepEqual(ruin.animationClips,[]);assert.ok(ruin.triangles<=e.triangles)}
 for(const id of ['watchtower','checkpoint','barracks-tent','command-post','radar-station','vehicle-hangar','sandbag-nest'])assert.ok(modelMaterials(await load(of(id).url)).some(m=>m.name==='Paint1'),id+' takes a faction palette');
});

test('moving parts are their own nodes and their clips move them alone',async()=>{
 for(const [id,part,clip,phase,min] of [['watchtower','Searchlight','SearchlightSweep',.25,.2],['radar-station','Radar','RadarSpin',.25,1],['command-post','Dish','DishScan',.25,.05]]){const e=of(id),g=await load(e.url);assert.ok(e.parts.includes(part),id+' '+part);
  const socket=e.sockets.find(s=>['Socket_Light','Socket_Beam'].includes(s));if(socket){const a=at(g,clip,0,socket),b=at(g,clip,phase,socket);assert.ok(Math.hypot(a[0]-b[0],a[2]-b[2])>min,id+' '+clip+' turns '+part);assert.ok(Math.abs(a[1]-b[1])<1e-4)}
  const c=g.rig.animations.find(a=>a.name===clip),p0=sampleRigPose(g.rig,c,0,{loop:false}),p1=sampleRigPose(g.rig,c,c.duration,{loop:false});for(const [i,m] of p0.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-p1.world[i][k])<2e-3,id+' '+clip+' loops');
  const h0=at(g,clip,0,'Hull'),h1=at(g,clip,phase,'Hull');assert.deepEqual(h0,h1)}
 for(const [id,part,clip] of [['armor-factory','Gantry','GantryMove'],['shipyard','Gate','GateOpen'],['repair-workshop','Lift','LiftRaise'],['logistics-warehouse','Dock2','DocksOpen'],['mobile-bridge','Ramp_A','RampsRaise'],['drone-production-center','Shutter','ShutterOpen'],['military-port','CraneBoom','CraneLift']]){const e=of(id),g=await load(e.url);assert.ok(e.parts.includes(part)&&e.animationClips.includes(clip),id+' '+part+' '+clip);const n=node(g,part),c=g.rig.animations.find(a=>a.name===clip),ph=clip==='GantryMove'?.25:1;
  const p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration*ph,{loop:false}));let moved=0;g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)moved=Math.max(moved,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});assert.ok(moved*g.normalizationScale>1,id+' '+clip+' moves '+part)}
 for(const [id,part,clip] of [['bunker','Door','DoorOpen'],['checkpoint','Barrier','BarrierOpen'],['vehicle-hangar','Door_L','DoorsOpen'],['radar-station','Door','DoorOpen']]){const e=of(id),g=await load(e.url),n=node(g,part),c=g.rig.animations.find(a=>a.name===clip);assert.ok(n>=0&&c,id+' '+clip);
  const p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false}));let moved=0,other=0;g.parts.forEach((p,i)=>{for(let k=0;k<p1[i].length;k+=6){const d=Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]);if(p.motion?.nodeIndex===n)moved=Math.max(moved,d);else if(clip!=='DoorsOpen')other=Math.max(other,d)}});
  assert.ok(moved*g.normalizationScale>.5,id+' '+clip+' moves '+part);assert.ok(other<1e-6,id+' '+clip+' moves nothing else')}
 const nest=await load(of('sandbag-nest').url);assert.ok(at(nest,'GunElevate',.3,'Socket_Muzzle')[1]>at(nest,'GunElevate',0,'Socket_Muzzle')[1]+.15);
});

test('every structure is a native prefab with a valid Animator Controller; nothing drives',()=>{
 for(const c of warlikeStructureAnimatorControllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);assert.ok(warlikeStructureAnimatorControllers.length<models.length,'static structures share one controller');
 for(const e of models){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips);assert.equal(g.states.find(s=>s.id===g.entry).clip,'Idle');assert.ok(!g.parameters.some(p=>p.name==='reverse'),e.id+' has no driving parameter')}
 const e=of('checkpoint'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=n=>{for(let i=0;i<n;i++)stepAnimator(owner,1/60,{mode:'3d'});return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');setAnimatorParameter(owner,'barrierOpen',true);assert.equal(run(20),'BarrierOpen');setAnimatorParameter(owner,'barrierOpen',false);assert.equal(run(40),'Idle');
});

test('2D and 2.5D: three sprites and three material masks per structure, described in metadata.json',()=>{
 assert.equal(warlikeStructureSprites2d.length,models.length*3);for(const s of warlikeStructureSprites2d){assert.ok(catalog.includes(s));const png=readFileSync(file(s.spriteUrl));assert.equal(png.readUInt32BE(16),s.width);assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],6)}
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/military-structures/metadata.json'),'utf8'));assert.equal(meta.models.length,models.length);assert.equal(Object.keys(meta.palettes).length,15);
 for(const m of meta.models){const e=models.find(x=>x.id===m.id);assert.equal(m.glb.sha256,e.sha256);assert.equal(m.nodes[0].name,'Hull');for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],2)}}
});

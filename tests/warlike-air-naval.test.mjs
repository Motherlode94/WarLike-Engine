// WarLike Originals · Aéronefs et navires militaires, built with the vehicle kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeAircraftModels3d,warlikeAircraftAnimatorControllers} from '../js/assets/warlike-aircraft.js';
import {warlikeShipModels3d,warlikeShipAnimatorControllers} from '../js/assets/warlike-ships.js';
import {warlikeAircraftSprites2d} from '../js/assets/warlike-aircraft-2d.js';
import {warlikeShipSprites2d} from '../js/assets/warlike-ships-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const all=[...warlikeAircraftModels3d,...warlikeShipModels3d],models=all.filter(e=>!e.variantOf),air=id=>models.find(e=>e.id==='warlike-aircraft-'+id),sea=id=>models.find(e=>e.id==='warlike-ship-'+id);
const node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n),world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};

test('five aircraft and five ships at real sizes, published with size and SHA-256, each with a wreck and two lower levels of detail',async()=>{
 assert.deepEqual(models.map(e=>e.id),['transport-helicopter','attack-helicopter','fighter-jet','cargo-plane','recon-drone'].map(i=>'warlike-aircraft-'+i).concat(['patrol-boat','assault-rib','landing-craft','corvette','attack-submarine'].map(i=>'warlike-ship-'+i)));
 const size=e=>e.collider.size;assert.ok(size(air('fighter-jet'))[2]>14&&size(air('fighter-jet'))[2]<18&&size(air('fighter-jet'))[0]>9&&size(air('fighter-jet'))[0]<12);assert.ok(size(air('cargo-plane'))[0]>24&&size(air('cargo-plane'))[0]<30);
 assert.ok(size(air('transport-helicopter'))[0]>13&&size(air('transport-helicopter'))[0]<16,'rotor diameter');assert.ok(size(air('recon-drone'))[0]>11&&size(air('recon-drone'))[1]<3.2);
 assert.ok(size(sea('assault-rib'))[2]>6.5&&size(sea('assault-rib'))[2]<9);assert.ok(size(sea('patrol-boat'))[2]>14&&size(sea('patrol-boat'))[2]<18);assert.ok(size(sea('corvette'))[2]>42&&size(sea('corvette'))[2]<48&&size(sea('corvette'))[0]<9);assert.ok(size(sea('attack-submarine'))[2]>36&&size(sea('attack-submarine'))[2]<40);
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);assert.equal(e.category,'Vehicles');const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of models){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>1200&&e.triangles<=12000,e.id+' '+e.triangles);if(!/drone|rib/.test(e.id))assert.ok(e.triangles>3200,e.id+' carries surface detail ('+e.triangles+')');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.06,e.id+' rests at y = 0 ('+low.toFixed(3)+')');
  for(const m of ['Paint1','Paint2','Paint3'])assert.ok(modelMaterials(g).some(x=>x.name===m),e.id+' '+m);assert.equal(Object.keys(e.materialPalettes).length,15);
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<e.triangles&&e.lods[1].triangles<.62*e.triangles,e.id+' '+e.triangles+' / '+e.lods.map(l=>l.triangles));const wreck=all.find(w=>w.variantOf===e.id);assert.ok(wreck&&wreck.triangles<=e.triangles&&wreck.animationClips.length===0,e.id+' wreck')}
 for(const e of models.filter(x=>x.id.startsWith('warlike-ship-')))assert.ok(e.sockets.includes('Socket_Waterline')&&e.sockets.includes('Socket_Wake')&&e.sockets.includes('Socket_Helm'),e.id+' has waterline, wake and helm sockets');
});

test('rotors, propellers, gear, ramps, rudders and guns turn on their own pivots; the body never moves',async()=>{
 const cases=[['aircraft','transport-helicopter','RotorSpin','Rotor'],['aircraft','transport-helicopter','TailRotorSpin','TailRotor'],['aircraft','attack-helicopter','GunSweep','Gun'],['aircraft','cargo-plane','PropSpin','Prop_1'],['aircraft','recon-drone','SensorScan','Sensor'],
  ['ship','patrol-boat','PropSpin','Prop_L'],['ship','patrol-boat','RudderTurn','Rudder_R'],['ship','patrol-boat','RadarSpin','Radar'],['ship','assault-rib','OutboardTurn','Outboard'],['ship','corvette','TurretSweep','Turret'],['ship','attack-submarine','PlanesTilt','Planes'],['aircraft','fighter-jet','ElevatorsTilt','Elevator_L'],['aircraft','cargo-plane','RudderTurn','Rudder'],['ship','patrol-boat','SearchlightSweep','Searchlight'],['ship','corvette','CiwsSweep','Ciws']];
 for(const [kind,id,clip,part] of cases){const e=models.find(x=>x.id==='warlike-'+kind+'-'+id),g=await load(e.url);assert.ok(e.parts.includes(part)&&e.animationClips.includes(clip),id+' '+part+' '+clip);
  const a=world(g,clip,0,part),b=world(g,clip,.125,part);assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-5,id+' '+part+' stays on its pivot');assert.ok([0,1,2,4,5,6,8,9,10].some(k=>Math.abs(a[k]-b[k])>.02),id+' '+clip+' turns '+part);
  const h0=world(g,clip,0,'Hull'),h1=world(g,clip,.3,'Hull');for(let k=0;k<16;k++)assert.ok(Math.abs(h0[k]-h1[k])<1e-6,id+' '+clip+' leaves the body alone');
  const c=g.rig.animations.find(x=>x.name===clip),p0=sampleRigPose(g.rig,c,0,{loop:false}),p1=sampleRigPose(g.rig,c,c.duration,{loop:false});for(const [i,m] of p0.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-p1.world[i][k])<2e-3,id+' '+clip+' loops')}
 for(const [kind,id,clip,part,min] of [['aircraft','fighter-jet','GearUp','Gear_N',.5],['aircraft','fighter-jet','CanopyOpen','Canopy',.4],['aircraft','transport-helicopter','GearUp','Gear_L',.4],['aircraft','cargo-plane','FlapsDown','Flap_L',.2],['aircraft','cargo-plane','GearUp','Gear_N',.5],['aircraft','cargo-plane','RampOpen','Ramp',1],['aircraft','transport-helicopter','DoorsOpen','Door_L',1.2],['ship','landing-craft','RampOpen','Ramp',2],['ship','attack-submarine','PeriscopeRaise','Periscope',1.5]]){
  const e=models.find(x=>x.id==='warlike-'+kind+'-'+id),g=await load(e.url),n=node(g,part),c=g.rig.animations.find(a=>a.name===clip);assert.ok(n>=0&&c,id+' '+clip);const p0=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false}));let moved=0;
  g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)moved=Math.max(moved,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});assert.ok(moved*g.normalizationScale>min,id+' '+clip+' moves '+part+' ('+(moved*g.normalizationScale).toFixed(2)+' m)')}
 // The landing craft's bow ramp falls forward, not into the well; the cargo ramp goes down.
 const lc=await load(sea('landing-craft').url),lr=lc.rig.animations.find(a=>a.name==='RampOpen'),before=deformGlbParts(lc,sampleRigPose(lc.rig,null,0,{loop:false})),after=deformGlbParts(lc,sampleRigPose(lc.rig,lr,lr.duration,{loop:false}));let z0=-1e9,z1=-1e9;lc.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===node(lc,'Ramp'))for(let k=0;k<after[i].length;k+=6){z0=Math.max(z0,before[i][k+2]);z1=Math.max(z1,after[i][k+2])}});assert.ok(z1>z0+.02,'the bow ramp opens forward');
 const cp=await load(air('cargo-plane').url),cr=cp.rig.animations.find(a=>a.name==='RampOpen'),b2=deformGlbParts(cp,sampleRigPose(cp.rig,null,0,{loop:false})),a2=deformGlbParts(cp,sampleRigPose(cp.rig,cr,cr.duration,{loop:false}));let y0=1e9,y1=1e9;cp.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===node(cp,'Ramp'))for(let k=0;k<a2[i].length;k+=6){y0=Math.min(y0,b2[i][k+1]);y1=Math.min(y1,a2[i][k+1])}});assert.ok(y1<y0-.01,'the cargo ramp goes down');
});

test('every aircraft and ship is a native prefab with a valid Animator Controller; none has a driving parameter',()=>{
 for(const c of [...warlikeAircraftAnimatorControllers,...warlikeShipAnimatorControllers])assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of models){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips);assert.equal(g.states.find(s=>s.id===g.entry).clip,'Idle');assert.ok(!g.parameters.some(p=>p.name==='reverse'))}
 const e=air('transport-helicopter'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=n=>{for(let i=0;i<n;i++)stepAnimator(owner,1/60,{mode:'3d'});return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');setAnimatorParameter(owner,'rotorSpin',true);assert.equal(run(20),'RotorSpin');setAnimatorParameter(owner,'rotorSpin',false);assert.equal(run(40),'Idle');
});

test('2D and 2.5D: three sprites and three masks per craft, with metadata',()=>{
 for(const [sprites,folder,n] of [[warlikeAircraftSprites2d,'military-aircraft',5],[warlikeShipSprites2d,'military-ships',5]]){assert.equal(sprites.length,n*3);for(const s of sprites){assert.ok(catalog.includes(s));const png=readFileSync(file(s.spriteUrl));assert.equal(png.readUInt32BE(16),s.width);assert.equal(png[25],6)}
  const meta=JSON.parse(readFileSync(file('assets/free/warlike/'+folder+'/metadata.json'),'utf8'));assert.equal(meta.models.length,n);assert.match(meta.bodyMotion,/no clip moves Hull/);for(const m of meta.models)for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height);assert.equal(png[25],2)}}
});

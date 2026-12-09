// WarLike Originals · Drones, robots et artillerie, built with the vehicle kit.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {warlikeDroneModels3d,warlikeDroneAnimatorControllers} from '../js/assets/warlike-drones.js';
import {warlikeArtilleryModels3d,warlikeArtilleryAnimatorControllers} from '../js/assets/warlike-artillery.js';
import {warlikeDroneSprites2d} from '../js/assets/warlike-drones-2d.js';
import {warlikeArtillerySprites2d} from '../js/assets/warlike-artillery-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const all=[...warlikeDroneModels3d,...warlikeArtilleryModels3d],models=all.filter(e=>!e.variantOf),get=id=>models.find(e=>e.id.endsWith('-'+id));
const node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n),world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};

test('eight drones and four artillery pieces at real sizes, with size, SHA-256, wreck and levels of detail',async()=>{
 assert.deepEqual(models.map(e=>e.id),['quadcopter','fpv-drone','cargo-hexacopter','loitering-munition','vtol-drone','combat-robot','mule-robot','sea-drone'].map(i=>'warlike-drone-'+i).concat(['towed-howitzer','self-propelled-howitzer','anti-aircraft-vehicle','rocket-launcher-truck'].map(i=>'warlike-artillery-'+i)));
 const s=id=>get(id).collider.size;assert.ok(s('quadcopter')[0]>.8&&s('quadcopter')[0]<1.3);assert.ok(s('fpv-drone')[0]<.7);assert.ok(s('cargo-hexacopter')[0]>2.2&&s('cargo-hexacopter')[0]<3.2);assert.ok(s('vtol-drone')[0]>3.8&&s('vtol-drone')[0]<4.5);assert.ok(s('loitering-munition')[2]>1.4&&s('loitering-munition')[2]<1.9);
 assert.ok(s('combat-robot')[2]>2.3&&s('combat-robot')[2]<3.2);assert.ok(s('mule-robot')[2]>2.6&&s('mule-robot')[2]<3.2);assert.ok(s('sea-drone')[2]>5&&s('sea-drone')[2]<6.2);assert.ok(s('towed-howitzer')[2]>9&&s('self-propelled-howitzer')[2]>9&&s('rocket-launcher-truck')[2]>7.5);
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 for(const e of models){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>400&&e.triangles<=12000,e.id+' '+e.triangles);assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);assert.equal(e.animationClips[0],'Idle');
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(Math.abs(low)<.05,e.id+' rests at y = 0 ('+low.toFixed(3)+')');
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<=e.triangles&&e.lods[1].triangles<e.triangles,e.id);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');assert.equal(Object.keys(e.materialPalettes).length,15)}
});

test('rotors, propellers, gimbals, payloads, masts, launchers and guns move on their own pivots; the body does not',async()=>{
 for(const [id,clip,part] of [['quadcopter','RotorSpin','Rotor_1'],['quadcopter','CameraTilt','Camera'],['fpv-drone','RotorSpin','Rotor_3'],['cargo-hexacopter','RotorSpin','Rotor_6'],['loitering-munition','PropSpin','Prop'],['vtol-drone','PropSpin','Prop'],['vtol-drone','RotorSpin','Rotor_2'],['combat-robot','MastScan','Mast'],['combat-robot','TurretSweep','Mount'],['mule-robot','Drive','Wheel_L1'],['sea-drone','JetTurn','Jet'],
  ['towed-howitzer','GunTraverse','Mount'],['towed-howitzer','GunElevate','Barrel'],['self-propelled-howitzer','TurretSweep','Turret'],['anti-aircraft-vehicle','RadarSpin','Radar'],['rocket-launcher-truck','LauncherTraverse','Launcher']]){const e=get(id),g=await load(e.url);assert.ok(e.parts.includes(part)&&e.animationClips.includes(clip),id+' '+part+' '+clip);
  const a=world(g,clip,0,part),b=world(g,clip,.2,part);assert.ok([0,1,2,4,5,6,8,9,10].some(k=>Math.abs(a[k]-b[k])>.02),id+' '+clip+' turns '+part);const h0=world(g,clip,0,'Hull'),h1=world(g,clip,.3,'Hull');for(let k=0;k<16;k++)assert.ok(Math.abs(h0[k]-h1[k])<1e-6,id+' body still');
  const c=g.rig.animations.find(x=>x.name===clip),p0=sampleRigPose(g.rig,c,0,{loop:false}),p1=sampleRigPose(g.rig,c,c.duration,{loop:false});for(const [i,m] of p0.world.entries())for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-p1.world[i][k])<2e-3,id+' '+clip+' loops')}
 for(const [id,clip,part,min] of [['fpv-drone','PayloadDrop','Warhead',.12],['cargo-hexacopter','PayloadLower','Payload',.05],['rocket-launcher-truck','LauncherElevate','Pod',1],['towed-howitzer','TrailsClose','Trail_L',.5]]){const e=get(id),g=await load(e.url),n=node(g,part),c=g.rig.animations.find(a=>a.name===clip);assert.ok(n>=0&&c,id+' '+clip);
  const p0=deformGlbParts(g,sampleRigPose(g.rig,c,0,{loop:false})),p1=deformGlbParts(g,sampleRigPose(g.rig,c,c.duration,{loop:false}));let moved=0;g.parts.forEach((p,i)=>{if(p.motion?.nodeIndex===n)for(let k=0;k<p1[i].length;k+=6)moved=Math.max(moved,Math.hypot(p1[i][k]-p0[i][k],p1[i][k+1]-p0[i][k+1],p1[i][k+2]-p0[i][k+2]))});assert.ok(moved*g.normalizationScale>min,id+' '+clip+' moves '+part+' ('+(moved*g.normalizationScale).toFixed(2)+' m)')}
 const how=await load(get('towed-howitzer').url),at=(clip,ph)=>{const m=world(how,clip,ph,'Socket_Muzzle');return [m[12],m[13],m[14]]};assert.ok(at('GunElevate',.5)[1]>at('GunElevate',0)[1]+2,'the howitzer raises its tube');assert.ok(at('Fire',0)[2]-at('Fire',.08)[2]>.3,'recoil');
 const pod=await load(get('rocket-launcher-truck').url),m0=world(pod,'LauncherElevate',0,'Socket_Muzzle'),m1=world(pod,'LauncherElevate',1,'Socket_Muzzle');assert.ok(m1[13]>m0[13]+1,'the rocket pod points up');
});

test('prefabs, Animator Controllers, sprites, masks and metadata',()=>{
 for(const c of [...warlikeDroneAnimatorControllers,...warlikeArtilleryAnimatorControllers])assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of models){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.deepEqual(g.states.map(s=>s.clip),e.animationClips);assert.equal(g.parameters.some(p=>p.name==='reverse'),e.animationClips.includes('Drive'),e.id)}
 for(const [sprites,folder,n] of [[warlikeDroneSprites2d,'military-drones',8],[warlikeArtillerySprites2d,'military-artillery',4]]){assert.equal(sprites.length,n*3);for(const s of sprites)assert.ok(catalog.includes(s));
  const meta=JSON.parse(readFileSync(file('assets/free/warlike/'+folder+'/metadata.json'),'utf8'));assert.equal(meta.models.length,n);for(const m of meta.models)for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

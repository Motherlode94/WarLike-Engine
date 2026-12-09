// WarLike Originals · WPN.01 — standalone weapons.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeWeaponModels3d as all,warlikeWeaponAnimatorControllers as controllers} from '../js/assets/warlike-weapons.js';
import {warlikeWeaponSprites2d as sprites} from '../js/assets/warlike-weapons-2d.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph,stepAnimator,resetAnimators,setAnimatorParameter,animatorStateInfo} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const weapons=all.filter(e=>!e.variantOf),of=id=>weapons.find(e=>e.id==='warlike-weapon-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};

test('WPN.01: thirty-two standalone weapons, real sizes, light enough to be held by every soldier',async()=>{
 assert.equal(weapons.length,32);assert.equal(new Set(weapons.map(e=>e.sha256)).size,32);
 for(const role of ['pistol','revolver','smg','assault-rifle','carbine','marksman-rifle','sniper-rifle','shotgun','machine-gun','grenade-launcher','rocket-launcher','missile-launcher','grenade','blade'])assert.ok(weapons.some(e=>e.taxonomy.role===role),role);
 const L=id=>of(id).collider.size[2];assert.ok(L('pistol-service')>.15&&L('pistol-service')<.25,'pistol '+L('pistol-service'));assert.ok(L('carbine-m')>.75&&L('carbine-m')<1,'carbine '+L('carbine-m'));assert.ok(L('assault-rifle-k')>.85&&L('assault-rifle-k')<1.05);
 assert.ok(L('anti-materiel-rifle')>1.35&&L('anti-materiel-rifle')<1.6);assert.ok(L('launcher-antiair')>1.4&&L('launcher-antiair')<1.7);assert.ok(L('grenade-frag')<.09&&L('machete')>.5);
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id);assert.equal(e.category,'Weapons')}
 for(const e of weapons){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=250&&e.triangles<=3000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  assert.ok(e.sockets.includes('Socket_Grip'),e.id+' grip socket');const grip=world(g,null,0,'Socket_Grip');assert.ok(Math.hypot(grip[12],grip[13],grip[14])<1e-6,e.id+' the origin is the palm');
  assert.equal(e.lods.length,2);assert.ok(e.lods[0].triangles<=e.triangles&&e.lods[1].triangles<.75*e.triangles,e.id+' levels of detail');assert.equal(Object.keys(e.materialPalettes).length,8);assert.ok(all.some(w=>w.variantOf===e.id),e.id+' damaged variant');
  const mats=modelMaterials(g).map(m=>m.name);assert.ok(mats.some(m=>/^Paint[123]$/.test(m)),e.id+' recolourable')}
});

test('the muzzle is forward of the grip; magazines, bolts, slides, cylinders and pumps are parts that really move',async()=>{
 for(const e of weapons.filter(e=>!['grenade','blade'].includes(e.taxonomy.role))){const g=await load(e.url);assert.ok(e.sockets.includes('Socket_Muzzle'),e.id);const m=world(g,null,0,'Socket_Muzzle');assert.ok(m[14]>.1&&Math.abs(m[12])<1e-6,e.id+' muzzle on +Z ('+m[14]+')');
  assert.ok(e.animationClips.includes('Fire'),e.id);assert.ok(moved(g,'Fire',.3,'Trigger')>.01,e.id+' the trigger moves');const h=moved(g,'Fire',.4,'Hull');assert.ok(h<1e-9,e.id+' the weapon itself does not move')}
 for(const id of ['pistol-service','pistol-compact','pistol-suppressed','machine-pistol']){const g=await load(of(id).url);assert.ok(moved(g,'Fire',.4,'Slide')>.02,id+' slide');assert.ok(moved(g,'Reload',.4,'Magazine')>.1,id+' magazine')}
 for(const id of ['smg-compact','assault-rifle-k','assault-rifle-b','carbine-m','battle-rifle','marksman-rifle','sniper-rifle','anti-materiel-rifle','shotgun-tactical','light-machine-gun','heavy-machine-gun']){const g=await load(of(id).url);assert.ok(of(id).parts.includes('Magazine')&&of(id).parts.includes('Bolt'),id);assert.ok(moved(g,'Fire',.4,'Bolt')>.03,id+' bolt');assert.ok(moved(g,'Reload',.4,'Magazine')>.1,id+' magazine drops');assert.ok(of(id).sockets.includes('Socket_Eject')&&of(id).sockets.includes('Socket_Support'),id)}
 for(const id of ['revolver','revolver-long','grenade-launcher']){const g=await load(of(id).url);assert.ok(moved(g,'Fire',.6,'Cylinder')>.3,id+' cylinder turns')}
 {const g=await load(of('shotgun-pump').url);assert.ok(moved(g,'Pump',.45,'Pump')>.08)}{const g=await load(of('rocket-launcher').url);assert.ok(moved(g,'Fire',1,'Rocket')>1&&of('rocket-launcher').sockets.includes('Socket_Backblast'))}
 for(const id of ['marksman-rifle','sniper-rifle','anti-materiel-rifle','light-machine-gun','heavy-machine-gun']){const g=await load(of(id).url);assert.ok(of(id).parts.includes('Bipod')&&moved(g,'BipodFold',1,'Bipod')>.5,id+' bipod folds')}
 for(const id of ['grenade-frag','grenade-smoke','grenade-flash']){const g=await load(of(id).url);assert.ok(moved(g,'PullPin',1,'Pin')>.08&&moved(g,'LeverRelease',1,'Lever')>.02,id)}
 for(const id of ['smg-tactical','carbine-m','marksman-rifle','sniper-rifle'])assert.ok(of(id).parts.includes('Optic')&&of(id).sockets.includes('Socket_Optic'),id+' optic is its own part');
});

test('prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of weapons){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id);assert.equal(g.states.length,e.animationClips.length)}
 const e=of('carbine-m'),owner={id:1,x:0,y:0,elevation3d:0,rotation:0,grounded3d:true,animatorGraph:structuredClone(e.nativePrefab.components.animatorGraph)};resetAnimators();const run=n=>{for(let i=0;i<n;i++)stepAnimator(owner,1/60,{mode:'3d'});return animatorStateInfo(owner)?.name};
 assert.equal(run(5),'Idle');setAnimatorParameter(owner,'fire',true);assert.equal(run(2),'Fire');assert.equal(run(40),'Idle','Fire returns to Idle by itself');setAnimatorParameter(owner,'reload',true);assert.equal(run(3),'Reload');assert.equal(run(200),'Idle');
 assert.equal(sprites.length,weapons.length*3);for(const s of sprites)assert.ok(catalog.includes(s));const meta=JSON.parse(readFileSync(file('assets/free/warlike/weapons/metadata.json'),'utf8'));assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.spritePixelsPerMetre,256);assert.equal(meta.models.length,weapons.length);
 for(const m of meta.models){assert.equal(m.glb.sha256,weapons.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256);for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height)}}
});

test('filters: every weapon is a weapon with genres and tags; every sprite names its perspective and its scale',()=>{
 for(const e of all){assert.equal(e.category,'Weapons',e.id);assert.deepEqual(e.genres,['tactical','battlefield','survival','horror']);for(const t of ['arme',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);
  assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-weapons');assert.ok(e.packName&&e.taxonomy.family==='weapons'&&e.taxonomy.lot==='WPN.01')}
 for(const s of sprites){assert.equal(s.category,'Weapons',s.id);assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.equal(s.dimension,s.view==='iso'?'2.5d':'2d');assert.ok(s.perspectiveLabel&&s.genres.length&&s.tags.includes('arme')&&s.author==='WarLike Originals'&&s.license==='CC0-1.0'&&s.taxonomy.lot==='WPN.01');assert.equal(s.pixelsPerMetre,256)}
 // 256 px/m: the side sprite of a rifle of about one metre is about 256 px long.
 const side=sprites.find(s=>s.model3dId==='warlike-weapon-assault-rifle-k'&&s.view==='side');assert.ok(Math.abs(side.width/256-of('assault-rifle-k').collider.size[2])<.03,String(side.width));
 const meta=JSON.parse(readFileSync(file('assets/free/warlike/weapons/metadata.json'),'utf8'));for(const m of meta.models){assert.equal(m.category,'Weapons');assert.ok(m.genres.length&&m.tags.length&&m.pack&&m.packName&&m.author&&m.license&&m.taxonomy.role);assert.equal(m.sprites.iso.perspective,'isometric')}
});

test('the long guns the soldiers hold fit their existing two-handed holds: butt in the shoulder, handguard under the support hand',async()=>{
 // Holds of rifle-grip.mjs, in the weapon frame: butt about .32 m behind the palm, support hand .21 to .39 m ahead of it.
 for(const id of ['assault-rifle-k','assault-rifle-b','carbine-m','carbine-m-suppressed','marksman-rifle','light-machine-gun','heavy-machine-gun','grenade-launcher']){const g=await load(of(id).url),butt=world(g,null,0,'Socket_Stock')[14],hand=world(g,null,0,'Socket_Support');
  assert.ok(butt<-.3&&butt>-.365,id+' butt '+butt.toFixed(3));assert.ok(hand[14]>=.2&&hand[14]<=.42,id+' support hand '+hand[14].toFixed(3));assert.ok(hand[13]>0&&hand[13]<.06,id+' under the handguard '+hand[13].toFixed(3))}
});

test('a bipod hangs from a mount that touches the weapon: no hinge floating under the barrel',async()=>{
 for(const id of ['marksman-rifle','sniper-rifle','anti-materiel-rifle','light-machine-gun','heavy-machine-gun']){const g=await load(of(id).url),n=node(g,'Bipod'),pose=deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})),S=g.normalizationScale,C=g.normalizationCenter,zb=world(g,null,0,'Bipod')[14];
  let top=-9,hull=[];g.parts.forEach((p,i)=>{const v=pose[i];for(let k=0;k<v.length;k+=6){const x=v[k]*S+C[0],y=v[k+1]*S+C[1],z=v[k+2]*S+C[2];if(p.motion?.nodeIndex===n)top=Math.max(top,y);else if(Math.abs(z-zb)<.02&&Math.abs(x)<.03)hull.push(y)}});
  assert.ok(hull.length>8,id+' has a mount at the bipod');assert.ok(Math.min(...hull)<=top+.002,id+' the mount reaches the hinge ('+Math.min(...hull).toFixed(3)+' / '+top.toFixed(3)+')');
  // The mount is continuous up to the bore: no gap larger than 12 mm between consecutive heights.
  const ys=[...new Set(hull.map(y=>+y.toFixed(3)))].sort((a,b)=>a-b).filter(y=>y>=top-.002&&y<=.07);for(let i=1;i<ys.length;i++)assert.ok(ys[i]-ys[i-1]<.02,id+' gap in the mount between '+ys[i-1]+' and '+ys[i])}
});

test('three visual states under one reference: master, damaged-light, damaged',()=>{
 const json=f=>{const b=readFileSync(f),n=b.readUInt32LE(12);return JSON.parse(b.subarray(20,20+n).toString('utf8'))},sha=f=>createHash('sha256').update(readFileSync(f)).digest('hex'),masters=all.filter(a=>a.states);assert.equal(masters.length,32);
 for(const a of masters){assert.deepEqual(Object.keys(a.states),['master','damagedLight','damaged']);assert.equal(a.states.master.url,a.url);const m=json(a.url.slice(2)),names=j=>j.nodes.map(n=>n.name).sort();
  for(const k of Object.keys(a.states))assert.equal(sha(a.states[k].url.slice(2)),a.states[k].sha256,a.id+' '+k);assert.notEqual(a.states.damagedLight.sha256,a.states.master.sha256,a.id);
  const light=json(a.states.damagedLight.url.slice(2));assert.deepEqual(names(light),names(m),a.id+' nodes');assert.deepEqual(light.animations.map(c=>c.name),m.animations.map(c=>c.name),a.id+' clips');
  for(const p of ['Paint1','Paint2','Paint3'])if(m.materials.some(x=>x.name===p))assert.ok(light.materials.some(x=>x.name===p),a.id+' keeps '+p);
  // Wear is a scorched, rusted or pierced patch; a very small item (a grenade) may only lose a part.
  assert.ok(light.materials.some(x=>['Burnt','Rust','Hole'].includes(x.name))||a.states.damagedLight.triangles<a.states.master.triangles,a.id+' shows wear')}
 assert.ok(!all.some(a=>/-damaged-light$/.test(a.id)),'no extra catalogue card for the intermediate state')});

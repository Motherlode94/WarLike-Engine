import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import {warlikeRealisticModels3d as models} from '../js/assets/warlike-realistic-assets.js';
import {warlikeRegistryModels3d} from '../js/assets/warlike-collection-index.js';
import {fileURLToPath} from 'node:url';
import {glbBounds} from '../scripts/assets/glb-bounds.mjs';
import {get3dAsset,dimensions3d} from '../js/assets/catalog-3d.js';
import {collectionPacks} from '../js/core/asset-browser.js';

const root=new URL('../',import.meta.url);
test('Meshy realistic GLBs are distinct, registered and accessible in their collection',()=>{
 assert.equal(models.length,125);
 assert.equal(new Set(models.map(a=>a.id)).size,125);
 assert.equal(new Set(models.map(a=>a.url)).size,125);
 assert.equal(models.filter(a=>a.sourceVariant==='animated').length,17);
 assert.equal(models.filter(a=>a.sourceFormat==='fbx').length,75);
 assert.equal(models.filter(a=>a.sourceVariant==='rigged').length,10);
 for(const a of models){
  assert.equal(warlikeRegistryModels3d.filter(x=>x.id===a.id).length,1);
  assert.equal(get3dAsset(a.id)?.url,a.url);
  assert.equal(a.pack,'realistic-assets');
  assert.match(a.url,/^\.\/assets\/free\/warlike\/realistic-assets\/.+\.glb$/);
  assert.match(a.license,/^LicenseRef-/);
 }
 const pack=collectionPacks(warlikeRegistryModels3d,'3d').filter(p=>p.assets().some(a=>a.pack==='realistic-assets'));
 assert.deepEqual(new Set(pack.flatMap(p=>p.assets().filter(a=>a.pack==='realistic-assets').map(a=>a.id))),new Set(models.map(a=>a.id)));
});
test('all registered Meshy paths have real GLB v2 files and are included in the runtime manifest',async()=>{
 const manifest=JSON.parse(await readFile(new URL('runtime-files.json',root),'utf8'));
 assert.ok(manifest.files.includes('js/assets/warlike-realistic-assets.js'));
 for(const a of models){
  const file=new URL(a.url,root);
  const bytes=await readFile(file);
  assert.ok(bytes.length>=20,a.url);
  assert.equal(bytes.toString('ascii',0,4),'glTF',a.url);
  assert.equal(bytes.readUInt32LE(4),2,a.url);
  assert.equal(bytes.readUInt32LE(8),bytes.length,a.url);
  assert.ok((await stat(file)).size<=25*1024*1024,a.url+' requires offload before publication');
  assert.ok(manifest.files.includes(a.url.slice(2)),a.url);
 }
});

test('Meshy placement preserves source proportions for every model',()=>{
 for(const a of models){
  // The sizes are measured on the source; its lighter copy stands within 1 % of them.
  const bounds=glbBounds(fileURLToPath(new URL(a.sourceUrl||a.url,root)));
  if(a.sourceUrl){const light=glbBounds(fileURLToPath(new URL(a.url,root)));for(let i=0;i<3;i++)assert.ok(Math.abs(light[i]-bounds[i])<=Math.max(...bounds)*.01,a.id+' lighter copy, axis '+i+': '+light[i]+' / '+bounds[i])}
  assert.ok(bounds.every(v=>Number.isFinite(v)&&v>0),a.id);
  const ratio=bounds.map(v=>v/Math.max(...bounds));
  assert.equal(a.normalizedSize.length,3,a.id);
  for(let i=0;i<3;i++)assert.ok(Math.abs(a.normalizedSize[i]-ratio[i])<1e-8,a.id+' axis '+i);
  const {w,h,d}=dimensions3d(a);
  assert.equal(a.placeSize.length,3,a.id);
  const scale=a.placeSize[ratio.indexOf(1)];
  assert.ok(Number.isFinite(scale)&&scale>0,a.id);
  for(let i=0;i<3;i++) {
   assert.ok(a.placeSize[i]>=4,a.id+' minimum placement size');
   assert.ok(Math.abs(a.placeSize[i]-ratio[i]*scale)<1e-6,a.id+' calibrated axis '+i);
   assert.ok(Math.abs([w,h,d][i]-ratio[i]*scale)<=0.500001,a.id+' rounding axis '+i);
  }
  assert.deepEqual([w,h,d],a.placeSize.map(Math.round),a.id);
 }
});

test('Meshy nominal placement anchors use 64 px per metre',()=>{
 const maxMetres={
  'command-tower':12,'communications-hq':12,'field-camp-tents':12,
  'fuel-depot-outpost':14,'helipad-outpost':20,'radar-station':12,
  'vehicle-hangar':18,'walled-compound':24,'autocannon-emplacement':4,
  'turret-emplacement':4,'fixed-wing-recon-uav':3,'fpv-quadcopter':0.45,
  'atgm-tripod-launcher':1.3,
  // MESHY.05 — GLB converted from FBX sources.
  'at4-rocket-launcher':1.0,'atgm-reinforced-tripod-launcher':1.3,'javelin-missile-launcher':1.2,
  'manpads-missile-launcher':1.5,'rotary-grenade-launcher':0.8,'drum-squad-machine-gun':1.1,
  'heavy-50cal-tripod-mg':1.7,'heavy-support-machine-gun':1.25,'infantry-mortar-81mm':1.3,
  'military-service-pistol':0.39,'ak12-tactical-rifle':0.94,'battle-rifle-762':1.05,
  'bullpup-assault-rifle':0.76,'cqb-compact-carbine':0.75,'tactical-assault-rifle':0.9,
  'combat-tactical-shotgun':1.0,'compact-smg-pdw':0.55,'anti-materiel-rifle-50cal':1.45,
  'sniper-rifle':1.2,'a10-cas-attack-plane':17.5,'heavy-air-superiority-fighter':22,
  'heavy-tactical-bomber':34,'modern-fighter-jet':15,'su57-felon-fighter':20,
  'strategic-heavy-cargo-plane':75,'tactical-transport-aircraft':40,'mlrs-rocket-launcher':7,
  'mobile-mortar-carrier':6.5,'mobile-sam-launcher':9,'self-propelled-howitzer':11,
  'combat-drone-uav':11,'ground-recon-ugv':1.2,'quadrotor-recon-drone':0.6,
  'apc-8x8-wheeled':7.5,'armored-field-ambulance':6,'centauro-tank-destroyer':8.5,
  'fuel-tanker-truck':9,'light-recon-4x4':4.5,'light-tactical-4x4':5,
  'm2-bradley-ifv':6.5,'main-battle-tank':9.5,'modern-ifv':7,
  'recovery-repair-vehicle':8.5,'supply-cargo-truck':8,'attack-helicopter':17,
  'transport-helicopter':20,'bipedal-combat-mecha':8,'aircraft-carrier':330,
  'guided-missile-destroyer':155,'fuel-refinery':30,'military-barracks':20,
  'tactical-depot-hangar':24,'tactical-hq-bunker':16,'military-prison-facility':40,
  'ciws-turret':4,'concrete-barricade':3,'roadside-checkpoint':10,
  'ammo-logistics-station':10,'supply-depot':14
 };
 for(const a of models){
  const family=a.url.split('/').at(-2);
  if(a.category==='Characters'){
   assert.ok(Math.abs(a.placeSize[1]-1.8*64)<1e-6,a.id);
  }else{
   assert.ok(Object.hasOwn(maxMetres,family),a.id);
   assert.ok(Math.abs(Math.max(...a.placeSize)-maxMetres[family]*64)<1e-6,a.id);
  }
 }
});

test('MESHY.05 converted GLBs sit next to their FBX source and keep its PNG textures embedded',async()=>{
 const converted=models.filter(a=>a.sourceFormat==='fbx');
 for(const a of converted){
  const glb=fileURLToPath(new URL(a.url,root));
  await stat(glb.replace(/\.glb$/,'.fbx'));
  const bytes=await readFile(glb);
  const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  assert.equal(doc.materials.length,1,a.id);
  assert.ok(doc.materials[0].pbrMetallicRoughness?.baseColorTexture,a.id+' base colour texture');
  assert.ok(doc.images.every(image=>image.mimeType==='image/png'&&image.bufferView!==undefined),a.id+' embedded PNG');
 }
});

test('MESHY.CERT.02 every record declares its orientation as metadata',()=>{
 const yaw={'+Z':0,'-X':90,'+X':-90,'-Z':180};
 const count={confirmed:0,provisional:0,neutral:0};
 for(const a of models){
  const o=a.orientation;
  assert.ok(o,a.id);assert.equal(o.up,'+Y',a.id);
  assert.ok(Object.hasOwn(count,o.status),a.id);count[o.status]++;
  if(o.status==='neutral'){assert.equal(o.forward,null,a.id);assert.equal(o.yawToForwardZ,null,a.id);}
  else{assert.ok(Object.hasOwn(yaw,o.forward),a.id);assert.equal(o.yawToForwardZ,yaw[o.forward],a.id);}
  if(a.category==='Characters')assert.equal(o.forward,'+Z',a.id);
 }
 assert.deepEqual(count,{confirmed:98,provisional:18,neutral:9});
});

test('every Realistic Assets model has a 192 × 192 thumbnail packed in the collection atlas',async()=>{
 const dir='assets/free/warlike/realistic-assets/previews/';
 const index=JSON.parse(await readFile(new URL(dir+'atlas.json',root),'utf8'));
 assert.equal(models.length,125);
 assert.deepEqual(index.sheets,['atlas-0.webp','atlas-1.webp']);
 assert.equal(Object.keys(index.items).length,models.length,'one picture per model, none left over');
 const cells=new Set();
 for(const a of models){
  assert.equal(a.thumbnailUrl,'./'+dir+a.id+'.png',a.id);
  const item=index.items[a.id+'.png'];assert.ok(item,a.id+' is missing from the atlas');
  const [sheet,x,y,w,h]=item;assert.deepEqual([w,h],[192,192],a.id);assert.ok(sheet===0||sheet===1);assert.equal(x%192,0);assert.equal(y%192,0);
  const key=sheet+':'+x+':'+y;assert.ok(!cells.has(key),a.id+' shares its cell');cells.add(key);
 }
 for(const [i,name] of index.sheets.entries()){
  const bytes=await readFile(new URL(dir+name,root));
  assert.equal(bytes.subarray(0,4).toString('latin1'),'RIFF');assert.equal(bytes.subarray(8,12).toString('latin1'),'WEBP');assert.equal(bytes.subarray(12,16).toString('latin1'),'VP8L','lossless sheet');
  // VP8L header: 14 bits of width-1, then 14 bits of height-1.
  const bits=bytes.readUInt32LE(21),width=(bits&0x3fff)+1,height=(bits>>>14&0x3fff)+1,count=Object.values(index.items).filter(v=>v[0]===i).length;
  assert.equal(width,Math.min(count,10)*192,name);assert.equal(height,Math.ceil(count/10)*192,name);
 }
});

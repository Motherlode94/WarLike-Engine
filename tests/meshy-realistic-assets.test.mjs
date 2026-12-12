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
 assert.equal(models.length,33);
 assert.equal(new Set(models.map(a=>a.id)).size,33);
 assert.equal(new Set(models.map(a=>a.url)).size,33);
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
  const bounds=glbBounds(fileURLToPath(new URL(a.url,root)));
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
  'atgm-tripod-launcher':1.3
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

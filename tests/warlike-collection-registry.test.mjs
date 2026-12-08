import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {renderRegistry,buildCollectionIndex} from '../scripts/build-warlike-collection-index.mjs';
import {expandAssetStates,warlikeRegistryModels3d,warlikeRegistrySprites2d} from '../js/assets/warlike-collection-index.js';
import {catalog,getAsset} from '../js/assets/catalog.js';
import {model3dById} from '../js/assets/real-models-3d.js';
import {collectionPacks,filterAssetRecords} from '../js/core/asset-browser.js';
const dir=new URL('../js/assets/',import.meta.url);
test('committed registry is reproducible and includes every convention-based collection',async()=>{
 await buildCollectionIndex({check:true});
 const source={};
 for(const file of await readdir(dir))if(/^warlike-[a-z0-9-]+\.js$/.test(file)&&file!=='warlike-collection-index.js')source[file]=await readFile(new URL(file,dir),'utf8');
 const expected=renderRegistry(source);
 const combined=renderRegistry({...source,'warlike-qa-new.js':'export const warlikeQaNewModels3d=[];\nexport const warlikeQaNewSprites2d=[];\n'});
 assert.match(combined,/import \{warlikeQaNewModels3d\} from '\.\/warlike-qa-new\.js'/);
 assert.match(combined,/\.\.\.warlikeQaNewSprites2d/);
 assert.equal(renderRegistry(Object.fromEntries(Object.entries(source).reverse())),expected);
 assert.throws(()=>renderRegistry({...source,'warlike-duplicate.js':'export const warlikeVehicleModels3d=[];'}),/Duplicate/);
});
test('all registered models and sprites retain their lookup identity and are reachable in packs',()=>{
 for(const a of warlikeRegistryModels3d)assert.equal(model3dById(a.id)?.id,a.id);
 for(const a of warlikeRegistrySprites2d){assert.equal(getAsset(a.id)?.id,a.id);assert.ok(catalog.some(b=>b===a));}
 for(const [rows,mode] of [[warlikeRegistryModels3d,'3d'],[warlikeRegistrySprites2d,'2d']]){
  const packs=collectionPacks(rows,mode),ids=packs.flatMap(p=>p.assets().map(a=>a.id));
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(new Set(ids),new Set(rows.filter(a=>a.pack).map(a=>a.id)));
  assert.ok(packs.every(p=>p.id.startsWith('warlike-collection-'+mode+'-')));
 }
 assert.equal(filterAssetRecords([{id:'a',author:'WarLike Originals'},{id:'b',author:'WarLike'},{id:'c',author:'Kenney'}],{author:'WarLike'}).length,2);
});

test('declared local variants receive stable IDs without inheriting intact LODs or prefab references',()=>{
 const master={id:'warlike-test',author:'WarLike',shape:'glb',name:'Test',url:'./assets/master.glb',lods:[{url:'./assets/lod.glb'}],nativePrefab:{components:{assetId:'warlike-test',model3dId:'warlike-test'}},states:{damagedLight:{url:'./assets/light.glb'},damaged:{url:'./assets/wreck.glb'}}};
 const legacy={id:'warlike-test-damaged',url:'./assets/wreck.glb'};
 const result=expandAssetStates([master,legacy]);
 assert.equal(result.length,3);assert.equal(result[1],legacy);
 const light=result[2];assert.equal(light.id,'warlike-test-damaged-light');assert.equal(light.url,'./assets/light.glb');assert.equal(light.nativePrefab.components.model3dId,light.id);assert.equal(light.lods,undefined);assert.equal(master.nativePrefab.components.model3dId,master.id);
 assert.deepEqual(expandAssetStates(result),result);
 assert.equal(expandAssetStates([{...master,states:{damagedLight:{url:'https://example.com/a.glb'}}}]).length,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {assets3d,prefab3d} from '../js/assets/catalog-3d.js';
import {savePrefab,readPrefabs,instantiatePrefab} from '../js/core/prefab-library.js';
test('catalog native templates retain authored components and get fresh scene identities',()=>{
 // A data-only test template; no fabricated model, geometry or downloadable asset.
 const data={type:'mesh3d',assetId:'primitive-cube',meshShape:'cube',x:0,y:0,w:64,h:128,depth3d:64,collision3d:false,customData:{keep:true}};
 const source={id:'test-template',name:'Template',mode:'3d',components:data};
 // Restore the existing catalog entry after checking the generic template path.
 const asset=assets3d.find(a=>a.id==='primitive-cube'),previous=asset.nativePrefab;
 try{
  asset.nativePrefab=source;const entity=prefab3d(asset.id,71,120,240);
  assert.equal(entity.id,71);assert.equal(entity.x,120);assert.equal(entity.y,240);assert.equal(entity.h,128);
  assert.deepEqual(entity.customData,{keep:true});assert.equal(entity.collision3d,false);assert.equal(entity.prefabSourceId,undefined);
  entity.customData.keep=false;assert.equal(source.components.customData.keep,true);
  const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const saved=savePrefab(entity,storage,{mode:'3d'});assert.equal(readPrefabs(storage).length,1);
  const next=instantiatePrefab(saved,72);assert.equal(next.id,72);assert.equal(next.prefabSourceId,saved.id);
 }finally{if(previous===undefined)delete asset.nativePrefab;else asset.nativePrefab=previous;}
});

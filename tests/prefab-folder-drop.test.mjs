import test from 'node:test';
import assert from 'node:assert/strict';
import {assetKey,createFolder,emptyAssetFolders,keysInFolder,planPrefabFolderDrop,fileCreatedPrefabs,maxFiledAssets,prefabFolderDropSource} from '../js/core/asset-user-folders.js';

test('new prefab from hierarchy is filed directly in the requested nested folder',()=>{
 const parent=createFolder(emptyAssetFolders(),'Infantery','project-prefabs');
 const sub=createFolder(parent.model,'Alpha',parent.id);
 const result=fileCreatedPrefabs(sub.model,sub.id,[{id:'p1'},{id:'p2'}]);
 assert.equal(result.ok,true);
 assert.deepEqual(keysInFolder(result.model,sub.id),[assetKey('project-prefabs','p1'),assetKey('project-prefabs','p2')]);
 assert.deepEqual(keysInFolder(sub.model,sub.id),[]);
});
test('default drop still creates an unfiled prefab; missing folder refuses a stale drop',()=>{
 const model=emptyAssetFolders();
 assert.deepEqual(fileCreatedPrefabs(model,null,[{id:'p1'}]).model,model);
 assert.equal(planPrefabFolderDrop(model,'deleted',1).ok,false);
});
test('capacity is checked before creating or linking any prefab',()=>{
 const folder=createFolder(emptyAssetFolders(),'Full');
 const model={...folder.model,items:Object.fromEntries(Array.from({length:maxFiledAssets},(_,i)=>['project-prefabs::p'+i,folder.id]))};
 assert.equal(planPrefabFolderDrop(model,folder.id,1).ok,false);
});


test('linked instance root is reused; child dragged alone is a new prefab; missing link is explicit',()=>{
 const prefab={id:'saved',name:'Alpha'};
 const root={id:10,name:'Alpha',prefabSourceId:'saved',prefabInstanceRootId:10};
 assert.equal(prefabFolderDropSource(root,[prefab]).prefab,prefab);
 assert.equal(prefabFolderDropSource({...root,id:11},[prefab]).prefab,null);
 assert.equal(prefabFolderDropSource(root,[]).ok,false);
 assert.equal(prefabFolderDropSource({id:10,prefabLinks:[{rootId:10,prefabId:'saved'}]},[prefab]).prefab,prefab);
});
test('existing prefab can be filed again at capacity without a new key',()=>{
 const folder=createFolder(emptyAssetFolders(),'Full');
 const model={...folder.model,items:Object.fromEntries(Array.from({length:maxFiledAssets},(_,i)=>['project-prefabs::p'+i,folder.id]))};
 const result=fileCreatedPrefabs(model,folder.id,[{id:'p0'},{id:'p0'}]);
 assert.equal(result.ok,true);assert.equal(Object.keys(result.model.items).length,maxFiledAssets);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {assetRootFolder,createFolder,emptyAssetFolders,moveAssetItems,moveItems,directAssetKeys,assetPlacementIdentity,assetPlacementIndex,sanitizeAssetFolders} from '../js/core/asset-user-folders.js';
const types=id=>({'all-3d':'3d','nation-3d':'3d','other-2d':'2d','project-prefabs':'prefab'})[id];
function setup(){const a=createFolder(emptyAssetFolders(),'Parent','project-prefabs');const b=createFolder(a.model,'Enfant',a.id);return {model:b.model,a:a.id,b:b.id}}
test('a moved prefab appears only in the open destination, never its parent',()=>{
 const {model,a,b}=setup(),key='project-prefabs::alpha';
 const before=moveItems(model,{assets:[key]},a).model;
 const after=moveAssetItems(before,{assets:[key]},b,types).model;
 assert.deepEqual(directAssetKeys(before,a),[key]);assert.deepEqual(directAssetKeys(after,a),[]);assert.deepEqual(directAssetKeys(after,b),[key]);
 assert.deepEqual(assetPlacementIndex(after,types).get(key),new Set([b]));
});
test('root and system placements are real and survive serialization',()=>{
 const {model,b}=setup(),key='project-prefabs::alpha';
 let m=moveItems(model,{assets:[key]},b).model;
 m=moveAssetItems(m,{assets:[key]},assetRootFolder,types).model;
 assert.deepEqual(directAssetKeys(m,b),[]);assert.deepEqual(directAssetKeys(m,assetRootFolder),[key]);
 m=moveAssetItems(m,{assets:[key]},'project-imports',types).model;
 assert.deepEqual(directAssetKeys(m,assetRootFolder),[]);assert.deepEqual(directAssetKeys(m,'project-imports'),[key]);
 assert.deepEqual(sanitizeAssetFolders(JSON.parse(JSON.stringify(m))),m);
 m=moveAssetItems(m,{assets:[key]},null,types).model;assert.deepEqual(m.items,{});
});
test('a collection and its overview share identity, but projects and 2D remain separate',()=>{
 const {model,a,b}=setup(),x='all-3d::soldier',y='nation-3d::soldier',z='other-2d::soldier',p='project-prefabs::soldier';
 assert.equal(assetPlacementIdentity(x,types),assetPlacementIdentity(y,types));
 assert.notEqual(assetPlacementIdentity(x,types),assetPlacementIdentity(z,types));assert.notEqual(assetPlacementIdentity(x,types),assetPlacementIdentity(p,types));
 const old=moveItems(model,{assets:[x,z,p]},a).model;
 const legacy=moveItems(old,{assets:[y]},b).model;
 const moved=moveAssetItems(legacy,{assets:[x,y]},b,types).model;
 assert.deepEqual(directAssetKeys(moved,a),[z,p]);assert.deepEqual(directAssetKeys(moved,b),[y]);
 assert.equal(assetPlacementIndex(moved,types).get(assetPlacementIdentity(x,types)).size,1);
});
test('bulk move failure is atomic and keeps original assignments',()=>{
 const {model,a,b}=setup(),key='all-3d::soldier';const m=moveItems(model,{assets:[key]},a).model;const before=JSON.stringify(m);
 assert.equal(moveAssetItems(m,{assets:[key],folders:[a]},b,types).ok,false);
 assert.equal(moveAssetItems(m,{assets:[key]},'missing',types).ok,false);
 assert.equal(JSON.stringify(m),before);
});
test('moving a folder to Assets does not alter its contents',()=>{
 const {model,a,b}=setup(),key='project-prefabs::alpha';const m=moveItems(model,{assets:[key]},b).model;
 const r=moveAssetItems(m,{folders:[b]},assetRootFolder,types);
 assert.ok(r.ok);assert.equal(r.model.folders.find(f=>f.id===b).parent,null);assert.deepEqual(directAssetKeys(r.model,b),[key]);assert.deepEqual(directAssetKeys(r.model,a),[]);
});

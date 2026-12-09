import test from 'node:test';
import assert from 'node:assert/strict';
import {assetInProjectFolder,projectAssetFolders} from '../js/core/project-asset-folders.js';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {warlikeRegistryModels3d} from '../js/assets/warlike-collection-index.js';
import {get3dAsset,prefab3d} from '../js/assets/catalog-3d.js';
import {gameRuntimeFiles,gameRuntimeModels} from '../js/core/game-build.js';
import {readFileSync} from 'node:fs';

test('WarLike is a virtual folder across the existing categories with unchanged model IDs',()=>{
 const rows=[...warlikeOriginalModels3d,{id:'other',category:'Props',collection:'Other'}],before=structuredClone(rows);
 const folders=projectAssetFolders('3d',rows);
 assert.equal(folders[1],'WarLike');assert.equal(new Set(folders).size,folders.length);
 assert.deepEqual(rows.filter(a=>assetInProjectFolder(a,'WarLike')),warlikeOriginalModels3d);
 for(const a of warlikeOriginalModels3d){assert.ok(assetInProjectFolder(a,a.category));assert.ok(assetInProjectFolder(a,'All'));assert.equal(get3dAsset(a.id).url,a.url);assert.equal(prefab3d(a.id).model3dId,a.id)}
 assert.deepEqual(rows,before);
});
test('2D folders and projects with no WarLike models retain their category behavior',()=>{
 const categories=['All','Nature','Characters'];assert.deepEqual(projectAssetFolders('2d',warlikeOriginalModels3d,categories),categories);
 assert.ok(!projectAssetFolders('3d',[]).includes('WarLike'));
 assert.equal(assetInProjectFolder({category:'Props'},'WarLike'),false);
});
test('existing saved model references still export through the native catalog without folder metadata',()=>{
 const asset=warlikeOriginalModels3d[0],entity={id:71,type:'mesh3d',model3dId:asset.id,legacyUnknown:{keep:true}};
 const project={project:{scenes:[{entities:[entity]}]}},before=structuredClone(project);
 assert.deepEqual(gameRuntimeModels(project).map(a=>a.id),[asset.id]);
 const paths=warlikeOriginalModels3d.map(a=>a.url.slice(2));
 assert.deepEqual(gameRuntimeFiles(paths,project),[asset.url.slice(2)]);
 assert.deepEqual(project,before);
});
test('folder list, counters and cards in the Project dock use the same matcher',()=>{
 const source=readFileSync(new URL('../js/ui/workspace.js',import.meta.url),'utf8');
 assert.ok(source.includes('projectAssetFolders(workspace.mode,project3dAssets(),categories)'));
 for(const fragment of ['matching.filter(a=>assetInProjectFolder(a,n))','available.filter(a=>assetInProjectFolder(a,category)','catAssets.filter(a=>assetInProjectFolder(a,n))'])assert.ok(source.includes(fragment),fragment);
});

test('the visible Project browser exposes WarLike as included assets with their actual licenses',()=>{
 const source=readFileSync(new URL('../js/ui/visual-asset-packs.js',import.meta.url),'utf8');
 assert.ok(source.includes("section('warlike','WarLike',true)"));assert.ok(source.includes('...warlikeRegistryModels3d]'));
 const registered=new Map(warlikeRegistryModels3d.map(a=>[a.id,a]));
 for(const asset of warlikeOriginalModels3d)assert.equal(registered.get(asset.id),asset,'historical asset retained: '+asset.id);
 assert.ok(source.includes("id:'warlike-registry-all-3d'"));
 assert.ok(source.includes("collectionPacks(warlikeRegistryModels3d,'3d')"));
 assert.ok(source.includes("id:'warlike-tactical-pack'"));assert.ok(source.includes("asset.license||'Licence à vérifier'"));
 assert.ok(!source.includes("asset.author+' · CC0'"));
});

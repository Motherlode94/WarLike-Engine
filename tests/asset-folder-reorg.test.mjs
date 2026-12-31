import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionPacks,visibleAssetRecords,warlikeFolderGroups} from '../js/core/asset-browser.js';
import {warlikeRegistryModels3d,warlikeRegistrySprites2d} from '../js/assets/warlike-collection-index.js';
import {readFileSync} from 'node:fs';

// Réorganisation des dossiers d'assets : présentation uniquement. Aucun
// assetId, pack historique ou fichier ne change ; les vues 2D (profil,
// dessus, isométrique) d'une même collection partagent un seul dossier.
test('one folder per collection, every asset reachable exactly once, historical packs preserved',()=>{
 for(const [records,mode] of [[warlikeRegistryModels3d,'3d'],[warlikeRegistrySprites2d,'2d']]){
  const packs=collectionPacks(records,mode);
  const groups=warlikeFolderGroups(packs);
  const items=groups.flatMap(g=>g.items);
  // One folder per collection: view packs merge, so folders never exceed
  // packs, and 2D strictly merges its side/top/iso views.
  assert.ok(items.length<=packs.length,mode+' folders merge views');
  if(mode==='2d')assert.ok(items.length<packs.length,'2d views merged: '+items.length+' folders for '+packs.length+' packs');
  const reachable=items.flatMap(i=>visibleAssetRecords(i.pack.assets()).map(a=>a.id));
  const visible=visibleAssetRecords(records).map(a=>a.id);
  assert.deepEqual([...reachable].sort(),[...visible].sort(),mode+' assets reachable once');
  assert.equal(new Set(reachable).size,reachable.length,mode+' no asset listed twice');
  // Every historical collection pack stays reachable, as the folder itself
  // or as a view child, so saved user-folder references keep resolving.
  const reachablePacks=new Set(items.flatMap(i=>[i.pack.id,...i.children.map(p=>p.id)]));
  for(const pack of packs)assert.ok(reachablePacks.has(pack.id),'historical pack preserved: '+pack.id);
  for(const item of items)for(const child of item.children){
   const childIds=new Set(visibleAssetRecords(child.assets()).map(a=>a.id));
   assert.ok([...childIds].every(id=>visibleAssetRecords(item.pack.assets()).some(a=>a.id===id)),child.id+' subset of '+item.pack.id);
  }
 }
});
test('asset browser preserves full default, compact preference and project creation roots',()=>{
 const source=readFileSync(new URL('../js/ui/visual-asset-packs.js',import.meta.url),'utf8');
 assert.ok(source.includes('let compact=browserPrefs.compact===true'),'full tree by default, saved choice respected');
 assert.ok(!source.includes('if(!compact||count||pack.id===id||inside.length)'),'empty project roots remain visible in compact mode');
 assert.ok(source.includes('userFolders.bindFolderRow(system,id,selection);project.append(system)'),'system folders remain creation targets');
 assert.ok(!source.includes("section('models','Modèles 3D'"),'no duplicated Modèles 3D section');
 assert.ok(source.includes("section('categories','Catégories',true)"),'category folders reachable in full view');
 assert.ok(source.includes('appendCategories(categories)'),'full-view categories use the category filter folders');
 assert.ok(source.includes("asset.author==='WarLike'"),'WarLike packs not grouped twice');
});

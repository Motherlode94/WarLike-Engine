import test from 'node:test';
import assert from 'node:assert/strict';
import {assetVariantFamily,assetStateView,setAssetVisualState,callPrefabScript} from '../js/core/script-api-prefab.js';
import {allAssets3d,get3dAsset} from '../js/assets/catalog-3d.js';
import {gameRuntimeModels} from '../js/core/game-build.js';
test('declared catalog variants are reversible; preserve every other entity field',()=>{
 const asset=allAssets3d().find(a=>assetVariantFamily(a,get3dAsset)?.current==='master'&&assetVariantFamily(a,get3dAsset).states.damagedLight&&assetVariantFamily(a,get3dAsset).states.damaged);
 assert.ok(asset);
 const o={id:1,assetId:asset.id,model3dId:asset.id,x:10,y:20,w:64,h:64,tags:['team'],materialColors:{Paint:'#ff0000'}},before=structuredClone(o),ctx={entities:[o],mode:'3d'};
 assert.equal(callPrefabScript(o,ctx,'AssetState.Get',[1]),'master');
 assert.equal(callPrefabScript(o,ctx,'AssetState.Has',[1,'damagedLight']),true);
 setAssetVisualState(o,'3d','damagedLight');assert.equal(assetStateView(o,'3d').current,'damagedLight');
 setAssetVisualState(o,'3d','damaged');assert.equal(assetStateView(o,'3d').current,'damaged');
 setAssetVisualState(o,'3d','master');assert.deepEqual(o,before);
 o.meshCollider={enabled:true};assert.throws(()=>setAssetVisualState(o,'3d','damaged'));assert.equal(o.model3dId,asset.id);
 assert.throws(()=>setAssetVisualState(o,'3d','../foo'));
 const plain={project:{entities:[before]}},used={project:{entities:[before],script:'AssetState.Set(1, "damaged")'}};
 assert.ok(gameRuntimeModels(used).length>gameRuntimeModels(plain).length);
});

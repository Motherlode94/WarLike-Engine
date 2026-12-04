import test from 'node:test';
import assert from 'node:assert/strict';
import {gameRuntimeSprites2d,gameBuildModelCatalog,GAME_BUILD_CATALOGS} from '../js/core/game-build.js';
import {survivalSprites2d} from '../js/assets/survival-sprites-2d.js';
import {lifeArt,lifeTownSprites} from '../js/assets/life-sprites-2d.js';
import {warlikeOriginalModels3d} from '../js/assets/warlike-original-models.js';
import {playerBundleExternals} from '../js/core/player-bundle-files.js';

const load=async code=>import('data:text/javascript,'+encodeURIComponent(code));
const scene=(entities,scripts=[])=>({project:{scenes:[{id:'main',entities}],scripts}});

test('an export keeps the 2D sprites its scenes or scripts name, and only those',async()=>{
 const [placed,scripted]=survivalSprites2d,tile=lifeTownSprites[5];
 const data=scene([{id:1,assetId:placed.id},{id:2,assetId:tile.id}],[{id:'s',name:'Spawner.wls',source:`Instantiate("${scripted.id}")`}]);
 assert.deepEqual(gameRuntimeSprites2d(data,survivalSprites2d).map(s=>s.id),[placed.id,scripted.id]);
 const survival=await load(gameBuildModelCatalog('js/assets/survival-sprites-2d.js','',data));
 assert.deepEqual(survival.survivalSprites2d,[placed,scripted]);
 const life=await load(gameBuildModelCatalog('js/assets/life-sprites-2d.js','',data));
 assert.deepEqual(life.lifeTownSprites,[tile]);assert.deepEqual(life.lifeArt,lifeArt);
 const empty=await load(gameBuildModelCatalog('js/assets/survival-sprites-2d.js','',scene([])));
 assert.deepEqual(empty.survivalSprites2d,[]);
});

test('an export keeps the WarLike Originals models its scenes use, and only those',async()=>{
 const used=warlikeOriginalModels3d[3];
 const out=await load(gameBuildModelCatalog('js/assets/warlike-original-models.js','',scene([{id:1,model3dId:used.id,assetId:used.id}])));
 assert.deepEqual(out.warlikeOriginalModels3d.map(m=>m.id),[used.id]);
});

test('every rewritten catalog is a separate file of the export, not inside the player bundle',()=>{
 for(const file of GAME_BUILD_CATALOGS)assert.ok(playerBundleExternals.includes(file),file);
});

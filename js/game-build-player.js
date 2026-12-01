import './core/safe-storage.js'; // first: storage refused by the browser must not stop the game
import {registerBuildModels} from './core/portable-models.js';
import {ensureBundledModels} from './assets/real-models-3d.js';
const data=JSON.parse(document.getElementById('warlikeGameData').textContent);
if(data.format!=='warlike.game.v1')throw Error('Format de jeu inconnu.');
registerBuildModels(data.importedModels);
// The packaged catalogs only list the models of this game: load them before the scene.
await ensureBundledModels();
const {startPlayer}=await import('./runtime/bootstrap.js');
startPlayer(data);

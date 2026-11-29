// WARLIKE ONE: the one definition of the game. The public site
// (play.html?game=warlike-one), the editor project and the editor's player
// preview all start from this, so there is a single game, not copies.
import {createWarlikeOneScene} from './warlike-one-scene.js';
export const WARLIKE_ONE_GAME_ID='warlike-one',WARLIKE_ONE_TITLE='WARLIKE ONE';
export function createWarlikeOneGame(){
 const scene=createWarlikeOneScene('3d');
 return {mode:'3d',title:WARLIKE_ONE_TITLE,genre:scene.genre||'adventure',entities:scene.entities,camera:scene.camera,nextId:scene.nextId,selected:scene.selected,guide:scene.guide||''};
}

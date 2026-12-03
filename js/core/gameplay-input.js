import {annotationState} from './annotations.js';
import {gameSession} from './game-session.js';
import {cinematic} from './cinematics.js';
import {scenePlayView} from './play-view.js';
// Menus keep their own keyboard handling; the game receives an empty key set. So does the Scene view during
// Play: the keys and the mouse there move the editor camera and the selection, not the game.
export const gameplayInputBlocked=()=>!!(annotationState.open||gameSession.dialogue||cinematic.lockInput||scenePlayView());
export const gameplayKeys=keys=>gameplayInputBlocked()?new Set():keys;

import {annotationState} from './annotations.js';
import {gameSession} from './game-session.js';
import {cinematic} from './cinematics.js';
// Menus keep their own keyboard handling; the game receives an empty key set.
export const gameplayInputBlocked=()=>!!(annotationState.open||gameSession.dialogue||cinematic.lockInput);
export const gameplayKeys=keys=>gameplayInputBlocked()?new Set():keys;

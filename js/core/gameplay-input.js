import {characterSelectState} from './character-select.js';
import {annotationState} from './annotations.js';
import {adventureView} from './adventure-runtime.js';
import {rpg} from './rpg-systems.js';
import {gameSession} from './game-session.js';
import {cinematic} from './cinematics.js';
// Menus keep their own keyboard handling; gameplay receives an empty key set.
export const gameplayInputBlocked=()=>!!(annotationState.open||adventureView.journalOpen||rpg.dialogue||rpg.showInventory||rpg.showJournal||gameSession.dialogue||cinematic.lockInput||characterSelectState.open);
export const gameplayKeys=keys=>gameplayInputBlocked()?new Set():keys;

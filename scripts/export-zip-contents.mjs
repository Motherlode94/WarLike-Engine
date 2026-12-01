// Engine modules really contained in an exported game's ZIP: the loose files plus,
// when the player bundle is there, every module bundled in it (js/core/player-modules.js).
import {playerModules} from '../js/core/player-modules.js';
import {playerBundleFile} from '../js/core/player-bundle-files.js';
export function shippedInZip(names){return new Set(names.includes(playerBundleFile)?[...names,...playerModules]:names)}

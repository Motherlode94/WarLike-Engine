// An exported game ships its engine as one minified file (js/runtime/player.bundle.js).
// `shippedModules` lists the engine modules a list of exported files really contains:
// the files themselves plus, when the bundle is there, every module bundled in it.
import {playerModules} from '../js/core/player-modules.js';
import {playerBundleFile} from '../js/core/player-bundle-files.js';
export function shippedModules(files){
 const list=[...files];
 return new Set(list.includes(playerBundleFile)?[...list,...playerModules]:list);
}

// Files of an exported game's JavaScript (see scripts/build-player-bundle.mjs).
// The player is one minified module; these files stay separate because the export
// rewrites them for each game or because they load their own neighbours.
export const playerBundleFile='js/runtime/player.bundle.js';
export const playerBundleExternals=Object.freeze(['js/assets/free-game-assets.js','js/assets/quaternius-game-assets.js','js/assets/kaykit-game-assets.js','js/assets/free-2d-assets.js','js/assets/imported-models-3d.js',
 // Catalogs with embedded images or bundled models: an export keeps only the entries its game uses.
 'js/assets/survival-sprites-2d.js','js/assets/life-sprites-2d.js','js/assets/warlike-original-models.js']);
export const playerBundleRuntimeFiles=Object.freeze([playerBundleFile,...playerBundleExternals,'native/dist/warlike_pathfinding.mjs','vendor/rapier2d/rapier.mjs','vendor/rapier3d/rapier.mjs']);

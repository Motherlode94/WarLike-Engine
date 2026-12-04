// Editor / Engine boundary of the exported player: ONE definition, used by the build
// (scripts/build-player-manifest.mjs refuses to write a player that crosses it) and by the tests.

// Authoring modules: never part of an exported game.
export const AUTHORING_MODULES=Object.freeze(['js/editor.js','js/core/scene.js','js/core/history.js','js/core/input.js','js/core/project-hub.js','js/core/storage.js']);
export const isAuthoringModule=file=>file.startsWith('js/ui/')||AUTHORING_MODULES.includes(file);

// A module whose path says « editor », « gizmo » or « inspector » looks like authoring code.
export const looksLikeEditorModule=file=>/editor|gizmo|inspector/i.test(file);

// The ones the game really needs, each with the reason. Any other editor-named module reaching
// the player stops the build: move the game's part into an engine module, or declare it here.
export const SHARED_EDITOR_NAMED_MODULES=Object.freeze({
 'js/core/editor-services.js':'point d’injection : vide dans le jeu, rempli par l’éditeur (installEditorServices)',
 'js/core/editor-play-camera.js':'entrée et sortie du Play 3D (démarrage de Rapier) ; la vue Scène pendant Play ne sert que dans l’éditeur',
 'js/core/editor-clipboard.js':'isTypingTarget : le profileur F7 ne vole pas les touches d’un champ texte',
 'js/core/local-transform-editor.js':'physique de la hiérarchie 2D pendant le Play',
 'js/core/collider-editor-2d.js':'le rendu 2D partagé ne dessine les poignées de collider que dans l’éditeur',
 'script-editor/core.js':'validation des scripts du projet au chargement du jeu',
 'script-editor/warscript.js':'compilateur et interpréteur WarScript exécutés par le jeu'
});

// Element ids of the editor page that shared engine code may look for; the code must tolerate their absence.
export const EDITOR_PAGE_IDS_READ_BY_PLAYER=Object.freeze({
 play:'js/core/play-session.js : bouton Play de l’éditeur (absent du jeu, toujours testé)',
 status:'js/core/play-session.js : barre d’état de l’éditeur (absente du jeu, accès optionnel)'
});

// Problems of a player module list (empty when the boundary holds).
export function playerBoundaryProblems(files){
 const problems=[];
 for(const file of files){
  if(isAuthoringModule(file))problems.push('module d’édition dans le lecteur : '+file);
  else if(looksLikeEditorModule(file)&&!Object.hasOwn(SHARED_EDITOR_NAMED_MODULES,file))problems.push('module « éditeur » non déclaré dans le lecteur : '+file+' (js/core/player-boundary.js)');
 }
 for(const file of Object.keys(SHARED_EDITOR_NAMED_MODULES))if(!files.includes(file))problems.push('déclaration périmée, le lecteur n’utilise plus : '+file);
 return problems;
}

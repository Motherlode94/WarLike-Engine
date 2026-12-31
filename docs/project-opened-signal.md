# PROJECT.OPENED.01 — le signal « projet ouvert » est enfin envoyé

## Constat
Neuf écouteurs de l'éditeur attendaient `warlike:project-opened` et aucun code ne l'envoyait :

- `js/ui/project-animator-assets.js` : deux listes d'assets d'animation du panneau Project ;
- `js/ui/project-create-browser.js` : fermeture du dialogue de bibliothèque d'animations au changement de projet, listes Polices, Audio Mixer, Curseur et documents du projet ;
- `js/ui/editor-behavior-drag-drop.js` : remise à zéro de l'état du glisser-déposer de comportement.

La plupart écoutent aussi `warlike:change`, qui les redessinait tôt ou tard. Ceux qui n'attendaient que ce signal (le dialogue, l'état du glisser-déposer, deux listes) gardaient l'affichage du projet précédent.

## Correction
`js/core/project-hub.js` envoie `warlike:project-opened` (avec `detail.projectId`) à la fin de `createProject` et de `openProject`, une fois le projet entièrement chargé. Rien d'autre ne l'envoie : enregistrer, sélectionner ou modifier ne le déclenche pas.

Aucune donnée ni format n'est touché (WL-COMPAT-001). `project-hub.js` est un module d'édition : le lecteur exporté n'est pas concerné.

## Preuves
- `scripts/test-project-opened-signal-browser.mjs` (`project-opened-signal-browser.yml`) : un signal par projet mis à l'écran, avec le bon identifiant, quand la scène de ce projet est déjà chargée ; aucun signal pour enregistrer ou modifier ; rien de perdu en passant d'un projet à l'autre.
- En local : 2885 tests Node, et les tests navigateur historique/Play, caméra absente et placement, qui changent tous de projet, passent.
- Non observé à l'écran : chacun des neuf écouteurs pris un par un. Le test prouve que le signal part et qu'un écouteur voit la bonne scène, pas que chaque panneau se redessine correctement.

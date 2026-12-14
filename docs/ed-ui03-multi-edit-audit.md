# ED.UI.03 — Modification simultanée de plusieurs objets : audit

Audit de l'existant (`js/ui/inspector-window.js` → `renderMultipleInspector`, `js/core/inspector-model.js`). **Aucun code modifié** : le gel fonctionnel interdit d'ajouter une fonction sans besoin immédiat, et l'essentiel est déjà en place.

## Vérifié en navigateur (Chromium, origin/main, 3 objets sélectionnés sur 6, mode 3D)

| Exigence | État | Preuve |
|---|---|---|
| Propriétés communes | Présent | Les composants et champs communs à tous les objets sont listés ; les autres sont comptés et masqués. |
| Valeurs mixtes | Présent | Classe `inspector-mixed`, « — Valeurs différentes », case indéterminée (`aria-checked=mixed`), sélecteur « Valeur de… ». |
| Transform groupé | Présent (absolu) | Saisir X=777 met les 3 objets à la même valeur (affichée en mètres, stockée ×64). |
| Undo/Redo atomique | Présent | Une saisie → 1 entrée d'historique : annuler restaure les 3 valeurs d'origine, rétablir les réapplique. |
| Ajout / retrait de composants communs | Présent | « Rigidbody 3D · 3 à ajouter » ajoute aux 3 ; un seul Undo les retire tous. Boutons « Réinitialiser / Retirer de la sélection » par composant. |
| 2D et 3D | Présent | Les listes de champs dépendent de `workspace.mode` (3D : X, Y, Z, rotations, dimensions ; 2D : X, Y, rotation, taille). |
| Lecture seule en Play | Présent | Champs désactivés quand `state.playing`. |

## Écart constaté
- **Décalage relatif** (déplacer l'ensemble de +Δ en conservant les écarts) : absent. Les champs Transform appliquent une valeur absolue identique à tous les objets, ce qui écrase les écarts entre objets. Unity fait de même ; ce n'est donc pas un bug, mais « modification groupée des Transform » peut aussi s'entendre comme un décalage.
- Scripts, graphes et composants C# : volontairement non éditables en multi-sélection (message affiché).

## Décision demandée
Ajouter une ligne « Décaler de Δ » (X, Y/Z, rotation) à la carte Transform multi-sélection ? Estimation : petite fonction pure + 1 ligne d'UI + tests, un seul Undo. Non réalisée sans votre accord.

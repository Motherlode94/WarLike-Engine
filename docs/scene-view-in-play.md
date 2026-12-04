# Vue Scène pendant Play

Comme dans Unity, le jeu peut être lancé et observé depuis deux onglets :

- **Jeu** : ce que voit le joueur (caméra du jeu, entrées clavier et souris envoyées aux scripts).
- **Scène** : la même scène vivante, vue depuis la caméra de l'éditeur, avec la grille, la sélection, les gizmos et l'Inspector. Le jeu continue de tourner.

Cliquer sur l'onglet **Scène** pendant Play ne met pas le jeu en pause. Fonctionne en 2D, en 2.5D (cartes isométriques) et en 3D.

## Ce que fait la vue Scène pendant Play

| | Vue Jeu | Vue Scène |
|---|---|---|
| Caméra | caméra du jeu (Camera, Camera 2D, suivi du joueur) | caméra de l'éditeur, là où elle était avant Play, puis là où tu la déplaces |
| Clavier, souris | envoyés au jeu (`Input`, Input Actions, caméra stratégie) | réservés à l'éditeur : navigation, sélection, gizmos ; le jeu ne reçoit aucune touche |
| Grille, sélection, gizmos, losange iso | masqués | affichés |
| Simulation (scripts, physique, Animator) | tourne | tourne |

En 2D, la caméra du jeu continue de suivre le joueur en arrière-plan : revenir sur **Jeu** la montre à sa place actuelle.
Arrêter Play depuis la vue Scène garde la caméra de l'éditeur où tu l'as laissée.

## Modifier pendant Play, et garder les changements

Les valeurs de l'Inspector sont modifiables pendant Play : Transform, Bone Socket (os, offset, rotation), lumières, composants, caméra…
Les opérations de structure restent bloquées (ajouter ou supprimer un composant ou un objet, prefabs, réinitialiser).

À Stop, la scène est rétablie telle qu'avant Play. Pour garder un réglage trouvé pendant le jeu, l'Inspector affiche en Play :

- **Garder le Transform** : position, rotation et taille de l'objet.
- **Garder tout l'objet** : toutes ses valeurs (composants, socket, matériaux…), sauf ses scripts, son identité et sa hiérarchie. Les champs créés par le jeu pendant Play ne sont pas ajoutés.
- **Ne pas garder** : annule la demande.

Les valeurs sont prises **au moment du clic** ; cliquer de nouveau prend les valeurs plus récentes. À Stop, elles sont appliquées à la scène restaurée en une seule étape d'annulation (Ctrl+Z les retire).

Exemple : placer une arme sur la main d'un personnage. Lance Play, passe sur **Scène**, sélectionne l'arme, règle l'offset du Bone Socket pendant que l'animation joue, clique **Garder tout l'objet**, puis Stop.

## Même pose dans la Scène et dans le Jeu

Hors Play, un personnage GLB riggé est affiché dans la **pose de départ du jeu** : l'image 0 de l'état d'entrée de son Animator (ou de son animation par défaut), au lieu de la pose de liaison du modèle (T-pose). Une arme posée sur un os de la main est donc à la même place dans la Scène et au début du jeu.

Le bouton **Pose** de l'en-tête de la vue Scène désactive ce comportement (préférence d'interface `warlike.sceneView.restPose.v1`). C'est un affichage seulement : aucune donnée du projet n'est modifiée.

## Pour les scripts et les outils

Module `js/core/play-view.js` :

- `playView.mode` : `'game'` ou `'scene'` ; `setPlayView(mode)` émet `warlike:play-view`.
- `scenePlayView()` : vrai pendant Play dans la vue Scène ; `editorViewActive()` : vrai hors Play ou dans la vue Scène.
- `keepPlayChanges(objet, 'transform' | 'object')`, `keptPlayChanges(id)`, `forgetPlayChanges(id)`.

Tests : `tests/scene-view-in-play.test.mjs`, `scripts/test-scene-view-in-play-browser.mjs` (2D, 2.5D, 3D avec un GLB riggé réel).

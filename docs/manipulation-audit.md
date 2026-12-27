# Audit — manipulation 2D et 3D dans l'éditeur

Relevé du 18 décembre 2026, base `d07e7fdf`. Il répond à la demande de consolider le système de manipulation (transformations, gizmos, physique et géométrie, caméras, architecture, certification) en partant de ce qui existe. Règle suivie : une ligne n'est dite **prouvée** que si un test a été exécuté ; le nom du test et la date sont donnés. Tout le reste est **à prouver** ou **non vérifié**.

Ce document ne remplace pas `docs/engine-certification-roadmap.md` (lots CERT.02 à CERT.20) : il détaille les lots 04 (Gizmos et Transform) et 05 (Sélection et manipulation) et les prolonge.

## Ce qui a été exécuté pour ce relevé

Dans Chromium, en local, le 18 décembre 2026, après `npm run build:runtime` :

| Scénario | Workflow | Résultat |
| --- | --- | --- |
| `scripts/test-gizmo-drag-browser.mjs` (nouveau) | `gizmo-drag-browser.yml` | PASS, 19 contrôles |
| `scripts/test-gizmos-transform-browser.mjs` | `gizmos-transform-browser.yml` | PASS |
| `scripts/test-selection-manipulation-browser.mjs` | `selection-manipulation-browser.yml` | PASS, 24 contrôles |
| `scripts/test-scene-view-navigation-browser.mjs` | `scene-view-navigation-browser.yml` | PASS, 6 contrôles |

## Défaut trouvé et corrigé

Après une rotation autour de X seul avec le gizmo 3D, l'objet gardait `rotation: -0`. JSON enregistre `-0` comme `0` : la scène vivante différait alors de son propre pas d'historique (Ctrl+Y ne rendait pas exactement la scène modifiée), de sa sauvegarde et de l'instantané de Play. `quaternionEuler3d` (`js/core/collider-3d.js`) ne rend plus de zéro négatif ; `tests/quaternion-euler-negative-zero.test.mjs` échoue sans la correction. Le même soin existait déjà pour les matrices de la hiérarchie (`tests/hierarchy-signed-zero.test.mjs`).

Aucun autre défaut n'a été trouvé dans les cas essayés. Deux comportements ont d'abord ressemblé à des défauts et n'en sont pas :

- Après Ctrl+Z, la sélection redevient celle du pas d'historique restauré. Un glisser lancé ensuite agit sur cette sélection, pas sur l'objet sélectionné avant l'annulation.
- En 3D, mettre un parent à l'échelle ne change pas `w`, `h`, `depth3d` de ses enfants : leur échelle est portée par `worldMatrix3d` par rapport à `matrixReference3d`. Mesurés sur ce qui est dessiné, les enfants sont bien mis à l'échelle et écartés du même facteur. Un parent tourné mis à l'échelle sur un seul axe cisaille un enfant non aligné, comme dans toute hiérarchie affine.

## MAN.02 — relevé du 27 décembre 2026

`scripts/test-gizmo-center-browser.mjs` (`gizmo-center-browser.yml`) : 36 contrôles, en 2D et en 3D. Les poses attendues sont calculées dans le test à partir de ce qui est dessiné, sans le code du moteur. Quatre défauts trouvés et corrigés :

1. **Ordre des rotations de la hiérarchie 3D.** Le rendu, la physique, les caméras et les scripts composent Y · X · Z ; `scene-graph-v2.js` composait X · Y · Z. Les enfants d'un parent tourné sur deux axes étaient dessinés de travers. La hiérarchie suit maintenant Y · X · Z. **Projets existants :** les matrices enregistrées sont converties une seule fois à l'ouverture (`syncAffineReference3d`, marque `localSpace3d: 'pivot-yxz'`, `rotationOrder` des scènes canoniques) et chaque objet reste là où il était dessiné (`tests/hierarchy-rotation-order.test.mjs`). Les angles locaux affichés pour un enfant tourné sur plusieurs axes peuvent changer de valeur, pas son orientation. Un enfant accepte maintenant Y au-delà de 90° ; c'est X qui est ramené entre −90° et 90°.
2. **Échelle avec la poignée Center en 3D.** Les objets grandissaient sur place ; ils s'écartent maintenant de la poignée du même facteur, comme en 2D. En hauteur, la référence est la base la plus basse : ce qui est au sol y reste.
3. **Champ Scale de l'Inspector en 2D.** Il agrandissait depuis le coin haut gauche ; il agrandit autour du pivot, comme le gizmo. La Position affichée d'un objet racine, qui est celle de son coin, change donc avec Scale, comme elle le faisait déjà avec le gizmo.
4. **Rotation Y d'un enfant au-delà de 90°** dans l'Inspector : X et Z changeaient de 180°. Corrigé par le point 1.

## MAN.05 — relevé du 27 décembre 2026

`scripts/test-snapping-collision-browser.mjs` (`snapping-collision-browser.yml`) : 14 contrôles. Avec la poignée Déplacer, la sélection avance sur l'axe tiré seulement, d'un bloc. Corrigé :

1. **Surface** : le centre de l'objet venait sur la surface, il s'y enfonçait de moitié et Play le repoussait. Maintenant son côté ou son coin le plus proche la touche. Une surface parallèle à l'axe (le sol pendant un déplacement en X) n'aimante plus : l'objet sautait.
2. **Sélection multiple** : chaque objet venait au même endroit. L'objet actif se cale, les autres suivent du même déplacement.
3. **Sommet et Arête sur les primitives** : sans maillage chargé, elles n'avaient ni sommet ni arête. Ceux de leur boîte servent maintenant. Le coin de l'objet déplacé le plus proche vient à la hauteur du sommet ou de l'arête visé.
4. Loin de tout sommet ou arête, l'objet suit le pointeur ; le pas de grille ne s'applique qu'en mode Grille.
5. Un objet ne s'accroche plus à ses propres enfants.

**Collision en Play** : aucun défaut trouvé. Une caisse repose sur la partie agrandie d'une plateforme, en 2D et en 3D, et sur un enfant mis à l'échelle par son parent. Non couvert : un GLB importé que l'on déplace (sa boîte sert de forme) et le glisser direct sans poignée.

## MAN.06 — relevé du 27 décembre 2026

`scripts/test-scene-camera-browser.mjs` (`scene-camera-browser.yml`) : 49 contrôles, de 5 cm à 2 km, en 2D et en 3D. Le regard libre (clic droit, W A S D Q E) fonctionnait déjà : œil fixe, bonnes directions, ni menu ni changement d'outil. Ajouté ou corrigé :

1. **Vue Scène orthographique.** Elle n'existait pas : seules les caméras de jeu l'avaient, contrairement à ce qu'écrivait `docs/godot-gap-audit.md`. Le bouton « Persp / Ortho » est sous le gizmo d'orientation. C'est une préférence d'affichage (`warlike.sceneView.orthographic.v1`), jamais enregistrée dans le projet ; Play et l'export gardent leurs caméras. Zoom vers le pointeur, sélection, poignées et aimantation suivent.
2. **Vues de dessus et de dessous** exactement dans l'axe (elles étaient à 85°). L'orbite va maintenant jusqu'à 90°.
3. **Grandes scènes** : zoom arrière jusqu'à 5 km (750 m avant), un objet au-delà de 300 m se sélectionne au clic, F cadre 2 km.
4. **F** cadre ce qui est dessiné, objets tournés et enfants compris. En 2D, F dézoome quand la sélection dépasse de la vue et cadre toute la scène sans sélection.

## 1. Transformations

| Sujet | État | Preuve ou manque |
| --- | --- | --- |
| Position, rotation, échelle sur X, Y, Z | Prouvé en 3D ; en 2D : position X/Y, rotation Z, échelle uniforme | `test-gizmo-drag-browser`, `test-gizmos-transform-browser` |
| Repères Local et World | Prouvé en 3D pour le déplacement (parent tourné) et la sélection multiple | idem ; rotations locales composées : prouvé, `test-gizmo-center-browser` |
| Hiérarchie sur trois niveaux | Prouvé en 2D et en 3D | les deux scénarios gizmos ; oracle matriciel indépendant dans `test-gizmos-transform-browser` |
| Échelle non uniforme | Prouvé en 3D (un axe à la fois, enfants mesurés) | `test-gizmo-drag-browser` |
| Échelle négative | **Non vérifié** | `setHierarchySize3d` refuse un rapport ≤ 0 ; aucun essai de miroir |
| Reparentage en conservant la transformation mondiale | **À prouver en navigateur** | `tests/editor-hierarchy-commands.test.mjs`, `tests/transform-hierarchy-unity.test.mjs` existent ; non relus ici |
| Pivot, centre géométrique | Prouvé en 2D et en 3D : rotation et échelle | `test-gizmo-center-browser` |
| Pas de double transformation | Prouvé : parent et descendants sélectionnés bougent une seule fois | `test-selection-manipulation-browser`, `tests/transform-selection-roots.test.mjs` |

## 2. Gizmos et manipulation

| Sujet | État | Preuve ou manque |
| --- | --- | --- |
| Translation, rotation, redimensionnement | Prouvé en 2D et en 3D | `test-gizmo-drag-browser` |
| La poignée suit le pointeur | Prouvé : 1 px en 2D à zoom 2, 2 px en 3D | idem |
| Sélection simple et multiple | Prouvé | `test-selection-manipulation-browser`, `test-gizmos-transform-browser` |
| Caméra inclinée, tournée, zoomée | Prouvé : 2D zoomée et décalée ; 3D inclinée, deux azimuts opposés | les deux scénarios gizmos |
| Aimantation grille | Prouvé en 3D (0,5 m) | `test-gizmos-transform-browser` |
| Aimantation angles et surfaces | Prouvé en 3D sur des primitives | `test-snapping-collision-browser`, `tests/axis-snapping-3d.test.mjs` |
| Synchronisation avec l'Inspector | Prouvé pour Position X, Rotation et Scale (racine et enfant) | `test-gizmo-drag-browser`, `test-gizmo-center-browser` ; Position Y et Z : à prouver |
| Annulation en cours de glisser | Prouvé en 2D et en 3D | `test-selection-manipulation-browser` |

## 3. Physique et géométrie

| Sujet | État | Preuve ou manque |
| --- | --- | --- |
| Collider après déplacement, rotation, échelle | Prouvé sur des primitives, en 2D et en 3D : le Collider automatique a la position et la taille de la géométrie | `test-gizmo-drag-browser` |
| Collision réelle après redimensionnement (en Play) | Prouvé en 2D et en 3D | `test-snapping-collision-browser` |
| Bounds locaux et mondiaux | Prouvé pour les primitives | idem ; `tests/fix3d02-ground-and-bounds.test.mjs` |
| Raycast et sélection des modèles importés | **Non vérifié ici** | `tests/pick-index-3d.test.mjs`, `scripts/test-real-project-imported-glb-browser.mjs` existent ; aucun glisser de gizmo sur un GLB importé |
| Véhicules, personnages articulés | **Non vérifié** | lots CERT.10 et CERT.11 de la feuille de route, « à faire » |

## 4. Caméras et navigation

| Sujet | État | Preuve ou manque |
| --- | --- | --- |
| Orbit, Pan, zoom vers le pointeur | Prouvé en 3D | `test-scene-view-navigation-browser` (ED.SC.01 à 03) |
| Focus, Fly Mode | Prouvé en 3D ; Focus aussi en 2D | `test-scene-camera-browser` |
| Orthographique et perspective | Prouvé, déplacement par les poignées compris | `test-scene-camera-browser` |
| Navigation indépendante de la taille de la scène | Prouvé de 5 cm à 2 km | `test-scene-camera-browser` |
| Isolation Scene View / Game View | Prouvé | `scripts/test-scene-view-in-play-browser.mjs` (priorité structurelle 2) |

## 5. Architecture

Constats, sans changement dans ce lot :

- La manipulation 3D est concentrée dans `js/core/gizmos-3d.js` (632 lignes) : dessin SVG, placement, routes Gaia, peinture de terrain et glisser des poignées dans la même fonction `initSceneGizmo3d`. Le glisser lui-même (début, mouvement, fin) est le candidat naturel à un module à part.
- Le calcul d'un glisser 3D (axe, quantité, aimantation → nouvelles valeurs) est écrit dans le gestionnaire de souris. L'Inspector, les scripts et une future API Agent ne peuvent pas l'appeler. `setHierarchySize3d` et `setLocalInspectorPose` (`local-transform-editor.js`) sont déjà partagés entre gizmo, Inspector et scripts : c'est le modèle à suivre pour déplacer et tourner.
- La 2D a la même forme en plus petit : `js/core/input.js` (203 lignes) mêle sélection, rectangle, collider, sockets et gizmo.
- Rien ici ne touche au Godot Bridge ni au format des projets.

## 6. Certification

| Sujet | État |
| --- | --- |
| Tests unitaires, navigateur réel | 612 fichiers de tests ; 137 scénarios navigateur dont 4 exécutés pour ce relevé |
| Undo / Redo | Prouvé après chaque glisser (comparaison exacte de la scène) |
| Duplication, suppression | Prouvé (`test-selection-manipulation-browser`) |
| Sauvegarde, réouverture | Prouvé (scène comparée exactement) |
| Export | Prouvé en 3D (`test-gizmos-transform-browser` lance le lecteur exporté) ; 2D : définition d'export seulement |
| Modèles GLB réels sous gizmo | **À faire** |
| Comparaison visuelle avant/après | **À faire** : les scénarios mesurent des données, pas des pixels |
| Anciens projets | Prouvé par `scripts/test-authoring-integrity-browser.mjs` et `legacy-project-validation.yml` ; non réexécutés ici |

## Suite proposée, dans l'ordre

1. **MAN.01 — ce lot** : matrice 2D des poignées, Collider et Inspector, correction du zéro négatif.
2. **MAN.02 — fait le 27 décembre** : poignée Center et rotations locales composées, en 2D et en 3D ; champs Rotation et Échelle de l'Inspector.
3. **MAN.03** : gizmos sur un GLB importé (bounds, sélection au clic, Collider ajusté), avec un modèle réel du dépôt.
4. **MAN.04** : reparentage en conservant la transformation mondiale, échelles négatives (décider d'abord si le miroir est accepté).
5. **MAN.05 — fait le 27 décembre** : aimantation aux angles et aux surfaces ; collision vérifiée en Play après redimensionnement.
6. **MAN.06 — fait le 27 décembre** : Focus, Fly Mode, vue orthographique, très grandes et très petites scènes.
7. **MAN.07** : sortir le glisser 3D de `gizmos-3d.js` vers un module d'opérations appelable par l'Inspector, les scripts et l'API Agent — après MAN.02 à MAN.05, pour que les scénarios protègent le déplacement de code.

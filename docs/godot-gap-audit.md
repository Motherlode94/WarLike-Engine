# Audit de l'éditeur WarLike et écarts avec l'éditeur Godot

Relevé du 26 décembre 2026, base `ba89e99f`. **Godot est ici une référence d'ergonomie, pas une dépendance** (WL-GODOT-001 révisée) : ce document dit ce que WarLike fait déjà, puis ce que l'éditeur Godot fait de mieux, pour améliorer l'existant sans le remplacer.

## Méthode et limites

- **Ce qui existe** vient de trois sources : `docs/manipulation-audit.md` (relevé exécuté le 18 décembre), les scénarios navigateur du dépôt, et une lecture du code. « Prouvé » veut dire qu'un scénario navigateur le vérifie et tourne en CI. « Présent » veut dire que le code existe sans scénario qui le prouve. « À relever » veut dire que la recherche n'a pas suffi à conclure.
- **Exécuté le 26 décembre** sur `main`, dans Chrome en rendu logiciel : 16 scénarios passent (`legacy-scene-reopen`, `authoring-integrity`, `asset-user-folders`, `editor-drag-drop`, `model-thumbnails`, `placement-tool`, `imported-materials`, `animated-sprites`, `tilemap-mouse`, `real-project-2d`, `export-catalogs`, `exported-game`, `material-colors-3d`, `project-animator-assets`, `prefab-reference-drop`, `removed-components`). `real-project-imported-glb` et `real-project-3d` échouent ici sur un état d'Animator pendant une chute et passent en CI ; `runtime-acceptance` demande .NET, absent de cette machine.
- **La référence Godot** est décrite de mémoire de l'éditeur Godot 4, sans essai comparatif. À confirmer fonction par fonction avant de s'en servir comme cahier des charges.

## 1. Navigation dans les viewports

| Fonction de référence | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Orbite, déplacement, zoom vers le pointeur | `viewport-3d-editor-camera.js` | Prouvé (`test-scene-view-navigation-browser`) | — |
| Regard libre au clic droit, déplacement au clavier | Clic droit + WASD, Q/E, Maj | Présent | À prouver (MAN.06) |
| Cadrer la sélection (F) | `desktop-interactions.js` | Présent | À prouver (MAN.06) |
| Vues haut, face, côté ; bascule perspective / orthographique | Gizmo d'orientation de la Scene View, caméra orthographique | Présent | À prouver, y compris avec les gizmos (MAN.06) |
| Plusieurs vues côte à côte (2, 3 ou 4) | Rien trouvé | Manquant | Nouvel outil d'éditeur |
| Navigation indépendante de la taille de la scène | Distance bornée | Non vérifié | Très grandes et très petites scènes |
| 2D : zoom vers le pointeur, niveaux de zoom fixes | Molette | Présent | Niveaux fixes : rien trouvé |

## 2. Transformation et aimantation

| Fonction de référence | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Déplacer, tourner, mettre à l'échelle, en 2D et en 3D | `gizmos-3d.js`, outils Q W E R T Y | Prouvé (`test-gizmo-drag-browser`, `test-gizmos-transform-browser`) | — |
| Repères local et global | Bascule présente | Prouvé pour le déplacement | Rotations locales composées (MAN.02) |
| Pivot et centre | Bouton Pivot | Pivot prouvé | Poignée Center (MAN.02) |
| Aimantation à la grille, pas réglable | Case Snap, 0,5 m en 3D | Prouvé en 3D | Pas réglable par l'utilisateur : à relever |
| Aimantation de la rotation et de l'échelle | Rotation : rien trouvé ; échelle : un module, sans test | Manquant / présent | Réglages d'aimantation séparés |
| 2D : aimantation au pixel, aux autres objets, aux guides | Pixel : deux modules ; aux objets : un module | Présent, non prouvé | Aimantation « intelligente » complète |
| Règles et guides 2D | Rien trouvé | Manquant | Nouvel outil d'éditeur |
| Poser un objet sur la surface sous lui | Raycast de placement (tests unitaires) | Présent | À prouver (MAN.05) |
| Verrouiller un objet, grouper une sélection | À relever | À relever | — |
| Échelle négative, reparentage en gardant la position | Refusée ; tests unitaires | Non vérifié | MAN.04 |
| Synchronisation avec l'Inspector | Position X et Rotation Z prouvées | Partiel | Autres champs (MAN.02) |

## 3. Placement

| Fonction de référence | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Glisser un asset dans la scène | Glisser-déposer depuis Project | Prouvé (`test-editor-drag-drop-browser`, `test-prefab-reference-drop-browser`) | — |
| Placer et peindre des copies sur une grille | `placement-tool.js` : clic, trait, grille, losanges isométriques, rotation et taille aléatoires, sans chevauchement | Prouvé (trois scénarios) | — |
| Aperçu avant de poser | Aperçu de placement | Prouvé (`test-placement-preview-browser`) | — |
| Construction modulaire 3D sur grille (pièces qui s'emboîtent) | Grille de l'outil de placement | Partiel | Aimantation aux faces et aux angles (MAN.05) |

## 4. Collisions et TileMaps

| Fonction de référence | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Poignées sur les formes de collision 2D | `collider-editor-2d.js` : boîte, capsule, cercle | Présent | À prouver en navigateur |
| Polygones de collision édités point par point | Rien trouvé | Manquant | Étendre l'éditeur de formes |
| Poignées sur les formes de collision 3D | Rien trouvé | Manquant / à relever | Collider ajusté à la géométrie : prouvé sur des primitives seulement |
| Afficher les formes de collision | `physics-overlay-2d.js` | Présent en 2D | 3D et pendant Play : à relever |
| Peindre des tuiles : pinceau, ligne, rectangle, remplissage, pipette | `tilemap-editor-2d.js` | Prouvé (`test-tilemap-mouse-browser`) | — |
| Terrains qui se raccordent, motifs à tamponner, calques | `connectTerrain2d`, `terrainBrush2d`, `captureTilePattern2d`, `tilemapLayers2d` | Présent | À prouver un par un |
| Cartes isométriques et hauteurs | `isometric-2d.js`, `iso-heights-2d.js` | Prouvé (`test-iso-2d-browser`, `test-iso-heights-browser`) | — |
| Éditeur de TileSet : découpe, collision et données par tuile | `tile-atlas-2d.js` | Partiel | Collision par tuile : à relever |
| Collision réelle après redimensionnement, en Play | — | À prouver | MAN.05 |

## 5. Play Mode

| Fonction de référence | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Lancer la scène affichée | Play démarre dans la scène affichée | Présent | — |
| Stop rend exactement la scène d'édition | `play-session.js` | Prouvé (`test-scene-history-play-browser`, `parity-edit-play-export-browser`) | — |
| Pause et image par image | Boutons Pause et Avancer d'une image | Présent | À prouver en navigateur |
| Jeu intégré ou dans une fenêtre séparée | Vue Jeu détachable | Prouvé (`test-game-view-detached-browser`) | — |
| Voir et modifier la scène pendant le jeu | Scene View en Play, sélection et gizmos actifs ; modifications gardées sur demande | Prouvé (`test-scene-view-in-play-browser`) | — |
| Inspecter les valeurs des objets pendant le jeu | Inspector pendant Play | Partiel | Rafraîchissement et édition des valeurs : à relever |
| Afficher collisions et navigation pendant le jeu | Rien trouvé pour la navigation | Manquant / à relever | Options d'affichage de débogage |
| Recharger un script sans arrêter le jeu | Rien trouvé | Manquant | — |
| Profiler | Profiler du runtime | Présent | Lots 18 à 20 de la feuille de route de certification |
| Même résultat en Play et dans le jeu exporté | Premier relevé `PARITY.01` | Partiel | Lot 06 de la certification |

## 6. Synchronisation entre l'éditeur et la simulation

| Sujet | WarLike aujourd'hui | État | Écart |
| --- | --- | --- | --- |
| Une seule scène, un seul historique | `state.js`, `scene-commands.js`, `history.js` | Prouvé | — |
| La désactivation d'un parent atteint ses descendants, en édition et en Play | `active-hierarchy.js` | Présent | À prouver dans les deux modes |
| Un GameObject vide reste vide | Création vide depuis le 22 décembre (`451161b4`) | Présent | À prouver |
| La scène vivante et sa forme canonique | `scene-contract.js` convertit vers `warlike.scene.v2` | Partiel | La scène vivante reste au format historique |

## Suite proposée

Rien de ce qui suit n'est commencé. Les lots MAN existent déjà dans `docs/manipulation-audit.md` et gardent leur numéro.

| Ordre | Lot | Contenu | Nature |
| --- | --- | --- | --- |
| 1 | MAN.02 | Poignée Center, rotations locales composées, champs Rotation et Échelle de l'Inspector | Prouver et corriger l'existant |
| 2 | MAN.05 | Aimantation aux angles et aux surfaces ; collision vérifiée en Play | Prouver et corriger l'existant |
| 3 | MAN.06 | Cadrage, regard libre, vues orthographiques, grandes et petites scènes | Prouver et corriger l'existant |
| 4 | PLAY.A | Pause, image par image, Inspector pendant Play | Prouver et corriger l'existant |
| 5 | SNAP.A | Aimantation de la rotation et de l'échelle, pas réglables | Compléter |
| 6 | COL.A | Polygones de collision 2D édités point par point ; poignées de collision 3D | Compléter |
| 7 | ED2D.A | Règles et guides 2D, aimantation aux guides | Nouveau |
| 8 | PLAY.B | Affichage de débogage des collisions et de la navigation pendant Play | Nouveau |
| 9 | VIEW.A | Plusieurs vues 3D côte à côte | Nouveau |

Les lignes « à relever » de ce document sont à trancher avant leur lot, par un essai dans l'éditeur.

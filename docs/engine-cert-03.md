# CERT.03 — Physique 3D

22 décembre 2026 · base [ec48ae8](https://github.com/Motherlode94/WarLike-Engine/commit/ec48ae85841602c08d29f6b91a116ed655862eb0) · [Données brutes](engine-cert-03-results.json)

**Constat.** À 200 corps, le pas complet de WarLike avec Rapier prend environ 11,7 ms en médiane. L’appel world.step seul représente 0,30 à 0,33 ms. La recherche d’appui effectuée après la mise à jour des positions est le premier poste à examiner.

## Protocole reproductible

Node 24.24.0, Xeon Platinum 8573C, Rapier 0.21.0 WASM fourni par le dépôt, exposé localement sous le nom du paquet npm. Sur un clone avec dépendances installées, exécuter depuis la racine en Bash.

```bash
node scripts/cert03-physics.mjs
node scripts/cert03-physics.mjs
node scripts/cert03-support.mjs
node --test --test-concurrency=3 tests/{physics-3d,gaia-terrain-physics,scene-graph-transforms,scene-instance,active-hierarchy,nav-*,strategy-camera,ui-minimap,godot-scene-import,startup-guard,rapier-physics-3d,affine-rapier-3d,rapier-gameplay-queries,sheared-box-rapier}.test.mjs
```

102 tests réussis, aucun ignoré. Deux processus de mesure indépendants, 10 pas de chauffe puis 41 pas chronométrés à 1/60 s simulée. Cubes espacés en chute libre à partir de 12 m au-dessus d'un sol explicite. Aucun contact pendant le chronométrage. La mesure Rapier inclut la synchronisation WarLike, le pas du monde et la restitution des états. Pas de rendu, chargement, navigation ou scripts de jeu. Tous les chiffres suivants sont en millisecondes, dans l’ordre des deux passages.

| Corps | Intégrée médiane | Rapier complet médiane | Rapier complet P95 | world.step médiane | Appuis rejoués médiane |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 0.89 / 1.37 | 0.98 / 0.74 | 1.86 / 1.69 | 0.12 / 0.11 | 0.07 / 0.14 |
| 50 | 3.46 / 5.79 | 1.51 / 1.68 | 2.17 / 2.43 | 0.15 / 0.17 | 0.47 / 0.86 |
| 100 | 15.10 / 15.39 | 3.39 / 3.55 | 6.33 / 4.88 | 0.21 / 0.21 | 2.38 / 2.72 |
| 200 | 53.46 / 64.67 | 11.65 / 11.68 | 19.95 / 16.44 | 0.30 / 0.33 | 9.88 / 10.36 |

La colonne des appuis correspond à un rejeu indépendant sur les positions finales. Elle ne s’additionne pas aux autres colonnes. À 200 corps, le P95 du pas complet franchit 16,67 ms sur un passage sur deux. Ces observations ne certifient pas un débit d’images.

## Comparaison isolée des appuis

[stepRapierScene](../js/core/rapier-physics-3d.js#L558-L565) transmet tous les acteurs à [supportBody3d](../js/core/collision-3d.js#L26-L30) pour chaque corps dynamique. Les filtrages répétés entraînent un coût quadratique lorsque tous sont dynamiques.

La sonde séparée compare 200 boîtes espacées sur un sol plat avec la liste complète puis avec [createSpatialIndex3d](../js/core/spatial-index-3d.js), reconstruction de l’index comprise. Elle vérifie pour chaque boîte que le résultat attendu est retourné.

| Position | Médiane liste complète | Médiane index |
| --- | ---: | ---: |
| 6 m au-dessus du sol | 6,69 | 0,96 |
| Sur le sol | 5,12 | 0,38 |

Ce test simplifie les entités et exclut le reste du pas. Le gain mesuré reste limité à cette recherche. Avant intégration, vérifier notamment les supports superposés, l’ordre des candidats, les terrains en pente, les plateformes mobiles et les objets dépassant plusieurs cellules.

## Transitions

Sur une chute de 2 m avec vitesse horizontale initiale de 1 m/s, le premier état grounded3d apparaît au pas 31 avec la physique intégrée, 33 avec Rapier, 34 en basculant après 15 pas et 31 en basculant après 60 pas. Les positions et vitesses horizontales X et verticales sont conservées à la création de la session Rapier dans ces scénarios. Après 120 pas, les quatre objets sont au sol à moins de 0,03 mm de la hauteur attendue. La pénétration temporaire maximale mesurée atteint 2,60 cm lors du transfert en vol.

La bascule est déclenchée par le banc de test. Le chargement asynchrone du navigateur, les contraintes articulées et les collisions multiples ne sont pas couverts par ce scénario. Aucun code de production modifié.

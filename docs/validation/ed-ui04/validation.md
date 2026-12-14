# ED.UI.04 — Recherche globale des composants dans la scène affichée

Base : ED.UI.03 publié, `5f49ac5a66c37644c9575aa7623584351250a218`. Sa référence locale `6770f5b46c4dae4b987d579a074a4a843ef18565` possède le même arbre Git, `29eab7d46fc75103f98d644ae069489f130005a4`. Branche d'intégration dédiée : `feat/ed-ui04-component-search-integration`.

## Audit et réutilisation

Une première implémentation existait sur la branche [feat/ed-ui04-component-search](https://github.com/Motherlode94/WarLike-Engine/tree/feat/ed-ui04-component-search), tête observée `db467810c679f8923a1b8ff31238b01e9641484c`, auteur GitHub `claude`. Elle ajoutait le parseur `component-search.js`, un filtre de Hierarchy classique et des tests unitaires. Cette branche n'est pas modifiée par ce lot.

L'intégration reprend son API et sa grammaire sur la Hierarchy virtualisée d'ED.UI.01–03. La fixture de comparaison [ed-ui04-component-search-prototype.mjs](../../../tests/fixtures/ed-ui04-component-search-prototype.mjs) conserve exactement le blob original `97abf1f10f9eafbcd05c98be38f55dac65bfde92`. Elle sert au benchmark et n'est pas chargée par l'application.

L'audit initial distingue trois parcours : le menu Add Component recherche un type à ajouter ; le filtre de l'Inspector recherche dans les composants sélectionnés ; la nouvelle recherche retrouve les objets portant un composant dans le document affiché. Les alias et la normalisation déjà utilisés par Add Component sont extraits dans un module commun, sans créer un autre catalogue de composants.

## Utilisation et périmètre

| Requête | Résultat |
| --- | --- |
| `c:rigidbody` | Objets possédant un Rigidbody, y compris désactivé |
| `c:"Box Collider"` | Type ou nom de composant, espaces entre guillemets |
| `comp:camera`, `has:camera` | Alias du préfixe `c:` |
| `c:Hero` | Nom/ID d'une instance de script ou nom de fichier du projet |
| `t:Enemy`, `tag:Enemy` | Tag |
| `l:Units`, `layer:Units` | Layer ; absence de layer = Default |
| `p:mass`, `p:mass=7` | Présence d'un champ stocké ou valeur scalaire exacte |
| `c:rigidbody t:Enemy l:Units p:mass=7 Needle` | Intersection de tous les filtres et du texte libre |

Sans préfixe reconnu, le filtre nom/groupe/tags conserve sa recherche historique par sous-chaîne. Les noms de composants et leurs alias sont insensibles à la casse et aux accents. Les valeurs de propriétés sont comparées en texte, sans exécuter d'expression. Les caches `runtime` et champs privés `_…` sont exclus des filtres de propriétés.

La portée est **la scène/document actuellement affiché**, sur toutes ses entités, même hors écran ou dans un parent/groupe replié. Les parents non correspondants restent visibles comme contexte ; le compteur compte uniquement les correspondances directes, affichées en gras. Les groupes et branches s'ouvrent temporairement sans changer leurs préférences. Les commandes de repli sont désactivées pendant le filtre.

Entrée sélectionne le premier résultat réel, pas son parent de contexte. Les flèches utilisent l'ordre logique filtré, y compris quand le premier enfant est exclu. Échap ou l'action « Effacer le filtre » restaure l'arbre. Le changement de projet/scène/dimension efface la requête transitoire ; elle n'est pas écrite dans les données du projet.

Le catalogue couvre les déclarations 2D et 3D : des données héritées d'un autre mode restent donc trouvables. S'y ajoutent les composants plats historiques, les listes de scripts/instances typées et les IDs de composants déclarés par un plugin manquant. Les composants supprimés conservés dans les anciens projets restent trouvables par leurs identifiants historiques. Trouver ces données n'active aucun comportement ni backend et ne prouve pas leur compatibilité runtime.

## Actualisation et conservation des données

Le matcher compile les types candidats, puis lit les propriétés et présences actuelles à chaque passage. Les mises à jour de résultats suivent les notifications UI ; aucun balayage supplémentaire à chaque frame de Play n’est ajouté. Il ne compile ni n'exécute les scripts. Les résultats directs participent à l'invalidation du cache de présentation de la Hierarchy : ajout/retrait, Undo/Redo, changement de valeur, nom de fichier et version du registre sont pris en compte sans devoir changer la requête.

La projection itérative d'ED.UI.01 garde les ancêtres et l'ordre logique. Le DOM reste virtualisé sur la taille du document, même si le filtre ne retourne qu'un résultat. Aucun changement de format durable, renderer, simulation, importateur, exporteur, API de script ou backend ; aucun effacement de stockage. Le manifeste ajoute les modules utilisés par l'éditeur et le bundle joueur généré n'est pas modifié.

## Mesures comparatives du prédicat

Même liste de définitions 3D, mêmes objets et requête `c:rigidbody t:enemy l:units p:mass=1` ; cinq répétitions, médianes en ms. « Initial » inclut compilation et premier parcours, « répété » est un second parcours du même matcher. Les IDs obtenus sont comparés à l'intersection attendue ; le document reste strictement identique après chaque variante.

| Objets | Résultats | Initial prototype → intégré (ms) | Répété prototype → intégré (ms) |
| ---: | ---: | ---: | ---: |
| 100 | 1 | 0,44 → 0,41 | 0,39 → 0,13 |
| 500 | 1 | 1,08 → 0,84 | 0,99 → 0,98 |
| 1000 | 1 | 2,82 → 0,57 | 2,32 → 0,45 |
| 5000 | 5 | 11,98 → 1,53 | 9,13 → 1,17 |
| 10000 | 9 | 32,00 → 2,08 | 28,49 → 1,71 |

Ces mesures comparent le **prototype existant** au matcher intégré, sans DOM ni rendu. Le cache du prototype reconstruisait encore la liste des composants à chaque objet ; le nouveau chemin précompile les définitions candidates et lit les données actuelles. Il ne s'agit pas d'une comparaison des FPS des deux éditeurs.

## Parcours navigateur aux cinq volumes

Requête `c:rigidbody`, trois répétitions, médianes en ms. Fixture : objets neutres masqués dans l'éditeur et en jeu, un cinquième avec Rigidbody désactivé, une branche parent/enfant. Le masquage réduit volontairement le coût graphique pour observer le filtre ; ces temps ne représentent pas CENDRE-01 avec ses modèles visibles.

| Mode | Objets | Temps synchrone (ms) | Retour + 2 rAF (ms) | DOM monté |
| --- | ---: | ---: | ---: | ---: |
| 2D | 100 | 13,40 | 27,50 | 281 |
| 2D | 500 | 9,60 | 38,60 | 503 |
| 2D | 1000 | 7,70 | 34,00 | 503 |
| 2D | 5000 | 17,30 | 51,60 | 503 |
| 2D | 10000 | 50,70 | 124,90 | 503 |
| 3D | 100 | 21,70 | 175,50 | 281 |
| 3D | 500 | 10,80 | 103,90 | 503 |
| 3D | 1000 | 16,00 | 94,40 | 503 |
| 3D | 5000 | 39,10 | 115,90 | 503 |
| 3D | 10000 | 33,60 | 133,60 | 503 |

DOM = descendants de `#objects`. Le délai à deux rAF inclut les notifications des autres panneaux, le layout et le rendu de la scène, et n'est pas un événement de présentation GPU. Les données brutes contiennent les trois échantillons, le nombre exact de lignes montées et le compteur de résultats. À 10 000 objets, le filtre conserve 2 000 correspondances directes et monte 38 lignes, avec leur contexte selon la position affichée.

## Vérifications exécutées

- [Parcours navigateur et données brutes](browser-report.json) : **81 contrôles PASS**.
- [Régression Hierarchy et fixtures anciennes](hierarchy-regression.json) : **43 contrôles PASS**.
- [Benchmark comparatif](predicate-benchmark.json) : IDs identiques à l'intersection attendue, données inchangées, cinq volumes et cinq répétitions.
- [Tests ciblés](unit-tests.log) : **114/114 PASS**, notamment grammaire, données actuelles, composants hérités, tags, registre, Add Component, sélections, Inspector multiple et fichiers générés.
- [Typecheck](typecheck.log) : PASS. `git diff --check` : PASS.

Les parcours couvrent les cinq volumes en 2D et 3D ; données identiques avant/après recherche ; enfant sous parent replié et préférences conservées ; premier résultat par Entrée ; navigation sautant les frères exclus ; sélection par plage hors écran ; filtres combinés ; aucun résultat et remise à zéro ; ajout/retrait ; Undo/Redo ; modification de valeur sans changer la requête ; script désactivé et renommage du fichier ; installation/retrait de schéma ; plugin absent ; Play/Stop et restauration exacte ; sauvegarde, actualisation/réouverture et aller-retour entre projets.

La régression séparée réutilise de vraies anciennes scènes 2D/3D, attend le décodage de leurs GLB, vérifie la conservation des données après rendu, puis effectue un véritable export JSON et réimport. Les résultats de l'ancienne campagne ED.UI.01 ne sont pas remplacés.

Environnement : Chromium 158.0.8127.0 headless Linux, SwiftShader, 1440 × 900, sans ralentissement CPU artificiel ; Node et architecture du benchmark sont enregistrés dans le JSON. Les requêtes externes sont bloquées ; les miniatures décoratives absentes du checkout partiel ne sont pas une certification du Store. Les timings sont indicatifs pour cet environnement, sans intervalle de confiance statistique.

## Références UX et choix

- [Unity 2023.2 — Search the current Scene](https://docs.unity3d.com/cn/2023.2/Manual/search-scene.html) : recherche sur tous les objets de la scène, sélection du GameObject et sous-filtres. Le préfixe WarLike `c:` distingue le composant ; `t:` reste le tag du prototype existant. Ce lot ne prétend pas reproduire toute la syntaxe du fournisseur Unity.
- [Godot stable — EditorSettings, hide_filtered_out_parents](https://docs.godotengine.org/en/stable/classes/class_editorsettings.html#class-editorsettings-property-docks-scene-tree-hide-filtered-out-parents) : la présence des parents de contexte est un choix explicite. Ici, ils restent visibles, le nombre de correspondances est séparé et leurs préférences ne sont pas réécrites pendant la recherche.

La priorité est de retrouver le bon objet sans perdre ses données ni sa sélection, de limiter les lignes montées et d'éviter les résultats périmés. Aucun benchmark Unity/Godot natif ni migration Godot achevée n'est revendiqué.

## Reproduction et limites

```sh
node --test tests/component-search.test.mjs tests/component-picker-parity.test.mjs tests/add-component-menu-order.test.mjs tests/component-menu-look-rotation.test.mjs tests/hierarchy-virtualization.test.mjs tests/hierarchy-selection.test.mjs tests/editor-hierarchy-commands.test.mjs tests/object-tag-groups.test.mjs tests/component-registry.test.mjs tests/plugin-components.test.mjs tests/inspector-model.test.mjs tests/inspector-reactivity.test.mjs tests/inspector-multiple-model.test.mjs tests/legacy-editor-layout-migration.test.mjs tests/ci-generated-files.test.mjs
npm run typecheck
node scripts/bench-component-search.mjs
WARLIKE_CHROMIUM=/chemin/chromium node scripts/test-component-search-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI_SKIP_BENCH=1 ED_UI_COUNTS=1000 ED_UI_OUTPUT=docs/validation/ed-ui04 ED_UI_REPORT=hierarchy-regression.json node scripts/test-hierarchy-virtualization-browser.mjs
```

Les scènes non ouvertes, les projets externes et le contenu du Store ne sont pas parcourus. Le texte source d'un script n'est pas analysé pour en déduire une classe : seuls les noms/IDs et métadonnées disponibles sont recherchés. Les valeurs par défaut synthétisées et les graphes profondément imbriqués ne sont pas couverts par `p:`. Les champs privés restent conservés dans les données, mais exclus de ce filtre. Les objets imbriqués non déclarés comme composants ne sont pas automatiquement transformés en types ; leurs champs racines restent retrouvables par `p:`.

Le moteur historique reste propriétaire de Play ; les deux contextes Godot distincts ne sont pas certifiés. Les autres limitations de performance globale d'ED.UI.01 restent applicables. Aucune PR ouverte, aucune fusion, aucune modification de la branche de l'autre auteur.

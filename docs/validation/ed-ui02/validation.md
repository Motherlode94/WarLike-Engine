# ED.UI.02 — Inspector différentiel

14 décembre 2026. Lot commencé après la certification UI d'ED.UI.01. Référence publiée ED.UI.01 : `2f03edd310cbdd1570f8f2906c2c81c9cd228ca1`. Le commit local de référence `5a0146d1944d5f6b665877d963b4fe5295274e00` possède exactement le même arbre Git : `1f14cf26dbee43d790277959df36889ec63ef17a`.

## Résultat

- Les notifications synchrones de l’Inspector sont regroupées dans une passe au prochain rAF. La Hierarchy conserve ses lignes lorsque ses propriétés visibles et ses propriétaires sont inchangés ; sa projection reste immédiate pour qu’un rafraîchissement différé ne ramène pas le scroll sur la sélection. Un remplacement de propriétaire pendant une saisie réassocie immédiatement les callbacks. Sans changement de données ou de dépendances, aucun composant n'est reconstruit.
- Les propriétés liées actualisent leurs contrôles existants. Une modification non liée mais connue reconstruit sa carte ou sa section ; les remplacements d'objets réassocient les callbacks aux données actuelles.
- Le focus, la sélection du texte, le brouillon non validé, la validité personnalisée et le défilement sont conservés. Une sélection différente n'hérite pas du brouillon précédent ; un remplacement par l'historique utilise les valeurs restaurées.
- Pendant Play, une relecture périodique à cinq Hz suit les changements sans notification, indépendamment du tick de simulation ; les notifications explicites suivent le regroupement par rAF. Les champs Transform, composants, valeurs et erreurs des scripts se mettent à jour sans reconstruction intégrale sur les parcours testés. Les caches `runtime` et `_…` n'invalident pas la structure d'édition ; leurs valeurs visibles sont lues par les bindings.
- Le filtre recalcule les cartes présentes après une actualisation partielle. Les menus de composants, états mixtes, verrouillage, Debug, diagnostics, prefabs et options « Garder après Stop » suivent leurs dépendances. Les changements de version du registre des composants invalident aussi les menus et schémas de l’Inspector.
- Une lecture de binding qui échoue laisse une erreur explicite sur le contrôle, continue les autres lectures, puis rétablit l'aide initiale après récupération.

Aucun changement de schéma durable, de backend, de renderer, de physique ou de script de projet. Le manifeste ajoute le nouveau module UI ; aucun `player.bundle.js` généré n'est commité.

## Mesures comparatives

Médianes de trois rafales de 30 notifications identiques, sur 100 objets simples visibles. Temps en ms ; « retour + 2 rAF » inclut aussi Hierarchy, layout et rendu de la scène, et n'est donc pas un temps isolé de l'Inspector.

| Mode | Reconstructions complètes par rafale, avant → après | Traitement synchrone, avant → après | Retour + 2 rAF, avant → après |
| --- | ---: | ---: | ---: |
| 2D | 30 → 0 | 2193,9 → 9,7 | 2249,6 → 38,3 |
| 3D | 30 → 0 | 1549,3 → 9,8 | 1615,8 → 640,3 |

Chaque rafale après modification produit une seule passe sans changement, mesurée avec les compteurs d'Inspector et un MutationObserver sur sa barre racine. Le document reste identique avant/après les rafales. Ces mesures n'établissent ni une latence maximale universelle ni une amélioration des FPS du renderer.

## Vérifications exécutées

[Parcours navigateur et mesures brutes](browser-report.json) : **65 contrôles PASS**, Chromium 158.0.8127.0 headless Linux, SwiftShader, 1440 × 900, sans ralentissement CPU artificiel. Avant : onze modules UI servis depuis ED.UI.01 ; après : fichiers de ce lot. Même fixture et même navigateur, variantes et modes exécutés séquentiellement, trois échantillons par cas. Les médias décoratifs absents du checkout partiel le sont dans les deux variantes ; aucune requête JavaScript échouée ni erreur navigateur non interceptée n'est acceptée.

Parcours testés en 2D et 3D : identité DOM des champs, changement scalaire et remplacement d'un composant, callbacks après remplacement, focus/texte/caret/scroll, édition multiple, Undo/Redo et nouvelle édition après historique, verrouillage, Debug, scripts WarScript et JavaScript réellement exécutés dans Play, actualisation sans notification, conservation/oubli après Stop, restauration exacte du document d'édition, sauvegarde puis actualisation et réouverture. En 2D : mode conditionnel de Camera et activation/désactivation de l'outil Collider. Le test approuve les deux scripts de test dans le dialogue de confiance normal ; aucun contrôle de sécurité runtime n'est désactivé.

[Régression Hierarchy et fixtures anciennes](hierarchy-regression.json) : **43 contrôles PASS**. Sélection, plage hors écran, reparentage à la souris, recherche, création/duplication/suppression, Undo/Redo, sauvegarde/réouverture et Play/Stop à 1 000 objets dans les deux modes, puis groupes et anciennes fixtures 2D/3D avec export et réimport. Les GLB référencés des fixtures sont réellement chargés avant comparaison. Voir le statut et les contrôles exacts du rapport.

[Tests ciblés](unit-tests.log) : **65/65 PASS**, notamment invalidation par valeur/type/référence, callbacks devenus obsolètes, cache runtime, champs mixtes, composants, histoire de sélection, commandes Hierarchy, prefabs, migrations de disposition legacy et règles des fichiers générés. [Typecheck](typecheck.log) : PASS. `git diff --check` : PASS.

## Reproduction

```sh
node --test tests/inspector-reactivity.test.mjs tests/inspector-model.test.mjs tests/generic-component-inspector.test.mjs tests/inspector-folds.test.mjs tests/inspector-component-dependencies.test.mjs tests/unity-hierarchy-inspector-density.test.mjs tests/typed-inspector-sockets.test.mjs tests/web-scripts.test.mjs tests/legacy-editor-layout-migration.test.mjs tests/hierarchy-virtualization.test.mjs tests/hierarchy-selection.test.mjs tests/editor-hierarchy-commands.test.mjs tests/prefab-hierarchy-inspector.test.mjs tests/ci-generated-files.test.mjs
npm run typecheck
WARLIKE_CHROMIUM=/chemin/chromium node scripts/test-reactive-inspector-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI_SKIP_BENCH=1 ED_UI_COUNTS=1000 ED_UI_OUTPUT=docs/validation/ed-ui02 ED_UI_REPORT=hierarchy-regression.json node scripts/test-hierarchy-virtualization-browser.mjs
```

Sur le checkout local de mesure, `ED_UI02_BASELINE_REF=5a0146d1944d5f6b665877d963b4fe5295274e00` a été fourni au script comparatif ; il s'agit de l'arbre identique à la référence publiée ci-dessus. `ED_UI02_SKIP_BASELINE=1` permet un parcours après modification seul. Le navigateur provient du paquet temporaire `@sparticuz/chromium`, sans dépendance ajoutée au dépôt.

## Limites et règles

La reconstruction complète reste volontaire pour un changement de sélection/contexte, Play/Stop, schéma, composant ajouté/retiré, données inconnues ou dépendances générales du projet. Les collections sont suivies comme unités ; leur modification peut reconstruire la section entière. Une demande explicite `warlike:inspector-refresh-request` invalide la présentation. Le suivi des références parcourt encore les entités et la configuration du projet ; ce lot ne rend pas tous les coûts constants et ne certifie pas toutes les extensions, toutes les erreurs de stockage ni tous les projets historiques.

Les anciennes fixtures exécutées et les données inconnues de la fixture récente sont conservées. Aucune clé de projet ou de sauvegarde n'est effacée. Les vérifications Scene/Game concernent le backend historique : Play clone le document et Stop le restaure ; la séparation des deux contextes Godot reste à certifier dans son chantier architectural. Les mauvais FPS globaux à 10 000 objets mesurés dans ED.UI.01 restent une limite du rendu logiciel, non résolue par ce lot.

ED.UI.03 à ED.UI.10 font l'objet d'un audit séparé avant toute nouvelle implémentation. Aucune PR ouverte, aucune fusion ni modification de `main`.

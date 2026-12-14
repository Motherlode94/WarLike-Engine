# ED.UI.03 — Édition simultanée de plusieurs objets

Base publiée : ED.UI.02, `5f6905031346107f38d753c64707d2e3f8a2cca8`. La référence locale `4b413a886de46e41fcbaaa59c7c7bf6b5d13cb82` possède le même arbre Git, `2d825a5a86a513e36f003a2c36314c4cd33fb910`. Branche dédiée : `feat/ed-ui03-multiple-editing`. Aucun changement direct de main ni PR.

## Audit avant modification

L'édition multiple existait déjà : propriétés scalaires communes, état mixte, copie depuis l'un des objets sélectionnés, ajout/réinitialisation/retrait de composants, verrouillage et historique. Sources : `js/ui/inspector-window.js`, `js/core/inspector-model.js`, `js/core/local-transform-editor.js`. L'[audit ED.UI.03–10](https://github.com/Motherlode94/WarLike-Engine/blob/cbbca0df70a6c264df5b8c0756d31ac831e1ce21/docs/validation/editor-ui/audit-ed-ui03-10.md) précède ce lot.

Défauts reproduits : l'Inspector multiple écrivait les coordonnées monde alors que l'Inspector individuel employait les coordonnées locales pour les enfants ; les actions de composants pouvaient réussir sur le premier objet puis échouer sur le suivant ; les schémas des extensions n'étaient pas validés par le chemin multiple. Les sélecteurs de copie créaient aussi toutes leurs options, même cachés.

## Changements

- Lectures de Transform sur des copies de travail, sans normalisation persistante du document simplement en affichant l'Inspector. Les références aux composants, scripts, assets et données inconnues sont conservées.
- Positions et rotations selon le même espace d'édition que le chemin individuel, y compris les pivots centre/sol des maillages racines et les décalages de Bone Socket. Parents traités avant leurs enfants, indépendamment de l'ordre de sélection. Les sous-arbres nécessaires réutilisent les opérations d'authoring existantes.
- Champs Scale et dimensions ; maintien du pivot 2D personnalisé. Le contrat historique des dimensions 3D est conservé : redimensionner un parent multiplie aussi les décalages locaux stockés des enfants. Ce comportement est signalé dans l'interface et testé ; ce n'est pas une nouvelle représentation du Transform Godot.
- Calcul puis validation de tout le lot avant écriture. Un échec conserve les objets d'origine et ne crée aucune entrée d'historique. Une réussite modifie les objets actuels et produit une seule entrée Undo/Redo.
- Ajout, réinitialisation et retrait de composants préparés ensemble, avec leurs dépendances et des valeurs par défaut indépendantes. Les schémas d'extensions et les masses positives sont vérifiés avant une édition scalaire.
- Contrôle du contexte, de la sélection et des références actuelles avant chaque écriture. Un champ périmé ne peut pas réappliquer sa valeur après Undo, dans une nouvelle sélection ou dans un autre projet réutilisant les mêmes IDs. L'édition multiple reste désactivée pendant Play.
- Réutilisation de l'actualisation différentielle d'ED.UI.02 ; sections Transform/composants actualisées séparément, focus et brouillons conservés par son contrôleur. La comparaison des valeurs de Transform tolère uniquement le bruit numérique inférieur ou égal à `1e-7` ; elle ne réécrit pas les données pour les arrondir. Les propriétés ordinaires gardent leur comparaison existante.
- Options « Utiliser la valeur de… » remplies à la première focalisation/interaction ; requête d'ajout de composants conservée pendant une reconstruction de l'Inspector.

Une matrice locale 3D avec cisaillement conserve son bloc linéaire quand sa position change. La rotation multiple de ce cas est indisponible avec une explication, plutôt que de perdre le cisaillement par décomposition. Les champs non concernés restent accessibles.

## Comparaison fonctionnelle

Fixture : parent et enfant sélectionnés, petit-enfant non sélectionné. Saisir Position X = 64 unités de scène, soit 1 m dans le champ 3D. Le parent obtient bien 64 dans les deux versions, mais la coordonnée locale de l'enfant était erronée auparavant.

| Mode | Position locale X enfant avant → après | Position locale X petit-enfant attendue | Avant → après |
| --- | ---: | ---: | ---: |
| 2D | -16 → 64 | 48 | 176 → 48 |
| 3D | -16 → 64 | 24 | 24 → 24 |

Ces chiffres respectent les conventions historiques différentes des Transform 2D/3D. Les instantanés attendus/réels figurent dans [browser-report.json](browser-report.json).

## Mesures comparatives

| Mode | DOM Inspector avant → après | Traitement synchrone (ms) | Retour + 2 rAF (ms) |
| --- | ---: | ---: | ---: |
| 2D | 752 → 164 | 1,5 → 4,6 | 28,7 → 41,8 |
| 3D | 1165 → 182 | 1,9 → 4,7 | 303,6 → 454,0 |

100 objets simples racines, tous sélectionnés ; trois modifications successives de Position X, médianes. DOM = descendants de `#properties`, pas la page entière. Le retour à deux rAF inclut Hierarchy, layout et rendu de scène : ce n'est pas une mesure isolée de l'Inspector ni une preuve de cadence GPU. Le calcul fiable et la validation du lot ajoutent du travail synchrone ; aucune amélioration de tous les temps ou des FPS n'est revendiquée.

1 000 objets sélectionnés après modification : **164 éléments DOM en 2D, 182 en 3D** avant ouverture d'une liste de copie. Ouvrir cette liste monte volontairement ses options pour les objets de la sélection. Les champs de références de composants conservent leurs listes existantes : le nombre n'est pas borné pour toute combinaison arbitraire de composants.

## Validation

- [Comparaison et parcours ED.UI.03](browser-report.json) : **66 contrôles PASS**, incluant la reproduction des défauts dans la version précédente.
- [Régression Hierarchy et fixtures anciennes](hierarchy-regression.json) : **43 contrôles PASS**.
- [Régression ED.UI.02](inspector-regression/acceptance-report.json) : **61 contrôles PASS**. Ce parcours après modification ne sert pas à remplacer les mesures comparatives publiées pour ED.UI.02.
- [Tests ciblés](unit-tests.log) : **101/101 PASS**, dont 25 tests du nouveau modèle multiple.
- [Typecheck](typecheck.log) : PASS. `git diff --check` : PASS.

Les parcours navigateur comprennent : parents/enfants, valeurs locales, copie depuis un enfant, rotation et Scale, refus de valeurs invalides, une entrée Undo/Redo par lot et nouvelle édition après historique, composants et dépendances, verrouillage, contrôles détachés, Play en lecture seule, Stop exact, sauvegarde/actualisation/réouverture et aller-retour entre projets avec IDs réutilisés. Deux anciens projets 2D/3D sont également importés, rendus, exportés réellement en JSON puis réimportés dans la régression Hierarchy.

Environnement : Chromium 158.0.8127.0, headless Linux, SwiftShader, viewport 1440 × 900, sans ralentissement CPU artificiel. Requêtes externes bloquées. Le checkout partiel ne contient pas les médias décoratifs du Project Browser ; ces absences sont communes aux variantes. Le moteur, les options du navigateur et les fixtures de mesure sont identiques ; avant, seul `inspector-window.js` vient d'ED.UI.02. Les scripts écrivent leurs preuves dans le dossier du lot ; les rapports originaux d'ED.UI.01/02 ne sont pas remplacés.

## Références UX

| Référence officielle | Critère retenu ici |
| --- | --- |
| [Unity, Inspect items](https://docs.unity3d.com/ja/current/Manual/InspectorItems.html) : composants communs, indication des valeurs différentes et copie de la valeur d'un objet sélectionné. | Conserver ces parcours déjà présents et corriger les espaces de coordonnées ; éviter de créer une seconde interface d'édition multiple. |
| [Godot, Inspector Dock](https://docs.godotengine.org/en/stable/tutorials/editor/inspector_dock.html) : propriétés regroupées, filtre, copie de propriétés et indépendance explicite des sous-ressources. | Réutiliser les sections et filtres ; préparer des composants par objet sans partager accidentellement leurs nouvelles valeurs par défaut. Cela ne certifie pas tous les parcours de ressources Godot. |
| [Godot, EditorUndoRedoManager](https://docs.godotengine.org/en/stable/classes/class_editorundoredomanager.html) : actions associées à un contexte d'édition et histoires de scènes. | Une action pour le lot, refus des callbacks périmés et test d'un autre projet avec mêmes IDs. L'historique WarLike existant est conservé ; son organisation n'est pas remplacée par celle de Godot. |

Les priorités sont une action prévisible, une erreur explicite sans édition partielle, la conservation de la saisie et des données, puis la réduction du DOM. Aucun benchmark Unity/Godot natif ni parité complète n'est revendiqué.

## Reproduction et limites

```sh
node --test tests/inspector-multiple-model.test.mjs tests/inspector-reactivity.test.mjs tests/inspector-model.test.mjs tests/local-transform-editor.test.mjs tests/transform-hierarchy-unity.test.mjs tests/inspector-component-dependencies.test.mjs tests/generic-component-inspector.test.mjs tests/inspector-folds.test.mjs tests/typed-inspector-sockets.test.mjs tests/hierarchy-virtualization.test.mjs tests/hierarchy-selection.test.mjs tests/legacy-editor-layout-migration.test.mjs tests/ci-generated-files.test.mjs
npm run typecheck
WARLIKE_CHROMIUM=/chemin/chromium node scripts/test-multiple-inspector-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI_SKIP_BENCH=1 ED_UI_COUNTS=1000 ED_UI_OUTPUT=docs/validation/ed-ui03 ED_UI_REPORT=hierarchy-regression.json node scripts/test-hierarchy-virtualization-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI02_SKIP_BASELINE=1 ED_UI02_OUTPUT=docs/validation/ed-ui03/inspector-regression node scripts/test-reactive-inspector-browser.mjs
```

Sur le checkout local de mesure, `ED_UI03_BASELINE_REF=4b413a886de46e41fcbaaa59c7c7bf6b5d13cb82` est fourni au premier script et `ED_UI02_BASELINE_REF=5a0146d1944d5f6b665877d963b4fe5295274e00` au dernier. Les références publiées par défaut désignent les mêmes arbres. Le navigateur provient du paquet temporaire `@sparticuz/chromium`, sans nouvelle dépendance du dépôt.

Les listes, graphes, scripts et composants C# restent en sélection individuelle et le message de l'Inspector le rappelle. Ce lot ne certifie pas toutes les extensions, toutes les matrices singulières, les très profondes hiérarchies en édition multiple, ni les tableaux volumineux. Les snapshots d'historique et les copies de travail restent proportionnels aux données ; l'ouverture d'une liste de copie reste proportionnelle à la sélection.

Aucun schéma durable, renderer, simulation, importateur, backend ni API de script n'est modifié. Aucun effacement de stockage. Les tests Play/Stop concernent le backend historique et ne certifient pas les contextes Godot distincts de WL-GODOT-001. ED.UI.04–10 restent à leur stade d'audit, sans nouvelle implémentation dans ce lot.

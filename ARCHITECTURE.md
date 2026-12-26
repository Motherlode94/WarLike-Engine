# Architecture WarLike Engine + WarLike Editor — un seul dépôt

**Direction active (13 décembre 2026) — WL-GODOT-001.** Godot est le backend cible de Scene et Game ; le runtime Web historique reste le backend effectivement disponible tant que la migration n'est pas certifiée. Le [référentiel Unity historique](docs/unity-6000-6-web-architecture.md) reste utile pour les contrats de compatibilité des scripts et des composants, et non comme objectif de reproduction du moteur.

Pour l'état actuel du code, module par module : [guide du moteur](docs/engine-guide.md) et [guide de l'éditeur](docs/editor-guide.md). Tous les documents sont classés dans l'[index](docs/README.md).

## Architecture cible : WarLike + Godot

WarLike conserve le document canonique versionné et l'interface d'authoring. Un bridge transforme ce document en scene tree Godot ; le runtime Godot embarqué fournit le rendu et la simulation. Scene et Game disposent de contextes distincts ; Play clone l'état d'édition et Stop ne réécrit pas le document. Toute modification d'authoring passe par les commandes WarLike et leur historique.

Le bridge doit conserver les identifiants, les références d'assets, les transformations locales et mondiales, les unités et conventions d'axes historiques. Les conversions doivent être explicites et testées, en particulier parent/enfant, pivots, échelles et rotations. Les événements runtime sont transmis aux scripts via un contrat versionné ; aucun double tick ou double propriétaire du Transform.

Le prototype Web doit établir la viabilité du moteur Godot embarqué, pas supposer que l'éditeur natif est intégrable tel quel. Vérifier WebAssembly, WebGL, exigences d'isolation éventuelles, communication JS/Godot, hébergement, import GLB et export. WarScript et WarNode restent des API WarLike ; leurs anciens scripts ne sont pas assimilés à du C# Godot natif.

### Feuille de route Godot (26 décembre 2026, lots non certifiés)

Décision du propriétaire : WarLike garde l'interface, le docking, la Hierarchy, l'Inspector, les GameObjects et composants, les assets, la sérialisation, WarScript et WarNode. Godot embarqué fournit le viewport Scene 2D et 3D, le rendu, la physique et l'exécution. Un seul hôte Godot générique construit les scènes à l'exécution depuis les documents WarLike : aucun fichier de scène Godot propre à un projet. Godot 4.7.2 est la version épinglée pour cette phase. Détail des écarts : [docs/godot-gap-audit.md](docs/godot-gap-audit.md).

| Lot | Objectif | Priorité |
| --- | --- | --- |
| GODOT.00 | Architecture et contrat d'intégration | P0 |
| GODOT.01 | Prototype du runtime embarqué | P0 |
| GODOT.02 | Hébergement et chargement du runtime | P0 |
| GODOT.03 | Bridge basé sur `scene-contract.js` | P0 |
| GODOT.04 | Synchronisation Hierarchy et Inspector | P0 |
| GODOT.05 | Construction des scènes 2D | P0 |
| GODOT.06 | Construction des scènes 3D | P0 |
| GODOT.07 | Play, Pause, Step et Stop | P0 |
| GODOT.08 | Mapping des composants WarLike | P0 |
| GODOT.09 | WarScript et WarNode | P0 |
| GODOT.10 | Sauvegarde et restauration | P0 |
| GODOT.11 | Export des jeux | P0 |
| GODOT.CERT.01 | Certification complète 2D et 3D | P0 |
| GODOT.12 | Guides et règles 2D | P1 |
| GODOT.13 | Édition visuelle des polygones | P1 |

#### Correspondance avec les références du 13 décembre 2026

L'ancien tableau numérotait les mêmes numéros autrement. Les documents, branches et PR antérieurs au 26 décembre 2026 emploient les anciennes références.

| Ancienne référence | Ancien contenu | Référence actuelle |
| --- | --- | --- |
| GODOT.00 | Règles et architecture | GODOT.00 |
| GODOT.01 | Prototype Godot Web isolé | GODOT.01 |
| GODOT.02 | Bridge versionné | GODOT.03 |
| GODOT.03 | Scene View : sélection, picking, gizmos, caméra, Undo | GODOT.04, GODOT.05, GODOT.06 |
| GODOT.04 | Game View : Play / Stop, input, export Web | GODOT.07, GODOT.11 |
| GODOT.05 | Hiérarchie et Transform | GODOT.03, GODOT.04 |
| GODOT.06 | GLB, textures, matériaux, budgets mémoire | GODOT.06 |
| GODOT.07 | Navigation, physique, collisions | GODOT.08 |
| GODOT.08 | Animator, squelettes, Bone Socket | GODOT.08 |
| GODOT.09 | Adaptateurs WarScript / WarNode | GODOT.09 |
| GODOT.10 | Migration réversible, compatibilité des projets | GODOT.10 |
| GODOT.11 | Certification | GODOT.CERT.01 |
| « GODOT03 », « godot02 », « gd03 » (`docs/godot-scene-lifecycle.md`, `docs/gdscript-parser.md`, branches `godot/…` et `gdscript/…`) | Ordre des rappels et analyseur GDScript dans WarScript | Hors feuille de route : travail WarScript déjà fusionné, à réutiliser dans GODOT.09 |

Le passage de chaque lot nécessite des preuves reproductibles. Ne pas supprimer le backend historique ni basculer les projets par défaut avant certification et décision du propriétaire. La limite des PR et les corrections P0 restent en vigueur. Les priorités structurelles ci-dessous décrivent les preuves du backend historique ; leur état ne constitue pas une certification du backend Godot.

## Frontière entre les modules

- **WarLike Engine (runtime)** : scène canonique, GameObject/Component, Transform, moteur de rendu, physique, animation, scripts, input, audio, UI du joueur, sauvegardes. **Inclus dans Play et export.**
- **WarLike Editor (authoring)** : Scene View, Hierarchy, Inspector, Project Browser, importeurs, gizmos, Timeline/Animator Editor, WarNode visuel, Console, débogueur, build, panneaux dockables. **Exclu du jeu exporté.**
- **Contrats communs** : modèles de données versionnés, composants typés, identifiants stables, commandes/Undo, sérialisation, API gameplay. **L'Editor peut dépendre de l'Engine ; l'Engine ne doit pas importer l'Editor.**
- **Dépôt GitHub** : `Motherlode94/WarLike-Engine`, sans nouveau dépôt pour WarLike Editor.

## Chemins existants à préserver

| Chemin | Rôle constaté |
| --- | --- |
| `index.html`, `css/`, `js/ui/` | Application et interface de création, panneaux |
| `js/editor.js`, `js/core/state.js`, `js/core/input.js` | Entrée de l'éditeur, état et commandes |
| `js/core/scene.js`, `js/core/scene-graph-v2.js` | Structures de scène ; unification à poursuivre |
| `js/core/viewport-3d.js` (+ `viewport-3d-renderer.js`, `-game-flow.js`, `-picking.js`, `-editor-camera.js`, `-shared.js`, `-runtime.js`), `js/core/gizmos-3d.js` | Vue 3D (assemblée de quatre parties) et outils de manipulation |
| `js/core/rapier-physics-3d.js`, `js/assets/real-models-3d.js` | Physique et ressources GLB |
| `csharp/` | C# natif et bridge local ; non portable tel quel en export Web |
| `js/runtime/player.bundle.js` | Lecteur des jeux exportés, un seul fichier minifié (généré par `npm run build:runtime`, ne pas modifier) |
| `tests/`, `scripts/` | Vérifications et outils de build |
| `docs/` | Références techniques et limitations |

La réorganisation future éventuelle en `packages/runtime`, `packages/editor` et `packages/contracts` constitue **une cible**, pas la structure actuelle. Éviter toute migration massive sans plan de compatibilité et tests.

## Priorités structurelles

Une priorité est cochée quand les tests navigateur qui la valident existent, tournent en CI (workflow indiqué) et couvrent tout son énoncé. Chaque case non cochée dit ce qui manque. Le gel WL-SCOPE-001 est levé quand les six sont cochées ; `tests/structural-priorities.test.mjs` vérifie ce format et les fichiers cités.

- [x] **1. Corriger le mouvement des gizmos et le lien Transform / géométrie / Collider / hiérarchie.**
  - `scripts/test-gizmo-drag-browser.mjs` (`gizmo-drag-browser.yml`), à la souris, en 2D (caméra zoomée et décalée) et en 3D (caméra inclinée) : un parent, son enfant et son petit-enfant ; déplacer sur chaque axe, tourner, mettre à l'échelle. Après chaque glisser : la poignée a suivi le pointeur, seul l'axe tiré a changé, Transform, géométrie dessinée et Collider concordent, les enfants ont suivi (rigidement, ou mis à l'échelle), l'Inspector affiche la valeur, un seul pas d'historique, Ctrl+Z et Ctrl+Y exacts ; en 3D aussi avec un parent tourné et des poignées Local ; puis sauvegarde, rechargement et réouverture.
  - Aussi : `scripts/test-gizmos-transform-browser.mjs` (`gizmos-transform-browser.yml`) pour la matrice 3D complète (deux côtés de la scène, sélection multiple en Local, aimantation 0,5 m, annulation en cours de glisser, Play/Stop, export Web) et `scripts/test-selection-manipulation-browser.mjs` (`selection-manipulation-browser.yml`) ; `tests/scene-graph-transforms.test.mjs`, `tests/local-transform-editor.test.mjs`, `tests/transform-selection-roots.test.mjs`, `tests/quaternion-euler-negative-zero.test.mjs` ; `scripts/test-editor-shortcuts-browser.mjs` (déplacement au clavier), lancé par aucun workflow.
  - Hors de ces preuves, suivis dans `docs/manipulation-audit.md` : poignée Center, rotations locales composées, aimantation aux surfaces et aux angles, gizmos sur des modèles GLB importés, vues orthographiques, échelles négatives, reparentage.
- [x] **2. Unifier document de scène, Play/Stop, Inspector, historique et sérialisation.**
  - `scripts/test-scene-history-play-browser.mjs` (`scene-history-play-browser.yml`), en 2D et en 3D : une valeur saisie dans l'Inspector fait un pas d'historique ; Ctrl+Z, Ctrl+Shift+Z et Ctrl+Y l'annulent et la rétablissent ; Play fait tomber l'objet, Stop rend exactement la scène modifiée avec le même historique et Ctrl+Z annule toujours la saisie ; sauvegardé, rechargé et rouvert, le projet contient la scène modifiée.
  - Aussi : `scripts/test-real-project-3d-browser.mjs` (`real-project-3d-browser.yml`) et `scripts/test-real-project-2d-browser.mjs` (`real-project-2d-browser.yml`), `scripts/test-scene-view-in-play-browser.mjs` (`scene-view-in-play-browser.yml`), `scripts/test-removed-components-browser.mjs` (`legacy-project-validation.yml`), `tests/play-edit-isolation.test.mjs`.
- [x] **3. Séparer sans ambiguïté les dépendances Editor des dépendances Engine au build.**
  - `tests/player-runtime-boundary.test.mjs` ; `npm run build:runtime` refuse un lecteur qui franchit `js/core/player-boundary.js` ; en navigateur, `scripts/test-runtime-acceptance-browser.mjs` (`engine-integrity.yml`) joue un export qui ne contient pas `js/editor.js`.
- [x] **4. Renforcer le rendu des GLB, Animator, physique et WarNode contre les vrais projets.**
  - `scripts/test-real-project-3d-browser.mjs` (`real-project-3d-browser.yml`), `scripts/test-real-project-imported-glb-browser.mjs` (`real-project-imported-glb-browser.yml`), `scripts/test-real-project-2d-browser.mjs` (`real-project-2d-browser.yml`).
- [ ] **5. Fournir des diagnostics clairs pour les fonctions non exportables, notamment C# natif.**
  - Couvert : `scripts/test-web-diagnostics-browser.mjs` (`web-diagnostics-browser.yml`) pour Play refusé et les WarScript qui appellent .NET ; `scripts/test-csharp-web-conversion-browser.mjs` (`csharp-web-conversion-browser.yml`) pour le C# natif.
  - Manque : aucun test navigateur ne montre le diagnostic des autres fonctions locales non exportables (outils Python, modules C++ / WASM natifs, LAN) quand un projet les utilise et qu'on joue ou exporte pour le Web.
- [x] **6. Conserver les anciens projets et appliquer les règles de `AGENTS.md`.**
  - `scripts/test-legacy-scene-reopen-browser.mjs` et `scripts/test-removed-components-browser.mjs` (`legacy-project-validation.yml`, 2D et 3D), `scripts/test-authoring-integrity-browser.mjs` (`engine-integrity.yml`, anciens et nouveaux projets 2D et 3D), `tests/legacy-editor-layout-migration.test.mjs`. La règle reste à appliquer à chaque PR.

### Gel des nouveaux genres (règle WL-SCOPE-001, 1er décembre 2026)

Tant que les six priorités ci-dessus ne sont pas toutes cochées, **aucun nouveau genre, kit de genre ou système de gameplay spécifique** (nouveau module `js/core/<genre>-*.js`, nouvelle démo, nouveau HUD de genre) n'est ajouté. Sont autorisés : corrections de bugs dans les genres existants, tests, réduction de code, et travaux qui servent directement une priorité structurelle. Le détail et la procédure de levée du gel sont dans `AGENTS.md`.

### État du découpage (1er décembre 2026)

- **Lecteur séparé** : `play.html` et les jeux exportés démarrent par `js/runtime/bootstrap.js`, qui utilise `initRuntime3d()` (`js/core/viewport-3d-runtime.js`) : rendu et déroulement du jeu, sans caméra d'édition, gizmos ni sélection d'éditeur. Les catalogues de modèles 3D sont chargés à la demande (`ensureBundledModels()`), et les jeux exportés reçoivent un seul fichier minifié `js/player.bundle.js` produit par esbuild (`npm run build:runtime`).
- **`init3d()` découpé** : `viewport-3d-renderer.js` (WebGL, shaders, maillages), `viewport-3d-editor-camera.js` (navigation de la Scene View), `viewport-3d-picking.js` (rayons, accroche, sélection) et `viewport-3d-game-flow.js` (Play, caméras de jeu, armes, physique). `viewport-3d.js` les assemble.
- **Frontière Editor / Engine au build** : une seule définition, `js/core/player-boundary.js` (modules d’édition interdits, modules au nom « editor » que le jeu utilise vraiment avec leur raison, éléments de la page d’éditeur que le moteur peut lire de façon optionnelle). `npm run build:runtime` refuse d’écrire un lecteur qui la franchit : d’abord sur le parcours des imports (`scripts/build-player-manifest.mjs`), puis sur les modules qu’esbuild résout réellement dans `js/runtime/player.bundle.js` (`scripts/build-player-bundle.mjs`). `tests/player-runtime-boundary.test.mjs` le vérifie.
- **Vrais projets (priorité 4)** : des projets montés avec les outils du moteur, joués dans l'éditeur, arrêtés, sauvegardés, rechargés, rouverts puis exportés et rejoués dans Chromium : 3D avec GLB animé du catalogue, Animator généré, Rigidbody, WarNode et Character Controller + WarScript (`scripts/test-real-project-3d-browser.mjs`) ; 3D avec le GLB importé par l'utilisateur, IndexedDB et le bouton d'export de l'éditeur (`scripts/test-real-project-imported-glb-browser.mjs`) ; 2D avec sprite animé, Animator 2D, Rigidbody 2D, WarScript et déclencheur WarNode (`scripts/test-real-project-2d-browser.mjs`).
- **Diagnostics Web (priorité 5, premier lot)** : quand Play est refusé, chaque problème bloquant devient une ligne d'erreur de la Console (plus de boîte d'alerte limitée au premier) ; une ligne qui concerne un objet le sélectionne au clic, de même que les problèmes de « Projet & export ». Un WarScript qui nomme une API .NET (`System.IO.File…`) est une erreur avec sa ligne ; une classe qu'aucun script du projet ne définit est un avertissement, visible aussi pendant Play (`tests/web-script-diagnostics.test.mjs`, `scripts/test-web-diagnostics-browser.mjs`).
- **C# natif et jeu Web (priorité 5)** : un script C# sur un objet bloque Play Web et l'export avec une raison et une issue. Dans l'éditeur, le diagnostic dit si « Convertir et utiliser WarScript Web » (Inspector › Script C#) fonctionne ou quelle ligne l'empêche. Le C# façon Unity (`using UnityEngine;`) est vérifié par le compilateur WarScript lui-même ; le dialecte `WarLike.Runtime` garde ses règles. Le convertisseur reste hors du lecteur (`editorServices.csharpConversionHint`). Tests : `tests/csharp-web-diagnostics.test.mjs`, `scripts/test-csharp-web-conversion-browser.mjs`.
- **Typage** : `// @ts-check` sur `state.js`, `scene.js`, `physics-*.js`, `war-script-runtime.js` et `script-api-*.js` (mode strict, `tsconfig.json`) ; `viewport-3d-renderer.js` est vérifié en mode progressif (`tsconfig.progressive.json` : types et propriétés, sans `noImplicitAny` ni `strictNullChecks`, environ 300 points restants avant le mode strict). `npm run typecheck` lance les deux. Ajouter un fichier à la liste `include` de `tsconfig.json` lorsqu'il passe sans erreur.

## Validation

Exécuter et documenter au minimum `npm test`, `npm run typecheck`, `npm run test:export` et les scénarios navigateur pertinents. Une fonctionnalité présente dans le code n'est pas considérée comme validée par cette seule présence. Voir `docs/runtime-acceptance.md`.

## Historique

L'ancienne description **V0.3** ci-dessous est conservée comme référence historique, **pas comme architecture actuelle**.

---

# Architecture WarLike Engine — V0.3 (modularisation)
- `index.html` : document HTML et points d'ancrage des panneaux
- `css/style.css` : styles et responsive
- `js/editor.js` : point d'entrée sans logique métier
- `js/core/state.js` : état central de la scène
- `js/core/camera.js` : transformations écran/monde, zoom, recentrage
- `js/core/history.js` : snapshots undo/redo bornés à 80 étapes, **mémoire de session seulement**
- `js/core/scene.js` : entités, Play/Stop, JSON import/export
- `js/core/input.js` : pointeur, sélection multiple, raccourcis clavier
- `js/core/renderer.js` : rendu 2D Canvas et jeu de démonstration
- `js/ui/inspector.js` : hiérarchie et édition des propriétés
- `types/engine.ts` : interfaces TS préparatoires (non exécutées)

## Tester
Cloudflare Pages sert le dossier racine sans compilation. Le serveur doit gérer les modules ES (`type="module"`). Lors du déploiement, vérifier que `js/editor.js` et les imports relatifs renvoient HTTP 200.

## Points à compléter
Moteur Phaser complet, tests automatiques navigateur, sauvegarde cloud, assemblage des composants, TileMap, scripting et migration TypeScript avec build. Le prototype actuel ne prétend pas encore offrir ces éléments.

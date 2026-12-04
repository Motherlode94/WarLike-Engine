# WarLike Engine — guide du moteur (runtime)

> Document d'orientation rédigé le 1er décembre 2026 à partir du code de `main` (version `3.0.0-beta.8`). Il décrit **ce que le code fait aujourd'hui**, avec le fichier où le vérifier. Il ne certifie aucune fonctionnalité : la validation reste celle de [runtime-acceptance.md](runtime-acceptance.md) et des tests. Pour l'éditeur, voir [editor-guide.md](editor-guide.md) ; pour retrouver un autre document, voir l'[index](README.md).

## 1. Ce qu'est le moteur

WarLike Engine est la partie **exécutée en Play et dans le jeu exporté** : scène, objets et composants, rendu 2D et 3D, physique, animation, scripts, entrées, audio, interface de jeu et sauvegardes de progression. WarLike Editor (Hierarchy, Inspector, Project, Gizmos, fenêtres) vit dans le même dépôt mais **n'est pas embarqué dans l'export**. La règle de dépendance est fixée par [ARCHITECTURE.md](../ARCHITECTURE.md) : l'éditeur peut importer le moteur, le moteur ne doit pas importer l'éditeur.

Le moteur est une application Web statique : modules ES chargés directement par le navigateur, sans étape de compilation pour le JavaScript. Dépendances livrées dans `vendor/` : Three.js, Phaser et Rapier 3D (voir `package.json` et [EXTERNAL-ENGINES.md](EXTERNAL-ENGINES.md)).

## 2. Les trois points d'entrée

| Page | Module d'entrée | Rôle |
| --- | --- | --- |
| `index.html` | `js/editor.js` | Éditeur complet : installe les services d'édition puis démarre le même runtime pour Play. |
| `play.html` | `js/play-scene.js` | Lecteur : exécute une scène avec le runtime seul, « exactement comme Tester dans l'éditeur ». Aucun module d'édition n'est démarré. |
| `index.html` d'un jeu exporté | `js/game-build-player.js` | Lit le bloc `warlikeGameData` (format `warlike.game.v1`), enregistre les modèles embarqués puis appelle `startPlayer` de `js/runtime/bootstrap.js`. |

Les trois commencent par `import './core/safe-storage.js'` : si le navigateur refuse le stockage du site (jeu dans une iframe, données tierces bloquées), ce module installe un remplacement en mémoire pour que le jeu démarre quand même. **Tout nouveau point d'entrée doit garder cet import en premier.**

## 3. Carte du code

| Chemin | Contenu |
| --- | --- |
| `js/core/` | Le cœur : état de scène, Play, runtime, physique, rendu, animation, scripts, Blueprint, genres de jeu. Contient aussi des modules d'édition préfixés `editor-*` et le Hub de projets — la séparation Engine / Editor n'est pas encore une séparation de dossiers. |
| `js/runtime/` | Démarrage du lecteur (`bootstrap.js`), entrées joueur (`input.js`) et interfaces de jeu (`ui/` : HUD, cinématiques, profiler, météo). |
| `js/ui/` | Interface de l'éditeur uniquement. Exclu de l'export. |
| `js/assets/` | Catalogues de ressources, chargement GLB, sprites et animations. |
| `native/`, `rust/` | Sources C++ et Rust compilées en WebAssembly (requêtes 3D, pathfinding, noyau géométrique). Voir [NATIVE-BOOST.md](NATIVE-BOOST.md) et [engine-toolchain-rust-python-wgsl.md](engine-toolchain-rust-python-wgsl.md). |
| `csharp/` | Runtime .NET, bridge local et tests. **Non exécuté dans un export Web.** |
| `python/` | Serveur LAN, outils de développement et bac à sable. |
| `script-editor/` | WarScript, conversions WarScript ↔ C# et pont vers l'éditeur de code. |
| `shaders/`, `tools/` | Préversion WebGPU / WGSL (expérimental). |
| `types/` | Interfaces TypeScript vérifiées par `npm run typecheck`. |

### Modules à connaître dans `js/core/`

| Sujet | Fichiers | Document |
| --- | --- | --- |
| État de scène | `state.js`, `scene-commands.js` | [scene-commands.md](scene-commands.md) |
| Contrat de scène, hiérarchie | `scene-contract.js`, `scene-graph-v2.js`, `active-hierarchy.js` | [unity-6000-6-web-architecture.md](unity-6000-6-web-architecture.md) |
| Format de projet portable | `project-format-v2.js` | — |
| Espaces 2D / 3D | `workspaces.js` | — |
| Play / Stop | `play-session.js`, `play-cleanup.js` | [runtime-acceptance.md](runtime-acceptance.md) |
| Boucle d'exécution | `runtime-session.js`, `gameplay.js`, `game-session.js` | [shared-runtime-and-data-ports.md](shared-runtime-and-data-ports.md) |
| Composants | `component-registry.js`, `component-runtime.js`, `component-definitions.js` | [component-vs-prefab.md](component-vs-prefab.md) |
| Scripts | `war-script-runtime.js`, `web-script-runtime.js`, `web-script-sandbox.js`, `script-trust.js` | [script-languages.md](script-languages.md), [script-security.md](script-security.md) |
| Rendu 2D | `renderer.js`, `atmosphere-2d.js`, `tilemap-2d.js` | [scene-atmosphere.md](scene-atmosphere.md) |
| Rendu 3D | `viewport-3d.js`, `shadow-map-3d.js`, `environment-ibl-3d.js`, `frustum-culling-3d.js`, `instancing-3d.js` | [rendering-performance-3d.md](rendering-performance-3d.md) |
| Physique 2D | `physics-2d.js`, `physics-contact-events-2d.js` | [physics-2d.md](physics-2d.md) |
| Physique 3D | `rapier-physics-3d.js`, `collision-3d.js`, `collider-3d.js` | [RAPIER-PLAYMODE.md](RAPIER-PLAYMODE.md) |
| Animation | `animation-runtime.js`, `skeletal-animation.js`, `animator-graph.js` | [animation-studio.md](animation-studio.md) |
| Entrées | `input-actions.js`, `gameplay-input.js` | [native-gamepad.md](native-gamepad.md) |
| Export | `game-build.js`, `portable-assets.js`, `player-modules.js` | [imported-assets-and-export.md](imported-assets-and-export.md) |
| Stockage | `safe-storage.js`, `durable-storage.js`, `storage.js`, `project-storage-guard.js` | [durable-storage.md](durable-storage.md) |

## 4. La scène

### État vivant

`js/core/state.js` exporte un objet `state` unique :

- `state.entities` — la liste des objets de la scène courante ;
- `state.selected`, `state.nextId`, `state.camera` ;
- `state.playing`, `state.keys`, `state.keyPresses` pour Play.

La liste ne se remplace que par `replaceEntities(liste, raison)` ou `keepEntities(prédicat, raison)`. `state.entities = liste` reste accepté et passe par la même commande, donc validé et compté ; `sceneWrites()` indique le nombre de remplacements et le dernier module qui a écrit. Un test échoue si un fichier de `js/` réassigne directement la liste. Les modifications en place (`push`, changement d'une propriété) ne passent pas par une commande.

Tout changement visible se signale par `notify()`, qui émet l'événement `warlike:change` sur `document`.

### Deux espaces de travail

`js/core/workspaces.js` garde une scène 2D et une scène 3D indépendantes, chacune avec ses objets, sa sélection, son compteur d'identifiants et sa caméra. `switchWorkspace(mode)` refuse de changer pendant Play.

### Forme canonique

Les objets vivants gardent la forme historique (`x`, `y`, `elevation3d`, `rotation`…). `js/core/scene-contract.js` les convertit en scène canonique `warlike.scene.v2` :

- unités : mètres, degrés, axes X/Y/Z ; `UNITS_PER_METRE = 64` (les `x` / `y` historiques sont le plan du sol en pixels) ;
- chaque objet reçoit un composant `Transform`, un composant `LegacyEntity` qui **conserve l'objet d'origine intact**, puis un composant par donnée connue (`rigidbody3d`, `collider2d`, `warScripts`, `animatorGraph`…) ;
- les identifiants doivent être des entiers positifs uniques, sinon la conversion est refusée.

`js/core/project-format-v2.js` décrit le manifeste portable `warlike.project.v2` (mode, scènes, assets, scène de départ) avec validation à l'import et à l'export.

## 5. Play et Stop

`togglePlay()` dans `js/core/play-session.js` :

1. vérifie la compatibilité du runtime choisi et les erreurs Blueprint bloquantes — en cas d'erreur, Play ne démarre pas ;
2. copie en texte la scène, la sélection, le projet de jeu, la caméra, l'heure de la scène et le compteur d'identifiants ;
3. remplace la scène par un **clone** : scripts et Blueprints ne touchent jamais les objets édités ;
4. synchronise la hiérarchie active, compile les graphes, puis démarre le profiler et `startRuntimeSession()`.

À l'arrêt, le nettoyage du runtime est exécuté puis la copie d'édition est **toujours** restaurée, même si un nettoyage signale une erreur. Un échec au démarrage annule tout et rend la scène d'édition intacte.

## 6. Une image de jeu

`runRuntimeFrame(dt, …)` dans `js/core/runtime-session.js` orchestre les boucles 2D et 3D. `runtimeSession` expose `phase` (`stopped`, `ready`, `connecting`, `error`), `backend` (`web` ou `native`) et le numéro d'image ; chaque changement émet `warlike:runtime`.

Ordre d'une image en mode Web :

1. lecture de la manette, puis échantillonnage unique des touches pour toute l'image ;
2. préparation des Blueprints de combat ;
3. scripts JavaScript / TypeScript (`webScriptRuntime.update`), puis WarScript (`warScriptRuntime.update`) ;
4. composants (`updateComponentRuntime`) ;
5. plateformes mobiles, agents de navigation et contrôleurs d'animaux ;
6. gameplay du mode courant (la fonction `update` fournie par la boucle 2D ou 3D), puis combat ;
7. en 2D : événements de contact, transmis à WarScript puis émis comme signaux `physics2d:…` ;
8. animations, puis phase tardive des scripts.

En mode **Web + C# local**, l'image passe d'abord par le bridge .NET (protocole 3 exigé) : la réponse n'est appliquée que si la session, la scène et le numéro d'image sont toujours les mêmes, puis l'image navigateur ci-dessus s'exécute. Une réponse arrivée après Stop ou après un changement de scène est ignorée. Chez un invité LAN, les scripts, le combat, les contacts et les animations de cette boucle ne s'exécutent pas : l'hôte simule le monde.

Le pas de temps cumulé est plafonné à 0,1 s par image.

## 7. Scripts

| Langage | Exécution | Export Web |
| --- | --- | --- |
| WarScript `.wls` | Interpréteur intégré | Oui |
| JavaScript `.js` / `.mjs` | Modules ES, isolés dans un Worker quand le bac à sable est actif | Oui |
| TypeScript `.ts` | Compilé dans Script Studio, JavaScript conservé dans le projet | Oui, avec le JavaScript produit |
| C# `.cs` | Bridge local .NET 8 | Non : les composants natifs actifs bloquent l'export |

Détails : [script-languages.md](script-languages.md), [warscript.md](warscript.md), [script-security.md](script-security.md).

## 8. Export d'un jeu

`exportGamePackage()` dans `js/core/game-build.js` produit un ZIP jouable à servir en HTTP. Il lit `runtime-files.json`, n'y garde que les fichiers du lecteur et les modèles réellement référencés, et écrit une page sans Hub ni Inspector.

Deux fichiers sont **générés** et ne se modifient pas à la main :

- `runtime-files.json` — manifeste des fichiers du runtime ;
- `js/core/player-modules.js` — fermeture des modules du lecteur.

Après l'ajout, le renommage ou la suppression d'un module du moteur, lancer `npm run build:runtime` et committer le résultat : la CI échoue si ces fichiers diffèrent de leur version régénérée. Le bundle du lecteur `js/runtime/player.bundle.js`, lui, n'est **jamais** commité dans une pull request : chaque job de CI le reconstruit, et `main` le commite après la fusion (règle WL-CI-001 d'`AGENTS.md`). `tests/player-runtime-boundary.test.mjs` vérifie que le lecteur n'embarque ni `js/ui/`, ni `js/editor.js`, ni le Hub. `scripts/check-runtime-module-closure.mjs` vérifie que chaque module importé figure dans le manifeste.

L'export ne crée pas d'exécutable natif.

## 9. Stockage

| Clés | Contenu | Support |
| --- | --- | --- |
| `warlike.hub.projects.v1`, `warlike.hub.project.*` | Index et contenu des projets | IndexedDB, avec miroir `localStorage` quand la valeur y tient |
| `warlike.prefabs.library.v1` | Bibliothèque de prefabs | idem |
| `warlike.save.v1:*` | Sauvegardes de progression des jeux | `localStorage` |
| `warlike.scene.v1` | Sauvegarde automatique de l'éditeur | `localStorage` |
| Modèles GLB importés | Bibliothèque locale | IndexedDB |

Ces clés sont protégées par la règle WL-COMPAT-001 d'[AGENTS.md](../AGENTS.md) : aucune modification du moteur ou de l'interface ne doit les effacer, et tout changement de format durable exige une migration versionnée, idempotente et avec copie de secours.

## 10. Étendre le moteur

- **Composant** : déclarer un manifeste validé par `validateComponentManifest` et l'enregistrer avec `registerComponentManifest` (`js/core/component-registry.js`). Lire [component-vs-prefab.md](component-vs-prefab.md) et le [SDK communautaire](community-sdk.md).
- **Module du runtime** : ne rien importer depuis `js/ui/` ni depuis `scene.js`, `history.js`, `project-hub.js`, `input.js` ou `editor.js`. Pour appeler une fonction d'édition depuis le cœur, passer par `editorServices` (`js/core/editor-services.js`) : dans le lecteur exporté ces services sont des fonctions vides.
- **Écriture de scène** : utiliser `replaceEntities` / `keepEntities` avec le nom du module comme raison, puis `notify()`.
- **État propre à Play** : le garder hors des composants édités et le remettre à zéro dans le nettoyage de session, comme le font les modules listés dans `stopRuntimeSession`.

## 11. Vérifier une modification

```bash
npm install
npm test                 # node --test tests/*.test.mjs
npm run typecheck
npm run build:runtime    # régénère runtime-files.json et player-modules.js
node scripts/check-runtime-module-closure.mjs
npm run test:export
```

Les scénarios navigateur (`scripts/test-*-browser.mjs`, Playwright) couvrent le rendu, Play et l'export réels ; la CI en lance une partie dans `.github/workflows/engine-integrity.yml`. Les tests unitaires ne remplacent pas un essai dans un navigateur réel : une fonctionnalité présente dans le code n'est pas validée par sa seule présence.

## 12. Limites à garder en tête

- La séparation Engine / Editor est contrôlée par des tests sur la fermeture des modules, pas par l'arborescence : `js/core/` mélange encore les deux.
- La scène vivante reste au format historique ; `warlike.scene.v2` est une conversion, pas encore le modèle unique.
- L'historique Annuler / Rétablir appartient à l'éditeur et n'existe pas dans le lecteur.
- Le C# local, la coop LAN et la préversion WebGPU ont chacun leurs propres limites, décrites dans leurs documents.

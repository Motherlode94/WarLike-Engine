# SCENE.ADD — chargement additif natif

Objectif : charger plusieurs scènes en même temps sans remplacer la scène courante, comme `LoadSceneMode.Additive` d'Unity.
Outil générique (WL-ENGINE-001) : aucune logique propre à un jeu. `LoadScene` reste en mode **Single** par défaut (WL-COMPAT-001).

## Lots

| Lot | Contenu | État |
|---|---|---|
| SCENE.ADD.01 | Modèle d'identifiants, d'appartenance et de références (`js/core/scene-instance.js`), sans fusion dans Play | fait |
| SCENE.ADD.02 | Fusion des entités dans Play (`queueScene(id,{mode:'additive'})`), sans API script | fait |
| SCENE.ADD.03 | API `Scene` / `SceneManager` WarScript et C# compatible, option de mode du nœud « Changer de scène » | fait |
| SCENE.ADD.04 | Déchargement individuel, `UnloadSceneAsync`, `MoveGameObjectToScene`, `GetRootGameObjects`, nœud « Décharger une scène » | fait |
| SCENE.ADD.05 | Certification : sauvegardes multi-scènes, purge des états de séquence, cycles répétés, WarScript / C# / WarNode, export Web autonome | fait |

## Modèle (SCENE.ADD.01)

- **Instance de scène** : une copie chargée d'une scène. Clé `<sceneId>#<n>` ; `n` compte les copies ouvertes pendant la session, donc la même scène peut être chargée deux fois.
- **Appartenance** : chaque entité vivante appartient à une seule instance (`_sceneKey`). Champ d'exécution : le préfixe `_` le garde hors des copies, sauvegardes et exports, comme les autres champs runtime.
- **Identifiants** : `id` est l'identifiant vivant, unique dans toute la session. `_authoredId` garde l'identifiant du fichier de scène.
- **Première instance** (Single, ou première d'une session additive) : garde ses identifiants d'origine. Scripts, sauvegardes et Blueprints écrits pour une scène unique ne changent pas.
- **Instances suivantes** : si un de leurs identifiants est déjà ≤ au dernier identifiant distribué de la session, **toute** l'instance est renumérotée (jamais en partie). Sinon elle garde ses identifiants.
- **Jamais de réutilisation** : l'allocateur est monotone ; l'identifiant d'une scène déchargée n'est pas redonné dans la session, donc une référence périmée ne peut pas viser un autre objet.
- **Références** : `parentId`, `targetId`, `entityId`, `actorId`, `ownerId`, `sourceId`, `weaponOwner`, `vehicleId`, `followTargetId`, `aiTargetId`, `linkedEntityId`, et le tableau `roadIds`. Même liste que le collage de l'éditeur (un test les garde égales). Elles sont réécrites à l'intérieur de l'instance qui les porte ; une référence hors de sa scène reste telle quelle. Une référence entre scènes se résout par (instance, identifiant d'origine) : `findByAuthoredId`.
- **Composants** : hiérarchies, scripts, colliders et Animator Controllers sont copiés tels quels ; seuls les champs de référence changent. Les champs d'exécution (`_…`) ne sont pas touchés.
- **Scène active** : la première instance ; `SetActiveScene` viendra avec SCENE.ADD.03.
- **Limites** : 16 scènes chargées, 10 000 objets vivants.
- **Déchargement** : `unloadPlan(live, clé)` liste les objets à retirer et les références des autres scènes qui les visent (à signaler, jamais corrigées en silence). `closeSceneInstance` retire l'instance.

## Surface d'API prévue

WarScript / C# compatible (SCENE.ADD.03) :

```csharp
SceneManager.LoadScene("Niveau2", LoadSceneMode.Additive);   // Single par défaut
SceneManager.UnloadSceneAsync("Niveau2");
Scene s = SceneManager.GetSceneByName("Niveau2");            // s.name, s.isLoaded, s.buildIndex, s.rootCount
SceneManager.GetSceneAt(i); SceneManager.sceneCount;         // sceneCount = scènes chargées
SceneManager.SetActiveScene(s);
SceneManager.MoveGameObjectToScene(go, s);
```

WarNode (SCENE.ADD.05) : nœuds « Charger la scène » (broche Mode : Single / Additive) et « Décharger la scène ».

## Export Web autonome

Le module est du JavaScript pur, sans accès DOM : il est ajouté à la liste du lecteur par `npm run build:runtime` quand le lecteur l'importe (SCENE.ADD.02). Le projet exporté garde ses scènes sous forme de données ; l'appartenance et les identifiants vivants sont recalculés au chargement, jamais enregistrés dans le projet.

## Compatibilité (WL-COMPAT-001)

Aucun format durable ne change : `_sceneKey` et `_authoredId` sont des champs d'exécution. Sauvegardes de jeu : l'état des scènes chargées entrera dans le format de sauvegarde avec SCENE.ADD.05, versionné et avec lecture de l'ancien format (une sauvegarde sans liste de scènes se lit comme une seule instance en Single).

## SCENE.ADD.02 — fusion dans Play

- `queueScene(id,{mode})` : `single` (défaut, comportement inchangé) ou `additive`. L'API script `LoadScene(nom, mode)` arrive avec SCENE.ADD.03.
- Une charge additive ajoute les entités de la scène ; elle ne réinitialise rien des scènes ouvertes : ni scripts, ni Blueprints en cours, ni déclencheurs déjà tirés, ni caméra. Le signal `scene:loaded` est émis et le « Start » des nouveaux objets s'exécute une fois, grâce à leurs nouveaux identifiants.
- Identifiants : les objets créés pendant Play (`Instantiate`…) comptent comme des identifiants vivants ; une scène additive dont un identifiant est déjà pris est renumérotée en entier. Le moteur 2D/3D recalcule `state.nextId` après la charge.
- Objets créés pendant Play sans étiquette de scène : ils appartiennent à la scène active, comme dans Unity.
- Objets persistants : un objet persistant d'une scène additive mémorise sa scène d'origine ; une charge Single suivante le fait voyager comme n'importe quel autre. Le reste des scènes additives est retiré avec la scène remplacée : aucune instance ne reste enregistrée.
- Progression mémorisée (`preserveProgress`) : seule la scène active est mémorisée, jamais les scènes additives autour d'elle.
- Sauvegardes : `_sceneKey` et `_authoredId` ne sont jamais écrits dans les objets. Le format multi-scènes est décrit dans SCENE.ADD.05 ; une ancienne sauvegarde se restaure comme une scène unique.
- Parité : `game-session.js` est partagé par l'éditeur (Play) et le lecteur exporté ; `scene-instance.js` est ajouté à la liste du lecteur par `npm run build:runtime`.
- Hors périmètre de ce lot : références croisées entre scènes par script (le script ne voit que les ids de sa propre scène ; une recherche par nom voit toutes les scènes) et déchargement (SCENE.ADD.04).

## SCENE.ADD.03 — API script

```csharp
SceneManager.LoadScene("Niveau2");                              // Single, comme avant
SceneManager.LoadScene("Hud", LoadSceneMode.Additive);          // nom, identifiant ou index de build
SceneManager.sceneCount / loadedSceneCount                      // scènes chargées (1 hors Play)
SceneManager.sceneCountInBuildSettings                          // scènes du projet
SceneManager.GetActiveScene() / GetSceneAt(i) / GetSceneByName(n) / GetSceneByBuildIndex(i)
SceneManager.SetActiveScene(scene)                              // faux si la scène n'est pas chargée
scene.name · buildIndex · handle · isLoaded · rootCount          // isLoaded et rootCount sont lus à chaque accès
```

- `GetSceneByName` d'une scène non chargée renvoie une scène invalide (`isLoaded` faux, `buildIndex` -1), comme Unity. `GetSceneAt` hors limites lève une erreur.
- Deux copies de la même scène sont deux `Scene` distinctes (`handle` différent).
- `SetActiveScene` change la scène à laquelle appartiennent les objets créés ensuite, la progression mémorisée et les sauvegardes.
- Blueprint / WarNode : l'action « Changer de scène » a un champ « Mode de chargement » (`single` par défaut ; les actions déjà enregistrées sans ce champ restent en `single`).
- `UnloadSceneAsync`, `MoveGameObjectToScene` et `GetRootGameObjects` : voir SCENE.ADD.04.

## SCENE.ADD.04 — déchargement individuel

- `SceneManager.UnloadSceneAsync(scène | nom | index)` ou le nœud « Décharger une scène » : demande prise en compte à la prochaine frontière d'image, comme `LoadScene`. La dernière scène chargée et une scène non chargée sont refusées avec une erreur explicite.
- Les objets de la scène sortent par le chemin de destruction habituel (`OnDestroy`, pools, physique) ; les objets créés pendant Play dans la scène active partent avec elle.
- Objets persistants : ils restent, passent dans la scène active (la hiérarchie du voyageur reste entière, un parent qui reste derrière est lâché).
- Scène active déchargée : la scène suivante dans l'ordre de chargement devient active et reprend la progression et les sauvegardes.
- Références orphelines : toute référence qu'un objet restant gardait vers la scène déchargée est retirée **et signalée** (journal des scripts, avertissement) ; jamais redirigée, jamais silencieuse. Les identifiants libérés ne sont pas redonnés.
- Mémoire : travaux, états de déclencheurs et de temporisation des objets retirés sont supprimés de l'exécution des séquences ; un chargement Single annule les déchargements en attente.
- `SceneManager.MoveGameObjectToScene(go, scène)` déplace une racine et toute sa hiérarchie dans une scène chargée. `Scene.GetRootGameObjects()` liste les racines de la scène, `Scene.IsValid()` dit si elle est chargée.
- Les états de séquence (y compris ceux des composants Blueprint, `<id>:blueprint:<composant>`) sont purgés au déchargement : voir SCENE.ADD.05.

## SCENE.ADD.05 — certification

**Format de sauvegarde.** Avec une seule scène chargée, une sauvegarde est identique à celle d'avant (aucun nouveau champ). Avec plusieurs scènes, elle porte `sceneSet` (version 1) : la liste des instances (`key`, `sceneId`, `mode`, `loadOrder`, `active`), les compteurs (`nextId`, `opened`, `loadCounter`) et la liste `owners` `[id, scène, id d'origine]`. La scène active doit être celle de `sceneId`. À la lecture, `validateGameSave` refuse sans rien restaurer : version inconnue, aucune ou plusieurs scènes actives, clés ou identifiants d'appartenance inconnus ou doublonnés, plus de 16 scènes, compteurs invalides, clé de prototype. Un objet sans appartenance revient dans la scène active. Une sauvegarde ancienne (sans `sceneSet`), ou lue par une version qui ne connaît pas le champ, s'ouvre comme une scène unique.

**Purge de la mémoire.** `purgeSequenceState(ids)` retire, pour les objets d'une scène déchargée : travaux, états « dedans », déclencheurs tirés, temporisations, valeurs observées, charges utiles, acteurs de signaux et interactions (toutes formes de clés : `<id>`, `:extra:`, `:blueprint:`, avec les préfixes `start:`, `busy:`, `inside-ok:`, `visible:`). L'état du clavier n'est pas touché. Les minuteries audio par objet (`last`, `dopplerState`) suivent leur objet, comme les sources et les chaînes de filtres.

**Native WarScript.** `Scene.Load("id", "additive")` et `Scene.Unload("id")` (compilateur, simulateur, export Unity : `LoadSceneMode.Additive`, `UnloadSceneAsync`). Sans second argument `Scene.Load` reste Single.

| Domaine certifié | Preuve |
|---|---|
| Sauvegarde multi-scènes, restauration, ids, scène active, point fixe | `tests/scene-additive-certification.test.mjs` |
| Sauvegardes corrompues, incomplètes, anciennes | idem (12 cas refusés, ancienne sauvegarde acceptée) |
| Objets, animations (`animatorController`), particules (`fxEmitter`), audio, composants inconnus | idem + exporté, après rechargement de page |
| Références orphelines, identifiants non réutilisés | `tests/scene-unload.test.mjs`, certification |
| 60 cycles chargement/déchargement | certification (objets, instances, file, ids) |
| 20 cycles dans le jeu exporté, tables de séquences bornées | `scripts/test-scene-additive-export-browser.mjs` |
| C# compatible (`SceneManager`), WarNode (`loadScene` / `unloadScene`), WarScript natif | export Web autonome + tests unitaires |
| Éditeur (Play) | `scripts/test-scene-additive-browser.mjs` |

**Limites connues, non certifiées.** Le rendu audio réel (Web Audio) n'est pas vérifié dans Chromium sans périphérique : la certification audio porte sur les données et sur le nettoyage des minuteries. Les particules sont vérifiées par leurs données et par le chemin de destruction (le rendu des particules d'une scène déchargée disparaît avec ses objets, sans test d'image). Les parties 3D (colliders 3D, Animator 3D) passent par les mêmes chemins de destruction mais n'ont pas de test navigateur additif dédié : aucun projet 3D additif n'est déclaré validé. Les références croisées entre scènes par script se font par nom, étiquette ou `Scene.GetRootGameObjects`, jamais par identifiant.

## ADD.06 — Certification finale

**Corrigé (P0)**
- `test-scene-travel-browser` : le fixture supposait un joueur créé par l'éditeur ; il ajoute maintenant un joueur explicite (échec du test, pas du moteur).
- `test-legacy-scene-reopen-browser` : le test ignorait `WARLIKE_CHROMIUM` (échec d'environnement, pas du moteur).
- Références d'objets d'une scène renumérotée : `connectedId`, `otherId`, `directorId`, `waterEntityId` et la valeur d'une action `spawnObject` suivent désormais la renumérotation. Le collage de l'éditeur et le chargeur de scène partagent la même liste (`ENTITY_REFERENCE_KEYS`).
- Déchargement : les particules appartenant à un objet déchargé sont retirées du runtime FX (lecture/filtrage de `fxRuntime.particles` uniquement, le Particle System n'est pas modifié).

**Certifié en Chromium réel**
| Scénario | Test |
|---|---|
| Chargement additif 3D (physique, hiérarchie, joint, sauvegarde/restauration multi-scènes, déchargement) | `scripts/test-scene-additive-3d-browser.mjs` |
| Jeu exporté 2D et 3D (C#, WarNode, sauvegarde, rechargement de page, 20 cycles) | `scripts/test-scene-additive-export-browser.mjs [2d\|3d]` |
| Tables audio, propriété des particules, tas JS après 100 cycles, coût de frame avec 4 scènes | `scripts/test-scene-additive-perf-browser.mjs` |

Mesures (Chromium headless logiciel, 100 cycles chargement/déchargement d'une scène de 80 objets) : tas JS +0,6 Mo après GC, tables d'exécution des séquences inchangées, liste d'entités identique, tables audio revenues à zéro, aucune particule orpheline. Quatre scènes (280 objets) : temps de frame médian identique à une scène (limité par le rafraîchissement 60 Hz du navigateur ; coût par objet non super-linéaire).

**Limites connues, non validées**
- Le rendu réel du son et des particules n'est pas validé par image/écoute en headless : seules les tables internes le sont.
- L'émission du composant `particleSystem` en Play 2D headless n'a pas été observée (chantier Particle System, hors périmètre).
- `sequence.signal` d'un déclencheur `directorStopped` suit la renumérotation ; si le directeur est déchargé, la référence est signalée (jamais effacée : un signal vide voudrait dire « mon propre directeur »).
- `sunSourceId` (réglage de projet) désigne un objet de la scène de départ (ids d'origine conservés). Si cet objet est déchargé, le déchargement le signale et le soleil retombe sur la lumière directionnelle automatique ; les ids ne sont jamais réutilisés. Une source de soleil située dans une scène additive renumérotée n'est pas prise en charge.
- Le focus clavier après changement de scène reste en attente de reproduction.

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
| SCENE.ADD.05 | Nœuds WarNode « Charger la scène » / « Décharger la scène », sauvegardes, export Web autonome | à faire |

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
- Sauvegardes : `_sceneKey` et `_authoredId` ne sont jamais écrits. Tant que plusieurs scènes sont chargées, la sauvegarde est refusée avec une erreur explicite (le format multi-scènes arrive avec SCENE.ADD.05). Une ancienne sauvegarde se restaure comme une scène unique.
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
- Limite connue : les états de séquence portés par des composants (clés non préfixées par l'identifiant de l'objet) ne sont pas purgés au déchargement ; ils sont libérés à l'arrêt de Play.

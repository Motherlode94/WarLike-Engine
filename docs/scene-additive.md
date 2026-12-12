# SCENE.ADD — chargement additif natif

Objectif : charger plusieurs scènes en même temps sans remplacer la scène courante, comme `LoadSceneMode.Additive` d'Unity.
Outil générique (WL-ENGINE-001) : aucune logique propre à un jeu. `LoadScene` reste en mode **Single** par défaut (WL-COMPAT-001).

## Lots

| Lot | Contenu | État |
|---|---|---|
| SCENE.ADD.01 | Modèle d'identifiants, d'appartenance et de références (`js/core/scene-instance.js`), sans fusion dans Play | fait |
| SCENE.ADD.02 | Fusion des entités dans Play : `LoadScene(nom, Additive)`, hiérarchies, scripts, colliders, Animator | à faire |
| SCENE.ADD.03 | API `Scene` / `SceneManager` WarScript et C# compatible | à faire |
| SCENE.ADD.04 | Déchargement individuel (`UnloadSceneAsync`) à partir de `unloadPlan` | à faire |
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

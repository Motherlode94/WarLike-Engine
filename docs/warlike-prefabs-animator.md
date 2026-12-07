# WarLike Originals — Prefabs et Animator Controllers

Chaque personnage, soldat et créature animé est livré comme **Prefab natif** avec son **Animator Controller**, dans les formats déjà lus par Engine (`nativePrefab.components.animatorGraph` ; Controllers de projet `{id, name, revision, graph}`). Rien n'est inventé : le cœur du graphe sort du gabarit d'Engine (`createCharacterAnimatorGraph`).

- Générateur : `node scripts/assets/build-warlike-prefabs.mjs` → `js/assets/warlike-prefabs.js` (246 Prefabs, 17 Controllers).
- Clips, durées et boucles : lus dans le GLB de chaque modèle. Aucun état sans clip réel.
- Partage : les modèles qui ont exactement les mêmes clips partagent un Controller ; chaque Prefab en porte une copie modifiable.

## Contenu d'un Controller

| Élément | Règle |
|---|---|
| État d'entrée | `Locomotion` : Blend Tree `Idle` / `Walk` / `Run` (/ `Sprint` à 8 m/s) sur `speed` |
| `Saut`, `Attaque`, `Mort` | pilotés par les paramètres mesurés par le moteur : `grounded`, `vertical`, `attacking`, `dead` |
| Boucles et poses tenues (`Crouch`, `Sit`, `Aim`, `Carry`, `Climb`…) | un Bool par clip (`crouch`, `aim`…), retour à `Locomotion` quand il repasse à faux |
| Actions uniques (`Interact`, `Hit`, `Roar`, `Dodge`, `Sling`…) | un Trigger par clip, retour automatique en fin de clip |
| Variantes de mort (`DeathFront`, `DeathSpin`) | un Trigger, sans retour |
| Mouvement | In-Place (`rootMotion: false`) : le moteur déplace l'objet |

La mort est testée en premier : rien ne l'interrompt.

## Limites connues (besoins pour l'Animator d'Engine)

- **Expressions faciales** : les clips `Face_*` ne sont pas des états (ils remplaceraient l'animation du corps). Ils restent des clips du modèle. Les jouer par-dessus le corps demande une couche Animator dont le clip se choisit par paramètre ; les couches actuelles ont un clip fixe et sont limitées à quatre.
- **`Fall`, `Landing`** : aucun modèle n'a ces clips aujourd'hui, donc aucun état correspondant.
- Non vérifié en navigateur : glisser-déposer, sauvegarde, réouverture, export.

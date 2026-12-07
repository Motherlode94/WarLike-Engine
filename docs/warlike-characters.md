# WarLike Originals · Personnages (prototypes)

Personnages 3D low-poly stylisés, originaux, sous licence **CC0**. Ils sont riggés, skinnés et animés pour de vrai. Ce sont **quatre prototypes à valider** avant de refaire tout le catalogue de personnages :

| Prototype | Base | Silhouette et accessoires |
|---|---|---|
| Soldat | masculine | casque, gilet tactique à poches, sac à dos, genouillères, gants, fusil |
| Civile | féminine | queue-de-cheval, pull, jean à revers, baskets, sac en bandoulière, boucles d'oreilles |
| Ouvrier | masculine | casque de chantier, gilet haute visibilité à bandes, manches retroussées, barbe, ceinture porte-outils, marteau, clé |
| Chevalier | masculine | heaume à fente et plumet, cuirasse, épaulières, tabard, cotte de mailles, épée, écu |

Les véhicules, bâtiments et objets du Kit 2 ne changent pas.

## Construction

- **Deux bases réutilisables**, masculine (1,83 m) et féminine (1,69 m). Proportions différentes : épaules, bassin, taille, poitrine, bras et jambes.
- **Volumes anatomiques**, pas de cubes empilés. Le corps est un maillage continu formé à partir de sections : torse, cou, tête, bras, mains avec pouce, jambes (cuisse, genou, mollet, cheville) et pieds.
- **Visage stylisé** : yeux (blanc, iris, paupière), sourcils, nez, bouche en deux lèvres, oreilles.
- **Coiffures** (courte, rase, queue-de-cheval, chignon) et **barbe**.
- **Vêtements en volume** : chaque zone du corps prend le vêtement qui la couvre, sans géométrie cachée dessous. Cols, revers, ceintures, gilets, poches et pièces d'armure ajoutent du relief.
- **Normales** : lissées sur les volumes organiques, nettes sur les pièces dures (biseaux des boîtes, armes, semelles).
- **Matériaux** : un matériau nommé par couleur (`Skin`, `Uniform`, `Steel`…), modifiable dans l'Inspector. Pas de texture UV : les couleurs passent par les matériaux, ce qui suffit au style low-poly et reste léger.
- **Coût** : 4 000 à 6 000 triangles par personnage, avec des sommets à 4 influences. Plusieurs dizaines restent affichables dans le moteur Web.

### Vêtements et équipements interchangeables

Chaque GLB contient un nœud de maillage par pièce : `Body`, `Hair`, `Top`, `Bottom`, `Shoes`, `Gloves`, `Hat`, `Gear`, `Armor`, `Weapon` et `Tool`. Ils partagent tous le même squelette. On peut masquer une pièce ou en changer la couleur, et en accrocher d'autres aux sockets.

## Squelette

- **Noms Mixamo** (`mixamorig:Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand`, `LeftHandIndex1`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `LeftToeBase`… et leurs symétriques).
- **Repère** : T-Pose, en mètres, Y vers le haut, face vers +Z, gauche du personnage vers +X.
- **Rotations de repos** à l'identité. Les mains ont un os de doigts (`HandIndex1`), qui sert à serrer une prise.
- **Avatar humanoïde du moteur** : il reconnaît les 23 os sans réglage, détecte la T-Pose et le skin. C'est vérifié par `tests/warlike-characters.test.mjs` avec `createHumanoidAvatar` et `inspectHumanoidRestPose`. Une animation Mixamo se transfère donc par le reciblage humanoïde de l'Animator.
- **Sockets**, des nœuds vides enfants d'un os : `Socket_RightHand`, `Socket_LeftHand`, `Socket_Back`, `Socket_Head`, `Socket_RightHip` et `Socket_LeftHip`. On y accroche les armes, outils et accessoires avec un composant Socket 3D.

## Animations

Douze clips sont partagés par tous les personnages : **Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Attack, Aim, Carry, Interact, Death**.

- Ce ne sont que des mouvements d'os, sans aucun gameplay. C'est le jeu qui choisit le clip, depuis son Animator ou ses scripts.
- L'Animator retrouve seul Idle, Walk, Jump, Attack et Death.
- L'état « run » prend `Sprint` en premier, comme pour les autres packs. Pour la course légère, associer `Run` dans l'Animator.

## Armes à feu

Le fusil est tenu comme un vrai fusil :
- la poignée pistolet traverse le poing droit, côté pouce vers le haut ;
- la carcasse passe au-dessus de l'index, le canon prolonge les doigts et la crosse longe l'avant-bras.

Les tenues à deux mains sont calculées par cinématique directe dans `scripts/assets/warlike-characters/rifle-grip.mjs`, avec des limites articulaires : pas de coude en hyperextension ni de bras vrillé.

| Tenue | Clips | Position |
|---|---|---|
| Visée | Aim, Attack (tir avec recul) | crosse au creux de l'épaule, canon droit devant, tête inclinée vers la crosse, main gauche sous le garde-main |
| Prêt bas | Idle, Walk, Crouch, Sit, Jump | crosse à l'épaule, canon incliné vers le sol devant les pieds |
| Port d'arme | Run, Sprint | fusil en travers de la poitrine, canon vers le haut à gauche |

Un personnage sans arme à feu garde les bras libres des clips partagés. Avec `grip:'rifle'` dans sa définition, il prend ces tenues : seuls les bras et le buste changent, les jambes gardent le mouvement commun.

`tests/warlike-characters.test.mjs` vérifie trois points pour la visée et le prêt bas : la crosse à moins de 3 cm de l'épaule, la direction du canon et la main gauche sur le garde-main.

## Régénérer

```sh
node scripts/assets/build-warlike-characters.mjs              # GLB + catalogue js/assets/warlike-characters.js
python3 scripts/assets/render-warlike-characters.py           # vignettes (posées par le moteur)
python3 scripts/assets/build-thumbnail-atlases.py             # vignettes regroupées
node scripts/assets/build-warlike-characters.mjs              # catalogue avec vignettes
python3 scripts/assets/render-warlike-characters.py --sheets /tmp/planches   # planches de validation
```

Les sources sont dans `scripts/assets/warlike-characters/` :
- `skeleton.mjs` : le squelette ;
- `body.mjs` : les deux bases ;
- `builder.mjs` : le visage, les cheveux et les vêtements ;
- `characters.mjs` : les personnages ;
- `animations.mjs` : les clips ;
- `gltf.mjs` : l'export GLB.

Les vignettes et les planches sont posées par le code du moteur lui-même (`parseGlb`, `sampleRigPose`, `deformGlbParts`).

## Limites connues

- **Prototypes** : le reste du catalogue (ingénieur, officier, infirmière, policier, civil masculin, aventurier, agriculteur, archer, mage, zombie, robot, explorateur) attend la validation de cette direction artistique.
- **Doigts** : un seul os par main. Pas de doigts séparés ni d'os du visage.
- **Armes** : le fusil a ses tenues dédiées. Les autres armes et outils (épée, clé) suivent les clips partagés et restent approximatifs dans Carry et Interact. Les mains sont des moufles : les doigts ne s'enroulent pas autour de la poignée.
- **Mixamo** : la compatibilité est vérifiée par l'Avatar humanoïde du moteur, pas encore avec un clip Mixamo réel téléchargé.

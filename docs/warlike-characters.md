# WarLike Originals · Personnages

Personnages 3D low-poly stylisés, originaux, sous licence **CC0**. Ils sont riggés, skinnés et animés pour de vrai. Les 19 personnages partagent deux bases humanoïdes, un squelette et douze animations.

| Personnage | Base | Silhouette et accessoires |
|---|---|---|
| Soldat | masculine | casque, gilet tactique, sac à dos, genouillères, fusil d'assaut |
| Officier | masculine | casquette à visière, vareuse longue, bottes hautes, épaulettes, médailles, étui |
| Tireur d'élite | masculine | chapeau de brousse, foulard, camouflage du visage, fusil à lunette |
| Mitrailleur | masculine | casque, gilet lourd, bande de munitions, mitrailleuse à bipied |
| Infirmier militaire | masculine | casque et brassards à croix rouge, sac médical, trousse de soins |
| Ouvrier | masculine | casque de chantier, gilet haute visibilité, barbe, ceinture porte-outils, clé |
| Ingénieure | féminine | combinaison, casque blanc, lunettes de protection, tablette |
| Médecin | masculine | blouse ouverte, cravate, stéthoscope, lunettes, porte-documents |
| Infirmière | féminine | tenue de bloc, calot, badge, montre |
| Policier | masculine | casquette, ceinturon avec étui, radio, insigne |
| Civile | féminine | queue-de-cheval, pull, jean, baskets, sac en bandoulière |
| Civil | masculin | sweat à capuche, jean, baskets |
| Agriculteur | masculine | chapeau de paille, salopette, chemise retroussée, fourche |
| Aventurier | masculine | chapeau, blouson de cuir, besace, fouet |
| Exploratrice | féminine | casque colonial, short, chaussettes hautes, sac à dos, carte |
| Archère | féminine | capuche et cape, tunique, carquois, arc dans le dos, brassard |
| Chevalier | masculine | heaume, cuirasse, épaulières, tabard, épée, écu |
| Mage | masculine | robe, chapeau pointu, longue barbe, bâton à cristal |
| Zombie | masculine | vêtements déchirés, peau verdâtre, bras tendus en avant |
| Robot humanoïde | masculine | plaques métalliques, visière lumineuse, cœur lumineux, antenne |

Les véhicules, bâtiments et objets du Kit 2 ne changent pas.

## Construction

- **Deux bases réutilisables**, masculine (1,83 m) et féminine (1,69 m). Proportions différentes : épaules, bassin, taille, poitrine, bras et jambes.
- **Volumes anatomiques**, pas de cubes empilés. Le corps est un maillage continu formé à partir de sections : torse, cou, tête, bras, mains avec pouce, jambes (cuisse, genou, mollet, cheville) et pieds.
- **Visage stylisé** : yeux (blanc, iris, paupière), sourcils, nez, bouche en deux lèvres, oreilles.
- **Coiffures** (courte, rase, queue-de-cheval, chignon) et **barbe**.
- **Vêtements en volume** : chaque zone du corps prend le vêtement qui la couvre, sans géométrie cachée dessous. Cols, revers, ceintures, gilets, poches et pièces d'armure ajoutent du relief.
- **Épaules** : les poids du skinning sont calculés pour chaque sommet autour de l'articulation. Le galbe de l'épaule suit le bras progressivement, de 8 cm à l'intérieur de l'articulation à 7 cm à l'extérieur. Bras baissés, l'épaule reste ronde, sans l'angle de la T-Pose.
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

Deux autres tenues adaptent les bras :
- le zombie (`grip:'zombie'`) marche bras tendus dans Idle, Walk, Run, Sprint, Crouch et Jump ;
- l'agriculteur et le mage (`grip:'staff'`) tiennent leur fourche ou leur bâton droit dans le poing, dans l'axe du pouce, sans qu'il traverse l'épaule. La pose est calculée par `solveStaff`.

## Animations

Douze clips sont partagés par tous les personnages : **Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Attack, Aim, Carry, Interact, Death**.

- Ce ne sont que des mouvements d'os, sans aucun gameplay. C'est le jeu qui choisit le clip, depuis son Animator ou ses scripts.
- L'Animator retrouve seul Idle, Walk, Jump, Attack et Death.
- L'état « run » prend `Sprint` en premier, comme pour les autres packs. Pour la course légère, associer `Run` dans l'Animator.

Interact et Attack ne passent plus par une image bras tendus (pose en T) au début et à la fin : voir [Forces armées](warlike-military.md#animations).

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

Le soldat, le tireur d'élite et le mitrailleur partagent ces tenues. Leurs armes ont la poignée, la crosse et le garde-main aux mêmes endroits. Un personnage sans arme à feu garde les bras libres des clips partagés. Avec `grip:'rifle'` dans sa définition, il prend ces tenues : seuls les bras et le buste changent, les jambes gardent le mouvement commun.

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

- **Doigts** : un seul os par main, pas de doigts séparés.
- **Visage** : sept os et dix clips d'expression (`Face_*`), décrits dans [Forces armées](warlike-military.md#expressions-du-visage). Pas d'os pour les yeux.
- **Armes** : le fusil a ses tenues dédiées. Les autres armes et outils (épée, clé) suivent les clips partagés et restent approximatifs dans Carry et Interact. Les mains sont des moufles : les doigts ne s'enroulent pas autour de la poignée.
- **Mixamo** : la compatibilité est vérifiée par l'Avatar humanoïde du moteur, pas encore avec un clip Mixamo réel téléchargé.

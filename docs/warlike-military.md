# WarLike Originals · Forces armées

Sept armées **fictives**, seize rôles chacune, pour Iron Defiance (RTS) et Broken Front (FPS/TPS). 133 soldats riggés, skinnés et animés, 20 armes en objets séparés, licence **CC0**. Ce ne sont que des ressources : aucun gameplay (WL-ENGINE-001).

Ils sont construits par la même chaîne que [les personnages](warlike-characters.md) : mêmes deux bases, même squelette Mixamo, mêmes sockets, mêmes douze clips, plus ce qui suit.

| Armée (id) | Inspiration demandée | Casque | Protection | Fusil | Camouflage d'origine |
|---|---|---|---|---|---|
| Garde de Fluvia (`fluvia`) | RDC | bombe légère à bandeau, béret rouge | brêlage de poitrine, manches retroussées | crosse et garde-main bois | forêt, grandes bandes |
| Brigade Hexa (`hexa`) | France | rails latéraux, platine frontale | porte-plaques camouflé, grande poche ventrale | bullpup à poignée de transport | forêt, grandes taches |
| Coalition Atlas (`coalition`) | États-Unis | coupe haute, casque radio et micro | porte-plaques, trois chargeurs, coudières | carabine à rail et viseur | désert |
| Front Boréal (`boreal`) | Russie | bombe ronde, lunettes sur le casque, chapka | gilet long, col haut, protège-aine, grand sac | crosse et garde-main bois | hiver |
| Armée du Jade (`jade`) | Chine | bombe à rebord | gilet à col, deux poches, coudières | bullpup | urbain |
| Garde des Steppes (`steppe`) | Ukraine | couvre-casque, rails, bandes d'identification aux bras | porte-plaques camouflé | carabine | forêt, petits motifs |
| Force Akatsu (`akatsu`) | Japon | bombe profonde à couvre-nuque | gilet à protège-nuque, guêtres | carabine | forêt, points |

Les noms, insignes, uniformes et armes sont inventés. Aucun drapeau ni emblème réel. Les armes sont des formes de jeu vidéo, sans mécanisme ni données techniques. Le personnel de santé porte une croix verte, pas la croix rouge (emblème protégé).

**Rôles** : fantassin, infanterie légère, infanterie lourde, officier, commandant, éclaireur, tireur de précision, soutien (mitrailleur), infirmier, sapeur-ingénieur, forces spéciales, équipage de blindé, pilote, antichar, antiaérien, logistique. Chaque rôle change la silhouette : coiffure, protection, sac, arme, accessoires (jumelles, radio à antenne, tube lance-missile dans le dos, sac médical, pelle et touret, casque de pilote à visière et masque…). Hommes et femmes, plusieurs carnations dans chaque armée.

Planches : `docs/warlike-military/<armée>.webp` (tous les rôles) et `docs/warlike-military/clips.webp` (les clips), `weapons.webp` (les 20 armes) et `weapons-held.webp` (tenues par rôle).

## Une arme par spécialité

Dans une même armée, les seize rôles portent seize armes différentes, et tout le monde est armé. Le test `every speciality carries its own weapon` le vérifie.

| Rôle | Arme | Tenue | Mains occupées |
|---|---|---|---|
| Fantassin | fusil de l'armée : `assault-rifle-k` (Fluvia, Boréal), `assault-rifle-b` (Hexa, Jade), `carbine-m` (Atlas, Steppes, Akatsu) | fusil | dos |
| Infanterie légère | `smg-tactical` | courte | dos |
| Infanterie lourde | `heavy-machine-gun` | à la hanche, épaulée pour viser | dos |
| Soutien · Mitrailleur | `light-machine-gun` | fusil | dos |
| Éclaireur | `marksman-rifle` | fusil | dos |
| Tireur de précision | `sniper-rifle` | fusil | dos |
| Sapeur · Ingénieur | `shotgun-pump` | fusil | dos |
| Forces spéciales | `assault-rifle-b-suppressed` (Hexa, Jade), `carbine-m-suppressed` (les autres) | fusil | dos |
| Antichar | `rocket-launcher` (Fluvia, Boréal), `launcher-guided` (les autres) | sur l'épaule | dos |
| Antiaérien | `launcher-antiair` | sur l'épaule | dos |
| Infirmier militaire | `smg-compact` | courte | dos |
| Équipage de blindé | `machine-pistol` | pistolet | dos |
| Officier | `pistol-service` | pistolet | étui de cuisse |
| Commandant | `revolver` | pistolet | étui de cuisse |
| Pilote | `pistol-compact` | pistolet | étui de cuisse |
| Logistique | `battle-rifle` | fusil | dos |

- Les modèles viennent de `scripts/assets/warlike-vehicles/weapons.mjs` (lot WPN.01, branche `art-3d-wpn01`, fichier repris à l'identique), à leur niveau de détail intermédiaire.
- Les tenues sont dans `weapon-holds.mjs`. Pour changer l'arme d'un rôle : `gun`, `hold` et `carry` dans `ROLES` (`military.mjs`), puis régénérer.
- Le catalogue donne pour chaque soldat `weapon.prop`, `weapon.name`, `weapon.kind`, `weapon.hold` et `weapon.carry`.

## Camouflage et matériaux interchangeables

L'uniforme est découpé en vraies zones de matériaux, `Camo1` à `Camo4`, par un bruit 3D propre à chaque armée. Il n'y a pas de texture. Changer ces quatre couleurs recolore donc tout l'uniforme.

- Chaque armée a quatre palettes : `forest`, `desert`, `urban`, `winter`.
- Elles sont dans le catalogue (`materialPalettes` de chaque entrée, et `warlikeMilitaryPalettes`) et dans les `extras` de chaque GLB.
- Le fantassin de chaque armée existe déjà dans les quatre environnements (`<armée>-rifleman-desert`…). La tenue d'hiver ajoute gants et cache-col, celle du désert lunettes et chèche.
- Les autres matériaux portent aussi un nom stable : `Insignia` (couleur de l'armée : écussons, bandes), `Vest`, `Helmet`, `Webbing`, `Pack`, `Boots`, `Gun`, `GunMetal`, `GunFurniture`…
- Les tissus ne sont jamais métalliques ; seuls les armes, boucles et outils le sont.

## Arme : dans les mains, dans le dos, ou lâchée

L'arme n'est plus soudée à la main. Elle suit un os à elle, `Prop_Weapon`, posé sur la main droite au repos. Sans rien faire, elle reste donc dans la main, y compris avec un clip Mixamo reciblé.

| Clips | Où est l'arme |
|---|---|
| Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Aim, Attack | dans les mains (tenue de la famille d'arme) |
| Interact, Carry, Climb | **dans le dos**, en bandoulière, ou à l'étui pour les pistolets : les mains sont libres |
| Death | **lâchée** : elle tombe et reste au sol à côté du corps |
| Sling, Unsling | transition : passer l'arme dans le dos, la reprendre |

- La position dans le dos tient compte du sac de chaque rôle.
- Sockets ajoutés : `Socket_Weapon` (sur l'arme) et `Socket_Sling` (dans le dos).
- **Perdre vraiment l'arme** (ramassage, désarmement) : masquer le nœud `Weapon` du soldat et faire apparaître l'objet correspondant, `assets/free/warlike/military/weapons/<arme>.glb`. Le catalogue donne le lien (`weapon.prop`). L'objet a son origine dans la paume, comme `Socket_RightHand` : attaché à ce socket, il se place exactement comme l'arme d'origine. C'est le jeu qui décide ; le moteur ne le fait pas à sa place.
- Tous les soldats ont cet os et les clips `Sling` et `Unsling`.

## Expressions du visage

Sept petits os sous la tête portent les sourcils, les paupières, la lèvre inférieure et les coins de la bouche : `Face_BrowL/R`, `Face_LidL/R`, `Face_Jaw`, `Face_MouthL/R`. Ils existent sur les soldats **et** sur les personnages existants (sauf le robot, sans visage).

| Clip | Effet |
|---|---|
| `Face_Neutral` | visage au repos |
| `Face_Happy`, `Face_Angry`, `Face_Sad`, `Face_Surprised`, `Face_Fear`, `Face_Pain` | l'expression est atteinte en 0,2 s puis tenue |
| `Face_Blink` | un clignement |
| `Face_EyesClosed` | yeux fermés |
| `Face_Talk` | parole en boucle (mâchoire et coins, sans synchronisation labiale) |

- Ces clips n'animent **que** les os du visage. Joués dans une **couche** de l'Animator (mode `override`, sans boucle), ils se posent sur n'importe quel clip du corps : la marche, la visée ou la course continuent. Le poids de la couche règle l'intensité.
- Sans rien faire : `Idle` cligne des yeux une fois par boucle, `Death` grimace puis ferme les yeux.
- Planche : `docs/warlike-military/expressions.webp`. Source : `scripts/assets/warlike-characters/face.mjs`. Tests : `tests/warlike-face.test.mjs`.
- Limites : pas d'os pour les yeux (le regard ne bouge pas), pas de synchronisation labiale, bouche faite de pièces rigides. Sous une cagoule, une visière ou un heaume, seuls les sourcils et les paupières se voient, ou rien.

## Animations

- **Interact** est refait : regard vers la cible, main qui monte, bras qui se tend coude fléchi, appui, retour.
- **Correction d'un défaut partagé** : dans Interact et Attack, le bras partait et revenait tendu à l'horizontale (pose en T) sur la première et la dernière image. Une pose-clé qui ne réglait qu'un côté (`RarmDown`) se mélangeait avec zéro au lieu de la valeur commune (`armDown`). C'est corrigé dans `animations.mjs`, donc aussi pour les 20 personnages existants, dont les GLB sont régénérés.
- **Climb** : montée d'échelle, bras et jambe opposés.

## Budgets

| Usage | Triangles | Matériaux (draw calls) |
|---|---|---|
| Soldat, FPS/TPS et RTS vue rapprochée | 5 500 à 8 600 (limite du test : 9 000) | 21 à 43 |
| Arme séparée | 640 à 1 750 | 2 à 4 |

## Régénérer

```sh
node scripts/assets/build-warlike-military.mjs                                    # GLB, armes, catalogue js/assets/warlike-military.js
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military   # vignettes
python3 scripts/assets/build-thumbnail-atlases.py                                 # vignettes regroupées
node scripts/assets/build-warlike-military.mjs                                    # catalogue avec vignettes
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military --sheets /tmp/planches --only hexa
```

Sources, dans `scripts/assets/warlike-characters/` : `military.mjs` (armées, rôles, équipements, armes) `weapon-holds.mjs` (tenues) et `military-clips.mjs` (clips et trajectoires de l'arme). `tests/warlike-military.test.mjs` vérifie que tout est à jour, le rig, les clips, la place de l'arme dans chaque clip, les palettes et les objets.

Un identifiant d'armée ne doit pas commencer par `atlas-` : l'outil de vignettes réserve ce préfixe.

## Limites et validations restantes

- **Navigateur réel** : non fait. Les vignettes et planches sont posées par le code du moteur (`parseGlb`, `sampleRigPose`, `deformGlbParts`) puis dessinées hors navigateur. L'import dans l'éditeur, Play, la sauvegarde et l'export Web restent à vérifier.
- **Niveaux de détail** : un seul niveau. À 21–43 matériaux par soldat, une armée RTS de plusieurs centaines d'unités demandera un LOD à matériaux fusionnés.
- **Poids** : 105 Mo pour la collection (≈ 750 Ko par soldat, clips inclus dans chaque fichier).
- **Camouflage** : motif à la taille des facettes (5 à 10 cm), pas de texture. Lisible en RTS, simple de près.
- **Mains** : toujours des moufles ; les doigts ne s'enroulent pas sur la poignée.
- **Tenues à deux mains** : calculées sur la base masculine ; sur la base féminine la crosse est à 2–3 cm de l'épaule.
- **Bandoulière** : pas de sangle modélisée. Pendant un fondu de l'Animator vers Interact, l'arme glisse de la main au dos ; jouer `Sling` avant pour un geste propre.
- **Sacs et tubes dans le dos** : ils peuvent traverser le sol dans Death et le dossier dans Sit.
- **Identifiants communs avec Opus** : aucune convention Opus trouvée dans les trois dépôts. Les identifiants `warlike-military-<armée>-<rôle>[-<environnement>]` sont stables ; la correspondance 2D/2.5D reste à définir.
- **Asset Store et Library** : pas encore synchronisés.

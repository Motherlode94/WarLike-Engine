# WarLike Originals · Créatures (Slime Adventure)

Trois familles à ce jour, sous licence **CC0** : 19 slimes, 6 gobelins, 6 squelettes, et 9 armes en objets séparés. Chaque créature est un GLB autonome, avec une armature adaptée à son anatomie, des matériaux nommés, des textures intégrées et ses clips. Ce ne sont que des ressources : aucun gameplay (WL-ENGINE-001).

Ce document décrit d'abord les slimes, puis [les gobelins et les squelettes](#gobelins-et-squelettes).

Direction : `docs/warlike-originals-art-direction.md`, univers Slime Adventure (formes rondes, couleurs claires et saturées, aucune usure réaliste).

## Les slimes

Une espèce se reconnaît à sa **silhouette**. La couleur n'est qu'une palette.

| Espèce (id) | Rang | Taille | Silhouette |
|---|---|---|---|
| Slimelet (`slimelet`) | commun | 0,38 m | petite galette, très grands yeux, pousse à deux feuilles, bulle |
| Slime (`slime`) | commun | 0,67 m | dôme rond, mèche recourbée au sommet |
| Slime de feu (`fire-slime`) | élémentaire | 0,89 m | goutte coiffée de cinq flammes, braises autour |
| Slime d'eau (`water-slime`) | élémentaire | 0,95 m | goutte à pointe recourbée, couronne d'éclaboussures, bulles |
| Slime de glace (`ice-slime`) | élémentaire | 0,90 m | bloc à facettes, éclats de glace dressés sur le dos |
| Slime de terre (`earth-slime`) | élémentaire | 0,69 m | galette large et basse, gros blocs de roche, touffe d'herbe et champignon |
| Slime de vent (`wind-slime`) | élémentaire | 0,79 m | goutte penchée à pointe en spirale, rubans de vent enroulés autour du corps, deux nuages |
| Slime de nature (`nature-slime`) | élémentaire | 0,84 m | dôme coiffé de trois grandes feuilles et d'un bouton de fleur, lianes à la base |
| Slime de foudre (`lightning-slime`) | élémentaire | 0,84 m | corps en étoile à huit pointes, deux antennes en zigzag |
| Slime de poison (`poison-slime`) | élémentaire | 0,50 m | corps qui fond en flaque, coulures, pustules, yeux tombants |
| Slime de lumière (`light-slime`) | élémentaire | 0,75 m | boule lisse, auréole flottante, deux petites ailes |
| Slime des ténèbres (`dark-slime`) | élémentaire | 0,87 m | corps haut, deux cornes courbes, jupe de lambeaux pointus, feux follets |
| Slime de mercure (`metal-slime`) | rare | 0,30 m | petite goutte chromée aplatie, clé de remontoir dans le dos |
| Slime de cristal (`crystal-slime`) | rare | 1,07 m | dôme hérissé de gros prismes |
| Slime chevalier (`knight-slime`) | évolué | 1,04 m | casque à plumet, bouclier rond et épée courte tenus par deux pseudopodes |
| Slime mage (`mage-slime`) | évolué | 1,21 m | grand chapeau pointu à bord large, bâton à orbe, orbes flottants |
| Slime colossal (`giant-slime`) | évolué, mini-boss | 2,04 m | large masse basse, trois slimes fusionnés qui dépassent, gueule à dents |
| Slime draconique (`dragon-slime`) | légendaire, boss | 1,82 m | corps allongé, cornes, crête dorsale, ailes membraneuses, queue |
| Roi slime (`king-slime`) | légendaire, boss | 2,38 m | énorme dôme couronné, col d'hermine, cape, moustaches, sceptre |

Planches : `docs/warlike-creatures/slimes.webp` (toutes les espèces et leur silhouette), `fire-slime.webp` (six vues dont silhouette et sans couleur, puis les clips), `sprites-side.webp` et `sprites-iso.webp`.

## Armature

Os nommés simplement, face vers +Z, gauche de la créature vers +X, pieds à y = 0, en mètres :

```
Root ─ Body (écrasement et étirement) ─ Top (inclinaison) ─ EyeL, EyeR, et ce que porte l'espèce
                                      └ Core (noyau), Mouth
```

- `Body` change d'échelle : le corps s'écrase et s'étire en gardant son volume.
- Chaque appendice a son os : flammes, antennes, éclats, ailes (`WingL`, `WingR`), queue (`Tail1`..`Tail3`), bras (`ArmL`, `ArmR`), couronne, chapeau, clé…
- 8 à 19 os selon l'espèce. Ce n'est pas un humanoïde : pas de reciblage Mixamo.

## Clips

`Idle`, `Walk`, `Run`, `Jump`, `Attack`, `Cast`, `Hit`, `Death`, `Spawn`, dans chaque GLB.

- Walk et Run sont des bonds sur place : c'est le jeu qui déplace la créature.
- Attack : recul, puis détente vers l'avant, gueule ouverte ; le bras armé frappe s'il y en a un.
- Cast : le corps gonfle, les appendices grandissent, puis tout retombe. Pour un sort, une évolution, un cri.
- Death : la créature fond en flaque ; ce qui flotte autour d'elle retombe. Spawn est l'inverse.
- Les appendices bougent dans tous les clips (flammes, ailes, queue, clé qui tourne), plus fort quand la créature court ou attaque.
- Idle cligne des yeux.

## Matériaux et textures

- Matériaux nommés par rôle : `Gel` (le corps), `Core` (le noyau), `Eye`, `Glint`, `Mouth`, puis ceux de l'espèce (`Flame`, `Crystal`, `Steel`, `Gold`, `Wing`…).
- Le corps est translucide et laisse voir le noyau. Les flammes, cristaux, orbes et yeux des espèces sombres émettent de la lumière.
- **Textures intégrées** au GLB (PNG de 48 px, générées par la recette) : gelée, roche, glace, métal brossé, membrane. Elles ne portent que du clair et du foncé ; la teinte vient du matériau. On peut donc recolorer un matériau sans perdre sa texture, dans l'Inspector (Couleurs par matériau) ou par script (`Materials.SetColor("Gel", "#58b7e8")`).
- Palettes prêtes : le slime (pré, azur, corail, prune, miel), le slime de mercure (mercure, or, cuivre), le slime de cristal (améthyste, rubis, émeraude).

## 2D et 2.5D

Chaque créature a deux sprites transparents rendus depuis son modèle 3D, à la même taille (64 px = 1 m) :

- `side/<id>.png` : vue de côté, tournée vers la droite (pack WarLike · Slimes · 2D) ;
- `iso/<id>.png` : isométrique 45°/30° (pack WarLike · Slimes · 2.5D isométrique).

Chaque sprite renvoie à son modèle (`model3dId`), comme ceux du Kit 2.

`assets/free/warlike/creatures/identity.json` est la **fiche d'identité commune** aux versions 3D, 2D et 2.5D : identifiant, taille en mètres, silhouette décrite, couleurs par matériau, parties lumineuses et translucides, palettes, clips. La collection 2D dessinée de l'Asset Store (`free-wlo2d-slime-adventure-…`, dix éléments × trois stades) garde ses identifiants : la table `docs/warlike-originals-correspondence.md` relie chaque slime élémentaire 3D à ses trois stades 2D. Les couleurs de corps des dix slimes élémentaires sont celles de cette collection 2D.

## Budgets

| Rang | Limite | Réel |
|---|---|---|
| commun | 4 000 triangles | 1 040 à 1 060 |
| élémentaire, rare | 6 000 | 970 à 2 170 |
| évolué | 9 000 | 1 540 à 2 410 |
| légendaire | 14 000 | 1 890 à 3 460 |

5 à 12 matériaux par slime, 100 à 300 Ko par GLB. Gobelins : 5 300 à 8 200 triangles ; squelettes : 5 100 à 9 600 (limites : 6 500 à 12 000 selon le rang). 15 à 30 matériaux nommés pour un gobelin, donc autant d'appels de dessin : c'est le prix des pièces recolorables une à une. 15 Mo pour les trois familles, LOD et sprites compris. Le script de construction refuse un modèle hors budget.

## Gobelins et squelettes

Deux familles à deux jambes. Dans chacune, six **corps** différents : tailles de 1 m à 2,4 m, carrures du simple au triple.

### Gobelins

| Espèce (id) | Rang, rôle | Taille | Silhouette | Clips propres | Triangles (LOD 0 / 1 / 2) |
|---|---|---|---|---|---|
| Gobelin éclaireur (`goblin-scout`) | commun, mêlée | 1,01 m | petit, grosse tête, yeux immenses, oreilles en lames, bandeau rouge, dague | Taunt, Sneak | 5694 / 2169 / 1701 |
| Gobelin brute (`goblin-brute`) | évolué, mêlée | 1,52 m | massif et voûté, épaules énormes, bras jusqu'aux genoux, mâchoire à défenses, harnais de fer, massue cloutée | Taunt, Sneak | 6116 / 2257 / 1731 |
| Gobelin chaman (`goblin-shaman`) | rare, lanceur de sorts | 1,20 m | grand et maigre, voûté, coiffe de plumes et de cornes, long nez crochu, mantelet de plumes, bâton à crâne | Taunt, Sneak | 6092 / 2509 / 1809 |
| Gobelin archer (`goblin-archer`) | commun, distance | 1,14 m | sec et haut sur jambes, capuche pointue, cache-œil, arc, carquois dans le dos | Taunt, Sneak, Shoot | 5298 / 2157 / 1611 |
| Gobelin artificier (`goblin-bomber`) | rare, distance | 0,99 m | court et rond, gros ventre, lunettes de cuivre, tablier à poches, tonnelet de poudre dans le dos, bombe à la main | Taunt, Sneak, Throw | 6096 / 2437 / 1793 |
| Chef gobelin (`goblin-chief`) | légendaire, boss | 2,37 m | colosse ventru de 2,3 m, couronne d'os et d'or, cape de fourrure à grand col, épaulières à crânes et défenses, étendard de trophées dans le dos, hachoir géant | Taunt, Sneak | 8216 / 3187 / 1937 |

Corps de chair, mâchoire articulée, longues oreilles mobiles, paupières qui clignent (`LidL`, `LidR`). Chaque gobelin a son visage : taille et inclinaison des yeux, arcade, pommettes, nez (crochu, en boule, pointu), dents (rangée, crocs, chicots, défenses), oreilles entaillées ou percées d'anneaux, cheveux, cicatrices, peintures de guerre, cache-œil. Mains à trois doigts de deux phalanges et pouce opposé, griffes, coudes, genoux, chevilles marqués.

Vêtements en couches : pagne, plastron ou tablier, ceinture à boucle et sacoches, brassards, jambières, épaulières, colliers. Matières : peau, tissu, cuir, fer, rouille, fourrure, os, or, bois, chacune avec sa texture 64 px répétée, et une couleur par sommet (creux assombris, ventre plus clair, mains et pieds plus sombres, légère dérive de teinte) pour que la même matière ne soit jamais uniforme. Le chef mesure 2,35 m et le Seigneur des os 3,04 m. Palettes de peau : forêt, marais, caverne, cendre (une tribu, pas une espèce).

### Squelettes

| Espèce (id) | Rang, rôle | Taille | Silhouette | Clips propres | Triangles (LOD 0 / 1 / 2) |
|---|---|---|---|---|---|
| Squelette guerrier (`skeleton-warrior`) | commun, mêlée | 1,67 m | squelette droit, casque cabossé, épée rouillée levée, bouclier rond au bras gauche | Rattle, Rise | 6354 / 3054 / 1850 |
| Squelette archer (`skeleton-archer`) | commun, distance | 1,66 m | squelette élancé, capuchon en lambeaux, arc long, carquois | Rattle, Rise, Shoot | 6184 / 2842 / 1692 |
| Squelette mage (`skeleton-mage`) | rare, lanceur de sorts | 1,65 m | longue robe en lambeaux jusqu'au sol, grand col dressé, bâton à cristal, yeux bleus | Rattle, Rise, Cast | 6051 / 2869 / 1746 |
| Squelette colosse (`skeleton-brute`) | évolué, mêlée | 2,24 m | colosse voûté de 2,3 m, crâne de bête à cornes, cage thoracique énorme, massue d'os | Rattle, Rise | 6428 / 2908 / 2012 |
| Squelette rampant (`skeleton-crawler`) | commun, mêlée | 0,97 m | demi-squelette sans jambes, ventre à terre, se hisse sur ses bras, colonne traînante | Rattle, Rise | 5104 / 2556 / 1968 |
| Seigneur des os (`bone-lord`) | légendaire, boss | 3,04 m | géant de 3 m en armure noire et or, heaume couronné de cornes, feu d'âme dans la cage thoracique, épaulières à crânes et pointes, col de fourrure, cape déchirée, espadon de 2,5 m | Rattle, Rise, Cast | 9626 / 4720 / 3118 |

Corps en os rigides : chaque os du modèle suit un seul os de l'armature, rien ne s'étire. Palettes d'os : ossuaire, crypte, cendre, ambre. La mort est un effondrement en tas ; `Rise` est le même tas qui se relève. Le rampant n'a pas de jambes : il se traîne sur les bras et n'a pas de saut.

### Armature

- **Humanoïde aux noms Mixamo**, T-Pose, rotations de repos à l'identité, quelles que soient les proportions. L'Avatar humanoïde du moteur le reconnaît sans erreur ni avertissement (test).
- Os de créature en plus : `Jaw` (mâchoire), `Prop_Weapon` (arme tenue) ; gobelins : `EarL`, `EarR`, `LidL`, `LidR` (paupières), `BrowL`, `BrowR` (sourcils) ; squelettes : `GlowL`, `GlowR` (lueur des orbites).
- **Sockets** (os vides, pour le composant Socket 3D) : `Socket_RightHand`, `Socket_LeftHand`, `Socket_Head`, `Socket_Back`, `Socket_BackLeft`, `Socket_BackRight` (omoplates : fourreau, carquois), `Socket_Hip`, `Socket_HipLeft`, `Socket_Shield` (avant-bras gauche), et `Socket_Weapon` sur l'os de l'arme.
- Chaque espèce ajoute sa posture à tous les clips (dos voûté, genoux fléchis) ; les déplacements du bassin sont mis à l'échelle de ses jambes.

### Clips

- Communs : `Idle`, `Jump`, `Hit`, et trois groupes :
  - **déplacement** : `Walk`, `WalkBack` (à reculons), `StrafeLeft`, `StrafeRight` (pas chassés), `Run`, `Charge` (course arme levée), `Dodge` (esquive) ;
  - **attaque** : `Attack` (coup simple), `AttackHeavy` (armé au-dessus de la tête puis frappe en fente), `AttackCombo` (trois coups liés), `AttackLunge` (estoc) ;
  - **mort** : `Death` (sur le dos ; effondrement en tas pour les squelettes), `DeathFront` (à genoux puis face contre terre), `DeathSpin` (vrille et chute sur le flanc). Le corps repose sur le sol quelle que soit sa corpulence, et l'arme est lâchée dans les trois.
- Boss : `Slam` (saut et frappe au sol), `Roar` (rugissement).
- **Expressions** : neuf clips de calque qui ne bougent que le visage (`Jaw`, paupières, sourcils, oreilles, lueur des orbites), à jouer sur un calque de l'Animator par-dessus n'importe quel clip du corps : `Face_Neutral`, `Face_Angry`, `Face_Happy`, `Face_Fear`, `Face_Pain`, `Face_Surprise`, `Face_Sleep`, `Face_Talk`, `Face_Blink`. Le catalogue les liste dans `faceClips`.
- Gobelins : `Taunt` (provocation, mâchoire et oreilles), `Sneak` (marche accroupie).
- Squelettes : `Rattle` (cliquetis des os et de la mâchoire), `Rise`.
- Selon le rôle : `Shoot` (arc tenu de la main gauche, redressé pour le tir), `Cast` (bras levés), `Throw` (lancer).
- Tous les déplacements se font sur place : c'est le jeu qui déplace la créature.

### Équipement détachable

- Chaque pièce est un nœud de maillage à part : `Weapon`, `Shield`, `Hat`, `Armor`, `Cloth`, `Pack`. On peut en masquer une, ou en accrocher une autre à un socket.
- L'arme tenue suit l'os `Prop_Weapon`. Dans `Death`, elle quitte la main et reste au sol.
- Les armes existent aussi en **objets séparés**, origine dans le poing, à accrocher à `Socket_RightHand` :

| Arme | Identifiant | Triangles |
|---|---|---|
| Dague de gobelin | `warlike-creature-prop-goblin-dagger` | 102 |
| Massue cloutée | `warlike-creature-prop-goblin-club` | 152 |
| Hachoir de chef | `warlike-creature-prop-goblin-cleaver` | 44 |
| Bâton de chaman | `warlike-creature-prop-goblin-staff` | 184 |
| Arc court | `warlike-creature-prop-short-bow` | 106 |
| Bombe à mèche | `warlike-creature-prop-goblin-bomb` | 184 |
| Épée rouillée | `warlike-creature-prop-rusty-sword` | 138 |
| Massue d'os | `warlike-creature-prop-bone-club` | 180 |
| Bâton à cristal | `warlike-creature-prop-crystal-staff` | 119 |

### Corps nus, équipement et couleurs

- **Un corps nu par gobelin** : `goblin-<espèce>-base` (six modèles), le même corps et le même visage avec un pagne pour tout vêtement et sans arme. Il garde l'os `Prop_Weapon` et `Socket_Weapon` : une arme accrochée là est lâchée à la mort. Il a tous les clips de la famille, plus `Throw`, `Cast` et `Shoot`, pour composer ses propres classes dans WarLike Engine.
- **Équipement en objets séparés** (`props/`, paquet « Équipement des créatures ») : 9 armes (origine dans le poing), et 14 pièces tirées des créatures, origine sur leur socket : coiffes (`<id>-headgear`, sur `Socket_Head`), paquetages (`<id>-pack`, sur `Socket_Back`), bouclier (`skeleton-warrior-shield`, sur `Socket_Shield`). Une coiffe est à la taille de la tête de son espèce (`madeFor` dans le catalogue) : sur une autre, régler l'échelle du socket.
- **Couleurs dans l'Inspector** : chaque pièce a son matériau nommé (`materialColors`). Les palettes prêtes se combinent, chacune ne touche que ses matériaux : cinq peaux (`peau · forêt`, `marais`, `caverne`, `cendre`, `lune`), cinq teintures de clan pour les tissus (`clan · rouge`, `bleu`, `vert`, `noir`, `ocre`), quatre forges pour le métal (`forge · fer`, `bronze`, `fer noir`, `rouille`) ; quatre teintes d'os pour les squelettes.

### Niveaux de détail et colliders

| Niveau | Fichier | Géométrie | Animations | Textures | Distance conseillée |
|---|---|---|---|---|---|
| LOD 0 | `<id>.glb` | complète | toutes les clés | 64 px | jusqu'à 18 m |
| LOD 1 | `lod1/<id>.glb` | 35 à 50 % des triangles | une clé sur deux | 64 px | 18 à 40 m |
| LOD 2 | `lod2/<id>.glb` | 24 à 39 % : mains en moufles, tubes à trois côtés, petites pièces retirées, tête et cage thoracique gardées rondes | une clé sur trois | aucune (couleurs seules) | au-delà de 40 m |

- Les trois niveaux ont la même armature, les mêmes clips (mêmes noms, mêmes durées, mêmes poses de début et de fin), les mêmes matériaux nommés et les neuf expressions.
- Le catalogue donne les niveaux dans `lods` (`level`, `url`, `triangles`, `distance`).
- **Le moteur ne change pas encore de maillage tout seul** : il sait seulement masquer un objet trop petit à l'écran (LOD Group). Les LOD sont des fichiers prêts, à échanger par script ou à poser à la main, jusqu'à ce que le moteur sache le faire.
- **Animations non mutualisées** : le runtime lit les clips dans le fichier du modèle, il ne sait pas faire jouer à un LOD les clips d'un autre fichier. Chaque LOD embarque donc les siens, allégés. Les partager demandera une évolution du moteur.
- **Chargement** : le catalogue (`js/assets/warlike-creatures.js`) ne contient que des adresses ; un GLB n'est téléchargé que lorsqu'un modèle est posé dans une scène, puis gardé en cache par le chargeur de modèles. Rien de la collection n'est téléchargé au démarrage du moteur.
- **Collider recommandé** dans le catalogue (`collider`) : une capsule autour du corps, pieds au sol. Le moteur ne l'applique pas tout seul.

Poids : 39 Mo pour les trois familles (LOD 0 : 21 Mo ; LOD 1 : 9 Mo ; LOD 2 : 6 Mo ; le reste en sprites, vignettes et props).

Planches dans `docs/warlike-creatures/` : `goblins.webp`, `skeletons.webp` (les six corps et leur silhouette), `goblin-bases.webp` (corps nus), `expressions.webp`, `biped-clips.webp` (déplacements, attaques, morts), `lods.webp` (trois niveaux côte à côte), `goblin-chief.webp`, `bone-lord.webp` (vues, silhouette, sans couleur, LOD 1 et 2).

## Régénérer

```sh
node scripts/assets/build-warlike-creatures.mjs        # GLB, fiche d'identité, catalogues 3D et 2D
python3 scripts/assets/render-warlike-creatures.py     # vignettes, sprites 2D et 2.5D
python3 scripts/assets/build-thumbnail-atlases.py      # vignettes regroupées
node scripts/assets/build-warlike-creatures.mjs        # catalogues avec vignettes et tailles des sprites
python3 scripts/assets/render-warlike-creatures.py --sheets /tmp/planches   # planches de validation
```

Sources, dans `scripts/assets/warlike-creatures/` : `slimes.mjs` (corps, espèces, clips), `biped.mjs` (armature humanoïde de toutes proportions, corps de chair ou d'os, clips), `goblins.mjs`, `skeletons.mjs`, `gltf.mjs` (export GLB générique : os quelconques, émission, transparence, textures, clips avec échelle), `texture.mjs` (textures), `dump.mjs` (pose par le code du moteur, pour le rendu). `tests/warlike-creatures.test.mjs` vérifie les fichiers, le chargement dans le moteur, les clips, les sprites, les palettes et que deux espèces n'ont jamais la même silhouette. `tests/warlike-creatures-bipeds.test.mjs` vérifie l'Avatar humanoïde, les sockets, l'équipement, l'arme lâchée à la mort, les objets séparés, le LOD 1 et la fiche d'identité.

## Limites et validations restantes

- **Navigateur réel** : non fait. Les vignettes, planches et sprites sont posés par le code du moteur (`parseGlb`, `sampleRigPose`, `deformGlbParts`) puis dessinés hors navigateur. Restent à vérifier dans l'éditeur : la transparence du corps, l'émission, Play, la sauvegarde et l'export.
- **Transparence** : les défauts attendus du rendu (tri des parties translucides, faces arrière, ombres) sont décrits pour correction dans `docs/glb-transparency-report.md`.
- **Sprites** : une seule pose par vue. Pas de planches d'animation 2D.
- **Un seul niveau de détail**, suffisant à ces poids.
- **Textures** : petites et procédurales, sans carte de normales.
- **Stades d'évolution** : la collection 2D a trois stades par élément (bébé, adulte, ancien) ; la 3D n'a que l'équivalent du stade adulte.
- **Slimes** : pas encore de LOD ni de sockets (ils pèsent 1 000 à 3 500 triangles).
- **Mains des bipèdes** : trois doigts rigides ; l'arme est posée dans le poing, les doigts ne se referment pas dessus.
- **Squelette rampant** : ses clips debout hérités (Attack, Hit) sont joués à plat ventre ; à revoir à l'écran.
- **Autres familles** (loups et quadrupèdes, golems, créatures végétales, esprits, dragons, autres boss) : à venir, une PR par famille.
- **Asset Store et Library** : pas encore synchronisés.

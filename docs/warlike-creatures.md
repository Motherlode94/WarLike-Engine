# WarLike Originals · Créatures — les slimes (Slime Adventure)

Première famille de créatures : 19 slimes originaux, sous licence **CC0**. Chacun est un GLB autonome, avec sa propre armature, ses matériaux nommés, ses textures intégrées et neuf clips. Ce ne sont que des ressources : aucun gameplay (WL-ENGINE-001).

Direction : `docs/warlike-originals-art-direction.md`, univers Slime Adventure (formes rondes, couleurs claires et saturées, aucune usure réaliste).

## Les espèces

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

5 à 12 matériaux par créature, 100 à 300 Ko par GLB, 4,2 Mo pour la famille. Le script de construction refuse un modèle hors budget.

## Régénérer

```sh
node scripts/assets/build-warlike-creatures.mjs        # GLB, fiche d'identité, catalogues 3D et 2D
python3 scripts/assets/render-warlike-creatures.py     # vignettes, sprites 2D et 2.5D
python3 scripts/assets/build-thumbnail-atlases.py      # vignettes regroupées
node scripts/assets/build-warlike-creatures.mjs        # catalogues avec vignettes et tailles des sprites
python3 scripts/assets/render-warlike-creatures.py --sheets /tmp/planches   # planches de validation
```

Sources, dans `scripts/assets/warlike-creatures/` : `slimes.mjs` (corps, espèces, clips), `gltf.mjs` (export GLB générique : os quelconques, émission, transparence, textures, clips avec échelle), `texture.mjs` (textures), `dump.mjs` (pose par le code du moteur, pour le rendu). `tests/warlike-creatures.test.mjs` vérifie les fichiers, le chargement dans le moteur, les clips, les sprites, les palettes et que deux espèces n'ont jamais la même silhouette.

## Limites et validations restantes

- **Navigateur réel** : non fait. Les vignettes, planches et sprites sont posés par le code du moteur (`parseGlb`, `sampleRigPose`, `deformGlbParts`) puis dessinés hors navigateur. Restent à vérifier dans l'éditeur : la transparence du corps, l'émission, Play, la sauvegarde et l'export.
- **Transparence** : les défauts attendus du rendu (tri des parties translucides, faces arrière, ombres) sont décrits pour correction dans `docs/glb-transparency-report.md`.
- **Sprites** : une seule pose par vue. Pas de planches d'animation 2D.
- **Un seul niveau de détail**, suffisant à ces poids.
- **Textures** : petites et procédurales, sans carte de normales.
- **Stades d'évolution** : la collection 2D a trois stades par élément (bébé, adulte, ancien) ; la 3D n'a que l'équivalent du stade adulte.
- **Autres familles** (gobelins, squelettes, golems, loups, créatures végétales, esprits, dragons, autres boss) : à venir, une PR par famille. L'export `gltf.mjs` est déjà générique ; chaque famille demandera son corps et ses clips.
- **Asset Store et Library** : pas encore synchronisés.

# WAR Vehicles Collection 3D — lot VEH.12 : véhicules de science-fiction

Quinze véhicules de science-fiction originaux : engins à sustentation, marcheurs, rovers, engins volants et machines
industrielles. Aucune franchise, aucun vaisseau, robot ou logo existant n'est reproduit ; les noms sont génériques.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/sci-fi-vehicles/` · identifiants `warlike-scifi-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/sci-fi-vehicles.mjs` (collection `sci-fi-vehicles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre. Un engin à sustentation repose sur ses patins, un
  marcheur sur ses pieds, un engin volant sur son train. `Hull` est immobile dans tous les clips : les marcheurs
  marchent sur place, c'est le jeu qui déplace, soulève ou fait voler le véhicule.

## Modèles

| Véhicule | Longueur × largeur × hauteur (m) | Triangles (LOD 0 / 1 / 2) | Clips |
| --- | --- | --- | --- |
| hover-bike | 3,8 × 1,0 × 1,3 | 772 / 588 / 418 | PadsTilt, Steer |
| hover-car | 4,7 × 2,7 × 1,3 | 988 / 676 / 424 | PadsTilt, CanopyOpen |
| hover-truck | 9,2 × 3,2 × 3,2 | 1460 / 1060 / 544 | PadsTilt, DoorsOpen |
| hover-tank | 8,5 × 4,9 × 2,9 | 1414 / 986 / 656 | PadsTilt, TurretSweep, GunElevate, Fire, SensorSpin, HatchOpen |
| scout-walker | 3,2 × 2,5 × 3,7 | 828 / 696 / 418 | Walk, Crouch, GunSweep, SensorSpin, VisorOpen |
| heavy-walker | 6,5 × 4,8 × 5,0 | 1354 / 1118 / 606 | Walk, Crouch, TurretSweep, GunElevate, RampLower |
| loader-exosuit | 3,4 × 2,3 × 3,0 | 968 / 864 / 516 | Walk, ArmsRaise, ArmsReach, ClampsClose |
| exploration-rover | 5,7 × 5,0 × 3,0 | 2154 / 1442 / 584 | Drive, Reverse, RockersFlex, SolarUnfold, CameraPan, ArmReach, DishRaise |
| assault-crawler | 7,7 × 3,4 × 2,9 | 2588 / 1660 / 474 | Drive, Reverse, Steer, TurretSweep, GunElevate, MissileBoxRaise, RampOpen |
| mining-crawler | 11,6 × 4,1 × 3,9 | 984 / 704 / 456 | Drive, Reverse, BoomSwing, BoomLower, DrillSpin, ChuteLower |
| gunship-drone | 3,9 × 5,4 × 1,5 | 1084 / 916 / 690 | FansSpin, DuctsTilt, TurretSweep, GunDepress, LegsFold |
| dropship | 11,7 × 9,6 × 3,7 | 1044 / 744 / 526 | PodsToFlight, PodsTrim, RampLower, DoorsOpen, GearUp, ChinGunSweep |
| starfighter | 9,2 × 9,9 × 3,0 | 802 / 626 / 390 | CanopyOpen, WingsFold, GearUp, EnginesGimbal |
| orbital-shuttle | 17,9 × 12,5 × 6,2 | 1084 / 838 / 474 | BayDoorsOpen, ElevonsFlex, RuddersTurn, HatchOpen, GearUp, EnginesGimbal |
| orbital-lander | 5,0 × 5,0 × 4,7 | 1104 / 968 / 398 | LegsFold, EngineGimbal, HatchOpen, DishRaise |

## Pièces à connaître

- **Sustentation** : patins `Pad_*` sur leurs nœuds (ils s'inclinent, `PadsTilt`), chacun avec son socket `Socket_Pad_*`
  pour l'effet lumineux. Le champ `hover` donne la hauteur de croisière conseillée et la liste des patins. Au repos
  l'engin est posé (`restHeight` 0).
- **Marcheurs** : chaque patte est une chaîne `Hip_*` → `Shin_*` → `Foot_*`, avec `Socket_Foot_*` au sol. `Walk` et
  `Crouch` sont des cycles simples par rotation des trois articulations, sans cinématique inverse : les pieds glissent
  si le jeu avance à une autre vitesse que le cycle.
- **Engins volants** : nacelles `Pod_*` de la navette de débarquement (stationnaire → vol), ailes repliables du chasseur,
  portes de soute et charge utile `Payload` de la navette orbitale, pattes repliables de l'atterrisseur.
- **Charges amovibles** : `Cargo` (camion), `Load` (chenillé minier), `Payload` (navette orbitale).
- Matériaux : `Paint1` coque, `Paint2` accents, `Paint3` panneaux sombres, `Insignia`, émissifs `Glow` (cyan) et
  `GlowHot` (orange). Dix couleurs de flotte (`SCIFI_COLOURS`). Trois états visuels sous `states`.

## Limites

- Masters légers : 772 à 2 588 triangles. Ce sont des volumes à facettes lisibles de loin, pas des modèles de gros plan.
- La navette orbitale et l'atterrisseur reprennent des formes génériques de véhicules spatiaux (fuselage à aile delta,
  étage à quatre jambes). J'ai écarté la silhouette d'un engin réel pour la navette (double dérive inclinée, plans
  canard, deux moteurs) ; l'atterrisseur reste proche de l'archétype. À juger à l'œil avant publication.
- Aucun intérieur ; `Socket_Interior` là où un intérieur modulaire aurait du sens.
- Le thème `scifi`, l'univers `science-fiction` et le jeu `warlike-frontier` sont des valeurs que j'ai posées dans la
  taxonomie faute de consigne : à renommer si le catalogue en attend d'autres.

## Dépendances exactes de la branche `art-3d-veh12`

- Base : `art-3d-damaged-light` (`airport` + `main`). Aucune collection VEH.01 à VEH.11.
- **Aucune dépendance de branche vers un autre lot**, aucun générateur copié : `sci-fi-vehicles.mjs` n'importe que `kit.mjs`.
- `build-warlike-structures.mjs` : champs facultatifs `flotation`, `colliders`, `turnout`, `cushion` conservés ; un champ facultatif `hover` ajouté de la même façon.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js` ; une ligne de `tests/warlike-damaged-light.test.mjs`.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

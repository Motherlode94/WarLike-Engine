# WAR Vehicles Collection 3D — lot VEH.10 : extension ferroviaire

Quinze modèles ferroviaires fictifs qui complètent la première collection Rail : aucune marque, aucune compagnie,
aucune livrée réelle ; les plaques `Insignia` sont vierges. Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/rail-expansion/` · identifiants `warlike-rail-expansion-<id>`
- Générateur : `scripts/assets/warlike-vehicles/rail-expansion.mjs` (collection `rail-expansion` de `build-warlike-structures.mjs`)
- Convention, identique à la première collection : mètres, +Y haut, +Z avant, voie normale (1,435 m), matériel posé sur
  ses roues à y = 0, attelages à 0,95 m sur `Socket_CouplerFront` / `Socket_CouplerBack`.

**Aucun gameplay ferroviaire n'est dans les assets.** Aucun clip ne déplace `Hull`, aucun clip ne fait pivoter un
bogie : c'est le moteur du jeu qui déplace le train et oriente les bogies en courbe.

## Modèles

| Modèle | Longueur (m) | Triangles (LOD 0 / 1 / 2) | Clips propres (en plus de Drive, Reverse) |
| --- | --- | --- | --- |
| steam-locomotive | 12,1 | 5132 / 3486 / 1362 | DoorsOpen, FireDoorOpen |
| steam-tender | 8,1 | 2732 / 2120 / 760 |  |
| electric-locomotive | 19,9 | 3572 / 2988 / 1436 | PantographsRaise, PantographFrontRaise, DoorsOpen |
| high-speed-power-car | 22,4 | 2402 / 1850 / 892 | PantographRaise, DoorsOpen, NoseHatchOpen |
| high-speed-coach | 24,9 | 2712 / 2160 / 1332 | DoorsOpen |
| shunter | 10,3 | 3970 / 3070 / 1104 | DoorsOpen |
| railcar | 24,9 | 3096 / 2544 / 1460 | DoorsOpen |
| double-deck-coach | 26,9 | 2778 / 2226 / 1530 | DoorsOpen |
| hopper-wagon | 15,9 | 2778 / 2186 / 904 | HatchesOpen, GatesOpen |
| flat-wagon | 19,9 | 3744 / 2792 / 992 | StakesFold |
| gondola-wagon | 14,9 | 2556 / 1928 / 864 | SideDoorsDrop |
| car-carrier-wagon | 26,9 | 2772 / 2180 / 948 | RampsLower |
| crane-wagon | 16,6 | 4196 / 2920 / 1184 | CraneSlew, JibRaise, OutriggersDeploy |
| inspection-trolley | 4,7 | 1432 / 1176 / 544 | BrakeApply |
| track-turnout | 24,0 | 1516 / 1036 / 496 | SwitchThrow |

## Vérifications demandées

| Point | Résultat | Détail |
| --- | --- | --- |
| Attelages | compatibles | Les 14 véhicules du lot et le matériel de grande ligne de la première collection (locomotive diesel, voiture, wagons) ont leurs deux sockets d'attelage dans l'axe, à 0,95 m, fixés à la caisse. Un test croise toutes les paires. |
| Bogies | pivotants | `Bogie_F` / `Bogie_B` pivotent sur l'axe du véhicule, au milieu de leurs essieux, qui sont leurs nœuds enfants. Aucun clip ne les tourne. |
| Écartement | 1,435 m | Roues symétriques, face extérieure entre 0,78 et 0,85 m de l'axe ; rails de l'aiguillage à ±0,7175 m. |
| Pivots de l'aiguillage | au talon | `Blade_L` et `Blade_R` pivotent au talon des lames, à un écartement l'une de l'autre ; `SwitchThrow` déplace les deux pointes du même côté de 0,11 m et la tringle `Stretcher` les suit. |
| Chargements amovibles | nœuds à part | `Coal` (tender), `Load` (wagon plat, tombereau), `Cargo` (draisine) : fixés à la caisse, animés par aucun clip, avec un socket `Socket_Cargo` / `Socket_Coal` pour en poser un autre. Le porte-autos n'a que des sockets (`Socket_Car_Lower_1..5`, `Socket_Car_Upper_1..5`). |
| Première collection Rail | intacte | Ses 15 modèles gardent identifiants, fichiers et SHA-256 ; même hauteur de rail (0,32 m) pour l'aiguillage et la voie droite. |

### Limites à connaître

- **Métro et tramway de la première collection** ont leurs propres attelages, plus bas (0,80 m et 0,60 m) : ils ne
  s'attellent pas au matériel de grande ligne, ni avant ce lot ni après.
- **Grue ferroviaire** : sa flèche dépasse l'attelage avant de 3,2 m. Elle circule avec un wagon plat devant elle.
- **Bielles** : les roues motrices de la locomotive à vapeur et du locotracteur sont des disques ; ce sont les bielles
  d'accouplement (`Rod_L`, `Rod_R`) qui décrivent le cercle des manetons, calées à un quart de tour. Pas de bielle motrice ni de distribution.
- **Aiguillage** : géométrie simplifiée (courbe de 112 m de rayon puis alignement, cœur plein, pas de contre-aiguille
  cintrée). Les champs `turnout` de `metadata.json` donnent l'angle, le rayon, la position des pointes et du cœur.
  `Socket_TrackBranch` et `Socket_TrackBranch_Direction` donnent la sortie déviée et sa direction.
- Les boudins de roue descendent de 4 cm sous le plan de roulement, comme dans la première collection.
- Aucun intérieur ; `Socket_Interior` sur les voitures pour le chantier modulaire.

## Matériaux et états

`Paint1` caisse, `Paint2` bandeau, portes, filets, `Paint3` toit et châssis, `Insignia`. Dix livrées (`RAIL_LIVERIES`).
Trois états visuels : master, `damaged-light/`, `damaged/`, regroupés sous `states`. LOD 1 sous 4 000 triangles.

## Dépendances exactes de la branche `art-3d-veh10`

- Base : `art-3d-damaged-light` (`airport` + `main`), qui contient la première collection Rail. Aucune collection VEH.01 à VEH.09.
- **Aucune dépendance de branche vers un autre lot**, aucun générateur copié : `rail-expansion.mjs` n'importe que
  `kit.mjs` et ne modifie pas `rail.mjs`.
- `build-warlike-structures.mjs` : les champs facultatifs `flotation` et `colliders` du lot VEH.09 sont conservés ;
  un champ facultatif `turnout` est ajouté de la même façon. Aucune autre collection ne les fournit.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js` ; une ligne de `tests/warlike-damaged-light.test.mjs`.

## Non certifié

Aucun rendu navigateur, aucun essai de circulation ou d'attelage en jeu, aucune vérification R2/CDN.

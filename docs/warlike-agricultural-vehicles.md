# WAR Vehicles Collection 3D — lot VEH.06 : agricole

Quinze machines, outils et remorques agricoles fictifs, sans marque ni modèle réel.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/agricultural-vehicles/` · identifiants `warlike-farm-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/agriculture.mjs` (collection `agricultural-vehicles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre ; `Hull` immobile dans tous les clips.

## Modèles, pièces de travail et clips

| Machine | Pièces sur pivot | Clips propres |
| --- | --- | --- |
| farm-tractor, compact-tractor, row-crop-tractor | `Steer_L/R`, `Linkage` (relevage) | `Steer`, `LinkageRaise` |
| articulated-tractor | `FrontFrame` (articulation), `Linkage` | `Steer`, `LinkageRaise` |
| tracked-tractor | `Linkage` | `LinkageRaise` |
| combine-harvester | `Header` → `Reel`, `Auger`, roues arrière directrices | `Steer`, `HeaderRaise`, `ReelSpin`, `AugerSwing` |
| sprayer | `Boom_L`, `Boom_R` | `Steer`, `BoomsFold` |
| utility-vehicle | `Bed` | `Steer`, `BedRaise` |
| plough | roue de jauge | — |
| seed-drill | `Lid` | `LidOpen` |
| cultivator | `Wing_L`, `Wing_R`, `Roller` | `WingsFold` |
| round-baler | `Pickup`, `Tailgate`, `Bale` | `BaleEject` |
| tipping-trailer | `Bed` | `BedRaise` |
| livestock-trailer | `Ramp` | `RampDown` |
| hay-trailer | — | — |

Tous ont `Idle`, `Drive`, `Reverse`. Un test vérifie, machine par machine, que chaque clip déplace réellement sa pièce.

## Attelage

Tracteurs : `Socket_ThreePoint` (porté par `Linkage`, il monte avec le relevage — vérifié), `Socket_Drawbar`, `Socket_PTO`.
Outils et remorques : `Socket_Hitch`, à l'avant, sur l'axe, à hauteur compatible avec la barre d'attelage du tracteur
(vérifié). C'est le moteur de jeu qui attelle : aucun clip ne déplace une machine.

- Autres sockets : `Socket_Driver`, `Socket_Camera_Cockpit`, `Socket_Cargo`, `Socket_Unload` (vis de la moissonneuse), `Socket_Tow`.
- Matériaux recolorables : `Paint1` machine, `Paint2` jantes et accents, `Paint3` châssis, `Insignia`.
- Dix couleurs de ferme (`FARM_COLOURS`), appliquées par masque.
- Trois états visuels : master, `damaged-light/`, `damaged/`, regroupés sous `states`.

## Budget

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Machine jouable (`usage.playable`) | LOD 0 | 760 (charrue) à 3 700 |
| Trafic / RTS (`usage.traffic`) | LOD 1 | 440 à 3 100, toujours sous 4 000 |
| Lointain | LOD 2 | 370 à 2 700 |

Mêmes principes que VEH.04 et VEH.05, acceptés provisoirement ; la qualité en usage jouable reste à juger en navigateur.
## Collider selon la position des pièces

Le `collider` d'une entrée décrit la pose de repos. Quand une pièce mobile change l'encombrement, l'entrée et
`metadata.json` portent en plus `colliderStates`, une boîte par état, mesurée à la fin du clip correspondant :

| Machine | Repos (`collider`) | État | Boîte de l'état |
| --- | --- | --- | --- |
| sprayer | 18,6 m de large (rampes dépliées) | `boomsFolded` (fin de `BoomsFold`) | 3,0 m de large, 8,2 m de long |
| cultivator | 7,0 m de large | `wingsFolded` (fin de `WingsFold`) | 4,4 m de large, 3,1 m de haut |

Un jeu prend la boîte de l'état dans lequel se trouve son Animator ; le moteur n'applique aucun collider de lui-même.
Un test re-mesure chaque boîte sur le fichier GLB, à la fin du clip. Les sprites restent ceux de la pose de repos.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-farm-tractor` (Kit 2) | **Conservée** ici ; remplacée sur place sur la branche Kit 2 à partir de ce lot, ancien fichier gardé dans `legacy/` |
| `warlike-kit2-harvester-truck`, `-wooden-cart` (Kit 2) | **Conservées**, non remplacées : pas d'équivalent exact dans ce lot |
| Les quinze `warlike-farm-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh06`

- Base : `art-3d-damaged-light` (`airport` + `main`). Ne contient aucune collection VEH.01 à VEH.05, ni WPN.01, ni Kit 2.
- **Aucune dépendance de branche vers VEH.04 ou VEH.05** : `logistics.mjs` et `construction.mjs` sont ici des copies
  identiques de ceux de `art-3d-veh04` et `art-3d-veh05`, sans que leurs collections soient enregistrées. Si un de ces
  fichiers change sur une branche, il doit être recopié sur les autres.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs` ; une ligne de `tests/warlike-damaged-light.test.mjs`.
- Aucun registre refondu, aucune interface du moteur ni de catalogue modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN, aucun attelage testé dans le moteur.

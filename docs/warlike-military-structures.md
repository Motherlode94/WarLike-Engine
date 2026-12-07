# WarLike Originals — Structures militaires (lot MIL.12, première partie)

Dix bâtiments et quatre obstacles, construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/structures.mjs`) : mêmes volumes à facettes, mêmes matériaux nommés, même peinture en trois teintes recolorable par les 15 palettes.

| Identifiant (`warlike-structure-…`) | Modèle | Pièces mobiles | Clips en plus de `Idle` |
|---|---|---|---|
| `watchtower` | Mirador | `Searchlight` | `SearchlightSweep` |
| `bunker` | Bunker | `Door` | `DoorOpen` |
| `checkpoint` | Poste de contrôle | `Barrier`, `Door` | `BarrierOpen`, `DoorOpen` |
| `sandbag-nest` | Nid de mitrailleuse | `Mount`, `Barrel` | `TurretSweep`, `GunElevate`, `Fire` |
| `barracks-tent` | Tente de casernement | — | — |
| `command-post` | Poste de commandement | `Dish` | `DishScan` |
| `radar-station` | Station radar | `Radar`, `Door` | `RadarSpin`, `DoorOpen` |
| `fuel-depot` | Dépôt de carburant | `HoseReel` | `HoseUnreel` |
| `ammo-depot` | Dépôt de munitions | — | — |
| `vehicle-hangar` | Hangar à véhicules | `Door_L`, `Door_R` | `DoorsOpen` |
| `hesco-wall`, `concrete-barrier`, `tank-trap`, `barbed-wire` | Obstacles | — | — |

- Fichiers : `assets/free/warlike/military-structures/` — GLB, `lod1/`, `lod2/`, `damaged/` (variante détruite), sprites `side/`, `top/`, `iso/` à 32 px par mètre, `masks/`, `metadata.json`.
- Chaque modèle : Prefab natif et Animator Controller (`Idle` par défaut, un Bool par clip, Trigger `fire`), `bytes` et `sha256`. Les modèles sans pièce mobile partagent un seul Controller.
- `Hull` est le nœud racine, comme sur les véhicules. Sockets selon le rôle : `Socket_Entrance`, `Socket_Guard`, `Socket_Gunner`, `Socket_Vehicle`, `Socket_Cargo`, `Socket_Cover`…
- Le bunker (béton et acier) et les obstacles n'ont pas de peinture de faction.
- Construction : `node scripts/assets/build-warlike-structures.mjs`, rendus : `python3 scripts/assets/render-warlike-vehicles.py --collection military-structures [--sprites|--masks]`.
- Non vérifié en navigateur. Les niveaux de détail des modèles faits surtout de sacs de sable allègent peu au niveau 1.

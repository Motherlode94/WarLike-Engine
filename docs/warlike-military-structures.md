# WarLike Originals — Structures militaires (lot MIL.12)

Vingt-quatre installations et six obstacles, construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/structures.mjs`) : mêmes volumes à facettes, mêmes matériaux nommés, même peinture en trois teintes recolorable par les 15 palettes.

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
| `headquarters` | Quartier général | `Flag`, `Dish` | `FlagWave`, `DishScan` |
| `comms-center` | Centre de communication | `Dish` | `DishScan` |
| `light-vehicle-factory` | Usine de véhicules légers | `Door_L`, `Door_R` | `DoorsOpen` |
| `armor-factory` | Usine de blindés | `Door_L`, `Door_R`, `Gantry` | `DoorsOpen`, `GantryMove` |
| `repair-workshop` | Atelier de réparation | `Lift`, `Hoist` | `LiftRaise`, `HoistTurn` |
| `drone-production-center` | Centre de production de drones | `Shutter`, `Dish` | `ShutterOpen`, `DishScan` |
| `aircraft-hangar` | Hangar aéronautique | `Door_L`, `Door_R`, `Windsock` | `DoorsOpen`, `WindsockSwing` |
| `airfield-tower` | Tour de contrôle | `Radar` | `RadarSpin` |
| `helipad` | Héliport | `Windsock` | `WindsockSwing` |
| `shipyard` | Chantier naval (cale sèche) | `Gantry`, `Gate` | `GantryMove`, `GateOpen` |
| `military-port` | Port militaire (quai) | `CraneBase`, `CraneBoom` | `CraneTurn`, `CraneLift` |
| `field-hospital` | Hôpital de campagne | — | — |
| `logistics-warehouse` | Entrepôt logistique | `Dock1`…`Dock3` | `DocksOpen` |
| `mobile-bridge` | Pont militaire mobile | `Ramp_A`, `Ramp_B` | `RampsRaise` |
| `modular-fortification`, `trench-section`, `hesco-wall`, `concrete-barrier`, `tank-trap`, `barbed-wire` | Obstacles et fortifications | — | — |

- Fichiers : `assets/free/warlike/military-structures/` — GLB, `lod1/`, `lod2/`, `damaged/` (variante détruite), sprites `side/`, `top/`, `iso/` à 32 px par mètre, `masks/`, `metadata.json`.
- Chaque modèle : Prefab natif et Animator Controller (`Idle` par défaut, un Bool par clip, Trigger `fire`), `bytes` et `sha256`. Les modèles sans pièce mobile partagent un seul Controller.
- `Hull` est le nœud racine, comme sur les véhicules. Sockets selon le rôle : `Socket_Entrance`, `Socket_Guard`, `Socket_Gunner`, `Socket_Vehicle`, `Socket_Cargo`, `Socket_Cover`…
- Le bunker (béton et acier) et les obstacles n'ont pas de peinture de faction.
- Construction : `node scripts/assets/build-warlike-structures.mjs`, rendus : `python3 scripts/assets/render-warlike-vehicles.py --collection military-structures [--sprites|--masks]`.
- Les grandes installations sont rendues avec un cadre plus large et un suréchantillonnage 2× (au lieu de 4× pour les véhicules).
- L'eau (port, cale sèche, pont) n'est pas modélisée : elle relève du moteur. La tranchée est posée sur le sol entre deux parapets, elle ne creuse pas le terrain.
- Non vérifié en navigateur. Les niveaux de détail des modèles faits surtout de sacs de sable allègent peu au niveau 1.

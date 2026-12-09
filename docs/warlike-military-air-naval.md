# WarLike Originals — Aéronefs et navires militaires (premier lot)

Cinq aéronefs et cinq navires construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/airnaval.mjs`), dans le même style : volumes à facettes, peinture en trois teintes recolorable par les 15 palettes, pièces mobiles sur leurs pivots.

| Identifiant | Modèle | Pièces mobiles | Clips en plus de `Idle` |
|---|---|---|---|
| `warlike-aircraft-transport-helicopter` | Hélicoptère de transport | `Rotor`, `TailRotor`, `Door_L/R`, trains | `RotorSpin`, `TailRotorSpin`, `DoorsOpen` |
| `warlike-aircraft-attack-helicopter` | Hélicoptère d'attaque | `Rotor`, `TailRotor`, `Gun` | `RotorSpin`, `TailRotorSpin`, `GunSweep` |
| `warlike-aircraft-fighter-jet` | Avion de chasse | `Canopy`, `Gear_N/L/R` | `CanopyOpen`, `GearUp` |
| `warlike-aircraft-cargo-plane` | Avion de transport | `Prop_1…4`, `Ramp`, `Gear_N` | `PropSpin`, `RampOpen` |
| `warlike-aircraft-recon-drone` | Drone de reconnaissance | `Prop`, `Sensor` | `PropSpin`, `SensorScan` |
| `warlike-ship-patrol-boat` | Patrouilleur | `Prop_L/R`, `Rudder_L/R`, `Radar`, `Mount`, `Barrel` | `PropSpin`, `RudderTurn`, `RadarSpin`, `TurretSweep`, `GunElevate`, `Fire` |
| `warlike-ship-assault-rib` | Semi-rigide d'assaut | `Outboard`, `Mount`, `Barrel` | `OutboardTurn`, `TurretSweep`, `GunElevate`, `Fire` |
| `warlike-ship-landing-craft` | Barge de débarquement | `Ramp`, hélices, gouvernails, `Radar` | `RampOpen`, `PropSpin`, `RudderTurn`, `RadarSpin` |
| `warlike-ship-corvette` | Corvette | `Turret`, `Barrel`, `Radar`, hélices, gouvernails | `TurretSweep`, `GunElevate`, `Fire`, `RadarSpin`, `PropSpin`, `RudderTurn` |
| `warlike-ship-attack-submarine` | Sous-marin d'attaque | `Prop`, `Rudder`, `Planes`, `Periscope` | `PropSpin`, `RudderTurn`, `PlanesTilt`, `PeriscopeRaise` |

- Dossiers : `assets/free/warlike/military-aircraft/` et `military-ships/` — GLB, `lod1/`, `lod2/`, `damaged/`, sprites `side/`, `top/`, `iso/`, `masks/`, `metadata.json`.
- **Le corps ne bouge dans aucun clip.** Le moteur fait voler, naviguer, rouler et tanguer ; les sillages restent des effets séparés.
- Aéronefs : posés sur leur train ou leurs patins à y = 0. Navires : posés sur la quille à y = 0 ; `Socket_Waterline` donne le tirant d'eau, `Socket_Wake` le départ du sillage, `Socket_Helm` la barre.
- Chaque modèle : Prefab natif, Animator Controller (`Idle` par défaut, un Bool par clip, Trigger `fire`), `bytes` et `sha256`.
- Construction : `node scripts/assets/build-warlike-structures.mjs` (structures, aéronefs et navires), rendus : `python3 scripts/assets/render-warlike-vehicles.py --collection military-aircraft|military-ships [--sprites|--masks]`.
- Non vérifié en navigateur.

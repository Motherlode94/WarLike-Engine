# WarLike Originals — Drones, robots et artillerie

Huit drones et robots (`assets/free/warlike/military-drones/`, `warlike-drone-<id>`) et quatre pièces d'artillerie (`assets/free/warlike/military-artillery/`, `warlike-artillery-<id>`), construits avec le kit des véhicules (`scripts/assets/warlike-vehicles/drones.mjs`).

| Identifiant | Modèle | Pièces mobiles | Clips en plus de `Idle` |
|---|---|---|---|
| `quadcopter` | Quadricoptère d'observation (1 m) | `Rotor_1…4`, `Camera` | `RotorSpin`, `CameraTilt` |
| `fpv-drone` | Drone FPV d'attaque | `Rotor_1…4`, `Warhead` | `RotorSpin`, `PayloadDrop` |
| `cargo-hexacopter` | Hexacoptère de ravitaillement | `Rotor_1…6`, `Payload`, `Camera` | `RotorSpin`, `PayloadLower`, `CameraTilt` |
| `loitering-munition` | Munition rôdeuse | `Prop` | `PropSpin` |
| `vtol-drone` | Drone VTOL (4 m d'envergure) | `Rotor_1…4`, `Prop`, `Camera` | `RotorSpin`, `PropSpin`, `CameraTilt` |
| `combat-robot` | Robot de combat chenillé | chenilles, `Mount`, `Barrel`, `Mast` | `Drive`, `Reverse`, `TurretSweep`, `GunElevate`, `Fire`, `MastScan` |
| `mule-robot` | Robot mule 6×6 | six roues, `Mast` | `Drive`, `Reverse`, `MastScan` |
| `sea-drone` | Drone naval de surface | `Jet`, `Mast` | `JetTurn`, `MastScan` |
| `towed-howitzer` | Obusier tracté | roues, `Mount`, `Barrel`, `Trail_L/R` | `Drive`, `Reverse`, `GunTraverse`, `GunElevate`, `Fire`, `TrailsClose` |
| `self-propelled-howitzer` | Obusier automoteur | chenilles, `Turret`, `Barrel`, trappes | `Drive`, `Reverse`, `TurretSweep`, `GunElevate`, `Fire`, `HatchOpen` |
| `anti-aircraft-vehicle` | Blindé antiaérien | chenilles, `Turret`, `Barrel`, `Radar` | `Drive`, `Reverse`, `TurretSweep`, `GunElevate`, `Fire`, `RadarSpin`, `HatchOpen` |
| `rocket-launcher-truck` | Camion lance-roquettes | roues directrices, portes, `Launcher`, `Pod` | `Drive`, `Reverse`, `Steer`, `DoorsOpen`, `LauncherTraverse`, `LauncherElevate`, `Fire` |

- Le corps ne bouge dans aucun clip. Tailles réelles : les petits drones font moins d'un mètre, leurs sprites à 32 px par mètre sont donc très petits (la résolution maîtresse à 64 px les doublera).
- Chaque modèle : épave, deux niveaux de détail, trois sprites, masques, Prefab + Animator Controller, SHA-256, `metadata.json`, 15 palettes.
- Non vérifié en navigateur.

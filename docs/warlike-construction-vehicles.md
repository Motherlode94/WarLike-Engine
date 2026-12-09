# WAR Vehicles Collection 3D — lot VEH.05 : chantier

Quinze engins de chantier fictifs, sans marque, sans modèle réel, sans nom d'entreprise.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/construction-vehicles/` · identifiants `warlike-construction-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/construction.mjs` (collection `construction-vehicles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre ; `Hull` immobile dans tous les clips.

## Modèles, pièces de travail et clips

| Engin | Pièces sur pivot | Clips propres |
| --- | --- | --- |
| excavator | `Upper` → `Boom` → `Stick` → `Bucket` | `Slew`, `Dig` |
| mini-excavator | idem + `Blade` | `Slew`, `Dig`, `BladeRaise` |
| bulldozer | `Blade`, `Ripper` | `BladeRaise`, `RipperLower` |
| wheel-loader | `FrontFrame` (articulation) → `Arm` → `Bucket` | `Steer`, `ArmRaise`, `BucketDump` |
| backhoe-loader | `Arm`, `Bucket`, `BackBoom` → `BackStick` → `BackBucket`, `Stabiliser_L/R` | `Steer`, `ArmRaise`, `BackhoeDig`, `BackhoeSwing`, `StabilisersUp` |
| skid-steer | `Arm` → `Bucket` | `ArmRaise`, `BucketDump` |
| telehandler | `Boom` → `BoomExt` → `Forks` | `Steer`, `BoomRaise`, `BoomExtend` |
| dump-truck | `Bed`, portes | `Steer`, `DoorsOpen`, `BedRaise` |
| articulated-hauler | `FrontFrame`, `Bed` | `Steer`, `BedRaise` |
| cement-mixer | `Drum` (axe incliné), `Chute`, portes | `Steer`, `DoorsOpen`, `DrumSpin`, `ChuteSwing` |
| mobile-crane | `Outrigger_L1/L2/R1/R2`, `Upper` → `Boom` → `BoomExt` → `Hook` | `Steer`, `DoorsOpen`, `OutriggersDeploy`, `Slew`, `BoomRaise`, `BoomExtend` |
| road-roller | `Drum_F`, `Drum_R`, `FrontFrame` | `Steer` |
| motor-grader | `Circle` → `Blade` | `Steer`, `BladeTurn`, `BladeRaise` |
| asphalt-paver | `Hopper_L/R`, `Screed` | `HopperFold`, `ScreedRaise` |
| site-dumper | `Skip` (direction par les roues arrière) | `Steer`, `SkipTip` |

Tous ont `Idle`, `Drive`, `Reverse`. Un test vérifie, engin par engin, que chaque clip déplace réellement sa pièce et
qu'aucun ne déplace `Hull`. Les clips ne font que bouger les pièces : cycles de travail, charges et physique restent au jeu.

- Sockets : `Socket_Driver`, `Socket_Camera_Cockpit`, `Socket_Tow`, `Socket_Exhaust`, `Socket_Light_L/R`, et selon l'engin
  `Socket_Tool` (godet), `Socket_Cargo`, `Socket_Hook`, `Socket_Operator` (grue).
- Matériaux recolorables : `Paint1` engin et bras, `Paint2` contrepoids / capots / bennes, `Paint3` châssis, `Insignia`.
- Dix couleurs de chantier (`SITE_COLOURS`), appliquées par masque.
- Trois états visuels : master, `damaged-light/`, `damaged/`, regroupés sous `states`.

## Budget

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Engin jouable (`usage.playable`) | LOD 0 | 1 400 à 6 600 |
| Trafic / RTS (`usage.traffic`) | LOD 1 | 870 à 3 500, toujours sous 4 000 |
| Lointain | LOD 2 | 490 à 1 700 |

Mêmes principes que VEH.04, acceptés provisoirement : la qualité en usage jouable reste à juger en navigateur.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-excavator`, `warlike-kit2-cement-mixer` (Kit 2) | **Conservées** ici ; remplacées sur place sur la branche Kit 2 à partir de ce lot, ancien fichier gardé dans `legacy/` |
| `warlike-vehicle-engineer-armor`, `-recovery-armor` (blindés du génie MIL.02) | **Conservés** ; militaires, non refaits |
| Les quinze `warlike-construction-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh05`

- Base : `art-3d-damaged-light` (`airport` + `main`). Ne contient ni VEH.01, VEH.02, VEH.03, ni la collection VEH.04, ni WPN.01, ni Kit 2.
- **Aucune dépendance de branche vers VEH.04** : `warlike-vehicles/logistics.mjs` est ici une copie identique de celui de
  `art-3d-veh04` (cabines, châssis, roues de camion), sans que sa collection soit enregistrée. Si le fichier change sur
  une branche, il doit être recopié sur l'autre.
- `armor.mjs` de la base fournit les chenilles.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs` ; une ligne de `tests/warlike-damaged-light.test.mjs`.
- Aucun registre refondu, aucune interface du moteur ni de catalogue modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

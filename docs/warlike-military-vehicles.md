# WarLike Originals · Véhicules militaires

Véhicules **fictifs** de la War Military Collection, licence **CC0**. Ce sont des ressources : aucun gameplay (WL-ENGINE-001). Inventaire et ordre des lots : `docs/warlike-military-inventory.md`.

Les véhicules du Kit 2 (`originals-kit2`) et le pack Meshy restent en place, sous leurs identifiants. Ceux-ci sortent sous de nouveaux identifiants (`warlike-vehicle-<id>`), dans `assets/free/warlike/military-vehicles/`.

## Principe

- **Pièces indépendantes** : un véhicule est un arbre de nœuds glTF rigides, pas un bloc ni un maillage à squelette. Tourelle, canon, chaque roue, chaque galet, barbotins, chenilles, trappes, rampe, lame, grue, mât sont des nœuds à part, avec leur pivot là où la pièce tourne. Un script ou un clip fait tourner une pièce sans toucher au reste. Le catalogue liste les pièces dans `parts`.
- **Sockets** (nœuds vides) : `Socket_Driver`, `Socket_Commander`, `Socket_Gunner`, `Socket_Muzzle` (au bout du canon, il suit la tourelle et le recul), `Socket_Exhaust`, `Socket_Smoke`, `Socket_Passengers`, et selon l'engin `Socket_Hook`, `Socket_Sensor`, `Socket_Antenna`, `Socket_JetL`, `Socket_JetR`.
- **Clips** sur les nœuds : `Drive` et `Reverse` (roues, galets, barbotins), `TurretSweep`, `GunElevate`, `Fire` (recul du canon), `HatchOpen`, `RampOpen`, et les clips propres à chaque engin. Le véhicule reste sur place : c'est le jeu qui le déplace.
- **Une géométrie, toutes les factions** : la peinture est faite de trois matériaux (`Paint1`, `Paint2`, `Paint3`) posés en taches de camouflage, plus `Insignia`. Treize palettes dans l'Inspector (`materialPalettes`) : les sept factions (RDC, France, États-Unis, Russie, Chine, Ukraine, Japon, aux couleurs de leurs armées), quatre terrains (forêt, désert, urbain, hiver), deux états (usé, boue). Chaque matériau reste modifiable à la main (`materialColors`).
- **Trois niveaux de détail** : `<id>.glb`, `lod1/<id>.glb`, `lod2/<id>.glb`. Mêmes pièces principales, mêmes sockets, mêmes clips. Distances conseillées : 40 m et 110 m. Les fichiers sont légers (pas de squelette), il n'y a donc pas le problème de poids des soldats.
- **Épave** : `damaged/<id>.glb`, entrée de catalogue `warlike-vehicle-<id>-damaged`. Peinture brûlée et rouillée, tourelle de travers, canon affaissé, chenille gauche déroulée au sol, jupes, galets et antennes en partie arrachés, vitres et phares noirs. Statique, sans clip.
- **Collider conseillé** (`collider`) : une boîte en mètres. Le moteur ne l'applique pas tout seul.
- **Sprites** : profil (`side/`), dessus (`top/`) et isométrique (`iso/`), 32 px par mètre, fond transparent ; catalogue `js/assets/warlike-vehicles-2d.js`.

## Lot MIL.02 · Chars et blindés

| Véhicule (id) | Longueur × largeur × hauteur | Silhouette | Clips propres | Triangles (LOD 0 / 1 / 2) |
|---|---|---|---|---|
| Char léger (`light-tank`) | 7,1 × 3,1 × 3,5 m | bas et court, cinq galets, tourelle arrondie, canon fin à évacuateur | TurretSweep, GunElevate, Fire | 6984 / 3767 / 1664 |
| Char moyen (`medium-tank`) | 8,7 × 3,4 × 3,7 m | six galets, jupes latérales, tourelle moulée à panier arrière, mitrailleuse de toit | TurretSweep, GunElevate, Fire | 8146 / 4837 / 2518 |
| Char lourd (`heavy-tank`) | 10,5 × 4,0 × 4,0 m | massif, sept gros galets, chenilles larges, tourelle carrée haute, canon épais à frein de bouche | TurretSweep, GunElevate, Fire | 8812 / 5367 / 2752 |
| Char de combat principal (`main-battle-tank`) | 10,8 × 3,8 × 3,7 m | long et bas, tourelle en coin à briques réactives, long canon lisse, grand panier arrière | TurretSweep, GunElevate, Fire | 9590 / 5353 / 2722 |
| Chasseur de chars (`tank-destroyer`) | 10,6 × 3,4 × 3,8 m | sans tourelle : casemate basse inclinée, très long canon dans la caisse | GunTraverse, GunElevate, Fire | 6898 / 4396 / 2242 |
| Véhicule de combat d'infanterie chenillé (`ifv-tracked`) | 7,5 × 3,4 × 3,9 m | caisse haute à nez plongeant, petite tourelle à canon automatique et pod de missiles, rampe arrière | RampOpen, TurretSweep, GunElevate, Fire | 8364 / 5111 / 2496 |
| Véhicule de combat d'infanterie à roues (`ifv-wheeled`) | 7,7 × 3,1 × 4,2 m | huit roues, caisse longue en coin, tourelle à canon automatique, rampe arrière | RampOpen, TurretSweep, GunElevate, Fire | 6642 / 2557 / 1070 |
| Transport de troupes chenillé (`apc-tracked`) | 5,8 × 3,0 × 2,4 m | boîte chenillée à cinq galets, face avant presque droite, tourelleau à mitrailleuse, rampe arrière | RampOpen, TurretSweep, GunElevate, Fire | 6480 / 3768 / 1620 |
| Transport de troupes à roues (`apc-wheeled`) | 6,5 × 2,9 × 2,5 m | six roues, caisse en coin, tourelleau à mitrailleuse, rampe arrière | RampOpen, TurretSweep, GunElevate, Fire | 4732 / 1964 / 948 |
| Blindé amphibie (`amphibious-armor`) | 8,5 × 3,4 × 4,0 m | caisse en forme de coque à étrave relevée, volet brise-lames, hydrojets à l'arrière, petite tourelle | RampOpen, TurretSweep, GunElevate, Fire, TrimVaneRaise | 7548 / 4279 / 1864 |
| Blindé de reconnaissance (`recon-armor`) | 5,7 × 2,7 × 3,6 m | six roues, court et bas, tourelle légère, mât d'observation télescopique | TurretSweep, GunElevate, Fire, MastRaise, SensorScan | 5270 / 2041 / 1076 |
| Blindé de commandement (`command-armor`) | 6,2 × 3,1 × 4,7 m | caisse chenillée surélevée, forêt d'antennes, mât télescopique, groupe électrogène sur le toit | RampOpen, MastRaise, DishScan | 6828 / 4096 / 1708 |
| Blindé de dépannage (`recovery-armor`) | 7,4 × 3,6 × 3,9 m | châssis de char sans tourelle, grue repliée le long du flanc, treuil, bêche d'ancrage à l'arrière | CraneTurn, CraneLift, SpadeLower | 7262 / 4708 / 2530 |
| Blindé du génie (`engineer-armor`) | 8,0 × 4,0 × 3,8 m | lame de bulldozer large à l'avant, bras d'excavatrice articulé sur le toit, châssis de char | BladeLower, ArmTurn, ArmDig | 7164 / 4692 / 2560 |

La longueur compte le canon, la hauteur compte les antennes. Planches : `docs/warlike-military-vehicles/armor.webp` (les quatorze et leurs épaves), `main-battle-tank.webp`, `ifv-wheeled.webp`, `engineer-armor.webp` (face, profil, dessus, isométrie, LOD 1, LOD 2, épave, clips), `sprites.webp`.

## Régénérer

```
node scripts/assets/build-warlike-vehicles.mjs            # GLB, LOD, épaves, catalogues
python3 scripts/assets/render-warlike-vehicles.py         # vignettes
python3 scripts/assets/render-warlike-vehicles.py --sprites
python3 scripts/assets/build-thumbnail-atlases.py
node scripts/assets/build-warlike-vehicles.mjs            # catalogue avec vignettes et sprites
python3 scripts/assets/render-warlike-vehicles.py --sheets /tmp/planches
```

Sources dans `scripts/assets/warlike-vehicles/` : `kit.mjs` (nœuds, peinture, clips, export GLB), `armor.mjs` (trains de roulement, caisses, tourelles, les quatorze engins).

## Limites et validations restantes

- **Aucun essai en navigateur réel** : Editor, Play, sauvegarde, Export Web restent à certifier. Les tests Node chargent les GLB avec le lecteur du moteur et posent les clips avec son animateur.
- **Chenilles** : la bande ne défile pas (il faudrait une animation de texture) ; `Drive` fait tourner galets, barbotins et poulies.
- **Roues** : elles tournent, elles ne braquent pas ; pas de suspension.
- **Le moteur ne change pas de maillage selon la distance** et n'applique pas le collider : les LOD et le collider sont des données prêtes.
- **Pas de textures** : couleurs de matériaux seulement, comme le reste de la collection militaire.
- 30 à 105 appels de dessin par véhicule au LOD 0 (un par pièce et par matériau) : c'est le prix des pièces indépendantes.
- Les épaves ne sont pas animées et n'ont pas de LOD.

## Lot MIL.03 — Véhicules terrestres (12)

Recette : `scripts/assets/warlike-vehicles/land.mjs`, même kit et mêmes sorties que le lot MIL.02 (GLB, LOD 1 et 2, épave, profil / dessus / isométrie à 32 px par mètre). Pack `warlike-military-land`.

| Identifiant | Véhicule | Pièces mobiles propres | Clips en plus de `Drive`, `Reverse`, `Steer` |
|---|---|---|---|
| `military-jeep` | Jeep militaire | `Windshield` | `WindshieldFold` |
| `light-tactical-vehicle` | Véhicule tactique léger | quatre portes, `Hatch_Commander` | `DoorsOpen`, `HatchOpen` |
| `military-motorbike` | Moto militaire | `Fork`, `Wheel_F`, `Wheel_B` | — |
| `military-quad` | Quad militaire | `Handlebar` | — |
| `transport-truck` | Camion de transport 6×6 bâché | `Door_L/R`, `Tailgate` | `DoorsOpen`, `TailgateOpen` |
| `tanker-truck` | Camion-citerne 6×6 | `HoseReel`, `Manhole1…3` | `DoorsOpen`, `HoseUnreel`, `ManholesOpen` |
| `military-ambulance` | Ambulance militaire | `RearDoor_L/R` | `DoorsOpen`, `RearDoorsOpen` |
| `armored-jeep` | Jeep blindée | `Cupola`, `Barrel`, quatre portes | `DoorsOpen`, `TurretSweep`, `GunElevate`, `Fire`, `HatchOpen` |
| `military-pickup` | Pickup militaire armé | `Mount`, `Barrel`, `Tailgate` | `DoorsOpen`, `TailgateOpen`, `TurretSweep`, `GunElevate`, `Fire` |
| `mrap` | MRAP à coque en V | `Cupola`, `Barrel`, `RearDoor` | `DoorsOpen`, `TurretSweep`, `GunElevate`, `Fire`, `HatchOpen` |
| `supply-truck` | Camion de ravitaillement 8×8 | `CraneBase`, `CraneBoom`, `Tailgate` | `DoorsOpen`, `TailgateOpen`, `CraneTurn`, `CraneLift` |
| `workshop-truck` | Camion-atelier 6×6 | `Shutter_L/R`, `RearDoor`, `LampMast` | `DoorsOpen`, `ShuttersOpen`, `LampSweep` |

- Direction : les roues avant pendent d'un nœud `Steer_L` / `Steer_R` (la fourche `Fork` sur la moto) qui tourne autour de Y ; `Drive` fait tourner les roues, `Steer` les braque. Le jeu déplace le véhicule.
- Sockets communs : `Socket_Driver`, `Socket_Exhaust` ; selon le rôle `Socket_Commander`, `Socket_Passengers`, `Socket_Cargo`, `Socket_Gunner`, `Socket_Muzzle`, `Socket_Hose`, `Socket_Hook`, `Socket_Stretcher`, `Socket_Workbench`, `Socket_Lamp`.
- L'ambulance porte un marquage médical fictif (croix verte sur fond blanc, matériau `MedicMark`), pas un emblème protégé.
- Les modèles Kit 2 correspondants (`scout-jeep`, `patrol-4x4`, `motorbike`, `quad-bike`, `military-truck`, `fuel-tanker`, `ambulance`) restent en place, identifiants et chemins inchangés.
- Non vérifié en navigateur : rendu, lecture des clips et échange de palettes dans l'éditeur.

## Empreintes, Prefabs, Animator Controllers et données pour la 2D

- **SHA-256** : chaque entrée du catalogue (`js/assets/warlike-vehicles.js`) porte `bytes` et `sha256` pour le modèle, ses deux LOD et son épave.
- **Clip `Idle`** : chaque véhicule a un vrai clip `Idle` qui tient la pose de repos ; c'est l'état par défaut de son Controller.
- **Prefab natif** : `nativePrefab` au format déjà lu par Engine (`mesh3d`, `model3dId`, `animatorGraph`). Glissé dans une scène, le véhicule arrive avec son Animator configuré.
- **Animator Controllers** : `warlikeVehicleAnimatorControllers`, au format des Controllers de projet (`{id, name, revision, graph}`). Les véhicules qui ont les mêmes clips partagent un Controller ; chaque Prefab en reçoit une copie modifiable.
  - Un état par clip réel, aucun clip inventé. `Idle` en entrée.
  - `Drive` et `Reverse` suivent la vitesse mesurée par le moteur (`speed`) et le Bool `reverse`.
  - Boucles et poses tenues (`steer`, `turretSweep`, `doorsOpen`, `hatchOpen`…) : un Bool par clip. `fire` : un Trigger, retour automatique à `Idle`.
  - In-Place (`rootMotion: false`) : aucun clip ne déplace `Hull`.
  - Limite connue : une seule machine à états, donc un seul clip à la fois (rouler et tourner la tourelle en même temps demande des couches Animator par pièce — besoin transmis à ChatGPT).
- **Métadonnées communes** : `assets/free/warlike/military-vehicles/metadata.json` (`warlike.master-models.v1`) décrit chaque modèle maître : fichiers et empreintes, dimensions, nœuds avec parent et pivot, clips avec les nœuds animés, matériaux, sprites, Controller, et les 15 palettes une seule fois (7 factions, 4 terrains, usé, boue, noir, bleu).
- **Masques de matériaux** : `masks/<vue>/<id>.png`, même taille que le sprite. Rouge, vert, bleu = Paint1, Paint2, Paint3 ; blanc = Insignia. Une palette se pose par-dessus le sprite sans dupliquer d'image. `python3 scripts/assets/render-warlike-vehicles.py --masks`.

## Véhicules Kit 2 reconstruits sur place

`scripts/assets/warlike-vehicles/kit2.mjs` reconstruit des véhicules de WarLike Originals · Kit 2 avec le kit véhicules, **sans changer leur identifiant ni leur chemin** (`warlike-kit2-<id>`, `assets/free/warlike/originals-kit2/<id>.glb`).

- Conservé : identifiant, chemin, pack, orientation (+Z vers l'avant), origine au sol, longueur et largeur de l'ancien modèle (au centimètre) ; la hauteur suit l'échelle de la longueur pour garder des roues rondes.
- Nouveau : pièces indépendantes sur leurs pivots, clips (`Drive`, `Reverse`, `Steer`…), sockets, peinture en trois matériaux aux couleurs de l'ancien modèle. Les anciens modèles n'avaient ni clip ni socket : rien de référencé ne disparaît.
- L'ancienne recette procédurale reste dans `assets/procedural/warlike/<id>.json` (champ `formerRecipe`), mais le GLB n'est plus une recette : ces véhicules ne s'ouvrent plus dans « Modèle procédural 3D ».
- Le même chemin sert désormais un autre fichier : l'entrée du catalogue porte `bytes` et `sha256` pour qu'un chargeur distingue le nouveau fichier d'une copie en cache.
- Premier lot (10 sur 38) : `tank`, `apc`, `armored-car`, `scout-jeep`, `patrol-4x4`, `military-truck`, `fuel-tanker`, `motorbike`, `quad-bike`, `ambulance`. Sprites profil et isométrie régénérés pour ces dix seulement.
- Pas de LOD ni d'épave pour ces modèles Kit 2 dans ce lot.

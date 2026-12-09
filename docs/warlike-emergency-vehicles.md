# WAR Vehicles Collection 3D — lot VEH.07 : urgence

Quinze véhicules de police, de secours médical, d'incendie et de dépannage, fictifs : aucune marque, aucune force réelle,
aucun emblème protégé (pas de croix, pas d'étoile de vie, pas d'armoiries ; les panneaux `Insignia` sont vierges).
Statut : **brouillon, non vérifié en navigateur**.

Le manifeste initial de la mission n'est plus dans mes notes : j'ai retenu « urgence » d'après l'ordre des dossiers
(`emergency-vehicles/`). À corriger si VEH.07 désignait autre chose.

- Dossier : `assets/free/warlike/emergency-vehicles/` · identifiants `warlike-emergency-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/emergency.mjs` (collection `emergency-vehicles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre ; `Hull` immobile dans tous les clips.

## Modèles et équipements

| Véhicule | Base | Équipement propre (nœuds) | Clips propres |
| --- | --- | --- | --- |
| patrol-car | berline VEH.01 | rampe, pare-buffle, projecteur, portières bicolores, cloison | — |
| interceptor | coupé VEH.01 | rampe basse | — |
| police-suv | SUV VEH.01 | rampe, pare-buffle, vitres grillagées | — |
| command-car | pick-up double cabine VEH.01 | rampe orange, trois antennes, coffre de benne | — |
| police-van | fourgon bas (constructeur VEH.04) | deux rampes, vitres barreaudées | portes du fourgon |
| police-motorcycle | routière VEH.03 | mât lumineux, feux avant, coffre radio | — |
| ambulance | fourgon long à toit haut (constructeur VEH.04) | deux rampes, climatiseur, panneaux | portes du fourgon |
| rescue-ambulance | propre | cellule carrée, coffres, deux rampes | `RearDoorsOpen` |
| fire-engine | propre | cabine équipage, tableau de pompe, `Monitor` | `MonitorSweep` |
| ladder-truck | propre | `Outrigger_*`, `Turntable` → `Ladder` → `LadderExt` → `Basket` | `OutriggersDeploy`, `TurntableSlew`, `LadderRaise`, `LadderExtend` |
| water-tanker | propre | citerne, coffre de pompe, `Monitor` | `MonitorSweep` |
| rescue-truck | propre | rideaux de coffres, `Mast` (éclairage), treuil | `MastRaise` |
| tow-truck | propre | `Boom` → `Hook`, `Lift` | `BoomRaise`, `LiftLower` |
| crash-tender | propre | 6×6, `Monitor`, `BumperNozzle` | `MonitorSweep` |
| riot-truck | propre | grilles, pare-chocs bélier, `Monitor`, portes arrière | `MonitorSweep`, `RearDoorsOpen` |

Six modèles partent d'un véhicule d'un autre lot et lui ajoutent un équipement de rôle modélisé ; ce ne sont pas des
recolorations, mais leur carrosserie est bien celle du lot d'origine. Les neuf autres sont construits pour ce lot.

- Tous : `Idle`, `Drive`, `Reverse`, `Steer`, `BeaconSpin` (nœud `Beacon`, un tour par boucle, sur place).
- Sockets communs : `Socket_Beacon_L`, `Socket_Beacon_R`, `Socket_Siren` — c'est le jeu qui allume les feux et joue la sirène.
  Selon le véhicule : `Socket_Nozzle`, `Socket_Basket`, `Socket_Hook`, `Socket_Lift`, `Socket_Patient`.
- Matériaux recolorables : `Paint1` caisse, `Paint2` marquages, `Paint3` garnitures, `Insignia`. Lentilles : `BeaconBlue`, `TailLight`, `Hazard`.
- Dix couleurs de service (`SERVICE_COLOURS`), appliquées par masque.
- Trois états visuels : master, `damaged-light/`, `damaged/`, regroupés sous `states`. L'équipement est placé d'après la
  carrosserie seule, jamais d'après une pièce qu'une variante endommagée peut avoir perdue : il est au même endroit dans les trois états.

## Budget

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Véhicule jouable (`usage.playable`) | LOD 0 | 4 100 à 9 500 |
| Trafic (`usage.traffic`) | LOD 1 | 1 500 à 3 700, sous 4 000 |
| Lointain | LOD 2 | 860 à 1 900 |

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-police-car`, `-ambulance`, `-fire-truck` (Kit 2) | **Conservées**. `police-car` et `ambulance` sont déjà refaites sur la branche Kit 2 ; `fire-truck` pourra l'être à partir de `fire-engine` |
| `warlike-vehicle-military-ambulance` (MIL.03) | **Conservée** ; militaire |
| Les quinze `warlike-emergency-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh07`

- Base : `art-3d-damaged-light` (`airport` + `main`). Ne contient aucune collection VEH.01 à VEH.06, ni WPN.01, ni Kit 2.
- **Aucune dépendance de branche vers un autre lot** : `cars.mjs` (VEH.01), `motorcycles.mjs` (VEH.03), `logistics.mjs`
  (VEH.04) et `construction.mjs` (VEH.05) sont ici des copies identiques, sans que leurs collections soient enregistrées.
  `logistics.mjs` exporte désormais aussi `van` ; la même ligne est reportée sur toutes les branches qui en ont une copie.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs` ; une ligne de `tests/warlike-damaged-light.test.mjs`.
- Aucun registre refondu, aucune interface du moteur ni de catalogue modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

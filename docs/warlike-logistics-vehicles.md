# WAR Vehicles Collection 3D — lot VEH.04 : logistique

Quinze véhicules de transport civils fictifs, sans marque, sans livrée réelle, sans nom d'entreprise.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/logistics-vehicles/` · identifiants `warlike-logistics-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/logistics.mjs` (collection `logistics-vehicles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre ; `Hull` immobile dans tous les clips.

## Modèles

| Famille | Modèles |
| --- | --- |
| Fourgon | delivery-van |
| Porteurs | box-truck (hayon), refrigerated-truck, curtain-truck, flatbed-truck (palettes), fuel-truck |
| Tracteurs | semi-tractor, long-nose-tractor, terminal-tractor |
| Semi-remorques | box-trailer, container-trailer, tanker-trailer, flatbed-trailer (tubes) |
| Entrepôt | forklift, pallet-truck |

## Pièces, clips, sockets

- Roues `Wheel_L1…`, `Wheel_R1…` (jumelées à l'arrière des porteurs et tracteurs), fusées `Steer_L/R`, `SteeringWheel`, portes `Door_L/R`.
- Selon le modèle : `RearDoor_L/R`, `Door_Slide`, `Liftgate`, `FifthWheel`, `LandingGear`, `Mast`, `Forks`, `Tiller`.
- Clips : `Idle`, `Drive`, `Reverse`, `Steer`, `DoorsOpen`, puis `RearDoorsOpen`, `SideDoorOpen`, `LiftgateDown`, `LandingGearUp`,
  `FifthWheelLift`, `ForksRaise`, `MastTilt`. Les remorques n'ont pas de `Steer`.
- Attelage : `Socket_FifthWheel` sur les tracteurs, `Socket_Kingpin` sur les remorques, à hauteurs compatibles (vérifié par
  test). C'est le moteur de jeu qui attelle : aucun clip ne déplace un véhicule.
- Autres sockets : `Socket_Driver`, `Socket_Passenger`, `Socket_Cargo`, `Socket_Exhaust`, `Socket_Tow`, `Socket_Light_L/R`, `Socket_Camera_Cockpit`.
- Matériaux recolorables : `Paint1` cabine, `Paint2` caisse / conteneur / citerne, `Paint3` châssis, `Insignia` plaques et panneaux vierges.
- Dix couleurs de flotte (`FLEET_COLOURS`), appliquées par masque.

## Trois états visuels

Master, `damaged-light/` et `damaged/`, regroupés sous `states` dans le catalogue et dans `metadata.json`.

## Budget

La mission ne fixe pas de budget propre aux poids lourds dans les notes dont je dispose ; j'ai retenu :

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Véhicule jouable (`usage.playable`) | LOD 0 | 3 200 à 6 300 (camions et remorques) ; 1 500 (chariot) ; 630 (transpalette) |
| Trafic (`usage.traffic`) | LOD 1 | 380 à 2 700, toujours sous le plafond trafic de 4 000 |
| Lointain | LOD 2 | 270 à 1 300 |

Les grands panneaux (caisses, conteneurs) sont des boîtes simples ; le détail va dans les roues, les cabines et les accessoires.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-box-truck`, `-delivery-van`, `-forklift` (Kit 2) | **Conservées** ici ; leur remplacement sur place se fait sur la branche Kit 2 à partir de ce lot |
| camions militaires MIL.03 (`warlike-vehicle-transport-truck`, `-tanker-truck`…) | **Conservés** ; ce lot est civil, cabines et carrosseries différentes |
| `warlike-airport-baggage-cart`, `-pushback-tug` | **Conservés** ; non refaits |
| Les quinze `warlike-logistics-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh04`

- Base : `art-3d-damaged-light` (elle-même `airport` + `main`). Ne contient ni VEH.01, ni VEH.02, ni VEH.03, ni WPN.01, ni Kit 2.
- Code requis, déjà dans la base : `warlike-vehicles/kit.mjs` (avec l'option `light`), `armor.mjs`, `build-warlike-vehicles.mjs`,
  `render-warlike-vehicles.py`, `warlike-characters/mesh.mjs`.
- Fichiers communs modifiés (mêmes lignes que les autres lots, conflit d'ajout attendu) : `js/assets/catalog.js`,
  `js/assets/real-models-3d.js`, `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs`.
- Fichiers régénérés : `js/core/player-modules.js`, `runtime-files.json`, catalogues `js/assets/warlike-*.js` de la base.
- Aucun registre refondu, aucune interface du moteur modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN, aucun attelage testé dans le moteur.

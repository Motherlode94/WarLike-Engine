# WAR Vehicles Collection 3D — lot VEH.08 : aviation civile

Quinze aéronefs civils fictifs : aucune marque, aucune compagnie, aucune livrée réelle ; les panneaux `Insignia` sont vierges.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/civilian-aircraft/` · identifiants `warlike-civil-aircraft-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/civil-aircraft.mjs` (collection `civilian-aircraft` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol au centre de l'appareil, posé sur son train ; `Hull` immobile dans tous les clips.

## Modèles

| Appareil | Envergure × longueur (m) | Triangles (LOD 0 / 1 / 2) | Particularités |
| --- | --- | --- | --- |
| light-trainer | 10,5 × 7,5 | 1 372 / 1 150 / 718 | aile haute haubanée, train fixe caréné, porte |
| touring-plane | 11,1 × 8,5 | 1 268 / 1 070 / 730 | aile basse, verrière coulissante, train rentrant |
| bush-plane | 13,3 × 9,5 | 1 452 / 1 300 / 850 | gros pneus, roulette de queue, porte cargo |
| seaplane | 13,7 × 9,7 | 1 404 / 1 284 / 970 | deux flotteurs, `Socket_Waterline`, pas de train |
| crop-duster | 15,5 × 10,2 | 1 696 / 1 306 / 806 | trémie, rampes de pulvérisation, `Socket_Spray_L/R` |
| aerobatic-biplane | 7,2 × 6,6 | 1 688 / 1 446 / 874 | deux plans, mâts et haubans, quatre ailerons |
| glider | 17,7 × 7,8 | 880 / 734 / 464 | empennage en T, aérofreins `Airbrake_L/R`, `Socket_Tow` |
| business-jet | 16,8 × 18,7 | 2 400 / 1 776 / 944 | réacteurs arrière, empennage en T, escalier intégré |
| regional-turboprop | 25,1 × 23,9 | 2 840 / 2 304 / 1 624 | aile haute, deux hélices à six pales |
| regional-jet | 26,8 × 29,8 | 2 712 / 1 848 / 944 | réacteurs sous voilure, ailettes |
| airliner | 36,3 × 38,4 | 2 976 / 1 980 / 956 | monocouloir |
| widebody-airliner | 46,9 × 48,2 | 3 524 / 2 302 / 1 088 | deux couloirs, bogies à quatre roues |
| cargo-freighter | 20,5 × 17,2 | 2 008 / 1 820 / 1 236 | fuselage carré, double dérive, rampe arrière `Ramp` |
| light-helicopter | rotor 7,7 × 9,6 | 1 068 / 986 / 806 | bulle vitrée, patins |
| utility-helicopter | rotor 11,2 × 14,4 | 1 856 / 1 630 / 1 110 | portes coulissantes, train à roues, `Socket_Hoist` |

## Pièces mobiles et clips

- Avions : `Prop` / `Prop_n` (`PropSpin`) ou `Fan_n` (`FanSpin`) ; `Rudder` (`RudderTurn`), `Elevator_L/R` (`ElevatorTilt`),
  `Aileron_L/R` (`AileronsRoll`, en opposition), `Flap_L/R` (`FlapsDown`) ; `Gear_N/L/R` (`GearUp` si le train rentre) ;
  `Door` (`DoorOpen`), `Canopy` (`CanopyOpen`), `Ramp` (`RampOpen`), `Airbrake_L/R` (`AirbrakesOpen`).
- Hélicoptères : `Rotor` (`RotorSpin`), `TailRotor` (`TailRotorSpin`), `Door_L/R` et `Door_Slide_L/R` (`DoorsOpen`).
- Sockets : `Socket_Pilot`, `Socket_Copilot`, `Socket_Passengers`, `Socket_Cargo`, `Socket_Camera_Cockpit`, `Socket_Door`,
  `Socket_Light_Nav_L/R`, `Socket_Light_Beacon`, `Socket_Exhaust_n` ; hélicoptères : `Socket_Hook`, `Socket_Skid_L/R`.
- Matériaux recolorables : `Paint1` fuselage et voilure, `Paint2` dérive, filet, capots, `Paint3` nacelles et carénages, `Insignia`.
  Dix livrées (`AIRCRAFT_LIVERIES`), appliquées par masque.
- Trois états visuels : master, `damaged-light/`, `damaged/`, regroupés sous `states`.

### Charnières en flèche : à savoir pour l'import

Les gouvernes d'une aile en flèche ne tournent pas autour d'un axe du monde. Leur nœud porte une **rotation de repos**
(champ `rotation` du nœud glTF) qui couche son axe local sur la ligne de charnière ; les clés des clips sont absolues
(repos × rotation autour de la charnière). Un lecteur qui ignore la rotation de repos d'un nœud placera mal les volets :
c'est le même mécanisme que les flèches d'affût et les rames de la barque. Le pivot publié dans `metadata.json` reste la
position monde du nœud.

## Budget

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Appareil jouable (`usage.playable`) | LOD 0 | 880 à 3 524 |
| Trafic, aéroport (`usage.traffic`) | LOD 1 | 734 à 2 304, sous 4 000 |
| Lointain | LOD 2 | 464 à 1 624 |

Ces masters sont nettement plus légers que ceux des véhicules terrestres (4 000 à 9 500) : un avion a peu de pièces et de
grandes surfaces lisses. Ils conviennent au trafic, au RTS et à la simulation vue de loin ; pour un cockpit jouable en vue
rapprochée il faudrait un intérieur, qui n'est pas modélisé.

## Taille des sprites

Sprites à 32 px/m comme le reste de la collection : le long-courrier fait environ 1 540 px de long en vue de profil.
Je n'ai pas réduit l'échelle ; si Claude 2D préfère 16 px/m pour les gros porteurs, c'est une décision de rendu 2D.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-airport-airliner` (AIR.01) | **Conservée**, identifiant et fichier inchangés |
| `warlike-aircraft-*` (MIL.07/08, militaires) | **Conservées** |
| `warlike-kit2-helicopter`, `-fighter-jet` (Kit 2) | **Conservées** ; militaires |
| Les quinze `warlike-civil-aircraft-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh08`

- Base : `art-3d-damaged-light` (`airport` + `main`). Ne contient aucune collection VEH.01 à VEH.07, ni WPN.01, ni Kit 2.
- **Aucune dépendance de branche vers un autre lot**, et aucun fichier générateur copié d'un autre lot :
  `civil-aircraft.mjs` n'importe que `kit.mjs`.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs` ; une ligne de `tests/warlike-damaged-light.test.mjs`.
- Aucun registre refondu, aucune interface du moteur ni de catalogue modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

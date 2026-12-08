# WAR Vehicles Collection 3D — lot VEH.03 : motos

Quinze deux- et trois-roues fictifs, sans marque ni modèle réel. Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/motorcycles/` · identifiants `warlike-moto-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/motorcycles.mjs` (collection `motorcycles` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant, origine au sol entre les roues ; la machine est droite ; `Hull` immobile dans tous les clips
  (le moteur de jeu roule, penche et déplace la moto).

## Modèles

moped, scooter, maxi-scooter, commuter, naked-roadster, cafe-racer, sport-bike, superbike, cruiser, chopper,
touring-bagger, adventure-bike, motocross, sidecar, trike.

## Pièces, clips, sockets

- `Steer` : fourche, tés, guidon, poignées, leviers, rétroviseurs, phare, garde-boue avant ; `Wheel_F` en est l'enfant.
- `Wheel_R` (ou `Wheel_RL` / `Wheel_RR` pour le trike, `Wheel_S` pour le panier du side-car), `Kickstand`.
- Clips : `Idle`, `Drive`, `Reverse`, `Steer`, `KickstandDown` — un seul Animator Controller pour les quinze.
- Sockets : `Socket_Rider`, `Socket_Pillion`, `Socket_Passenger` (side-car), `Socket_Hand_L/R` (sur `Steer` : les mains
  suivent le guidon), `Socket_Foot_L/R`, `Socket_Light`, `Socket_Exhaust`, `Socket_Camera_Chase`, `Socket_Camera_Cockpit`.
- Matériaux recolorables : `Paint1` réservoir et carénages, `Paint2` livrée et ressorts, `Paint3` cadre, `Insignia` plaques.
- Dix couleurs (`MOTO_COLOURS`), appliquées par masque.

Limite connue : le clip `Steer` tourne autour d'un axe vertical passant par la colonne, pas autour de l'axe incliné de
la fourche ; l'écart est faible aux angles de jeu mais visible sur le chopper.

## Budget

La mission ne fixe pas de budget propre aux motos dans les notes dont je dispose ; j'ai retenu :

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Machine jouable (`usage.playable`) | LOD 0 | 6 000 à 10 500 (plafond du lot : 12 000) |
| Trafic (`usage.traffic`) | LOD 1 | 2 200 à 3 900 (budget trafic : 2 000 – 4 000) |
| Lointain | LOD 2 | 1 000 à 2 000 |

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-motorbike`, `warlike-kit2-quad-bike` (Kit 2) | **Conservées**, identifiants et chemins inchangés |
| `warlike-vehicle-motorbike`, `warlike-vehicle-quad` (MIL.03, militaires) | **Conservées** ; pas de quad dans ce lot pour ne pas les doubler |
| Les quinze `warlike-moto-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh03`

- Base : `airport` (`588d74b`) + `main` fusionné + **`art-3d-damaged-light` fusionnée** (constructeur à trois états, variantes
  `damaged-light/` des collections de la base). Cette branche ne peut donc pas être intégrée avant `art-3d-damaged-light`. Ne contient ni VEH.01, ni VEH.02, ni WPN.01, ni la lignée soldats.
- Code requis, déjà dans la base : `warlike-vehicles/kit.mjs`, `armor.mjs` (via le constructeur), `build-warlike-vehicles.mjs`,
  `render-warlike-vehicles.py`, `warlike-characters/mesh.mjs`.
- Fichiers communs modifiés (mêmes lignes que les autres lots, conflit d'ajout attendu) : `js/assets/catalog.js`,
  `js/assets/real-models-3d.js`, `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs`.
- Fichiers régénérés : `js/core/player-modules.js`, `runtime-files.json`, et les catalogues `js/assets/warlike-*.js` de la base
  (champ `author` uniformisé, identique sur toutes mes branches).
- Aucun registre refondu, aucune interface du moteur modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

## Trois états visuels

Master, `damaged-light/<id>.glb` et `damaged/<id>.glb`, regroupés sous `states` dans le catalogue et dans `metadata.json`.
Mêmes nœuds, pivots, sockets, clips et matériaux recolorables entre le master et la variante intermédiaire (vérifié par test).

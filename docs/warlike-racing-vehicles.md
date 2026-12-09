# WAR Vehicles Collection 3D — lot VEH.02 : course

Quinze machines de course fictives pour REDLINE, sans marque, sans livrée réelle, sans sponsor.
Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/racing-vehicles/` · identifiants `warlike-racing-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/racing.mjs` (collection `racing-vehicles` de `build-warlike-structures.mjs`)
- Branche indépendante de VEH.01 : le lot n'utilise pas `cars.mjs`.
- Convention : mètres, +Y haut, +Z avant, origine au sol ; `Hull` immobile dans tous les clips.

## Modèles

gt-coupe, supercar, hypercar, muscle-car, rally-car, touring-car, drift-car, stock-car, hot-hatch, classic-roadster,
endurance-prototype, formula-racer, racing-kart, rallycross-buggy, trophy-truck.

## Construction

Carrosseries lissées : sections clés (nez, essieu, auvent, pavillon, pont, poupe) reliées par des splines, chaque
couple fait d'un soubassement, d'un flanc galbé, d'une épaule, d'un vitrage et d'un dessus bombé, normales lissées.
Monoplace, kart et buggy ont leur propre construction (coque, pontons, châssis et cage tubulaires).

- Roues : pneu, jante, rayons, écrous ; disque et étrier restent sur le parent et ne tournent pas.
- Poste de pilotage : baquet, harnais, planche de bord, volant, levier, pédales, extincteur, arceau-cage.
- Aérodynamique : lame, dérives, bas de caisse, diffuseur, aileron à plans et flasques, dérive dorsale.
- Nœuds : `Wheel_FL/FR/RL/RR`, `Steer_L/R`, `SteeringWheel`, `Door_FL/FR`, `Hood`, `Trunk`, `Wing` (hypercar), `WingFlap` (monoplace).
- Clips : `Idle`, `Drive`, `Reverse`, `Steer`, `DoorsOpen`, `HoodOpen`, `TrunkOpen`, `WingBrake` (hypercar), `WingOpen` (monoplace).
- Sockets : `Socket_Driver`, `Socket_Camera_Cockpit`, `Socket_Camera_Chase`, `Socket_Exhaust`, `Socket_Tow`, `Socket_Light_L/R`.
- Matériaux recolorables : `Paint1` caisse, `Paint2` livrée (bande, étriers, harnais), `Paint3` aéro, `Insignia` plaques de numéro (vierges).
- Dix livrées (`RACING_LIVERIES`), appliquées par masque.

## Budget

| Usage | Niveau | Triangles |
| --- | --- | --- |
| Véhicule jouable (`usage.playable`) | LOD 0 | 12 900 à 16 700 (budget REDLINE : 12 000 – 25 000) |
| Adversaire (`usage.opponent`) | LOD 1 | 7 000 à 9 500 |
| Lointain | LOD 2 | 1 700 à 3 400 |

Exception : `racing-kart`, 7 900 triangles. Un kart n'a ni carrosserie ni habitacle ; le gonfler à 12 000 n'apporterait
aucun détail visible. Le test du lot l'autorise entre 6 000 et 12 000.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-kit2-sports-car` (Kit 2) | **Conservée**, identifiant et chemin inchangés |
| formes procédurales `vehicle-supercar`, `vehicle-formula`, `vehicle-kart`, `vehicle-rally` du catalogue 3D de base | **Conservées** (formes simples, pas des GLB) |
| Les quinze `warlike-racing-*` | **Nouvelles** |

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN. Les largeurs de boîte incluent
les rétroviseurs.

## Dépendances exactes de la branche `art-3d-veh02`

- Base : `airport` (`588d74b`) + `main` fusionné + **`art-3d-damaged-light` fusionnée** (constructeur à trois états, variantes
  `damaged-light/` des collections de la base). Cette branche ne peut donc pas être intégrée avant `art-3d-damaged-light`. Ne contient ni VEH.01 (n'utilise pas `cars.mjs`), ni VEH.03, ni WPN.01, ni la lignée soldats.
- Code requis, déjà dans la base : `warlike-vehicles/kit.mjs`, `armor.mjs`, `build-warlike-vehicles.mjs`,
  `render-warlike-vehicles.py`, `warlike-characters/mesh.mjs`.
- Fichiers communs modifiés (mêmes lignes que les autres lots, conflit d'ajout attendu) : `js/assets/catalog.js`,
  `js/assets/real-models-3d.js`, `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs`.
- Fichiers régénérés : `js/core/player-modules.js`, `runtime-files.json`, et les catalogues `js/assets/warlike-*.js` de la base
  (champ `author` uniformisé, identique sur toutes mes branches).
- Aucun registre refondu, aucune interface du moteur modifiée.

## Trois états visuels

Master, `damaged-light/<id>.glb` et `damaged/<id>.glb`, regroupés sous `states` dans le catalogue et dans `metadata.json`.
Mêmes nœuds, pivots, sockets, clips et matériaux recolorables entre le master et la variante intermédiaire (vérifié par test).

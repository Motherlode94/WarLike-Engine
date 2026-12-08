# WAR Vehicles Collection 3D — lot VEH.01 : voitures civiles

Quinze voitures civiles fictives, sans marque ni emblème. Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/civilian-vehicles/`
- Générateur : `scripts/assets/warlike-vehicles/cars.mjs` (collection `civilian-vehicles` de `build-warlike-structures.mjs`)
- Identifiants : `warlike-car-<id>` · schéma des métadonnées : `warlike.master-models.v1`
- Convention : mètres, +Y haut, +Z avant, origine au sol ; racine `Hull` immobile dans tous les clips.

## Modèles

microcar, city-car, compact-sedan, family-sedan, luxury-sedan, estate, coupe, convertible, minivan, compact-suv,
family-suv, luxury-suv, pickup-single, pickup-double, off-roader.

Chaque modèle livre : GLB maître, `lod1/`, `lod2/`, `damaged/`, aperçu, sprites côté / dessus / iso (32 px/m),
masques de matériaux, Prefab natif et Animator Controller.

- Nœuds : `Wheel_FL/FR/RL/RR`, `Steer_L/R`, `SteeringWheel`, `Door_*`, `Hood`, `Trunk`.
- Clips : `Idle`, `Drive`, `Reverse`, `Steer`, `DoorsOpen`, `HoodOpen`, `TrunkOpen`.
- Matériaux : `Paint1` (caisse), `Paint2` (secondaire), `Paint3` (garnitures), `Rim`, `Interior`, `Glass`, `Light`, `TailLight`.
- Dix teintes de carrosserie (`CAR_COLOURS`) appliquées par masque, pas par duplication de modèle.

## Budget

Le modèle maître (LOD 0, 3 900 à 4 600 triangles) reste détaillé : c'est le niveau d'une voiture jouable.
Douze maîtres dépassent le budget trafic (2 000 – 4 000) ; le trafic utilise donc le LOD 1 (2 250 à 2 700 triangles).
Chaque entrée du catalogue le déclare : `usage.playable` (LOD 0) et `usage.traffic` (LOD 1, URL et triangles) ; un test le vérifie.

## Filtres

Entrées 3D, sprites et `metadata.json` portent : `category` (`Vehicles`), `genres` (identifiants du Store : `simulation`,
`openworld`, `racing`), `pack`, `packName`, `taxonomy`, `tags`, `author`, `license`. Les sprites portent en plus
`perspective` (`side`, `top`, `isometric`), `perspectiveLabel`, `dimension` (`2d` ou `2.5d`) et `pixelsPerMetre`.

## Inventaire par rapport à l'existant

| Référence existante (Kit 2) | Décision |
| --- | --- |
| `warlike-kit2-compact-car`, `-suv`, `-taxi`, `-police-car`, `-sports-car`, `-rusty-pickup` | **Conservées** : identifiants et chemins inchangés, aucun fichier modifié. |
| Les quinze `warlike-car-*` | **Nouvelles** : carrosseries loftées, proportions propres à chaque modèle (pas de simple recoloration). |

Taxi, police et sport ne sont pas refaits ici : ils relèvent des lots urgence et course.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

## Dépendances exactes de la branche `art-3d-veh01`

- Base : `airport` (`588d74b`) + `main` fusionné + **`art-3d-damaged-light` fusionnée** (constructeur à trois états, variantes
  `damaged-light/` des collections de la base). Cette branche ne peut donc pas être intégrée avant `art-3d-damaged-light`. Ne contient ni VEH.02, ni VEH.03, ni WPN.01, ni la lignée soldats.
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

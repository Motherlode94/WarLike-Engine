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

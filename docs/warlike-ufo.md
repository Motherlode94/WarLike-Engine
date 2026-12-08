# WarLike Originals · OVNI (UFO.01)

Six vaisseaux et quatre personnages d'équipage originaux, avec un prefab natif par modèle. Lot isolé : aucun registre commun,
aucune interface et aucun modèle existant n'est modifié. Aucun design de film, de jeu ou de franchise n'est repris.

État : **brouillon, non vérifié en navigateur, non certifié**.

## Vaisseaux — `assets/free/warlike/ufo/<id>.glb`

| id | nom | taille (m) | clips |
|---|---|---|---|
| scout-saucer | Soucoupe éclaireur | 8,1 × 3,0 × 8,1 | RotorSpin, GearUp |
| abductor-saucer | Soucoupe d'enlèvement | 12,2 × 4,6 × 12,2 | RotorSpin, GearUp, BeamOpen, RampOpen |
| mothership | Vaisseau-mère | 44,4 × 16,4 × 44,4 | RotorSpin, GearUp, BayOpen |
| delta-craft | Aile triangulaire | 15,2 × 3,4 × 15,1 | GearUp |
| cylinder-ship | Vaisseau cylindre | 6,5 × 7,2 × 30,1 | RotorSpin, GearUp, BayOpen |
| probe-orb | Sonde orbe | 2,3 × 2,4 × 2,1 | RotorSpin, SensorScan |

- Kit des véhicules : trois états (`damaged-light/`, `damaged/`) sous une seule référence, deux LOD (`lod1/`, `lod2/`), pivots,
  sockets (`Socket_Beam`, `Socket_Pilot`, `Socket_Ramp`, `Socket_Hangar_*`…), matériaux recolorables `Paint1..3`, `Glow` et `Beam` émissifs.
- Posés sur leur train au repos. La coque ne bouge dans aucun clip : le vol appartient au jeu. `hover` documente la hauteur de
  croisière et le point de sustentation ; il n'y a pas de faisceau modélisé, seulement le socket `Socket_Beam` et l'iris.
- Identifiants de catalogue `warlike-ufo-<id>`.

## Équipage — `assets/free/warlike/ufo/crew/<id>.glb`

| id | nom | silhouette |
|---|---|---|
| alien-grey | Visiteur gris | corps frêle, grand crâne, yeux noirs, combinaison fine |
| alien-pilot | Pilote en scaphandre | casque à visière, sac dorsal, anneaux d'articulation |
| alien-warrior | Guerrier écailleux | crête d'épines, plastron, épaulières, griffes |
| alien-overseer | Superviseur | robe à col haut, crâne allongé, sceptre à orbe |

- Squelette, sockets et clips des personnages WarLike (os `mixamorig:*`, T-pose, face +Z), expressions `Face_*`.
- Pas de clips propres à chaque espèce dans ce lot : ils partagent les clips communs. Pas de sons.
- La visière du pilote est opaque (le format des personnages n'a pas de transparence).

## Prefabs

`js/assets/warlike-ufo.pending.js` exporte `warlikeUfoModels3d` (10 modèles) et `warlikeUfoPrefabs` (10 prefabs natifs au format
de `prefab()` de `build-warlike-vehicles.mjs`). Le suffixe `.pending` le tient hors de la découverte par convention : pour
intégrer, renommer en `warlike-ufo.js`, lancer `npm run build:runtime` et déclarer le pack.

## Reconstruction

    node scripts/assets/build-warlike-ufo.mjs
    python3 scripts/assets/render-warlike-vehicles.py --collection ufo
    node --test tests/warlike-ufo.test.mjs

Les aperçus de l'équipage sont rendus avec `render-warlike-characters.py` (cadrage relevé pour le sceptre et le casque).

## Dépendances exactes

- Base : `main` 2b7c6f18. Lit sans les modifier `scripts/assets/warlike-vehicles/kit.mjs`, `scripts/assets/build-warlike-vehicles.mjs`
  (`buildVehicle`, `prefab`, `sha`, `LOD_DISTANCES`) et `scripts/assets/warlike-characters/*`.
- Fichiers ajoutés uniquement : `scripts/assets/warlike-vehicles/ufo.mjs`, `scripts/assets/warlike-characters/aliens.mjs`,
  `scripts/assets/build-warlike-ufo.mjs`, `js/assets/warlike-ufo.pending.js`, `assets/free/warlike/ufo/**`, `tests/warlike-ufo.test.mjs`, ce document.
- Indépendant de `art-3d-horror01` et de `art-3d-veh12`.

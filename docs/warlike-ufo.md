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

- Squelette, sockets et clips communs des personnages WarLike (os `mixamorig:*`, T-pose, face +Z), expressions `Face_*`.
- **Un langage corporel par espèce** (`scripts/assets/warlike-characters/alien-behaviours.mjs`), adapté à sa morphologie : chaque
  modèle a ses propres `Stance` (boucle), `Prowl` (boucle), `Alert`, `Strike`, `Recoil`, `Fall`, sous les mêmes noms que HOR.01.
  `behaviour.events` associe les événements de jeu aux clips ; l'asset ne déclenche rien.

| id | tempérament | contrainte de morphologie |
|---|---|---|
| alien-grey | frêle, flottant : glisse sur la pointe des pieds, repousse à distance sans toucher | grand crâne, corps mince : tout passe par la tête et les mains |
| alien-pilot | engoncé : bondit comme en faible pesanteur, pousse de tout son scaphandre, tombe d'un bloc | casque rigide : la tête ne tourne pas, le buste pivote |
| alien-warrior | prédateur : bas et large, lacère des deux griffes, ne recule pas | griffes et crête : appuis larges, bras écartés |
| alien-overseer | hautain, lent : sceptre planté, incline l'orbe vers sa cible et la désigne | robe et sceptre le long du bras droit : petits pas, bras droit tendu |

- Transitions : `Alert`, `Strike`, `Recoil` partent de la première image de `Stance` et y reviennent ; `Fall` en part et reste au sol.
- **LOD** : `crew/lod1/` et `crew/lod2/` (regroupement de sommets, mêmes nœuds, sockets et clips ; 18 m et 45 m).
- **Colliders recommandés** : capsule de déplacement et onze volumes de touche attachés aux os ; la tête est élargie pour le
  casque du pilote et décalée vers l'arrière pour le crâne du superviseur.
- Le sceptre du superviseur est solidaire de la main droite : dans `Fall`, il traverse légèrement le sol.
- Les sons restent à la charge de WarLike Studio. La visière du pilote est opaque (pas de transparence dans le format).

## Vérifications faites

- Vaisseaux : LOD décroissants, trois états aux nœuds identiques, sockets à l'intérieur ou juste sous la coque (les sockets
  d'embarquement sont au sol), collider boîte égal aux bornes, prefab aux dimensions du modèle.
- Équipage : six clips sous deux angles sur rendus hors ligne, sauts entre images bornés par test. Pas de vérification en navigateur.

## Prefabs

`js/assets/warlike-ufo.pending.js` exporte `warlikeUfoModels3d` (10 modèles, avec LOD, colliders et comportements) et `warlikeUfoPrefabs` (10 prefabs natifs au format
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
- Fichiers ajoutés uniquement : `scripts/assets/warlike-vehicles/ufo.mjs`, `scripts/assets/warlike-characters/aliens.mjs`, `scripts/assets/warlike-characters/alien-behaviours.mjs`,
  `scripts/assets/build-warlike-ufo.mjs`, `js/assets/warlike-ufo.pending.js`, `assets/free/warlike/ufo/**`, `tests/warlike-ufo.test.mjs`, ce document.
- Indépendant de `art-3d-horror01` et de `art-3d-veh12`.

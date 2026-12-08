# Kit 2 — remplacement sur place par le nouveau style

Les anciens modèles procéduraux du Kit 2 sont remplacés un à un par des modèles du kit véhicules.
Statut : **brouillon, non vérifié en navigateur**.

## Ce qui est préservé

**Aucune variante historique n'est supprimée** : l'ancien fichier de chaque modèle remplacé est conservé, à l'octet près,
dans `assets/free/warlike/originals-kit2/legacy/<id>.glb`, et référencé par le champ `legacy {url, bytes, sha256}` de
l'entrée de catalogue (un test compare le fichier à son empreinte). Ce n'est pas une entrée de catalogue : aucune carte
supplémentaire dans les interfaces.

Identifiant (`warlike-kit2-<id>`), chemin du fichier, pack, catégorie, orientation (+Z), origine au sol et **empreinte au
centimètre** (longueur et largeur de l'ancien modèle ; un test le vérifie). L'ancienne recette reste sur disque dans
`assets/procedural/warlike/`, non liée. Un projet qui référence l'identifiant charge le nouveau modèle à la même place.

Ce qui change : le modèle lui-même (pièces indépendantes, clips, sockets, peinture par matériaux), sa hauteur (de 0,5 à
1,6 fois l'ancienne selon le modèle) et, pour chaque fichier, `bytes` et `sha256` dans le catalogue.

## Véhicules : 31 sur 38

| Vague | Modèles | Reconstruits à partir de |
| --- | --- | --- |
| 1 (10) | tank, apc, armored-car, scout-jeep, patrol-4x4, military-truck, fuel-tanker, motorbike, quad-bike, ambulance | MIL.02, MIL.03 |
| 2 (14) | artillery-gun, rocket-launcher | artillerie MIL.04 |
| | helicopter, attack-helicopter, fighter-jet | aéronefs MIL.07 |
| | patrol-boat, speedboat | navires MIL.10 |
| | compact-car, suv, sports-car, rusty-pickup, taxi (enseigne de toit), police-car (rampe et portières blanches) | voitures VEH.01 |
| | scooter | motos VEH.03 |
| 3 (3) | delivery-van, box-truck, forklift | logistique VEH.04 |
| 4 (2) | excavator, cement-mixer | chantier VEH.05 |
| 5 (1) | farm-tractor | agricole VEH.06 |
| 6 (1) | fire-truck | urgence VEH.07 (`fire-engine`) |

## Restent dans l'ancien style : 7 véhicules

city-bus, garbage-truck, harvester-truck, bicycle, rowboat, survival-raft, wooden-cart.
`harvester-truck` et `wooden-cart` sont conservés tels quels jusqu'à la production d'équivalents exacts.
Ils n'ont pas encore de recette dans le nouveau style ; ils seront remplacés avec les lots logistique, chantier,
agricole, urgence et bateaux civils, pour ne pas dessiner deux fois le même véhicule.

## Autres éléments du Kit 2 : pas commencés

51 objets, 32 bâtiments, 12 éléments de nature (87 modèles hors véhicules et hors pack tactique) sont toujours dans
l'ancien style. Les bâtiments militaires ont déjà un équivalent nouveau style (MIL.12) mais sous d'autres identifiants.

## Dépendances exactes de la branche `art-3d-kit2-style`

- Base : `airport` (`588d74b`) + `main` fusionné, plus le commit `41ec6ea` repris de `kit2-vehicles-new-style` (conservée).
- Copies **identiques** de `warlike-vehicles/cars.mjs` (VEH.01), `motorcycles.mjs` (VEH.03), `logistics.mjs` (VEH.04), `construction.mjs` (VEH.05), `agriculture.mjs` (VEH.06) et `emergency.mjs` (VEH.07) : aucune collection de ces
  lots n'est enregistrée ici, seuls leurs générateurs servent.
- Fichiers modifiés : `scripts/assets/build-warlike-originals.mjs`, `render-warlike-sprites.py`, `warlike-vehicles/kit2.mjs`,
  `warlike-vehicles/armor.mjs` (option `noAerials`), `js/assets/warlike-original-models.js`, `warlike-originals-2d.js`.
- Aucun registre commun modifié, aucune interface du moteur modifiée.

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

## Véhicules : 36 sur 38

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
| 7 (5) | city-bus, garbage-truck, bicycle, rowboat, survival-raft | recettes propres au Kit 2 (`kit2-civil.mjs`) |

## Restent dans l'ancien style : 2 véhicules

`harvester-truck` et `wooden-cart`, conservés tels quels jusqu'à la production d'équivalents exacts.

### Vague 7 : les cinq véhicules sans lot

Aucun lot de la collection ne couvre ces cinq véhicules ; ils ont leur propre recette, `scripts/assets/warlike-vehicles/kit2-civil.mjs`.

| Modèle | Nœuds mobiles | Clips | Triangles |
| --- | --- | --- | --- |
| city-bus | quatre vantaux `Door_1A/1B/2A/2B` côté trottoir (−X), roues, `Steer_*`, `SteeringWheel` | Drive, Reverse, Steer, DoorsOpen | 3 648 |
| garbage-truck | `Tailgate` (trémie, charnière haute), `Lifter` (lève-conteneur), portes, roues | Drive, Reverse, Steer, DoorsOpen, TailgateRaise, BinLift | 6 032 |
| bicycle | `Steer` → `Wheel_F`, `Wheel_R`, `Crank` → `Pedal_L/R` (les pédales restent à plat) | Drive, Reverse, Steer | 2 264 |
| rowboat | `Oar_L`, `Oar_R` sur leurs dames de nage ; au repos les avirons sont rentrés le long du plat-bord | OarsOut, Row | 1 121 |
| survival-raft | `Sail` (vergue et voile sur le mât), `Rudder` (aviron de gouverne) | Idle, Steer, SailTrim | 1 780 |

- L'autobus a désormais ses portes à droite (−X), côté trottoir, comme le reste de la collection ; l'ancien modèle les avait à gauche.
- Matériaux recolorables : `Paint1` (caisse, cadre, coque, voile), `Paint2` (bandeau, benne, garde-boue, liston, baril), `Paint3`.
- **Trois états** : pas encore pour le Kit 2. Cette branche repose sur l'ancien kit, sans l'option `light` ; il faudra y
  fusionner `art-3d-damaged-light` et vérifier que les 36 GLB master ne changent pas d'un octet avant de produire
  `damaged-light/` et `damaged/`.

## Autres éléments du Kit 2 : pas commencés

51 objets, 32 bâtiments, 12 éléments de nature (87 modèles hors véhicules et hors pack tactique) sont toujours dans
l'ancien style. Les bâtiments militaires ont déjà un équivalent nouveau style (MIL.12) mais sous d'autres identifiants.

## Dépendances exactes de la branche `art-3d-kit2-style`

- Base : `airport` (`588d74b`) + `main` fusionné, plus le commit `41ec6ea` repris de `kit2-vehicles-new-style` (conservée).
- Copies **identiques** de `warlike-vehicles/cars.mjs` (VEH.01), `motorcycles.mjs` (VEH.03), `logistics.mjs` (VEH.04), `construction.mjs` (VEH.05), `agriculture.mjs` (VEH.06) et `emergency.mjs` (VEH.07) ; `kit2-civil.mjs` n'existe que sur cette branche : aucune collection de ces
  lots n'est enregistrée ici, seuls leurs générateurs servent.
- Fichiers modifiés : `scripts/assets/build-warlike-originals.mjs`, `render-warlike-sprites.py`, `warlike-vehicles/kit2.mjs`,
  `warlike-vehicles/armor.mjs` (option `noAerials`), `js/assets/warlike-original-models.js`, `warlike-originals-2d.js`.
- Aucun registre commun modifié, aucune interface du moteur modifiée.

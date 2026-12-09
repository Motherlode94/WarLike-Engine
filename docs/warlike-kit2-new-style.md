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

## Véhicules : 38 sur 38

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

| 8 (2) | harvester-truck, wooden-cart | recettes propres au Kit 2 (`kit2-world.mjs`) |

Le camion collecteur (benne basculante, bras, foreuse) et la charrette (ridelle arrière, chargement amovible) n'ont pas
d'équivalent dans VEH.01–12 : ce ne sont pas des doublons.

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

## Trois états visuels : 125 sur 125

Chaque modèle du Kit 2 a ses trois états sous **une seule référence de catalogue** (champ `states` : `master`,
`damagedLight`, `damaged`) : le fichier maître, `damaged-light/<id>.glb` et `damaged/<id>.glb`. Aucune carte supplémentaire.

- `kit.mjs` est désormais la copie identique de celle de `art-3d-damaged-light` (option `light`). Les 125 GLB maîtres ne
  changent pas d'un octet avec ce kit ni avec la production des états (vérifié par `git status` après reconstruction).
- Véhicules issus des lots : états du kit (impacts dans la peinture, vitres, pièces arrachées ; épave rouillée et brûlée).
- Objets, bâtiments, nature : même principe étendu à tous les matériaux (`aged` dans `kit2-world.mjs`) : les grandes faces
  sont découpées là où passe la limite d'une plage, puis des plages de triangles passent en `Burnt` et `Rust`. Feux et
  lumières éteints et vitres percées dans l'état détruit.
- `damaged-light` garde les nœuds, les sockets, les clips et les peintures recolorables du maître (testé). L'épave n'a pas de clip.
- L'ajustement à l'empreinte est mesuré sur le modèle intact et appliqué tel quel à ses états : un état qui a perdu des
  pièces reste à la place et à l'échelle de son maître.
- Poids : 250 GLB de plus, environ 36 Mo (maîtres : 14,5 Mo). Pas de sprites ni d'aperçus pour les états dans cette passe.

## Autres éléments du Kit 2 : 87 sur 87

Les 87 éléments qui ne sont pas des véhicules (objets, bâtiments, nature) sont reconstruits sur place avec le kit, dans
`scripts/assets/warlike-vehicles/kit2-world.mjs`. **Les 125 modèles du Kit 2 sont désormais dans le nouveau style.**

- Chaque recette est écrite aux dimensions du modèle qu'elle remplace : longueur, largeur **et hauteur** de l'ancien modèle
  (option `fitHeight` ; les véhicules gardent la règle « la hauteur suit la longueur » pour des roues rondes).
- Identifiant, chemin, pack, catégorie, orientation et origine inchangés ; ancien fichier conservé dans `legacy/`.
- Pièces indépendantes, clip `Idle` statique partout, clips là où quelque chose bouge (portes, couvercles, drapeaux,
  manivelles, tourelles, herses, flammes, plateforme, pointes), au moins un socket par modèle, matériaux unis.
- Aucun doublon avec VEH.01–12 (objets, bâtiments, nature). Les bâtiments militaires MIL.12 existent sous d'autres
  identifiants ; ceux du Kit 2 gardent les leurs.
- Contrôle : planche isométrique des 89 modèles sur rendus hors ligne. Pas de vérification en navigateur.

## Dépendances exactes de la branche `art-3d-kit2-style`

- Base : `airport` (`588d74b`) + `main` fusionné, plus le commit `41ec6ea` repris de `kit2-vehicles-new-style` (conservée).
- Copies **identiques** de `warlike-vehicles/cars.mjs` (VEH.01), `motorcycles.mjs` (VEH.03), `logistics.mjs` (VEH.04), `construction.mjs` (VEH.05), `agriculture.mjs` (VEH.06) et `emergency.mjs` (VEH.07) ; `kit2-civil.mjs` et `kit2-world.mjs` n'existent que sur cette branche : aucune collection de ces
  lots n'est enregistrée ici, seuls leurs générateurs servent.
- Fichiers modifiés : `scripts/assets/build-warlike-originals.mjs`, `render-warlike-sprites.py`, `warlike-vehicles/kit2.mjs`,
  `warlike-vehicles/armor.mjs` (option `noAerials`), `js/assets/warlike-original-models.js`, `warlike-originals-2d.js`.
- Aucun registre commun modifié, aucune interface du moteur modifiée.

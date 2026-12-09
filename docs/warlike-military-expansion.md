# WAR Vehicles Collection 3D — lot VEH.11 : extension militaire

Quinze véhicules militaires de soutien et de spécialité, fictifs : aucune armée réelle, aucun marquage réel, aucun
emblème protégé. Statut : **brouillon, non vérifié en navigateur**. Assets seulement : aucun comportement d'arme,
aucune logique de tir ni de dégâts.

- Dossier : `assets/free/warlike/military-expansion/` · identifiants `warlike-military-expansion-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/military-expansion.mjs` (collection `military-expansion` de `build-warlike-structures.mjs`)
- Même kit, même peinture de camouflage (`Paint1` à `Paint3` en taches) et mêmes palettes d'armées que les premiers
  véhicules militaires. Convention : mètres, +Y haut, +Z avant, origine au sol au centre ; `Hull` immobile dans tous les clips.

## Modèles

| Véhicule | Longueur × largeur (m) | Triangles (LOD 0 / 1 / 2) | Clips propres |
| --- | --- | --- | --- |
| bridge-layer | 8,0 × 4,7 | 8030 / 5222 / 2636 | BridgeUnfold, BladeLower, HatchOpen |
| mine-clearing-vehicle | 9,2 × 3,8 | 8014 / 5154 / 2582 | PloughRaise, LauncherElevate, HatchOpen |
| mortar-carrier | 6,3 × 3,1 | 7190 / 4450 / 2288 | RoofOpen, MortarTraverse, MortarElevate, RampOpen, HatchOpen |
| air-defence-launcher | 8,2 × 3,0 | 8536 / 4728 / 1946 | Steer, DoorsOpen, LauncherTraverse, CanistersElevate, RadarSpin, JacksDown |
| tracked-rocket-launcher | 7,5 × 3,2 | 8038 / 4990 / 2692 | LauncherTraverse, PodElevate, ShuttersClose, HatchOpen |
| anti-tank-carrier | 5,2 × 2,5 | 3890 / 1718 / 1056 | Steer, DoorsOpen, MastRaise, LauncherTraverse |
| ballistic-launcher | 12,8 × 3,0 | 8744 / 4572 / 2082 | Steer, DoorsOpen, MissileErect, JacksDown |
| radar-truck | 8,2 × 3,4 | 8432 / 4688 / 1774 | Steer, DoorsOpen, MastRaise, AntennaSpin, ArrayFold |
| command-post-truck | 8,5 × 3,0 | 8796 / 4712 / 2006 | Steer, DoorsOpen, AwningRaise, MastRaise, DishRaise |
| tank-transporter | 14,5 × 3,0 | 11088 / 5284 / 2342 | Steer, DoorsOpen, RampsLower, WinchSpin |
| fast-attack-buggy | 4,2 × 2,1 | 3408 / 1548 / 834 | Steer, GunTraverse, GunElevate |
| articulated-carrier | 7,6 × 2,0 | 1320 / 1044 / 768 | Articulate, RearPitch, DoorsOpen |
| assault-hovercraft | 12,0 × 6,1 | 1430 / 1244 / 712 | FansSpin, LiftFanSpin, RuddersTurn, RampLower, RadarSpin, GunTraverse |
| scout-helicopter | 10,2 × 3,0 | 956 / 834 / 610 | RotorSpin, TailRotorSpin, SightScan, DoorsOpen |
| tiltrotor-transport | 17,9 × 23,4 | 1300 / 1020 / 600 | RotorsSpin, NacellesTilt, RampOpen, GearUp, FlapsDown, RuddersTurn |

## Pièces à connaître

- **Poseur de pont** : `Bridge` (moitié basse) → `BridgeUpper` (moitié haute) ; `BridgeUnfold` fait passer la moitié
  haute par-dessus, de l'arrière vers l'avant. Le pont n'est pas posé au sol par un clip : `Socket_Bridge_Near_End` et
  `Socket_Bridge_Far_End` donnent ses extrémités.
- **Convertible** : `Nacelle_L/R` basculent (`NacellesTilt`, 0 = stationnaire, 1 = croisière) ; `Prop_L/R` en sont les
  enfants et tournent autour de leur propre arbre quelle que soit l'inclinaison.
- **Chenillé articulé** : `Rear` est le module arrière entier (ses roues, sa porte), en lacet (`Articulate`) et en tangage (`RearPitch`).
- **Aéroglisseur** : posé sur sa jupe dégonflée à y = 0 ; le champ `cushion` et `Socket_Cushion` donnent la hauteur de jupe.
- **Lanceurs** : `Launcher` en gisement, `Canisters` / `Pod` en site ; `Erector` dresse le conteneur du lanceur lourd ; `Jack_*` cale le camion.

## Limites

- Les trois engins aériens et l'aéroglisseur ont des masters légers (956 à 1 430 triangles), comme les aéronefs du lot
  VEH.08 ; les véhicules terrestres sont entre 3 400 et 11 100.
- Les camions reprennent la cabine avancée des premiers véhicules militaires (`cabOverTruck`) : même silhouette de cabine.
- Le porte-char est d'une seule pièce (tracteur et plateau), sans sellette articulée.
- Pas de munitions séparées, pas d'intérieur.

## Dépendances exactes de la branche `art-3d-veh11`

- Base : `art-3d-damaged-light` (`airport` + `main`), qui contient les premières collections militaires.
- `military-expansion.mjs` importe `kit.mjs`, `armor.mjs` et `land.mjs`, tous trois présents sur la base et **non modifiés**.
  Aucune dépendance vers un lot VEH.01 à VEH.10, aucun générateur copié.
- `build-warlike-structures.mjs` : champs facultatifs `flotation`, `colliders`, `turnout` conservés ; un champ facultatif `cushion` ajouté de la même façon.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js` ; une ligne de `tests/warlike-damaged-light.test.mjs`.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN.

## Contraste pour la caméra RTS

Retour pris en compte après la première livraison du lot : taches de camouflage plus grandes (`camo` 0,62 au lieu de 0,9),
deuxième peinture plus sombre et troisième plus claire, train de roulement et chenilles plus sombres, métal nu plus clair,
vitrages plus bleus (`CONTRAST` dans le générateur). Les palettes d'armées recolorent toujours `Paint1` à `Paint3` comme
sur les premiers véhicules. Les GLB de ce lot ont donc changé entre le commit `1b37f62` et le commit suivant ; aucun
autre lot n'est touché.

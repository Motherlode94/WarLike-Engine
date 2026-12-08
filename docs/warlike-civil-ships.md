# WAR Vehicles Collection 3D — lot VEH.09 : navires civils

Quinze embarcations et navires civils fictifs : aucune marque, aucun armement, aucun pavillon, aucune livrée réelle ;
les plaques de nom `Insignia` sont vierges. Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/civilian-ships/` · identifiants `warlike-civil-ship-<id>` · catégorie `Vehicles`
- Générateur : `scripts/assets/warlike-vehicles/civil-ships.mjs` (collection `civilian-ships` de `build-warlike-structures.mjs`)
- Convention : mètres, +Y haut, +Z avant (l'étrave), origine **sous la quille** au centre du navire. Un navire est posé sur sa
  quille à y = 0 ; c'est le jeu qui l'enfonce jusqu'à `Socket_Waterline`.

**Aucune logique de navigation n'est dans les assets.** Aucun clip ne déplace `Hull` : ni avance, ni roulis, ni tangage,
ni flottaison. Les clips ne font que tourner ou translater des pièces ; le créateur du jeu décide quand les jouer.

## Modèles

| Navire | Longueur × largeur (m) | Tirant d'eau | Triangles (LOD 0 / 1 / 2) |
| --- | --- | --- | --- |
| inflatable-dinghy | 4,0 × 1,8 | 0,14 | 1 176 / 978 / 628 |
| fishing-skiff | 5,6 × 2,0 | 0,22 | 885 / 861 / 749 |
| jet-ski | 3,5 × 1,2 | 0,20 | 835 / 827 / 363 |
| speedboat | 7,6 × 2,5 | 0,36 | 1 455 / 1 419 / 891 |
| sailing-yacht | 10,6 × 3,3 | 2,10 | 2 485 / 1 881 / 473 |
| motor-yacht | 16,9 × 4,8 | 0,95 | 3 311 / 2 807 / 1 447 |
| pilot-boat | 13,0 × 4,5 | 0,85 | 3 055 / 2 763 / 1 267 |
| rescue-lifeboat | 8,7 × 3,0 | 0,70 | 1 451 / 1 409 / 679 |
| fishing-trawler | 23,8 × 7,2 | 2,20 | 3 463 / 3 179 / 1 251 |
| tugboat | 26,4 × 9,5 | 2,60 | 4 643 / 4 103 / 1 743 |
| river-barge | 39,0 × 8,2 | 2,10 | 4 307 / 3 451 / 847 |
| car-ferry | 45,6 × 14,2 | 2,60 | 6 171 / 4 879 / 1 407 |
| coastal-freighter | 58,8 × 11,4 | 4,20 | 6 537 / 4 913 / 1 249 |
| container-feeder | 79,0 × 14,0 | 5,60 | 10 201 / 5 693 / 1 661 |
| coastal-tanker | 69,0 × 12,2 | 4,80 | 7 317 / 5 633 / 1 361 |

## Liste de vérification demandée

| Point | État | Où |
| --- | --- | --- |
| Hélices, gouvernails, hors-bord articulés | fait | `Prop` / `Prop_L/R` (`PropSpin`), `Rudder*` (`RudderTurn`), `Outboard` → `Prop` (`Steer`, `EngineTilt`), `Nozzle` et `Handlebar` de la motomarine |
| Grues, rampes, ancres, portes mobiles | fait | `Crane` → `Jib` (`CraneSlew`, `JibRaise`), `HoseCrane`, `Ramp_Bow` / `Ramp_Stern` (`RampsLower`), `Anchor` (`AnchorDrop`), `Door` (`DoorOpen`), `Hatch*`, `Outrigger_L/R`, `NetDrum`, `Winch`, `TowHook`, `Monitor`, `Searchlight`, `Radar` |
| Conteneurs et cargaisons amovibles | fait, par travée | `Containers_1` à `Containers_6` (une travée = un nœud, pas un conteneur = un nœud), `HatchCover_1/2`, `Cargo`, `Cargo_L/R`, `Tender`, `Lifeboat_L/R` : nœuds à part, qu'aucun clip n'anime sauf `HatchCoversLift` |
| Voiles orientables | fait | `Boom` porte la grand-voile (`BoomSwing`), `Jib` le foc (`JibSwing`) ; `Socket_Main_Sheet`, `Socket_Jib_Sheet` |
| Sockets d'amarrage, de remorquage, d'embarquement | fait | `Socket_Mooring_Bow`, `Socket_Mooring_Stern`, `Socket_Tow` (point de remorque arrière), `Socket_Towed` (étrave), `Socket_Boarding_L/R` sur les quinze |
| Ligne de flottaison et centre de flottabilité | fait, **approché** | `Socket_Waterline`, `Socket_Buoyancy`, champ `flotation` (voir ci-dessous) |
| Matériaux recolorables, trois états | fait | `Paint1` œuvres mortes, `Paint2` superstructures, `Paint3` carène ; dix couleurs de coque ; master, `damaged-light/`, `damaged/` |
| Colliders distincts du rendu | fait | `collider` (boîte globale) et `colliders` (boîte `hull`, boîte `upperworks`) : des données, pas le maillage |
| LOD pour les grandes distances | fait | LOD 2 entre 363 et 1 743 triangles quel que soit le navire ; distance de bascule `lodFar` = 4 |
| Intérieurs modulaires ultérieurs | préparé | `Socket_Interior` sur les onze navires à roufs ; aucun intérieur modélisé |

### Flottaison

`flotation` dans `metadata.json` et dans l'entrée de catalogue : `draught`, `centreOfBuoyancy [x, y, z]`, `displacedVolume`
(m³), `waterlineLength`, `waterlineBeam`, `freeboard`. `Socket_Waterline` est à la hauteur du tirant d'eau,
`Socket_Buoyancy` au centre de carène.

Ces valeurs sont **calculées à partir des couples de la coque avec des sections supposées pleines aux trois quarts** :
c'est une approximation de dessinateur, cohérente avec la forme, pas un calcul hydrostatique. Pour l'annexe pneumatique,
qui n'a pas de couples, elles sont posées à la main. Elles donnent au jeu un point de départ pour une flottabilité ; elles
ne remplacent pas un réglage en jeu.

La carène (`Paint3`) s'arrête exactement à la flottaison, sous une bande de flottaison claire (`BootTop`).

### Limites à connaître

- Les colliders sont des boîtes : un navire à étrave effilée dépasse sa forme réelle aux coins avant.
- Les conteneurs s'enlèvent par travée entière. Un conteneur par nœud aurait fait une centaine de nœuds sur un seul navire.
- Aux LOD 1 et 2 une pile de conteneurs devient un seul bloc de la couleur du conteneur du bas.
- LOD 1 : jusqu'à 5 693 triangles pour le porte-conteneurs. C'est au-dessus des 4 000 des véhicules terrestres ; je n'ai
  pas réduit, un navire de 80 m ne se multiplie pas comme une voiture de trafic. À arbitrer si besoin.
- Sprites à 32 px/m : le porte-conteneurs fait environ 2 530 px de long. Aucune version à 16 px/m n'est produite ici.
- Voilier : tirant d'eau 2,10 m à cause de la quille ; il repose sur son bulbe à y = 0.

## Retours pris en compte dans ce lot

- **Superstructures renforcées** : vitrages découpés par des montants, larmier sombre sous chaque toit, portes sur
  charnières, garde-corps de toit et de coursives, bombards de radeaux, manches à air, fouets d'antenne, corne, essuie-glaces.
- **Finition des coques** : couples lissés (un couple intermédiaire sur courbe entre deux couples dessinés), carène
  arrêtée à la flottaison avec bande de flottaison, liston sous le livet, ancre dans son écubier.

## Inventaire par rapport à l'existant

| Référence existante | Décision |
| --- | --- |
| `warlike-ship-*` (MIL.10, militaires) | **Conservées** |
| `warlike-kit2-patrol-boat`, `-speedboat`, `-rowboat`, `-survival-raft` | **Conservées** ; identifiants et fichiers inchangés |
| Les quinze `warlike-civil-ship-*` | **Nouvelles** |

## Dépendances exactes de la branche `art-3d-veh09`

- Base : `art-3d-damaged-light` (`airport` + `main`). Ne contient aucune collection VEH.01 à VEH.08, ni WPN.01, ni Kit 2.
- **Aucune dépendance de branche vers un autre lot**, aucun générateur copié : `civil-ships.mjs` n'importe que `kit.mjs`.
- `build-warlike-structures.mjs` : en plus des lignes habituelles de la collection, deux champs facultatifs recopiés vers
  le catalogue et `metadata.json` quand une recette les fournit, `flotation` et `colliders` (même mécanisme que
  `colliderStates` du lot VEH.06). Aucune autre collection ne les fournit : leurs sorties ne changent pas.
- Fichiers communs modifiés (mêmes lignes que les autres lots) : `js/assets/catalog.js`, `js/assets/real-models-3d.js`,
  `js/ui/visual-asset-packs.js` ; une ligne de `tests/warlike-damaged-light.test.mjs`.
- Aucun registre refondu, aucune interface du moteur ni de catalogue modifiée.

## Non certifié

Aucun rendu navigateur, aucune mesure de performance en jeu, aucune vérification R2/CDN, aucun essai de flottabilité en jeu.

# Iron Defiance — CENDRE_02, première tranche + lot 1 véhicules + lot 2 hélicoptère

Première mission CENDRE_02 : Alpha et Bravo partent de la base, traversent
la rivière au gué, et capturent le village de Cendre tenu par un camp
ennemi. Tout le décor et le HUD vivent **dans la scène**, visibles,
sélectionnables et modifiables dans l'Inspector avant Play ; aucun script
ne crée de décor ni de HUD au lancement. Les scripts sont réutilisables
dans les autres scènes Iron Defiance : leurs réglages sont des paramètres
Inspector, la scène ne fait que les régler.

## Ouvrir et jouer (test Hardi)

1. Importer `warlike-scene.json` (ce dossier) dans l'éditeur — format
   d'export/import de scène habituel, GLB du catalogue référencés.
2. Avant Play, vérifier la hiérarchie : `World / Player / Enemy /
   Gameplay / Navigation / Physics / Cameras / Lighting / Audio / UI`.
   Terrain, routes, rivière, village, base, héliport, dépôt, véhicules
   et couverts sont des entités de scène éditables.
3. Play. Caméra stratégie reculée (zoom 76, inclinaison 55°) ; ennemi
   à l'est du village, hors zone objectif. Caméra stratégie native : WASD/flèches et bords d'écran pour
   déplacer, molette pour zoomer, Q/E pour pivoter par pas, R/F pour
   l'inclinaison.
4. Touche `1` sélectionne Alpha, `2` sélectionne Bravo, `3` sélectionne
   les **Blindés** (transport de troupes, jeep blindée, char, camion de
   ravitaillement), `5` sélectionne l'**Aérien** (hélicoptère de
   transport — clic et rectangle fonctionnent aussi, les véhicules
   sont de vraies unités RTS). Clic droit maintenu sur le sol : fantômes
   de destination et formation, glisser oriente, relâcher confirme,
   Échap annule. Les véhicules contournent bâtiments et couverts,
   suivent le relief et traversent la rivière **au gué** ; l'eau
   profonde est refusée (agent terrestre).
5. **Hélicoptère** (touche `5`, posé sur l'héliport) : amener Alpha
   près de l'appareil, le sélectionner, touche `B` = embarquer
   (capacité 8), puis clic droit maintenu sur une destination —
   village, dépôt, ou n'importe quel sol plat et libre — glisser
   oriente, relâcher confirme. Les portes se ferment, le rotor monte
   en régime (`RotorSpin` synchronisé), décollage vertical, vol à
   18 m au-dessus du sol réel, descente verticale, pose, rotor qui
   retombe, portes qui s'ouvrent, touche `V` = débarquer tout le
   monde. Trois **zones d'atterrissage éditables** (héliport, village,
   dépôt, sous `Gameplay`) aimantent un ordre proche sur leur centre.
   Une destination dans la rivière profonde, sur une pente forte, sur
   un toit ou occupée est **refusée** : fantôme rouge à l'aperçu, ou
   alerte HUD et aucun départ si l'ordre passe quand même. L'ordre
   « Tenir » du HUD en vol pose l'appareil sur place si le sol le
   permet. Réglages Inspector : altitude de croisière, vitesse,
   accélération, montée/descente, régime rotor, pente/eau maximales.
6. **Embarquement terrestre** : amener une escouade près du transport (ou du
   camion / de la jeep), sélectionner le véhicule, touche `B` =
   embarquer les fantassins alliés proches (capacité dans l'Inspector :
   transport 6, jeep 4, camion 4, char 0), touche `V` = débarquer tout
   le monde à l'arrière du véhicule. Les passagers sont masqués à bord
   (intérieur non modélisé) et réapparaissent au point de sortie :
   c'est le seul repositionnement, jamais pendant le trajet. Si le
   véhicule est détruit avec des passagers, ils débarquent au point
   de sortie.
7. **Tir véhicule** : transport, jeep et char tirent à vue (portée,
   dégâts et cadence par véhicule dans l'Inspector, clip `Fire`) sans
   chasser ni se repositionner comme des fantassins : ils obéissent
   aux ordres du joueur. Le camion n'est pas armé.
8. Objectif affiché en haut du HUD : **capturer le village de Cendre**
   (zone orange, 25 s de présence sans ennemi dans la zone). Victoire
   aussi par élimination du camp ennemi ; défaite si Alpha et Bravo
   sont éliminées ou après 15 minutes. L'écran de fin s'affiche dans
   le HUD et l'objectif passe en VICTOIRE / DÉFAITE.
9. Munitions réelles : chaque tir consomme le chargeur affiché dans le
   HUD, le rechargement puise dans une réserve finie (4 chargeurs par
   unité, réglable), et la zone de ravitaillement au dépôt (sud de la
   base) remplit les chargeurs. Chargeur et réserve vides = tir à
   blanc jusqu'au ravitaillement.
10. Mini-carte en bas à gauche : Alpha, Bravo, les Blindés, l'hélicoptère et la zone objectif
   (cibles explicites, les ennemis ne sont pas révélés).
11. Points à valider en Play : relief et gué praticables, échelle de la
   base / héliport / village, décollage et pose de l'hélicoptère,
   embarquement d'Alpha au complet, refus sur la rivière,
   couverts qui bloquent la vue, capture
   contestée tant qu'un ennemi reste dans la zone, rechargement et
   ravitaillement, lisibilité du HUD et de la mini-carte.

## Monde (tout statique, avant Play)

- **Terrain Gaia** 220 × 220 m, résolution 225 (espacement ≈ 0,98 m :
  compatible avec une future tranchée de 2 m, lot suivant), relief doux,
  collines au nord et sur les bords, plateaux aplatis pour la base, le
  village et le camp ennemi, réserve de profondeur > 1,5 m sous la base.
- **Routes Gaia** : route principale base → gué → village → camp ennemi,
  route nord-sud du village, largeur 6 m / 5 m.
- **Rivière Gaia** nord-sud, largeur 8 m, lit creusé dans le heightfield.
  **Gué** peu profond sur la route principale : passage garanti. Le
  **pont mobile est un décor** au sud (traversée NavMesh non prouvée,
  aucun collider) : ne pas compter dessus pour traverser.
- **Village** : 6 maisons, garage et hangar (assets City Builder
  `building-house/garage/hangar`, échelle réglée dans l'Inspector),
  colliders actifs.
- **Base** : quartier général, tentes, poste de commandement, miradors,
  poste de contrôle sur la route, radar, hangar à véhicules, murs Hesco.
- **Héliport** WarLike Originals + hélicoptère de transport posé dessus,
  pilotable (lot 2, voir ci-dessous) ; zones d'atterrissage éditables
  à l'héliport, au village et au dépôt.
- **Dépôt** : carburant, munitions, entrepôt logistique, camion de
  ravitaillement, zone de ravitaillement gameplay, et la **pelleteuse**
  `warlike-construction-excavator` garée en décor statique éditable
  (aucun creusement en Play, lot suivant).
- **Véhicules pilotables** (lot 1) WarLike Originals légers sous
  `Player` : transport de troupes (6 places, armé), jeep blindée
  (4 places, armée), char de bataille (armé, pas de passagers),
  camion de ravitaillement (4 places, non armé), escouade `Blindés`
  touche `3` ; transport ennemi sous `Enemy` (non sélectionnable).
  Chacun est une entité de scène éditable avant Play : NavMeshAgent
  terrestre (vitesse/accélération/vitesse angulaire/rayon dans
  l'Inspector), collider explicite, marque de sélection,
  `Socket_Driver` / `Socket_Passengers` / `Socket_Gunner` (armés) /
  `Socket_Exit` statiques, clips `Drive`/`Steer`/`Fire` selon
  l'asset. La pelleteuse reste en décor statique sous `World`
  (lot suivant).
- **Hélicoptère de transport pilotable** (lot 2) WarLike Originals sous
  `Player`, escouade `Aérien` touche `5` : entité de scène éditable
  avant Play, marque de sélection, `Socket_Pilot` /
  `Socket_Passengers` / `Socket_Exit` statiques, clips
  `RotorSpin`/`TailRotorSpin`/`DoorsOpen`, contrôleur aérien séparé
  `RTSHelicopterController` (le NavMeshAgent ne déplace pas
  l'appareil : il reçoit l'ordre du joueur, aperçu fantôme inclus, et
  le contrôleur vole). Décollage/atterrissage verticaux réels, suivi
  de terrain à l'altitude Inspector, validation du sol réel
  (pente/eau/obstacles via la nouvelle API moteur générique
  `Navigation.GroundHeight/GroundSlope/WaterDepth`), transport
  8 passagers embarqués/débarqués posé uniquement.
- **Couverts** : nids de mitrailleuse, barrières béton, murs Hesco,
  fortification, tous tagués `Cover` avec colliders explicites actifs —
  compatibles tels quels avec le repositionnement sous le feu de la
  PR #956 (CENDRE_01) à sa fusion, sans modifier ses fichiers.
- **Végétation Gaia** : scatter herbe / buissons / arbres / sapins /
  rochers en bosquets, clairières sur la base, le village et les routes.

## Unités et rôles

| Camp | Escouade | Unités | Comportement |
|---|---|---:|---|
| Joueur | Alpha (touche 1) | 6 | assaut, ordres du joueur, tire à vue |
| Joueur | Bravo (touche 2) | 5 | appui (tireur d'élite, antichar), ordres du joueur |
| Ennemi | Hostile | 7 | 4 avancent au contact, 3 tiennent le village / le camp (embuscade, défensif) |

Soldats animés Realistic Assets et armes Tactical Weapons sur
`Socket_Weapon` (`targetId` = porteur), scripts RTS existants réutilisés.
Différenciation par **valeurs Inspector uniquement** : portée, dégâts,
cadence, santé, armure, vitesse, capacité de chargeur et temps de
rechargement par rôle (fusilier, mitrailleur, antichar, tireur d'élite,
grenadier, éclaireur). Postures : Alpha/Bravo défensives, ennemi
agressif / embuscade / défensif selon l'unité.

## Objectif, HUD, systèmes branchés

- Zone de capture `RTSObjectiveZone` (tag `Objective`, comptage par tags
  de camp `PlayerUnit` / `EnemyUnit`), `RTSMatchObjectives` (1 secteur,
  limite 15 min) et nouveau script réutilisable `RTSMissionController`
  (victoire/défaite par capture, élimination ou timer, publication de
  l'objectif dans le HUD, alertes, écrans de fin statiques,
  `RTSGameManager.WinMatch/LoseMatch`).
- Munitions : `RTSUnitAmmo` par unité + nouveau `RTSUnitAmmoLink`
  (consommation par tir réel, rechargement depuis la réserve, tir à
  blanc à sec) + `RTSResupplyZone` au dépôt. Le HUD n'affiche plus de
  faux 0 : sans sélection il affiche 0, avec sélection le chargeur réel.
- HUD tactique Canvas statique sous `UI` (un seul, aucun doublon),
  sélection / santé / endurance / munitions / ordres / objectif /
  alerte dans le Top Panel ancré en haut, mini-carte native bas-gauche à cibles explicites, cadre de sélection inactif au repos sous le Canvas Overlay.
- Caméra stratégie native (`mode: strategy`, contrôles activés, zoom
  6–110 m), sélection clic/rectangle, escouades touches 1–2, ordres de
  formation avec aperçu (`RTSOrderPreview`).

Nouveaux scripts réutilisables (dans `examples/gameplay/3d/rts/`, sources
embarquées dans la scène à l'identique, testées) :
`RTSMissionController.wls`, `RTSUnitAmmoLink.wls`,
`RTSVehicleController.wls` (lot 1 : paramètres Inspector capacité,
rayon d'embarquement, vitesse/accélération/vitesse angulaire,
point de sortie ; sélection/ordres/combat réutilisés tels quels),
`RTSHelicopterController.wls` + `RTSLandingZone.wls` (lot 2).

## Limites honnêtes de cette tranche

- Pas de menu principal, briefing, pause, paramètres, écran de stats,
  sauvegarde de mission ni sélection de mission (lot menus).
- IA ennemie individuelle (chasse / tenue de position), pas de
  coordination d'escouade ni feu-et-mouvement coordonné. Le
  repositionnement sous le feu / couvert de la PR #956 (fusionnée)
  est intégré : `RTSUnitCombat` embarqué à jour, paramètres Inspector
  `coverTag: Cover`, `preferCover`, distances et délais réglés dans la
  scène, couverts tagués avec colliders.
- Véhicules terrestres pilotables (lot 1), hélicoptère de transport
  pilotable (lot 2) ; pelleteuse décor (lot suivant) ; pont décoratif,
  traversée non prouvée. Pas de conduite directe au clavier ni de
  physique WheelCollider : le déplacement RTS passe par le
  NavMeshAgent prouvé (contournement, relief, gués). Pas de
  destruction de coque animée ni d'épave : à santé zéro le véhicule
  cesse de tirer/rouler et débarque ses passagers. L'IA ennemie ne
  pilote pas encore son transport (il tire à vue, sans ordre).
- Pas de pose de couvert (lean/peek), vault, soins, portage, ragdoll,
  signaux d'escouade ; audio : racine `Audio` présente, aucune source
  branchée ni validée (lot audio).
- La ligne de vue du combat teste des boîtes de collision : les décors
  avec colliders bloquent la vue, le relief Gaia seul ne protège pas
  encore (voir lot tranchées, bloqueur LOS).
- Scène ≈ 4,4 Mo : sauvegarde de partie (limite 8 Mo par slot) à
  mesurer en Play avant de promettre save/load sur cette carte.
- Validation Play par Hardi en attente : échelle/orientation des décors,
  praticabilité du gué et des pentes, contestation de la zone.

## Lots suivants (ordre confirmé par Hardi, séquentiel : un lot = une PR)

Après #955 et cette tranche #957, dans cet ordre, sans commencer ces
lots dans #957 :

1. **Tranchées Gaia et pelleteuses** : faisable, mais séparé. Le noyau
   d'excavation éditeur existe (`applyTerrainCut`, EXC.01–03), le
   rendu / collider Rapier / NavMesh / sauvegarde suivent
   `terrainRevision3d`, et la pelleteuse réelle existe (garée au dépôt
   dans cette tranche, décor statique). Bloqueurs exacts avant toute
   promesse de creusement en Play : (1) aucune API runtime/WarScript
   pour creuser ; (2) ligne de vue du combat aveugle au heightfield —
   une berge ne protège pas encore le soldat au fond ; (3) résolution :
   tranchée ≥ 4 m en défaut, 2 m seulement avec carte ≤ 256 m en
   résolution 225+ (cette scène est déjà en 220 m / 225, espacement
   ≈ 0,98 m, réserve de profondeur sous la base) ; (4) reconstruction
   complète mesh + Rapier à chaque palier → creusement par tronçons et
   mesure de performance ; (5) scatter visuel gelé en Play contre
   colliders recalculés ; (6) aucun contrôleur/ordre véhicule — script
   pelleteuse à écrire (ordre joueur, largeur/profondeur/longueur/
   vitesse en Inspector, refus sous route/eau/bâtiment). Recette :
   hauteur avant/après mesurée, soldat protégé dedans (LOS bloquée),
   déplacement dedans par les rampes, collisions/NavMesh à jour,
   save/load, aucun faux visuel. Aucune simulation de creusement dans
   cette tranche.
2. **Audio spatial** : sources tirs/UI/ambiance, mixer, spatialisation
   validée en Play et export.
3. **Menus et sauvegardes** : menu principal, briefing, sélection de
   mission, pause/paramètres, écran de fin avec statistiques,
   save/load et autosave, journal d'objectifs, UI escouades.
4. **Animations restantes** : vault, lean/peek couvert, soins/portage,
   ragdoll, signaux d'escouade, désync, LOD runtime.
5. **Certification performances et mission complète** : charge soldats/
   GPU, export Web CENDRE_02 certifié Chromium, parcours complet
   menu → mission → fin.

## Test

`tests/cendre02-exemple.test.mjs` : hiérarchie, monde Gaia valide
(terrain/route/rivière/scatter), décor statique et colliders, couverts
`Cover`, Alpha/Bravo/ennemi et stats par rôle, armes sur socket,
objectif/HUD/mini-carte/caméra, sources de scripts = repo et
compilation, aucune création de HUD/décor au Play, scène chargeable,
plus comportements réels en runtime WarScript : munitions
consommées/rechargées en duel, capture de zone → victoire publiée
avec écran de fin activé, et lot 1 véhicules : ordre de déplacement
avec contournement de bâtiment et facing, gué franchi / rivière
profonde refusée sur le terrain et l'eau réels, embarquement B /
débarquement à l'arrivée avec refus (ennemi, trop loin, véhicule),
tir du char sans chasse, vitesse et capacité Inspector respectées,
et lot 2 hélicoptère : cycle embarquement Alpha → décollage →
croisière → atterrissage sur zone éditable → débarquement exact,
refus eau profonde / pente / bâtiment sans départ, ordre joueur
natif (aperçu confirmé) sans traînage au sol, paramètres Inspector
capacité/altitude/vitesse, API sol `Navigation.GroundHeight` sur le
terrain et la rivière réels.

## Armée RDC extensible (tranche 1)

Alpha et Bravo sont rattachées au modèle d'escouade générique :
`RDC-INF-01` (Alpha, 6) et `RDC-INF-02` (Bravo, 5), ennemi
`HOSTILE-INF-01` (7), `RDC-BLI-01` (4), `HOSTILE-BLI-01` (1)
et `RDC-AIR-01` (1 hélicoptère joueur), sans suppression. Pool de 8
cartes de sélection HUD en scène (clic = escouade entière, santé
moyenne affichée). La production d'escouades par catégorie vit dans
CENDRE_01 (caserne) ; le modèle est réutilisable ici. Détail et
plan : `docs/rts-armee-extensible.md`, test
`tests/rts-armee-rdc.test.mjs`.

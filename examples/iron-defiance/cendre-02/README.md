# Iron Defiance — CENDRE_02, première tranche jouable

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
3. Play. Caméra stratégie native : WASD/flèches et bords d'écran pour
   déplacer, molette pour zoomer, Q/E pour pivoter par pas, R/F pour
   l'inclinaison.
4. Touche `1` sélectionne Alpha, `2` sélectionne Bravo (clic et rectangle
   fonctionnent aussi). Clic droit maintenu sur le sol : fantômes de
   destination et formation, glisser oriente, relâcher confirme,
   Échap annule.
5. Objectif affiché en haut du HUD : **capturer le village de Cendre**
   (zone orange, 25 s de présence sans ennemi dans la zone). Victoire
   aussi par élimination du camp ennemi ; défaite si Alpha et Bravo
   sont éliminées ou après 15 minutes. L'écran de fin s'affiche dans
   le HUD et l'objectif passe en VICTOIRE / DÉFAITE.
6. Munitions réelles : chaque tir consomme le chargeur affiché dans le
   HUD, le rechargement puise dans une réserve finie (4 chargeurs par
   unité, réglable), et la zone de ravitaillement au dépôt (sud de la
   base) remplit les chargeurs. Chargeur et réserve vides = tir à
   blanc jusqu'au ravitaillement.
7. Mini-carte en bas à droite : Alpha, Bravo et la zone objectif
   (cibles explicites, les ennemis ne sont pas révélés).
8. Points à valider en Play : relief et gué praticables, échelle de la
   base / héliport / village, couverts qui bloquent la vue, capture
   contestée tant qu'un ennemi reste dans la zone, rechargement et
   ravitaillement, lisibilité du HUD et de la mini-carte.

## Monde (tout statique, avant Play)

- **Terrain Gaia** 220 × 220 m, résolution 225 (espacement ≈ 0,98 m :
  compatible avec une future tranchée de 2 m, voir lot 4), relief doux,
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
- **Héliport** WarLike Originals + hélicoptère de transport posé dessus
  (statique : aucun décollage scripté).
- **Dépôt** : carburant, munitions, entrepôt logistique, camion de
  ravitaillement, zone de ravitaillement gameplay, et la **pelleteuse**
  `warlike-construction-excavator` garée en décor statique éditable
  (aucun creusement en Play, voir lot 4).
- **Véhicules statiques** WarLike Originals légers (transport de
  troupes, jeep blindée, char, camion, hélicoptère, pelleteuse) avec
  colliders explicites activés dans la scène. Aucun véhicule jouable.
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
  alerte, mini-carte native à cibles explicites, cadre de sélection.
- Caméra stratégie native (`mode: strategy`, contrôles activés, zoom
  6–110 m), sélection clic/rectangle, escouades touches 1–2, ordres de
  formation avec aperçu (`RTSOrderPreview`).

Nouveaux scripts réutilisables (dans `examples/gameplay/3d/rts/`, sources
embarquées dans la scène à l'identique, testées) :
`RTSMissionController.wls`, `RTSUnitAmmoLink.wls`.

## Limites honnêtes de cette tranche

- Pas de menu principal, briefing, pause, paramètres, écran de stats,
  sauvegarde de mission ni sélection de mission (lot 2).
- IA ennemie individuelle (chasse / tenue de position), pas de
  coordination d'escouade, retraite ou feu-et-mouvement (lot 3).
  Le repositionnement sous le feu / couvert de la PR #956 n'est pas
  encore sur `main` : les couverts sont prêts (tag + colliders), le
  comportement arrivera avec sa fusion, sans réécrire son code.
- Véhicules et hélicoptère statiques : pas de déplacement, embarquement
  ni tir véhicule ; pont décoratif, traversée non prouvée (lot 5).
- Pas de pose de couvert (lean/peek), vault, soins, portage, ragdoll,
  signaux d'escouade ; audio : racine `Audio` présente, aucune source
  branchée ni validée (lot 6).
- La ligne de vue du combat teste des boîtes de collision : les décors
  avec colliders bloquent la vue, le relief Gaia seul ne protège pas
  encore (voir lot 4, bloqueur LOS).
- Scène ≈ 5,8 Mo : sauvegarde de partie (limite 8 Mo par slot) à
  mesurer en Play avant de promettre save/load sur cette carte.
- Validation Play par Hardi en attente : échelle/orientation des décors,
  praticabilité du gué et des pentes, contestation de la zone.

## Lots suivants

1. **Lot 2 — Expérience joueur complète** : menu / briefing / sélection
   de mission, pause et paramètres, écran de fin avec statistiques,
   save/load et autosave, journal d'objectifs, UI escouades.
2. **Lot 3 — IA et combat crédibles** : coordination d'escouade,
   retraite/regroupement, feu-et-mouvement, priorisation de cibles,
   suppression/moral branchés, postures lues par le combat, grenade.
3. **Lot 4 — Pelleteuses et tranchées Gaia** : faisable, mais séparé.
   Le noyau d'excavation éditeur existe (`applyTerrainCut`, EXC.01–03),
   le rendu / collider Rapier / NavMesh / sauvegarde suivent
   `terrainRevision3d`, et la pelleteuse réelle existe (garée au dépôt
   dans cette tranche, décor statique). Bloqueurs exacts avant toute
   promesse de creusement en Play : (1) aucune API runtime/WarScript
   pour creuser ; (2) ligne de vue du combat aveugle au heightfield —
   une berge ne protège pas encore le soldat au fond ; (3) résolution :
   tranchée ≥ 4 m en défaut, 2 m seulement avec carte ≤ 256 m en
   résolution 257 (cette scène est déjà en 220 m / 225, espacement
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
4. **Lot 5 — Véhicules et aviation jouables** : contrôleur RTS
   véhicule, sièges/embarquement, tir/destruction, hélicoptère
   décollage/atterrissage/transport, pont traversable NavMesh prouvé
   par agent réel, opérations base/héliport/dépôt.
5. **Lot 6 — Animations avancées et certification** : vault, lean,
   soins/portage, ragdoll, signaux, LOD runtime, audio spatial validé
   Play/export, export Web CENDRE_02 certifié Chromium.

## Test

`tests/cendre02-exemple.test.mjs` : hiérarchie, monde Gaia valide
(terrain/route/rivière/scatter), décor statique et colliders, couverts
`Cover`, Alpha/Bravo/ennemi et stats par rôle, armes sur socket,
objectif/HUD/mini-carte/caméra, sources de scripts = repo et
compilation, aucune création de HUD/décor au Play, scène chargeable,
plus deux comportements réels en runtime WarScript : munitions
consommées/rechargées en duel, et capture de zone → victoire publiée
avec écran de fin activé.

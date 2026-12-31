# Drone RTS dirigé par un soldat opérateur

Le drone est une **entité séparée, visible et modifiable dans la
scène avant Play** (petit modèle du catalogue WarLike Drones :
quadricoptère, VTOL de surveillance, FPV...), pas un prop attaché
au soldat. Il est **dirigé à distance par son opérateur**, un
soldat de spécialité « Opérateur drone ».

## Scripts

- `examples/gameplay/3d/rts/RTSDroneController.wls` — sur le drone :
  décollage vertical, stationnaire, déplacement ordonné à altitude
  au-dessus du sol réel (suivi de terrain), atterrissage, batterie
  (drain en vol, recharge au sol, retour automatique sous le seuil
  bas), portée de liaison `linkRange`, observation (compte les
  unités adverses dans `observationRadius`, publie
  `observedEnemies` / `nearestEnemyDistance` pour le HUD).
- `examples/gameplay/3d/rts/RTSDroneOperator.wls` — sur le soldat :
  rattache le drone (champ `drone` ou tag `Drone`), transmet les
  ordres, signale l'état de l'opérateur au drone.

Tous les paramètres sont réglables dans l'Inspector, aucune valeur
de scène dans le code, deux factions mêmes règles (l'IA utilise
les mêmes méthodes publiques `OrderDroneMove/TakeOff/Land/Return`).

## Contrôle en Play

Sélectionner l'opérateur, puis :

- **X** : bascule mode drone / mode soldat. En mode drone, les
  ordres de déplacement confirmés (clic droit) partent au drone ;
  l'opérateur reste en place. Hors mode drone, l'opérateur se
  déplace et combat normalement.
- **F** : décollage / atterrissage du drone.
- **G** : retour du drone vers l'opérateur.

## Liaison et failsafe (Inspector)

- Au-delà de `linkRange` de l'opérateur : liaison perdue,
  comportement `linkLostBehavior` (0 = stationnaire
  `linkLostHoverSeconds` puis retour, 1 = retour immédiat,
  2 = pose sur place). Les ordres sont refusés liaison perdue.
- Opérateur à terre ou mort (`NotifyHealthPercent` sous
  `downHealthPercent`, ou `NotifyOperatorDown`) : comportement
  `operatorDownBehavior` (mêmes codes, retour par défaut), ordres
  refusés jusqu'à ce qu'il soit relevé.
- Batterie sous `lowBatteryPercent` : retour automatique vers
  l'opérateur et pose ; batterie vide en vol : pose sur place.

## Câblage dans une scène (CENDRE_01 / CENDRE_02)

1. Placer un petit drone du catalogue (ex. Drone quadricoptère)
   près de l'escouade, tag `Drone`, entité distincte du soldat.
2. Attacher `RTSDroneController` au drone, régler `factionId`,
   altitude, vitesse, batterie, `linkRange`.
3. Choisir le soldat opérateur (console/tablette en équipement de
   scène si souhaité), lui attacher `RTSDroneOperator`, renseigner
   le champ `drone` (ou laisser la recherche par tag).
4. Brancher la santé : le script de santé/secours appelle
   `NotifyHealthPercent` sur l'opérateur.

L'attache massive aux scènes CENDRE_01/02 n'est pas faite dans
cette tranche : les JSON de scène sont gros (refus HTTP 413 déjà
rencontré) et touchés par des PR en cours ; les scripts sont
opt-in et attachables dans l'Inspector sans casser les scènes.

## Recette Play

Sélectionner l'opérateur → F (décollage, rotors) → X puis clic
droit au loin (le drone part, l'opérateur reste) → stationnaire
au-dessus de la zone, ennemis comptés → G (retour et pose près de
l'opérateur) → éloigner l'opérateur au-delà de `linkRange`
(stationnaire puis retour) → blesser l'opérateur sous le seuil
(retour automatique) → batterie basse (retour). Refaire côté
ennemi : mêmes règles.

## Limites

- Pas de caméra embarquée plein écran : l'observation publie des
  compteurs/distances ; la vue FPV demanderait un lot caméra dédié.
- Pas d'armement du drone dans cette tranche (observation seule) ;
  les clips `PayloadDrop`/`Fire` des modèles FPV/munition rôdeuse
  restent à brancher dans un lot séparé.
- Évitement d'obstacles en croisière : altitude de suivi de
  terrain seulement, comme l'hélicoptère.

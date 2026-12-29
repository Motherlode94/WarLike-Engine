# HUD natif allégé Iron Defiance

Direction Best/Hardi (#engineering seq 253-254) : **le jeu d'abord,
le HUD ensuite**. Terrain/action ≈ 90 % de l'écran ; aucun grand
bandeau, portrait individuel ou carte d'escouade volumineuse
permanente. Identité WarLike sobre, contraste lisible, pas de gros
titres ni décoration. Tous les éléments statiques vivent dans la
scène, éditables avant Play ; les scripts actualisent uniquement
visibilité et données.

## Permanent (compact)

- Ressources dans un coin : crédits/munitions (+ chrono CENDRE_01).
- Objectif court haut-centre, alertes temporaires dessous
  (`Hud.Alert`, expiration automatique).
- Mini-carte discrète 150×150 bas-gauche.
- Glyphes d'escouades numérotés (pool `RTSSquadCards`, 64 px de
  large) : numéro, effectif vivant/cible, barre de santé fine,
  marque ▶ quand l'escouade est sélectionnée, clic = escouade
  entière. `RTSSquad` publie `squadCard<slot>Glyph/Health`.

## Contextuel (masqué par défaut en scène)

- Unité/escouade sélectionnée : panneau unité compact
  (sélection, santé, endurance) + ordres contextuels
  (Avancer/Tenir/Repli, munitions) et, CENDRE_01, ordres détaillés
  posture/formation. Piloté par `RTSTacticalHudController`
  (`unitPanel`/`commandPanel`/`ordersPanel` Inspector).
- Bâtiment joueur sélectionné (CENDRE_01) : fiche compacte,
  catalogue filtré par type de bâtiment — escouades complètes
  (symbole ▦, effectif, coût) à la caserne, véhicule à l'usine,
  aérien à l'héliport — et file de production séparée :
  progression réelle lue sur `RTSBuildingProduction`, annulation
  remboursée, ralliement repositionnable (bouton Ralliement puis
  clic au sol). Piloté par `RTSBuildingHUD`
  (`cataloguePanel`/`catalogueInfantry`/`catalogueVehicle`/
  `catalogueAir`/`queuePanel` Inspector, lignes taguées
  `BuildingProduction`).
- Rien de sélectionné : aucun panneau. Pas de « Munitions : 0 »
  ni « Objectif : — » permanents en doublon.

## Doublons retirés (CENDRE_01)

Panneau unité 620×160 et barre des bâtiments désactivés en scène
(éditables/réactivables), barre du haut pleine largeur réduite au
coin ressources, mini-carte 292→150, cartes 300×416→glyphes,
production 320×560 permanente→catalogue contextuel. Le menu
principal ne force plus les panneaux contextuels visibles.

## Munitions CENDRE_01

`RTSUnitAmmo` n'était pas défini dans la scène (diagnostic console
Hardi) : script ajouté au projet et attaché, avec
`RTSUnitAmmoLink`, à chaque unité combattante et modèle produit,
capacité par rôle comme CENDRE_02. Test de chargement scène sans
diagnostic de script (`inspectWarScripts`, erreurs = 0).

## Recette

`tests/hud-allege.test.mjs` : scripts compilés et sources
embarquées = repo, chargement sans diagnostic, permanent compact /
contextuel masqué, aucun chevauchement de panneaux à 1920×1080 et
1280×720 (contextuels forcés visibles, pire cas), surface
permanente mesurée < 10 % à 1080p, sélection/désélection runtime,
bâtiment → catalogue filtré + file réelle + annulation remboursée.
Export joueur : non testable dans le snapshot partiel, couvert par
la CI complète. Aucun chiffre de performance sans mesure.

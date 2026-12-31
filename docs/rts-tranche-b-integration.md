# Tranche B Iron Defiance — intégration bâtiments / drones / aéronefs / véhicules

Étape 2, tranche B. Les scripts de base sont fusionnés : drone
opérateur (#974, petit modèle séparé), roster véhicules/aéronefs
20 types (#975), bâtiment multi-niveaux (#977). Cette tranche
ajoute l'**intégration prête-scène** qui manquait entre eux, en
fichiers neufs dédiés uniquement : aucune scène CENDRE_01/02
modifiée, aucun fichier des tranches A/C touché.

## Audit des manques comblés

- Rien n'appelait `EnterBuilding` / `CoverFactorFor` : le bâtiment
  savait occuper et s'effondrer, mais aucun ordre de garnison
  n'existait en partie.
- `RTSBuildingProduction` (#959) ne produit qu'**un seul modèle**
  par bâtiment ; le roster de 20 types n'avait aucun producteur
  multi-types (la doc #975 le supposait à tort).
- Aucune configuration/preset ne décrivait comment placer
  bâtiment, paire drone+opérateur et bâtiments de production
  dans une scène, pour les deux factions.

## Nouveaux fichiers

- `examples/gameplay/3d/rts/RTSBuildingGarrison.wls` — à attacher
  à la même entité que `RTSMultiLevelBuilding` (bâtiment catalogue
  visible/modifiable avant Play). Ordre de groupe
  `GarrisonNearest(n)` : les unités vivantes de `factionId` les
  plus proches dans `searchRadius` entrent aux meilleurs postes
  (étage sous le toit, toit, rez, puis le reste) ; `ExitAll()`
  sort tous les occupants quelle que soit leur entrée ;
  `OrderUnitIn/Out` manuels sans condition de faction ;
  `CoverFor` / `DamageMultiplierFor` (= 1 − couvert) pour le
  combat ; `ApplyDamage(amount, level)` route la destruction de
  section et publie les éjectés. Signaux Canvas
  `enterSignal`/`exitSignal`, état miroir pour le HUD.
- `examples/gameplay/3d/rts/RTSVehicleProduction.wls` — à attacher
  au bâtiment usine (`factory`), héliport (`heliport`) ou
  aérodrome (`airfield`) placé en scène. `QueueVehicle(typeId)`
  produit n'importe quel type du roster dont le **template**
  (modèle catalogue désactivé, tag `VehicleTemplate`,
  `RTSVehicleType` avec le `typeId`, plus `RTSAircraftController`
  pour les aéronefs) est présent en scène. Refus explicites et
  comptés : type produit à un autre bâtiment, template absent,
  file pleine, ressources insuffisantes, bâtiment hors service.
  Coûts/temps depuis le preset roster (`usePresetCosts`, défaut)
  ou depuis les champs Inspector du template. Paiement à la mise
  en file, annulation remboursée (intégral en file, prorata en
  cours). Économie partagée `RTSGameManager` ou budget propre
  IA (`useOwnBudget`, revenu/s, `autoProduce`/`autoTypeId`/
  `autoMaxAlive`). À la sortie : faction appliquée, ralliement
  sol (`RTSUnitOrders`/NavMesh) ou aérien
  (`RTSAircraftController.OrderMove`, décollage inclus).
- `examples/gameplay/3d/rts/rts-tranche-b-presets.json` —
  configuration prête-scène : 3 presets bâtiment (maison
  désertique 3 niveaux capacité 12, poste 2 niveaux capacité 6,
  immeuble 5 niveaux capacité 20), 2 paires drone+opérateur
  (quad reconnaissance, VTOL surveillance), 3 bâtiments de
  production couvrant les 20 types du roster (15 usine,
  4 héliport, 1 aérodrome), symétrie des factions et checklist
  de placement. Toutes les clés de valeurs sont des champs
  Inspector réels (vérifié par test).
- `tests/rts-tranche-b-integration.test.mjs` — 10 tests :
  compilation, presets contre roster réel, garnison deux
  factions, couvert/destruction, production usine/héliport,
  annulations, économie partagée, paire drone depuis le JSON.

## Règles respectées

- **Statique éditable avant Play** : bâtiments, drone, opérateur,
  templates, spawn et ralliement vivent en scène ; les scripts ne
  pilotent que le comportement. La seule création en Play est la
  copie d'un template déjà en scène par la production.
- **Aucun prototype DA** : aucun modèle inventé, aucune primitive.
  Sans template en scène, la production du type est refusée et
  le dit, elle n'invente rien. Les presets bâtiment/drone
  demandent un modèle catalogue existant au choix (aucun ID
  catalogue bâtiment/drone n'était vérifiable dans le dépôt au
  moment de l'écriture, donc aucun n'est inventé ici).
- **Deux factions, mêmes règles** : seuls `factionId` et le mode
  d'économie (partagée joueur / budget propre IA) changent ;
  coûts, temps, capacités, couvert et liaison drone identiques.
- **Réutilisable** : tout est Inspector, aucune valeur de scène
  codée en dur, aucun branchement CENDRE spécifique.

## Recette Play (Hardi)

1. Bâtiment catalogue + preset maison désertique (les 2 scripts,
   valeurs du JSON, emprise ajustée au modèle) : signal d'entrée
   ou `GarrisonNearest(6)` → 6 soldats aux postes étage/toit,
   couvert publié ; sortie → tous ressortent par l'entrée.
   Tirer sur le toit jusqu'à destruction → occupants éjectés,
   bâtiment debout ; détruire le rez → effondrement total.
2. Drone quad (petit modèle séparé, tag `Drone`) + opérateur
   (preset quad) : F décollage, X + clic droit déplacement,
   G retour/pose. Blesser l'opérateur sous 15 % → failsafe.
3. Usine + templates tactique léger et char principal
   désactivés tag `VehicleTemplate`, spawn/ralliement placés :
   produire les deux types à la file, vérifier paiement,
   annulation remboursée, sortie et ralliement. Demander un
   hélicoptère à l'usine → refus explicite.
4. Héliport + template hélicoptère d'attaque
   (`RTSAircraftController` kind 0) : production, décollage et
   vol vers le ralliement.
5. Refaire 1–4 côté ennemi (`factionId` 1, budget propre IA) :
   mêmes règles.

## Limites honnêtes

- Attache aux scènes CENDRE_01/02 **non faite** dans cette
  tranche (consigne : ne pas modifier les scènes, gros JSON déjà
  refusés en 413) : scripts et presets opt-in, attachables dans
  l'Inspector. La recette ci-dessus se fait sur une scène de
  test ou lors du prochain lot scène.
- Le couvert est publié (`DamageMultiplierFor`) mais le combat
  existant ne l'applique pas encore : brancher dans
  `RTSUnitCombat` relève de la tranche combat (A), non touchée
  ici.
- Les dégâts d'éjection restent publiés, pas appliqués (santé de
  scène), comme en #977. Effondrement logique, pas de débris.
- Production : pas de file visuelle HUD dédiée (état publié en
  champs + clés globales + `RTSBuilding`), pas de tir d'aéronef
  (portée/dégâts dans le type, tir via `RTSUnitCombat`), voilure
  fixe sans piste animée. Le transport de troupes garde
  `RTSHelicopterController` ; son ralliement aérien n'est pas
  automatique via ce producteur.
- Templates à placer par mission : seuls les types dont le
  template est en scène sont productibles, par conception.
- Validation visuelle Play de Hardi requise (postes en façade,
  silhouettes, rotors) : les tests Node ne prouvent pas le rendu.
